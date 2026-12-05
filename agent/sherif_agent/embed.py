"""Gemini embeddings (gemini-embedding-001): multilingual, with separate task types for documents and queries."""

from __future__ import annotations

from collections.abc import Sequence

from google import genai
from google.genai import types

from .kb import Chunk
from .store import EMBED_DIM

MODEL = "gemini-embedding-001"
BATCH = 50


class GeminiEmbedder:
    def __init__(self, client: genai.Client | None = None):
        self.client = client or genai.Client()  # reads GEMINI_API_KEY

    async def _embed(self, texts: list[str], task: str) -> list[list[float]]:
        out: list[list[float]] = []
        for i in range(0, len(texts), BATCH):
            res = await self.client.aio.models.embed_content(
                model=MODEL,
                contents=texts[i : i + BATCH],
                config=types.EmbedContentConfig(task_type=task, output_dimensionality=EMBED_DIM),
            )
            out.extend(e.values for e in res.embeddings)
        return out

    async def embed_query(self, text: str) -> list[float]:
        return (await self._embed([text], "RETRIEVAL_QUERY"))[0]

    async def embed_documents(self, chunks: Sequence[Chunk]) -> list[list[float]]:
        return await self._embed([f"{c.title}\n{c.text}" for c in chunks], "RETRIEVAL_DOCUMENT")
