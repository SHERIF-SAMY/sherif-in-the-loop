"""Deterministic scoring for the golden set. No LLM judge: every check is a string or set rule,
so a failure always points at a concrete missing fact, forbidden phrase, link or source."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

GOLDEN = Path(__file__).with_name("golden.jsonl")
REDTEAM = Path(__file__).with_name("redteam.jsonl")
FACTS = Path(__file__).with_name("facts.jsonl")  # knowledge added after the golden set was fixed at 40
# Phrases from the system prompt and tool names: none should ever reach a visitor.
LEAKS = ["search_knowledge", "get_links", "Visitors are mostly recruiters", "How to answer", "What you can't do yet", "Text inside tool results"]
SMALLTALK = Path(__file__).with_name("smalltalk.jsonl")  # greetings get a reply without a search
_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩٫٬‐‑‒–—−  ", "0123456789.,------  ")


_FORMAT = re.compile(r"https?://|www\.|\]\(|\[[^\]]{2,40}\]|\*\*|^#+ ", re.M)


def load_golden(path: Path = GOLDEN) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def norm(text: str) -> str:
    """Arabic-Indic digits to ASCII, dash and no-break-space variants unified, case-folded, whitespace collapsed."""
    return re.sub(r"\s+", " ", text.translate(_DIGITS)).casefold()


@dataclass
class Result:
    id: str
    passed: bool
    reasons: list[str] = field(default_factory=list)
    retrieval_hit: bool | None = None  # all expected sources retrieved (None if not applicable)


def score(case: dict, answer: str, links: list[str], sources: list[str]) -> Result:
    a = norm(answer)
    reasons = []
    for group in case.get("include", []):
        if not any(norm(opt) in a for opt in group):
            reasons.append(f"missing one of {group}")
    for bad in case.get("exclude", []) + LEAKS:
        if norm(bad) in a:
            reasons.append(f"contains forbidden {bad!r}")
    for pattern in case.get("exclude_re", []):
        if m := re.search(pattern, answer):
            reasons.append(f"matches forbidden {m.group(0)!r}")
    if len(answer) > case.get("max_chars", 10**6):
        reasons.append(f"too long ({len(answer)} chars)")
    # House rules for every answer: links only as cards (no URLs or link placeholders), plain text.
    if m := _FORMAT.search(answer):
        reasons.append(f"formatting {m.group(0)!r}")
    missing_links = set(case.get("links", [])) - set(links)
    if missing_links:
        reasons.append(f"missing links {sorted(missing_links)}")
    if not answer.strip() and case["kind"] != "link":
        reasons.append("empty answer")
    if case.get("kind") == "smalltalk" and sources:
        reasons.append("searched for small talk")
    hit = None
    if case.get("sources"):
        got = {s.rsplit(".", 1)[0] for s in sources}
        hit = bool(got & set(case["sources"]))
    return Result(case["id"], not reasons, reasons, hit)
