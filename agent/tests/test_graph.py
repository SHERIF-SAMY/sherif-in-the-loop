import asyncio
import json

import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import InMemorySaver

import main
from sherif_agent import kb
from sherif_agent.graph import Deps, _recent, build_graph
from sherif_agent.retrieval import MemoryStore
from tests.test_retrieval import HashEmbedder


class ScriptedLLM(GenericFakeChatModel):
    """Plays back a fixed list of replies and accepts bind_tools, like a real chat model."""

    def bind_tools(self, tools, **kwargs):
        return self

    def _stream(self, messages, stop=None, run_manager=None, **kwargs):
        # One chunk per reply, carrying tool calls the way a streaming provider does.
        from langchain_core.messages import AIMessageChunk
        from langchain_core.outputs import ChatGenerationChunk

        msg = next(self.messages)
        tcc = [{"name": tc["name"], "args": json.dumps(tc["args"]), "id": tc["id"], "index": i} for i, tc in enumerate(msg.tool_calls)]
        chunk = ChatGenerationChunk(message=AIMessageChunk(content=msg.content, tool_call_chunks=tcc))
        if run_manager and msg.content:
            run_manager.on_llm_new_token(msg.content, chunk=chunk)
        yield chunk


def script():
    return iter(
        [
            AIMessage("", tool_calls=[{"name": "get_links", "args": {"topics": ["renthub", "github"]}, "id": "c2"}]),
            AIMessage("He made RentHub fully async: 2.8s instead of 18.3s for 10 concurrent users."),
        ]
    )


@pytest.fixture
def deps():
    cs = kb.chunks()
    emb = HashEmbedder()
    store = MemoryStore(cs, asyncio.run(emb.embed_documents(cs)))
    return Deps(ScriptedLLM(messages=script()), store, emb)


async def test_graph_runs_tools_and_answers(deps):
    graph = build_graph(deps, InMemorySaver())
    cfg = {"configurable": {"thread_id": "t1", "lang": "en"}}
    out = await graph.ainvoke({"messages": [("user", "How fast is RentHub?")]}, cfg)
    msgs = out["messages"]
    tool_msgs = [m for m in msgs if m.type == "tool"]
    assert [m.name for m in tool_msgs] == ["search_knowledge", "get_links"]
    assert tool_msgs[0].artifact["sources"][0] == "project-renthub.en"
    assert [x["topic"] for x in tool_msgs[1].artifact["links"]] == ["renthub", "github"]
    assert "18.3s" in msgs[-1].content
    # the thread is persisted by the checkpointer
    assert len((await graph.aget_state(cfg)).values["messages"]) == len(msgs)


def test_recent_never_starts_with_a_tool_result():
    from langchain_core.messages import HumanMessage, ToolMessage

    history = [HumanMessage("q1"), AIMessage("", tool_calls=[{"name": "x", "args": {}, "id": "1"}]), ToolMessage("r", tool_call_id="1"), AIMessage("a1"), HumanMessage("q2")]
    assert _recent(history, n=3)[0].content == "q2"
    assert _recent(history, n=10)[0].content == "q1"


def test_sse_stream_in_agent_mode(deps, monkeypatch):
    graph = build_graph(deps, InMemorySaver())
    monkeypatch.setattr(main, "agent_ready", lambda: True)

    async def fake_graph():
        return graph

    monkeypatch.setattr(main, "get_graph", fake_graph)
    r = TestClient(main.app).post("/api/agent", json={"message": "How fast is RentHub?", "lang": "en"})
    events = [(b.split("\n")[0][7:], json.loads(b.split("\n")[1][6:])) for b in r.text.strip().split("\n\n")]
    names = [e for e, _ in events]
    assert names[0] == "meta" and events[0][1]["mode"] == "agent"
    assert names[-1] == "done" and events[-1][1]["sources"][0] == "project-renthub.en"
    assert events[-1][1]["cited"] == "project-renthub"
    steps = [d["tool"] for e, d in events if e == "step"]
    assert steps == ["search_knowledge", "get_links"]
    links = [d for e, d in events if e == "links"][0]["items"]
    assert links[0]["url"].endswith("Graduation_Project_FCI")
    assert "18.3s" in "".join(d["t"] for e, d in events if e == "token")


def test_error_event_does_not_leak(monkeypatch):
    monkeypatch.setattr(main, "agent_ready", lambda: True)

    async def broken():
        raise RuntimeError("secret connection string")

    monkeypatch.setattr(main, "get_graph", broken)
    r = TestClient(main.app).post("/api/agent", json={"message": "hi"})
    assert "event: error" in r.text and "secret" not in r.text


async def test_get_links_rejects_topics_outside_the_registry(deps):
    from sherif_agent.graph import build_tools

    get_links = build_tools(deps)[1]
    with pytest.raises(Exception):
        await get_links.ainvoke({"topics": ["https://evil.example"]})


async def test_every_turn_is_grounded_even_if_the_model_calls_no_tool(deps):
    deps.llm = ScriptedLLM(messages=iter([AIMessage("He won IC-ESI.")]))
    graph = build_graph(deps, InMemorySaver())
    out = await graph.ainvoke({"messages": [("user", "Which hackathons did he win?")]}, {"configurable": {"thread_id": "t2", "lang": "en"}})
    tool_msgs = [m for m in out["messages"] if m.type == "tool"]
    assert [m.name for m in tool_msgs] == ["search_knowledge"]
    assert tool_msgs[0].artifact["arg"] == "Which hackathons did he win?"
    assert tool_msgs[0].artifact["sources"]


class Limited(Exception):
    status_code = 429


class LimitedLLM(ScriptedLLM):
    def _generate(self, *a, **k):
        raise Limited("quota")

    def _stream(self, *a, **k):
        raise Limited("quota")


async def test_rate_limited_model_falls_back(deps):
    deps.llm = LimitedLLM(messages=iter([]))
    deps.fallback = ScriptedLLM(messages=iter([AIMessage("From the fallback model.")]))
    deps.fallback_on = (Limited,)
    graph = build_graph(deps, InMemorySaver())
    out = await graph.ainvoke({"messages": [("user", "hi")]}, {"configurable": {"thread_id": "t3", "lang": "en"}})
    assert out["messages"][-1].content == "From the fallback model."


def test_all_models_limited_gives_busy_error(monkeypatch):
    monkeypatch.setattr(main, "agent_ready", lambda: True)

    async def limited():
        raise Limited("quota")

    monkeypatch.setattr(main, "get_graph", limited)
    r = TestClient(main.app).post("/api/agent", json={"message": "hi"})
    assert '"code": "busy"' in r.text and "quota" not in r.text
