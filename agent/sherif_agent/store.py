"""Neon Postgres store: pgvector for semantic search, full-text for exact names and numbers.

The corpus is ~25 chunks, so both searches are exact scans; an HNSW index would only
add build time. Revisit when the corpus passes a few thousand chunks.
"""

from __future__ import annotations

import os
from collections.abc import Sequence

from pgvector.psycopg import register_vector_async
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from .kb import Chunk, Lang

EMBED_DIM = 768

SCHEMA = f"""
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS kb_chunks (
  id          text PRIMARY KEY,
  source_id   text NOT NULL,
  lang        text NOT NULL CHECK (lang IN ('en', 'ar')),
  title       text NOT NULL,
  text        text NOT NULL,
  url         text NOT NULL,
  hash        text NOT NULL,
  search_text text NOT NULL,
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('simple', search_text)) STORED,
  embedding   vector({EMBED_DIM}) NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kb_chunks_tsv_idx ON kb_chunks USING gin (tsv);
"""

_pool: AsyncConnectionPool | None = None


def database_url() -> str | None:
    """Prefer Neon's direct connection; the Vercel Neon integration sets both."""
    return os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL")


async def _configure(conn: AsyncConnection) -> None:
    try:
        await register_vector_async(conn)
    except Exception:  # fresh database: the pgvector extension isn't created yet
        await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        await register_vector_async(conn)


async def pool() -> AsyncConnectionPool:
    """One small pool per function instance, reused across requests (Fluid compute keeps instances warm)."""
    global _pool
    if _pool is None:
        _pool = AsyncConnectionPool(
            database_url(),
            min_size=0,
            max_size=4,
            open=False,
            configure=_configure,
            # dict_row + autocommit are what the LangGraph Postgres checkpointer expects;
            # prepare_threshold=None keeps it safe behind Neon's pooled (PgBouncer) endpoint.
            kwargs={"autocommit": True, "prepare_threshold": None, "row_factory": dict_row},
        )
        await _pool.open()
    return _pool


def tsquery(terms: list[str]) -> str:
    """OR of prefix matches, each lexeme quoted so punctuation (c++, 18.3, gpt-oss) can't break the syntax."""
    return " | ".join("'" + t.replace("'", "''").replace("\\", "") + "':*" for t in terms)


class PgStore:
    def __init__(self, p: AsyncConnectionPool):
        self.p = p

    async def vector_ranking(self, embedding: Sequence[float], lang: Lang | None, limit: int) -> list[str]:
        sql = "SELECT id FROM kb_chunks WHERE (%(lang)s::text IS NULL OR lang = %(lang)s) ORDER BY embedding <=> %(e)s::vector LIMIT %(n)s"
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, {"lang": lang, "e": list(embedding), "n": limit})).fetchall()
        return [r["id"] for r in rows]

    async def keyword_ranking(self, query_terms: list[str], lang: Lang | None, limit: int) -> list[str]:
        sql = """
          SELECT id FROM kb_chunks, to_tsquery('simple', %(q)s) q
          WHERE tsv @@ q AND (%(lang)s::text IS NULL OR lang = %(lang)s)
          ORDER BY ts_rank_cd(tsv, q) DESC LIMIT %(n)s"""
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, {"q": tsquery(query_terms), "lang": lang, "n": limit})).fetchall()
        return [r["id"] for r in rows]

    async def fetch(self, chunk_ids: list[str]) -> dict[str, Chunk]:
        if not chunk_ids:
            return {}
        sql = "SELECT id, source_id, lang, title, text, url FROM kb_chunks WHERE id = ANY(%s)"
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, [chunk_ids])).fetchall()
        return {r["id"]: Chunk(r["id"], r["source_id"], r["lang"], r["title"], r["text"], r["url"]) for r in rows}

    # --- indexing ---------------------------------------------------------

    async def setup(self) -> None:
        async with self.p.connection() as c:
            await c.execute(SCHEMA)

    async def hashes(self) -> dict[str, str]:
        async with self.p.connection() as c:
            rows = await (await c.execute("SELECT id, hash FROM kb_chunks")).fetchall()
        return {r["id"]: r["hash"] for r in rows}

    async def upsert(self, chunks: Sequence[Chunk], embeddings: Sequence[Sequence[float]]) -> None:
        sql = """
          INSERT INTO kb_chunks (id, source_id, lang, title, text, url, hash, search_text, embedding)
          VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::vector)
          ON CONFLICT (id) DO UPDATE SET source_id = EXCLUDED.source_id, lang = EXCLUDED.lang,
            title = EXCLUDED.title, text = EXCLUDED.text, url = EXCLUDED.url, hash = EXCLUDED.hash,
            search_text = EXCLUDED.search_text, embedding = EXCLUDED.embedding, updated_at = now()"""
        async with self.p.connection() as c, c.cursor() as cur:
            await cur.executemany(
                sql,
                [(x.id, x.source_id, x.lang, x.title, x.text, x.url, x.hash, x.search_text, list(e)) for x, e in zip(chunks, embeddings)],
            )

    async def delete_except(self, keep_ids: list[str]) -> int:
        async with self.p.connection() as c:
            cur = await c.execute("DELETE FROM kb_chunks WHERE NOT (id = ANY(%s))", [keep_ids])
        return cur.rowcount
