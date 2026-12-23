"""Which retrieved document an answer actually came from, for the source card under it.

The search returns several documents per question and the model doesn't say which one it
used. The words and numbers do: the source is the document that shares the most of the
answer's distinctive terms. If none covers enough of it (a refusal, "I don't have that
information"), there is no card, because a wrong source is worse than none.
"""

from __future__ import annotations

import math

from .clean import PUBLIC_EMAIL, numbers
from .kb import terms

# Of the answer's term weight. On saved eval answers, the right document scored 0.24 or more
# for all 32 facts, and no document passed 0.20 on a refusal.
MIN_SHARE = 0.22
MIN_TERMS = 3  # fewer shared words can be chance, unless one of them is a figure
_COMMON = {"sherif", "شريف", "sherif.ai.nlp", "gmail.com", "email", "ايميل"}


def _terms(text: str) -> set[str]:
    return (set(terms(text)) | numbers(text)) - _COMMON


def best_source(answer: str, passages: list[dict]) -> str | None:
    """`passages` are search results: {"source_id", "title", "text"}. Returns a document id
    without its language suffix, like "project-renthub"."""
    said = _terms(answer.replace(PUBLIC_EMAIL, " "))
    docs: dict[str, set[str]] = {}
    for p in passages:
        docs.setdefault(p["source_id"].rsplit(".", 1)[0], set()).update(_terms(f"{p['title']}\n{p['text']}"))
    if not said or not docs:
        return None
    # A term found in every result says little about which one was used.
    weight = {t: math.log(1 + len(docs) / (1 + sum(t in d for d in docs.values()))) for t in said}
    total = sum(weight.values())
    share = {doc: sum(weight[t] for t in said & d) / total for doc, d in docs.items()}
    top = max(share, key=share.__getitem__)
    shared = said & docs[top]
    enough = len(shared) >= MIN_TERMS or any(len(n) > 1 for n in numbers(answer) & shared)
    return top if enough and share[top] >= MIN_SHARE else None
