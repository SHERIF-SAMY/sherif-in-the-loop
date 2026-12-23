"""Index agent/knowledge/site.json into Neon, as its own version. Only new text is embedded.

The live site keeps reading its own version, so this is safe to run from a branch. Run it
before the branch is merged: the merged deployment looks for this exact version.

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
    known = await store.embeddings()
    new = [c for c in chunks if c.hash not in known]
    if new:
        known |= {c.hash: e for c, e in zip(new, await GeminiEmbedder().embed_documents(new), strict=True)}
    await store.write(chunks, [known[c.hash] for c in chunks])
    print(f"version {store.version}: {len(chunks)} passages, {len(new)} embedded, {len(chunks) - len(new)} reused")
    await p.close()
    return 0


if __name__ == "__main__":
    if sys.platform == "win32":  # psycopg async needs the selector loop on Windows
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    sys.exit(asyncio.run(main()))
