"""Sherif's assistant: HTTP surface.

POST /api/agent streams Server-Sent Events to the chat widget. Event contract
(one JSON object per `data:` line):

  meta   {"thread_id", "request_id", "mode"}   first event, always
  step   {"tool", "arg", "ms"}                 a tool the agent used
  links  {"items": [{"topic","label","url"}]}  official links to show as cards
  token  {"t"}                                 a piece of the answer text
  done   {"ms", "sources"}                     last event on success
  error  {"code", "message"}                   last event on failure

If the agent's keys are missing (GROQ_API_KEY, GEMINI_API_KEY, and DATABASE_URL or
DATABASE_URL_UNPOOLED from the Vercel Neon integration), the
service runs in "echo" mode: a connection test that points visitors to Sherif's email.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
import uuid
from collections.abc import AsyncIterator
from typing import Literal

from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

VERSION = "0.2.0-a1"
PUBLIC_EMAIL = "sherif.ai.nlp@gmail.com"
TOKEN_DELAY_S = 0.02
TURN_TIMEOUT_S = 45

log = logging.getLogger("agent")
app = FastAPI(title="sherif-in-the-loop agent", version=VERSION, docs_url=None, redoc_url=None)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    thread_id: uuid.UUID | None = None
    lang: Literal["en", "ar"] = "en"


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def agent_ready() -> bool:
    keys = os.environ.get("GROQ_API_KEY") and os.environ.get("GEMINI_API_KEY")
    db = os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL")
    return bool(keys and db)


# --- echo mode ----------------------------------------------------------------

def echo_reply(message: str, lang: str) -> str:
    text = " ".join(message.split())
    if lang == "ar":
        return (
            f"اختبار اتصال: وصلتني رسالتك “{text}”. "
            f"أنا لسه بتبني، ولحد ما أخلص تقدر تبعت لشريف على {PUBLIC_EMAIL}"
        )
    return (
        f"Connection test: I received “{text}”. "
        f"I'm still being built. Until then, you can email Sherif at {PUBLIC_EMAIL}"
    )


def chunks(text: str) -> list[str]:
    """Split into word-sized pieces, keeping the spaces so the client can just concatenate."""
    words = text.split(" ")
    return [w if i == len(words) - 1 else w + " " for i, w in enumerate(words)]


async def echo_events(req: ChatRequest) -> AsyncIterator[str]:
    for piece in chunks(echo_reply(req.message, req.lang)):
        yield sse("token", {"t": piece})
        await asyncio.sleep(TOKEN_DELAY_S)


# --- agent mode -----------------------------------------------------------------

_graph = None


async def get_graph():
    """Build the graph once per function instance and reuse it across requests."""
    global _graph
    if _graph is None:
        from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

        from sherif_agent.embed import GeminiEmbedder
        from groq import APIConnectionError, InternalServerError, RateLimitError

        from sherif_agent.graph import FALLBACK_MODEL, Deps, build_graph, groq_llm
        from sherif_agent.store import PgStore, pool

        p = await pool()
        deps = Deps(groq_llm(), PgStore(p), GeminiEmbedder(), groq_llm(FALLBACK_MODEL), (RateLimitError, InternalServerError, APIConnectionError))
        _graph = build_graph(deps, AsyncPostgresSaver(p))
    return _graph


async def agent_events(graph, req: ChatRequest, thread_id: str, sources: list[str], info: dict) -> AsyncIterator[str]:
    from langchain_core.messages import AIMessageChunk, HumanMessage, ToolMessage

    from sherif_agent.clean import StreamCleaner

    cleaner = StreamCleaner()

    config = {"configurable": {"thread_id": thread_id, "lang": req.lang}, "recursion_limit": 10}
    stream = graph.astream({"messages": [HumanMessage(req.message)]}, config, stream_mode=["messages", "updates"])
    async for mode, payload in stream:
        if mode == "messages":
            msg, meta = payload
            if meta.get("langgraph_node") == "agent" and isinstance(msg, AIMessageChunk) and isinstance(msg.content, str) and msg.content:
                if text := cleaner.feed(msg.content):
                    yield sse("token", {"t": text})
        elif mode == "updates" and "agent" in payload:
            for m in payload["agent"]["messages"]:
                info["model"] = (getattr(m, "response_metadata", None) or {}).get("model_name", info.get("model"))
        elif mode == "updates" and ("retrieve" in payload or "tools" in payload):
            node = payload.get("retrieve") or payload["tools"]
            for m in node["messages"]:
                if not isinstance(m, ToolMessage):
                    continue
                art = m.artifact or {}
                yield sse("step", {"tool": m.name, "arg": art.get("arg", ""), "ms": art.get("ms", 0)})
                if art.get("links"):
                    yield sse("links", {"items": art["links"]})
                sources.extend(s for s in art.get("sources", []) if s not in sources)
    if text := cleaner.flush():
        yield sse("token", {"t": text})


# --- HTTP ---------------------------------------------------------------------------

async def stream_reply(req: ChatRequest) -> AsyncIterator[str]:
    started = time.perf_counter()
    thread_id = str(req.thread_id or uuid.uuid4())
    mode = "agent" if agent_ready() else "echo"
    yield sse("meta", {"thread_id": thread_id, "request_id": uuid.uuid4().hex, "mode": mode})
    sources: list[str] = []
    info: dict = {}
    try:
        async with asyncio.timeout(TURN_TIMEOUT_S):
            if mode == "agent":
                async for ev in agent_events(await get_graph(), req, thread_id, sources, info):
                    yield ev
            else:
                async for ev in echo_events(req):
                    yield ev
    except TimeoutError:
        yield sse("error", {"code": "timeout", "message": "The assistant took too long to answer."})
        return
    except Exception as e:  # never leak internals to the browser
        if getattr(e, "status_code", None) == 429:  # every model's quota is used up
            log.warning("rate limited on all models")
            yield sse("error", {"code": "busy", "message": "The assistant is busy right now."})
            return
        log.exception("agent turn failed")
        yield sse("error", {"code": "internal", "message": "Something went wrong."})
        return
    yield sse("done", {"ms": round((time.perf_counter() - started) * 1000), "sources": sources, **info})


@app.post("/api/agent")
async def chat(req: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        stream_reply(req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@app.get("/api/agent/health")
async def health() -> dict:
    return {"ok": True, "version": VERSION, "mode": "agent" if agent_ready() else "echo"}
