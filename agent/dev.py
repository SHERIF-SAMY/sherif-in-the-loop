"""Local dev server. On Windows, psycopg's async driver needs the selector event loop,
which uvicorn's CLI doesn't use, so we start uvicorn from our own loop."""

import asyncio
import os
import sys

import uvicorn

from sherif_agent.env import load_local_env

load_local_env()

if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    config = uvicorn.Config("main:app", host="127.0.0.1", port=int(os.environ.get("PORT", 8000)), log_level="info")
    asyncio.run(uvicorn.Server(config).serve())
