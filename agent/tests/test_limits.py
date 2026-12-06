import json

from fastapi.testclient import TestClient

import main
from sherif_agent import limits
from sherif_agent.limits import MemoryLimiter, client_ip, ip_key


async def test_ip_hourly_limit():
    lim = MemoryLimiter()
    verdicts = [await lim.check("1.2.3.4", f"t{i}") for i in range(limits.IP_PER_HOUR + 1)]
    assert verdicts[:-1] == [None] * limits.IP_PER_HOUR and verdicts[-1] == "rate_limited"
    assert await lim.check("5.6.7.8", "other") is None  # other visitors unaffected


async def test_daily_token_budget_and_thread_length():
    lim = MemoryLimiter()
    await lim.add_tokens("1.2.3.4", limits.IP_TOKENS_PER_DAY)
    assert await lim.check("1.2.3.4", "t") == "rate_limited"
    lim = MemoryLimiter()
    for i in range(limits.THREAD_TURNS):
        assert await lim.check(f"9.9.9.{i}", "long") is None  # a new IP each time: only the thread limit applies
    assert await lim.check("9.9.9.99", "long") == "thread_full"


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

    monkeypatch.setenv("GROQ_API_KEY", "test")
    monkeypatch.setenv("GEMINI_API_KEY", "test")

    async def fake_pool():
        return object()

    monkeypatch.setattr(store, "pool", fake_pool)
    monkeypatch.setattr(main, "_graph", None)
    graph = await main.get_graph()
    assert {"retrieve", "agent", "tools"} <= set(graph.nodes)
    monkeypatch.setattr(main, "_graph", None)


def test_client_ip_falls_back_to_socket_peer():
    assert client_ip({}, "127.0.0.1") == "127.0.0.1"
    assert client_ip({"x-forwarded-for": "1.2.3.4"}, "10.0.0.1") == "1.2.3.4"


def test_tracing_settings_ignore_pasted_quotes(monkeypatch):
    from sherif_agent import tracing

    monkeypatch.setenv("LANGFUSE_BASE_URL", ' "https://cloud.langfuse.com" ')
    assert tracing._setting("LANGFUSE_BASE_URL") == "https://cloud.langfuse.com"
