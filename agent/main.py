"""Sherif's assistant: HTTP surface.

Phase A0: the transport only. POST /api/agent streams Server-Sent Events back
to the chat widget. The reply is a connection-test echo; the LangGraph agent
replaces `echo_reply` in phase A1 without changing the event contract below.

Event contract (one JSON object per `data:` line):
  meta  {"thread_id", "request_id"}   first event, always
  token {"t"}                         a piece of the answer text
  done  {"ms"}                        last event on success
  error {"code", "message"}           last event on failure
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from collections.abc import AsyncIterator
from typing import Literal

from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

VERSION = "0.1.0-a0"
PUBLIC_EMAIL = "sherif.ai.nlp@gmail.com"
TOKEN_DELAY_S = 0.02

app = FastAPI(title="sherif-in-the-loop agent", version=VERSION, docs_url=None, redoc_url=None)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    thread_id: uuid.UUID | None = None
    lang: Literal["en", "ar"] = "en"


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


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


async def stream_reply(req: ChatRequest) -> AsyncIterator[str]:
    started = time.perf_counter()
    thread_id = str(req.thread_id or uuid.uuid4())
    yield sse("meta", {"thread_id": thread_id, "request_id": uuid.uuid4().hex})
    try:
        for piece in chunks(echo_reply(req.message, req.lang)):
            yield sse("token", {"t": piece})
            await asyncio.sleep(TOKEN_DELAY_S)
    except Exception:  # never leak internals to the browser
        yield sse("error", {"code": "internal", "message": "Something went wrong."})
        return
    yield sse("done", {"ms": round((time.perf_counter() - started) * 1000)})


@app.post("/api/agent")
async def chat(req: ChatRequest) -> StreamingResponse:
    return StreamingResponse(
        stream_reply(req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@app.get("/api/agent/health")
async def health() -> dict:
    return {"ok": True, "version": VERSION}
