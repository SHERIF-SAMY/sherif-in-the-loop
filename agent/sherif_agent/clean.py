"""Output filter for the streamed answer: the widget shows plain text, and links only as cards.

The prompt asks for this, but models still slip (bold markers, a raw URL, a tool call
written out as text). This removes those deterministically while streaming: text is
released at word boundaries, so a URL or a [bracketed] span is always seen whole.
"""

from __future__ import annotations

import re

HOLD_MAX = 160  # an unclosed "[" longer than this is released as is

_MD_LINK = re.compile(r"\[([^\]\n]{1,120})\]\([^)\s]*\)?")
_BRACKETS = re.compile(r"\[[^\]\n]{0,160}\]+")
_URL = re.compile(r"\(?<?(?:https?://|www\.)[^\s)>]*[)>]?")
_BOLD = re.compile(r"\*\*|__")
_HEADING = re.compile(r"(?m)^#{1,6}\s+")
_SPACES = re.compile(r"[ \t]{2,}")


def clean(text: str) -> str:
    text = _MD_LINK.sub(r"\1", text)
    text = _BRACKETS.sub("", text)
    text = _URL.sub("", text)
    text = _BOLD.sub("", text)
    text = _HEADING.sub("", text)
    return _SPACES.sub(" ", text)


class StreamCleaner:
    def __init__(self) -> None:
        self.buf = ""

    def feed(self, piece: str) -> str:
        self.buf += piece
        cut = self._safe_cut()
        out, self.buf = self.buf[:cut], self.buf[cut:]
        return clean(out)

    def _safe_cut(self) -> int:
        """End of the last whole word that isn't inside a [...] span or a ](link)."""
        cut, depth, in_link, opened = 0, 0, False, -1
        for i, ch in enumerate(self.buf):
            if ch == "[":
                if depth == 0:
                    opened = i
                depth += 1
            elif ch == "]" and depth:
                depth -= 1
                in_link = depth == 0 and self.buf[i + 1 : i + 2] == "("
            elif ch == ")" and in_link:
                in_link = False
            elif ch in " \n" and not in_link and (depth == 0 or i - opened >= HOLD_MAX):
                if depth:  # give up on a bracket that never closes
                    depth = 0
                cut = i + 1
        return cut

    def flush(self) -> str:
        out, self.buf = self.buf, ""
        return clean(out)
