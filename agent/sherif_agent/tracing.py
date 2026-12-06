"""Langfuse tracing: every turn's search, model calls, tokens, cost and latency.

Off unless LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are set, so the agent runs the same
without it. Visitors' contact details are masked before anything leaves the server: any
email except Sherif's public one, and anything shaped like a phone number.
"""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

from .clean import _EMAIL, _PHONE, PUBLIC_EMAIL

log = logging.getLogger("agent.tracing")

_client = None


def _setting(name: str) -> str:
    """An env value without surrounding quotes or spaces: a value pasted from a .env file
    into a dashboard keeps its quotes ('"https://..."'), which breaks the URL."""
    return os.environ.get(name, "").strip().strip("\"'").strip()


def enabled() -> bool:
    return bool(_setting("LANGFUSE_PUBLIC_KEY") and _setting("LANGFUSE_SECRET_KEY"))


def mask_text(text: str) -> str:
    text = _EMAIL.sub(lambda m: m.group(0) if m.group(0).lower() == PUBLIC_EMAIL else "[email]", text)
    return _PHONE.sub("[phone]", text)


def mask(*, data: Any, **_: Any) -> Any:
    """Applied by the Langfuse client to every input, output and metadata value."""
    if isinstance(data, str):
        return mask_text(data)
    if isinstance(data, dict):
        return {k: mask(data=v) for k, v in data.items()}
    if isinstance(data, (list, tuple)):
        return [mask(data=v) for v in data]
    return data


def callbacks() -> list:
    """LangChain callbacks for one turn: a Langfuse handler, or nothing when tracing is off."""
    global _client
    if not enabled():
        return []
    try:
        from langfuse import Langfuse
        from langfuse.langchain import CallbackHandler

        if _client is None:
            _client = Langfuse(
                public_key=_setting("LANGFUSE_PUBLIC_KEY"),
                secret_key=_setting("LANGFUSE_SECRET_KEY"),
                base_url=_setting("LANGFUSE_BASE_URL") or None,  # None: the EU default, cloud.langfuse.com
                mask=mask,
                environment=os.environ.get("VERCEL_ENV", "local"),
            )
        return [CallbackHandler(public_key=_setting("LANGFUSE_PUBLIC_KEY"))]
    except Exception:  # tracing must never break an answer
        log.warning("langfuse unavailable", exc_info=True)
        return []


def metadata(thread_id: str, lang: str) -> dict:
    """Groups a conversation's turns into one Langfuse session."""
    return {"langfuse_session_id": thread_id, "langfuse_tags": ["agent", lang]}


async def flush() -> None:
    """Serverless instances can freeze after the response, so send traces before returning."""
    if _client is not None:
        try:
            await asyncio.to_thread(_client.flush)
        except Exception:
            log.warning("langfuse flush failed", exc_info=True)
