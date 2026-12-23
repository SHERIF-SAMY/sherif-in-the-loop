"""What a turn costs, in US dollars, worked out from the token counts Gemini reports.

The key is a paid one, so limits.py counts money rather than tokens or messages.
"""

from __future__ import annotations

# USD per million tokens: text in, audio in, out (thinking included).
# From https://ai.google.dev/gemini-api/docs/pricing on 2026-12-23. Update these with MODEL.
PRICES = {
    "gemini-3.5-flash-lite": (0.30, 0.30, 2.50),
    "gemini-3.1-flash-lite": (0.25, 0.50, 1.50),
}
UNKNOWN = (4.00, 4.00, 20.00)  # the dearest Gemini model: a model missing above is never undercounted

SEARCH_USD = 0.00005  # embedding one question (at most 500 characters)


def usd(model: str | None, tokens_in: int, tokens_out: int, audio: bool = False) -> float:
    text, sound, out = PRICES.get((model or "").rsplit("/", 1)[-1], UNKNOWN)
    return (tokens_in * (sound if audio else text) + tokens_out * out) / 1_000_000


def of_response(model: str, response, audio: bool = False) -> float:
    """Cost of a google-genai response. Thinking is billed as output but reported apart."""
    u = response.usage_metadata
    if u is None:
        return 0.0
    return usd(model, u.prompt_token_count or 0, (u.candidates_token_count or 0) + (u.thoughts_token_count or 0), audio)
