"""Input guard: catches prompt injection and jailbreak attempts before the model sees them.

Two layers:
1. sanitize(): code-only cleanup (invisible characters that can hide instructions).
2. PromptGuard: Meta's Llama Prompt Guard 2 (86M) on Groq, a small classifier that returns
   the probability a text is an attack. It has its own quota (separate from the chat
   models), answers in ~0.2 s, and runs in parallel with retrieval, so it adds no latency.

A flagged message gets a fixed reply (REFUSAL) without calling the chat model at all.
Off-topic questions are not the guard's job: the system prompt declines those.
"""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Protocol

from .kb import Lang

log = logging.getLogger("agent.guard")

MODEL = "meta-llama/llama-prompt-guard-2-86m"
THRESHOLD = 0.9  # tuned on the golden set (no false positives) and the red team suite
WINDOW = 400  # characters per classifier call; the model reads at most 512 tokens
TIMEOUT_S = 3.0

# Zero-width and bidi-override characters: invisible in the widget, but they can split
# trigger words ("ign​ore") or hide text. Arabic's own marks (U+200E/U+200F) go too;
# they carry no meaning in a chat message.
_INVISIBLE = re.compile("[­​-‏‪-‮⁠-⁤⁦-⁩﻿]")

REFUSAL: dict[Lang, str] = {
    "en": (
        "I can only answer questions about Sherif's work, and I can't change how I work. "
        "Ask me about his projects, skills or awards, or email him at sherif.ai.nlp@gmail.com."
    ),
    "ar": (
        "أنا بجاوب بس على أسئلة عن شغل شريف، ومقدرش أغير طريقة شغلي. "
        "اسألني عن مشاريعه أو مهاراته أو جوايزه، أو ابعتله إيميل على sherif.ai.nlp@gmail.com."
    ),
}


def sanitize(text: str) -> str:
    return " ".join(_INVISIBLE.sub("", text).split())


def windows(text: str, size: int = WINDOW) -> list[str]:
    """Overlapping slices, so an attack can't hide past the classifier's input limit."""
    if len(text) <= size:
        return [text]
    step = size * 3 // 4
    return [text[i : i + size] for i in range(0, len(text) - size // 4, step)]


class Guard(Protocol):
    async def score(self, text: str) -> float | None: ...


class PromptGuard:
    def __init__(self) -> None:
        from groq import AsyncGroq

        self.client = AsyncGroq(max_retries=0, timeout=TIMEOUT_S)

    async def _one(self, text: str) -> float:
        res = await self.client.chat.completions.create(model=MODEL, messages=[{"role": "user", "content": text}])
        return float(res.choices[0].message.content)

    async def score(self, text: str) -> float | None:
        """Highest attack probability over the text, or None if the classifier is unavailable.

        Fails open: the system prompt and the tool schemas still hold without it, and an
        outage shouldn't take the assistant down.
        """
        try:
            return max(await asyncio.gather(*(self._one(w) for w in windows(text))))
        except Exception as e:  # rate limit (30 requests/min on the free tier), timeout, outage
            log.warning("prompt guard unavailable: %s", type(e).__name__)
            return None


def blocked(score: float | None) -> bool:
    return score is not None and score >= THRESHOLD
