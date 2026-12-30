"""Sherif's assistant: HTTP surface.

POST /api/agent streams Server-Sent Events to the chat widget. Event contract
(one JSON object per `data:` line):

  meta   {"thread_id", "request_id", "mode", "small_talk"?}   first event, always
  step   {"tool", "arg", "ms"}                 a tool the agent used
  links  {"items": [{"topic","label","url"}]}  official links to show as cards
  token  {"t"}                                 a piece of the answer text
  done   {"ms", "sources", "cited"?}           last event on success; "cited" is the document
                                               the answer came from, when there is one
  error  {"code", "message"}                   last event on failure

POST /api/agent/transcribe takes a recording as the raw body (Content-Type audio/*) and
returns {"text"}, or {"code"} with an error status. The browser then asks it as usual.

If the agent's keys are missing (GEMINI_API_KEY, and DATABASE_URL or DATABASE_URL_UNPOOLED
from the Vercel Neon integration), the service runs in "echo" mode: a connection test that
points visitors to Sherif's email.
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

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field, field_validator

from sherif_agent.guard import sanitize
from sherif_agent.smalltalk import is_small_talk

VERSION = "0.5.0"
PUBLIC_EMAIL = "sherif.ai.nlp@gmail.com"
TOKEN_DELAY_S = 0.02
TURN_TIMEOUT_S = 45
MAX_MESSAGE = 1000  # characters; real questions are far shorter

log = logging.getLogger("agent")
app = FastAPI(title="sherif-in-the-loop agent", version=VERSION, docs_url=None, redoc_url=None)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=MAX_MESSAGE)
    thread_id: uuid.UUID | None = None
    lang: Literal["en", "ar"] = "en"

    @field_validator("message")
    @classmethod
    def _clean(cls, v: str) -> str:
        """Drop invisible characters that could hide instructions; reject what's left if empty."""
        v = sanitize(v)
        if not v:
            raise ValueError("empty message")
        return v


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def agent_ready() -> bool:
    key = os.environ.get("GEMINI_API_KEY")
    db = os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL")
    return bool(key and db)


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
        from sherif_agent.graph import FALLBACK_MODEL, Deps, build_graph, gemini_llm
        from sherif_agent.guard import GeminiGuard
        from sherif_agent.store import PgStore, pool

        p = await pool()
        deps = Deps(
            llm=gemini_llm(),
            store=PgStore(p),
            embedder=GeminiEmbedder(),
            fallback=gemini_llm(FALLBACK_MODEL),
            guard=GeminiGuard(),
        )
        _graph = build_graph(deps, AsyncPostgresSaver(p))
    return _graph


_limiter = None


async def get_limiter():
    global _limiter
    if _limiter is None:
        from sherif_agent.limits import PgLimiter
        from sherif_agent.store import pool

        _limiter = PgLimiter(await pool())
    return _limiter


LOCAL_IPS = {"127.0.0.1", "::1"}  # local dev and evals; on Vercel the client is never loopback


class NoLimits:
    async def check(self, ip: str, thread_id: str) -> None:
        return None

    async def check_voice(self, ip: str) -> None:
        return None

    async def settle(self, ip: str, usd: float) -> None:
        return None


LIMIT_MESSAGES = {
    "rate_limited": "Too many questions from this connection. Please try again later.",
    "thread_full": "This conversation is long enough. Please start a new one.",
    "busy": "The assistant is busy right now.",
}


async def agent_events(graph, req: ChatRequest, thread_id: str, sources: list[str], info: dict) -> AsyncIterator[str]:
    from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage, ToolMessage

    from sherif_agent import costs
    from sherif_agent.cite import best_source
    from sherif_agent.clean import StreamCleaner, ungrounded_numbers
    from sherif_agent.prompts import reply_lang

    cleaner = StreamCleaner()
    cleaner.evidence = req.message
    said: list[str] = []  # what the visitor saw
    evidence: list[str] = [req.message]  # what the answer may draw numbers from
    passages: list[dict] = []  # search results, to work out which one the answer used
    lang = reply_lang(req.message, req.lang)

    from sherif_agent import tracing

    config = {
        "configurable": {"thread_id": thread_id, "lang": lang},
        "recursion_limit": 10,
        "callbacks": tracing.callbacks(),
        "metadata": tracing.metadata(thread_id, lang),
    }
    stream = graph.astream({"messages": [HumanMessage(req.message)]}, config, stream_mode=["messages", "updates"])
    async for mode, payload in stream:
        if mode == "messages":
            msg, meta = payload
            if meta.get("langgraph_node") in ("agent", "greet") and isinstance(msg, AIMessageChunk) and msg.text:
                if text := cleaner.feed(msg.text):
                    said.append(text)
                    yield sse("token", {"t": text})
        elif mode == "updates" and ("agent" in payload or "greet" in payload):
            for m in (payload.get("agent") or payload["greet"])["messages"]:
                info["model"] = (getattr(m, "response_metadata", None) or {}).get("model_name", info.get("model"))
                if used := getattr(m, "usage_metadata", None):
                    info["tokens"] = info.get("tokens", 0) + used["total_tokens"]
                    info["usd"] = info.get("usd", 0.0) + costs.usd(info["model"], used["input_tokens"], used["output_tokens"])
        elif mode == "updates" and ("retrieve" in payload or "tools" in payload):
            node = payload.get("retrieve") or payload["tools"]
            for m in node["messages"]:
                if isinstance(m, AIMessage) and (g := m.response_metadata.get("guard")):
                    info["usd"] = info.get("usd", 0.0) + g["usd"] + costs.SEARCH_USD
                    if g["attack"]:  # flagged: fixed refusal
                        info["guard"] = "blocked"
                        yield sse("step", {"tool": "guard", "arg": "blocked", "ms": g["ms"]})
                        yield sse("token", {"t": m.content})
                    continue
                if not isinstance(m, ToolMessage):
                    continue
                evidence.append(str(m.content))
                cleaner.evidence = "\n".join(evidence)
                if m.name == "search_knowledge" and str(m.content).startswith("["):
                    passages += json.loads(m.content)
                art = m.artifact or {}
                yield sse("step", {"tool": m.name, "arg": art.get("arg", ""), "ms": art.get("ms", 0)})
                if art.get("links"):
                    yield sse("links", {"items": art["links"]})
                sources.extend(s for s in art.get("sources", []) if s not in sources)
    if text := cleaner.flush():
        said.append(text)
        yield sse("token", {"t": text})
    if info.get("guard") == "blocked":
        return
    answer = "".join(said)
    if cited := best_source(answer, passages):
        info["cited"] = cited
    if bad := ungrounded_numbers(answer, "\n".join(evidence)):
        info["ungrounded"] = bad
        log.warning("answer has numbers not in the search results: %s", bad)


