"""Neon Postgres store: pgvector for semantic search, full-text for exact names and numbers.

The corpus is ~25 chunks, so both searches are exact scans; an HNSW index would only
add build time. Revisit when the corpus passes a few thousand chunks.

Rows are kept per knowledge version. Production and every preview share one database, so
indexing a branch must not change what the live site answers before that branch is merged.
"""

from __future__ import annotations

import logging
import os
from collections.abc import Sequence

from pgvector.psycopg import register_vector_async
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from . import kb
from .kb import Chunk, Lang

EMBED_DIM = 768

log = logging.getLogger("agent.store")

SCHEMA = f"""
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS kb_passages (
  version     text NOT NULL,
  id          text NOT NULL,
  source_id   text NOT NULL,
  lang        text NOT NULL CHECK (lang IN ('en', 'ar')),
  title       text NOT NULL,
  text        text NOT NULL,
  url         text NOT NULL,
  hash        text NOT NULL,
  search_text text NOT NULL,
  tsv         tsvector GENERATED ALWAYS AS (to_tsvector('simple', search_text)) STORED,
  embedding   vector({EMBED_DIM}) NOT NULL,
  indexed_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (version, id)
);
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
    def __init__(self, p: AsyncConnectionPool, version: str | None = None):
        self.p = p
        self.version = version or kb.version()
        self._checked = False

    async def _version(self) -> str:
        """This deployment's index, or the newest one if someone forgot to run ingest.py:
        slightly old facts beat an assistant that knows nothing."""
        if not self._checked:
            sql = "SELECT version FROM kb_passages ORDER BY (version = %s) DESC, indexed_at DESC LIMIT 1"
            async with self.p.connection() as c:
                row = await (await c.execute(sql, [self.version])).fetchone()
            if row and row["version"] != self.version:
                log.warning("knowledge %s is not indexed, using %s: run ingest.py", self.version, row["version"])
                self.version = row["version"]
            self._checked = True
        return self.version

    async def vector_ranking(self, embedding: Sequence[float], lang: Lang | None, limit: int) -> list[str]:
        sql = "SELECT id FROM kb_passages WHERE version = %(v)s AND (%(lang)s::text IS NULL OR lang = %(lang)s) ORDER BY embedding <=> %(e)s::vector LIMIT %(n)s"
        version = await self._version()
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, {"v": version, "lang": lang, "e": list(embedding), "n": limit})).fetchall()
        return [r["id"] for r in rows]

    async def keyword_ranking(self, query_terms: list[str], lang: Lang | None, limit: int) -> list[str]:
        sql = """
          SELECT id FROM kb_passages, to_tsquery('simple', %(q)s) q
          WHERE version = %(v)s AND tsv @@ q AND (%(lang)s::text IS NULL OR lang = %(lang)s)
          ORDER BY ts_rank_cd(tsv, q) DESC LIMIT %(n)s"""
        version = await self._version()
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, {"v": version, "q": tsquery(query_terms), "lang": lang, "n": limit})).fetchall()
        return [r["id"] for r in rows]

    async def fetch(self, chunk_ids: list[str]) -> dict[str, Chunk]:
        if not chunk_ids:
            return {}
        sql = "SELECT id, source_id, lang, title, text, url FROM kb_passages WHERE version = %s AND id = ANY(%s)"
        async with self.p.connection() as c:
            rows = await (await c.execute(sql, [await self._version(), chunk_ids])).fetchall()
        return {r["id"]: Chunk(r["id"], r["source_id"], r["lang"], r["title"], r["text"], r["url"]) for r in rows}

    # --- indexing ---------------------------------------------------------

    async def setup(self) -> None:
        async with self.p.connection() as c:
            await c.execute(SCHEMA)

    async def embeddings(self) -> dict[str, list[float]]:
        """Every embedding already paid for, in any version, by the hash of its text."""
        async with self.p.connection() as c:
            rows = await (await c.execute("SELECT DISTINCT ON (hash) hash, embedding FROM kb_passages")).fetchall()
        return {r["hash"]: r["embedding"].to_list() for r in rows}

    async def write(self, chunks: Sequence[Chunk], embeddings: Sequence[Sequence[float]]) -> None:
        """Store one complete version. Other versions stay: another deployment may be reading them."""
        sql = """
          INSERT INTO kb_passages (version, id, source_id, lang, title, text, url, hash, search_text, embedding)
          VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::vector)
          ON CONFLICT (version, id) DO UPDATE SET url = EXCLUDED.url, search_text = EXCLUDED.search_text,
            embedding = EXCLUDED.embedding, indexed_at = now()"""
        rows = [(self.version, x.id, x.source_id, x.lang, x.title, x.text, x.url, x.hash, x.search_text, list(e)) for x, e in zip(chunks, embeddings, strict=True)]
        async with self.p.connection() as c, c.transaction(), c.cursor() as cur:
            await cur.executemany(sql, rows)
