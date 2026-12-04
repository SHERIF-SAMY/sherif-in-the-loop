"""Hybrid retrieval: vector search + keyword search, fused with Reciprocal Rank Fusion.

Two stores implement the same interface:
- PgStore (store.py): Neon Postgres, pgvector + full-text. Used in production.
- MemoryStore (here): the same logic in Python, for tests and offline evals.
"""

from __future__ import annotations

import asyncio
import logging
import math
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol

from .kb import Chunk, Lang, terms

RRF_K = 60  # standard constant from Cormack et al. (2009)
CANDIDATES = 20  # per retriever, before fusion

log = logging.getLogger("agent.retrieval")


@dataclass(frozen=True)
class Hit:
    chunk_id: str
    source_id: str
    title: str
    text: str
    url: str
    score: float


def rrf(rankings: Sequence[Sequence[str]], k: int = RRF_K) -> dict[str, float]:
    """Fuse ranked id lists. Each list contributes 1/(k + rank), rank starting at 1."""
    scores: dict[str, float] = {}
    for ranking in rankings:
        for rank, cid in enumerate(ranking, start=1):
            scores[cid] = scores.get(cid, 0.0) + 1.0 / (k + rank)
    return scores


class Store(Protocol):
    async def vector_ranking(self, embedding: Sequence[float], lang: Lang | None, limit: int) -> list[str]: ...
    async def keyword_ranking(self, query_terms: list[str], lang: Lang | None, limit: int) -> list[str]: ...
    async def fetch(self, chunk_ids: list[str]) -> dict[str, Chunk]: ...


class Embedder(Protocol):
    async def embed_query(self, text: str) -> list[float]: ...
    async def embed_documents(self, chunks: Sequence[Chunk]) -> list[list[float]]: ...


async def hybrid_search(store: Store, embedder: Embedder, query: str, lang: Lang | None, k: int = 5) -> list[Hit]:
    """Search both languages' docs (facts are the same in each), preferring the visitor's language on ties."""
    async def by_meaning() -> list[str]:
        try:
            return await store.vector_ranking(await embedder.embed_query(query), None, CANDIDATES)
        except Exception:  # embedding API down or rate-limited: keyword search still answers
            log.warning("vector search failed, using keywords only", exc_info=True)
            return []

    async def by_words() -> list[str]:
        t = terms(query)
        return await store.keyword_ranking(t, None, CANDIDATES) if t else []

    v_rank, k_rank = await asyncio.gather(by_meaning(), by_words())
    fused = rrf([v_rank, k_rank])
    found = await store.fetch(list(fused))
    # One hit per fact: the EN and AR versions of a doc count once, scored by the better
    # of the two, and shown in the visitor's language when that version was found.
    groups: dict[str, list[tuple[float, Chunk]]] = {}
    for cid, score in fused.items():
        c = found.get(cid)
        if c is not None:
            groups.setdefault(c.source_id.rsplit(".", 1)[0], []).append((score, c))
    hits = []
    for versions in groups.values():
        top = max(s for s, _ in versions)
        preferred = [v for v in versions if v[1].lang == lang] or versions
        _, c = max(preferred, key=lambda v: v[0])
        hits.append(Hit(c.id, c.source_id, c.title, c.text, c.url, top))
    return sorted(hits, key=lambda h: h.score, reverse=True)[:k]


# --- in-memory store -------------------------------------------------------

def cosine(a: Sequence[float], b: Sequence[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


class MemoryStore:
    def __init__(self, chunks: Sequence[Chunk], embeddings: Sequence[Sequence[float]]):
        self.chunks = {c.id: c for c in chunks}
        self.vectors = {c.id: list(e) for c, e in zip(chunks, embeddings)}

    def _pool(self, lang: Lang | None) -> list[Chunk]:
        return [c for c in self.chunks.values() if lang is None or c.lang == lang]

    async def vector_ranking(self, embedding, lang, limit):
        scored = sorted(self._pool(lang), key=lambda c: cosine(embedding, self.vectors[c.id]), reverse=True)
        return [c.id for c in scored[:limit]]

    async def keyword_ranking(self, query_terms, lang, limit):
        def score(c: Chunk) -> int:
            words = set(c.search_text.split())
            return sum(1 for t in query_terms if t in words or any(w.startswith(t) for w in words))

        scored = [(score(c), c.id) for c in self._pool(lang)]
        return [cid for s, cid in sorted(scored, key=lambda x: x[0], reverse=True) if s > 0][:limit]

    async def fetch(self, chunk_ids):
        return {cid: self.chunks[cid] for cid in chunk_ids if cid in self.chunks}
