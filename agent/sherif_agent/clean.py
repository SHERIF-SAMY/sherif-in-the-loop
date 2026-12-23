"""Output filter for the streamed answer: the widget shows plain text, links only as cards,
and no contact details other than Sherif's public email.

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
# A tool call written out as text: "*(get_links: cv, email)*". Goes up to the closing bracket or the line's end.
_TOOL = re.compile(r"[*_`(\[]*\b(?:get_links|search_knowledge)\b(?:[^)\n]*\)[*_`]*|[^\n]*)")
_BOLD = re.compile(r"\*\*|__")
_HEADING = re.compile(r"(?m)^#{1,6}\s+")
_SPACES = re.compile(r"[ \t]{2,}")
PUBLIC_EMAIL = "sherif.ai.nlp@gmail.com"
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
# 10+ digits with optional single spaces or dashes: phone numbers, not years or prices
# ("2025, 2026" and "20,000 EGP" have commas and fewer digits).
_PHONE = re.compile(r"(?<![\w.,])\+?\d(?:[ -]?\d){9,}(?![\w,]|[.]\d)")  # a period ending the sentence is fine
_DIGIT_TAIL = re.compile(r"\+?\d[\d -]*$")
_NUMBER = re.compile(r"\d+(?:[.,٫٬]\d+)*")
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def numbers(text: str) -> set[str]:
    """Numbers as digit strings: Arabic-Indic digits to ASCII, thousands separators dropped
    ("20,000", "20 000" and "٢٠٬٠٠٠" all become "20000"), decimals kept ("80.9")."""
    t = re.sub(r"(?<=\d)[,٬   ](?=\d{3}\b)", "", text.translate(_DIGITS))
    return {n.replace("٫", ".").replace(",", ".") for n in _NUMBER.findall(t)}


def ungrounded_numbers(answer: str, evidence: str) -> list[str]:
    """Numbers in the answer that appear in neither the search results nor the question.

    Single digits are skipped: the model counts ("3 projects") and paraphrases ("2 to 5").
    This flags likely fabrications for the trace and the evals; it doesn't block the
    answer, which has already been streamed by the time the turn ends.
    """
    known = numbers(evidence)
    return sorted(n for n in numbers(answer) if len(n.replace(".", "")) > 1 and n not in known)


def _email(m: re.Match[str]) -> str:
    """Only the public address may appear. The model sometimes drops a letter from it
    ("sherif.ai.nl@gmail.com"), so anything meant to be Sherif's becomes the real one."""
    return PUBLIC_EMAIL if m.group(0).lower().startswith("sherif") else ""


def clean(text: str) -> str:
    text = _MD_LINK.sub(r"\1", text)
    text = _BRACKETS.sub("", text)
    text = _TOOL.sub("", text)
    text = _URL.sub("", text)
    text = _EMAIL.sub(_email, text)
    text = _PHONE.sub("", text)
    text = _BOLD.sub("", text)
    text = _HEADING.sub("", text)
    return _SPACES.sub(" ", text)


class StreamCleaner:
    def __init__(self) -> None:
        self.buf = ""

    def feed(self, piece: str) -> str:
        self.buf += piece
        cut = self._safe_cut()
        # Hold back a trailing run of digits: it may be the start of a phone number that
        # arrives over several tokens ("+20 100 ...").
        if m := _DIGIT_TAIL.search(self.buf, 0, cut):
            cut = m.start()
        if (m := _TOOL.search(self.buf)) and "\n" not in self.buf[m.start() :]:  # wait for the end of the line
            cut = min(cut, m.start())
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
