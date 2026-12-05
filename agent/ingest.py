"""Index agent/knowledge/site.json into Neon. Only new or changed chunks are embedded.

Usage (needs DATABASE_URL and GEMINI_API_KEY):
    python ingest.py
"""

from __future__ import annotations

import asyncio
import sys

from sherif_agent import kb

from sherif_agent.env import load_local_env

load_local_env()
from sherif_agent.embed import GeminiEmbedder
from sherif_agent.store import PgStore, pool


async def main() -> int:
    p = await pool()
    store = PgStore(p)
    await store.setup()

    from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

    await AsyncPostgresSaver(p).setup()  # conversation state tables (idempotent)

    chunks = kb.chunks()
    existing = await store.hashes()
    changed = [c for c in chunks if existing.get(c.id) != c.hash]
    if changed:
        await store.upsert(changed, await GeminiEmbedder().embed_documents(changed))
    removed = await store.delete_except([c.id for c in chunks])
    print(f"chunks: {len(chunks)}, embedded: {len(changed)}, unchanged: {len(chunks) - len(changed)}, removed: {removed}")
    await p.close()
    return 0


if __name__ == "__main__":
    if sys.platform == "win32":  # psycopg async needs the selector loop on Windows
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    sys.exit(asyncio.run(main()))
