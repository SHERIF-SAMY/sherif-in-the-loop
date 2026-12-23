import json

import pytest
from fastapi.testclient import TestClient

import main
from sherif_agent import costs, limits
from sherif_agent.graph import FALLBACK_MODEL, MODEL
from sherif_agent.limits import MemoryLimiter, client_ip, ip_key


async def ask(lim, ip, usd, thread="t"):
    verdict = await lim.check(ip, thread)
    if verdict is None:
        await lim.settle(ip, usd)
    return verdict


async def test_ip_hourly_limit():
    lim = MemoryLimiter()
    verdicts = [await ask(lim, "1.2.3.4", 0, f"t{i}") for i in range(limits.IP_PER_HOUR + 1)]
    assert verdicts[:-1] == [None] * limits.IP_PER_HOUR and verdicts[-1] == "rate_limited"
    assert await lim.check("5.6.7.8", "other") is None  # other visitors unaffected


async def test_one_visitor_cannot_spend_more_than_their_share():
    lim = MemoryLimiter()
    assert await ask(lim, "1.2.3.4", limits.IP_USD_PER_DAY) is None
    assert await lim.check("1.2.3.4", "t") == "rate_limited"
    assert await lim.check("5.6.7.8", "t2") is None


async def test_thread_length():
    lim = MemoryLimiter()
    for i in range(limits.THREAD_TURNS):
        assert await ask(lim, f"9.9.9.{i}", 0, "long") is None  # a new IP each time: only the thread limit applies
    assert await lim.check("9.9.9.99", "long") == "thread_full"


async def test_many_visitors_together_cannot_pass_the_site_budget(monkeypatch):
    monkeypatch.setenv("DAILY_BUDGET_USD", "0.10")
    lim = MemoryLimiter()
    verdicts = [await ask(lim, f"9.9.{i}.1", 0.04, f"t{i}") for i in range(4)]
    assert verdicts == [None, None, None, "busy"]
    assert await lim.check_voice("9.9.9.9") == "busy"  # recordings draw on the same budget


async def test_leaving_early_is_not_free_and_refusals_cost_nothing(monkeypatch):
    monkeypatch.setenv("DAILY_BUDGET_USD", str(limits.RESERVE_USD * 3))
    lim = MemoryLimiter()
    verdicts = [await lim.check(f"9.9.{i}.1", f"t{i}") for i in range(5)]  # never settled
    assert verdicts == [None, None, None, "busy", "busy"]
    assert sum(v for (k, b), v in lim.spent.items() if k == "site" and b[0] == "d") == pytest.approx(limits.RESERVE_USD * 3)


def test_budget_settings_cannot_be_broken_by_a_typo(monkeypatch):
    monkeypatch.setenv("DAILY_BUDGET_USD", '"0.25"')
    monkeypatch.setenv("MONTHLY_BUDGET_USD", "five")
    assert limits.site_budget() == (0.25, 5.0)
    for bad in ("inf", "nan", "-1"):
        monkeypatch.setenv("DAILY_BUDGET_USD", bad)
        assert limits.site_budget()[0] == 0.50
    monkeypatch.setenv("DAILY_BUDGET_USD", "0")  # switches the assistant off
    assert limits.site_budget()[0] == 0


def test_ipv6_visitor_is_one_network(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_SALT", "s")
    assert ip_key("2001:db8:1:2::1") == ip_key("2001:db8:1:2:ffff::9") != ip_key("2001:db8:1:3::1")
    assert ip_key("::ffff:1.2.3.4") == ip_key("1.2.3.4")


def test_unknown_model_is_charged_the_highest_price():
    assert costs.usd("gemini-9-new", 1000, 100) > costs.usd("gemini-3.5-flash-lite", 1000, 100)
    assert costs.usd("models/gemini-3.5-flash-lite", 1_000_000, 0) == 0.30
    assert costs.usd(MODEL, 1, 1) != costs.usd("gemini-9-new", 1, 1)  # the models in use have a price
    assert costs.usd(FALLBACK_MODEL, 1, 1) != costs.usd("gemini-9-new", 1, 1)


def test_ip_is_hashed_and_taken_from_forwarded_header(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_SALT", "s")
    k = ip_key("1.2.3.4")
    assert k.startswith("ip:") and "1.2.3.4" not in k and k != ip_key("1.2.3.5")
    assert client_ip({"x-forwarded-for": "1.2.3.4, 10.0.0.1"}) == "1.2.3.4"
    assert client_ip({}) == "unknown"


def test_limited_visitor_gets_error_without_model_call(monkeypatch, memory_limiter):
    monkeypatch.setattr(main, "agent_ready", lambda: True)

    async def no_graph():
        raise AssertionError("the agent must not run")

    monkeypatch.setattr(main, "get_graph", no_graph)

    async def limited(ip, thread):
        return "rate_limited"

    monkeypatch.setattr(memory_limiter, "check", limited)
    r = TestClient(main.app).post("/api/agent", json={"message": "hi"})
    last = r.text.strip().split("\n\n")[-1].split("\n")
    assert last[0] == "event: error" and json.loads(last[1][6:])["code"] == "rate_limited"


def test_tracing_is_off_without_keys_and_masks_contact_details(monkeypatch):
    from sherif_agent import tracing

    monkeypatch.delenv("LANGFUSE_PUBLIC_KEY", raising=False)
    assert tracing.callbacks() == []
    data = {"q": "reach me at ali@corp.com or +20 100 123 4567", "a": ["mail sherif.ai.nlp@gmail.com"], "n": 3}
    assert tracing.mask(data=data) == {"q": "reach me at [email] or [phone]", "a": ["mail sherif.ai.nlp@gmail.com"], "n": 3}


async def test_production_graph_wiring_builds(monkeypatch):
    """get_graph() with real classes and fake connections: catches wiring mistakes
    (like a misplaced Deps argument) that the unit tests' hand-built deps can't."""
    import sherif_agent.store as store

    monkeypatch.setenv("GEMINI_API_KEY", "test")

    async def fake_pool():
        return object()

    monkeypatch.setattr(store, "pool", fake_pool)
    monkeypatch.setattr(main, "_graph", None)
    graph = await main.get_graph()
    assert {"greet", "retrieve", "agent", "tools"} <= set(graph.nodes)
    monkeypatch.setattr(main, "_graph", None)


def test_client_ip_falls_back_to_socket_peer():
    assert client_ip({}, "127.0.0.1") == "127.0.0.1"
    assert client_ip({"x-forwarded-for": "1.2.3.4"}, "10.0.0.1") == "1.2.3.4"


def test_tracing_settings_ignore_pasted_quotes(monkeypatch):
    from sherif_agent import tracing

    monkeypatch.setenv("LANGFUSE_BASE_URL", ' "https://cloud.langfuse.com" ')
    assert tracing._setting("LANGFUSE_BASE_URL") == "https://cloud.langfuse.com"
