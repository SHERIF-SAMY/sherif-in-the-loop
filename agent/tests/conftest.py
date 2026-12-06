import pytest

import main
from sherif_agent.limits import MemoryLimiter


@pytest.fixture(autouse=True)
def memory_limiter(monkeypatch):
    """Agent-mode tests count against an in-memory limiter, never the database."""
    limiter = MemoryLimiter()

    async def get():
        return limiter

    monkeypatch.setattr(main, "get_limiter", get)
    return limiter