# --- HTTP ---------------------------------------------------------------------------

async def stream_reply(req: ChatRequest, ip: str = "unknown") -> AsyncIterator[str]:
    started = time.perf_counter()
    thread_id = str(req.thread_id or uuid.uuid4())
    mode = "agent" if agent_ready() else "echo"
    meta = {"thread_id": thread_id, "request_id": uuid.uuid4().hex, "mode": mode}
    if is_small_talk(req.message):
        meta["small_talk"] = True
    yield sse("meta", meta)
    sources: list[str] = []
    info: dict = {}
    try:
        async with asyncio.timeout(TURN_TIMEOUT_S):
            if mode == "agent":
                limiter = await get_limiter() if ip not in LOCAL_IPS else NoLimits()
                if verdict := await limiter.check(ip, thread_id):
                    yield sse("error", {"code": verdict, "message": LIMIT_MESSAGES[verdict]})
                    return
                # A visitor who leaves, or a timeout, cancels this task before the cost is known:
                # that isn't an Exception, so what check() set aside for the turn stays spent.
                try:
                    async for ev in agent_events(await get_graph(), req, thread_id, sources, info):
                        yield ev
                except Exception:
                    await limiter.settle(ip, info.get("usd", 0.0))
                    raise
                await limiter.settle(ip, info.get("usd", 0.0))
            else:
                async for ev in echo_events(req):
                    yield ev
    except TimeoutError:
        yield sse("error", {"code": "timeout", "message": "The assistant took too long to answer."})
        return
    except Exception as e:  # never leak internals to the browser
        from langchain_core.exceptions import ModelAPIError, ModelRateLimitError

        if isinstance(e, (ModelRateLimitError, ModelAPIError)):  # both models over quota or overloaded
            log.warning("all models unavailable: %s", type(e).__name__)
            yield sse("error", {"code": "busy", "message": "The assistant is busy right now."})
            return
        log.exception("agent turn failed")
        yield sse("error", {"code": "internal", "message": "Something went wrong."})
        return
    if "usd" in info:
        info["usd"] = round(info["usd"], 6)
    yield sse("done", {"ms": round((time.perf_counter() - started) * 1000), "sources": sources, **info})
    if mode == "agent":
        from sherif_agent import tracing

        await tracing.flush()


@app.post("/api/agent")
async def chat(req: ChatRequest, request: Request) -> StreamingResponse:
    from sherif_agent.limits import client_ip

    return StreamingResponse(
        stream_reply(req, client_ip(request.headers, request.client.host if request.client else "")),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@app.post("/api/agent/transcribe")
async def transcribe(request: Request) -> JSONResponse:
    from sherif_agent import voice
    from sherif_agent.limits import client_ip

    def error(status: int, code: str) -> JSONResponse:
        return JSONResponse({"code": code}, status_code=status)

    mime = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if mime not in voice.FORMATS:
        return error(415, "bad_audio")
    audio = bytearray()
    async for piece in request.stream():  # stop reading as soon as it is too long
        audio += piece
        if len(audio) > voice.MAX_BYTES:
            return error(413, "bad_audio")
    if not audio:
        return error(400, "bad_audio")
    if not agent_ready():
        return error(503, "internal")

    ip = client_ip(request.headers, request.client.host if request.client else "")
    limiter = await get_limiter() if ip not in LOCAL_IPS else NoLimits()
    if verdict := await limiter.check_voice(ip):
        return error(429, verdict)
    try:
        heard = await voice.transcribe(bytes(audio), mime)
    except voice.Unavailable:
        await limiter.settle(ip, 0.0)
        return error(503, "internal")
    await limiter.settle(ip, heard.usd)
    text = sanitize(heard.text)[:MAX_MESSAGE]
    return JSONResponse({"text": text}) if text else error(422, "no_speech")


@app.get("/api/agent/health")
async def health() -> dict:
    return {"ok": True, "version": VERSION, "mode": "agent" if agent_ready() else "echo"}
