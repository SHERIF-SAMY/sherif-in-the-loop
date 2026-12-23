"""Knowledge base: load the exported site content, chunk it, and normalize text for search."""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal

Lang = Literal["en", "ar"]
KNOWLEDGE_FILE = Path(__file__).resolve().parent.parent / "knowledge" / "site.json"
MAX_CHARS = 1600  # ~400 tokens of English; the corpus docs are mostly shorter


@dataclass(frozen=True)
class Chunk:
    id: str  # "<doc id>#<n>", stable across runs
    source_id: str  # doc id, e.g. "project-renthub.en"; what answers cite
    lang: Lang
    title: str
    text: str
    url: str

    @property
    def hash(self) -> str:
        return hashlib.sha256(f"{self.title}\n{self.text}".encode()).hexdigest()

    @property
    def search_text(self) -> str:
        return normalize(f"{self.title}\n{self.text}")


@lru_cache(maxsize=1)
def load(path: Path = KNOWLEDGE_FILE) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def version(data: dict | None = None) -> str:
    """Identifies this exact knowledge text, so a deployment reads the index built from it."""
    docs = json.dumps((data or load())["docs"], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(docs.encode()).hexdigest()[:12]


def split(text: str, max_chars: int = MAX_CHARS) -> list[str]:
    """Split on line boundaries so no piece exceeds max_chars (a single long line is cut hard)."""
    pieces: list[str] = []
    cur = ""
    for line in text.splitlines():
        while len(line) > max_chars:
            if cur:
                pieces.append(cur)
                cur = ""
            pieces.append(line[:max_chars])
            line = line[max_chars:]
        if cur and len(cur) + 1 + len(line) > max_chars:
            pieces.append(cur)
            cur = line
        else:
            cur = f"{cur}\n{line}" if cur else line
    if cur:
        pieces.append(cur)
    return pieces


def chunks(data: dict | None = None) -> list[Chunk]:
    data = data or load()
    out: list[Chunk] = []
    for doc in data["docs"]:
        for n, piece in enumerate(split(doc["text"])):
            out.append(Chunk(f"{doc['id']}#{n}", doc["id"], doc["lang"], doc["title"], piece, doc["url"]))
    return out


# --- text normalization (shared by indexing and queries) -------------------

_AR_DIACRITICS = re.compile("[ً-ْٰـ]")  # harakat, dagger alef, tatweel
_AR_MAP = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
_WORD = re.compile(r"[\w.+#-]+", re.UNICODE)
_STOP = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "was", "did", "does", "do",
    "he", "his", "him", "what", "which", "who", "how", "has", "have", "about", "me", "tell", "any", "it", "at",
    "في", "من", "علي", "عن", "مع", "هو", "هي", "ايه", "اي", "ازاي", "هل", "اللي", "ده", "دي", "كان", "عمل", "قبل",
    # He is in every document, so his name ranks nothing. "كام" (how many) would match "كاميرا" and "كامل".
    "sherif", "شريف", "كام", "many", "much",
    # A greeting in front of a question
    "hi", "hello", "hey", "there", "thanks", "سلام", "عليكم", "اهلا", "ازيك", "ممكن", "لو", "سمحت",
}


def normalize(text: str) -> str:
    text = _AR_DIACRITICS.sub("", text.lower())
    return text.translate(_AR_MAP)


def _strip_al(w: str) -> str:
    # Arabic definite article and attached prepositions: "بالـ", "وال", "لل", "ال"
    for p in ("وبال", "بال", "كال", "فال", "وال", "لل", "ال"):
        if w.startswith(p) and len(w) - len(p) >= 2:
            return w[len(p):]
    return w


def terms(query: str) -> list[str]:
    """Search terms for full-text: normalized, stop words and the Arabic article removed, de-duplicated."""
    seen: dict[str, None] = {}
    for raw in _WORD.findall(normalize(query)):
        w = _strip_al(raw.strip(".-"))
        if len(w) > 1 and w not in _STOP:
            seen.setdefault(w, None)
    return list(seen)
