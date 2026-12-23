"""Per-visitor limits, so one person or bot can't use up the day's model quota.

Groq's free tier gives the whole site ~200k tokens a day per model. These limits keep any
single visitor to a small share of that:

  IP_PER_HOUR        messages per IP per hour
  IP_TOKENS_PER_DAY  model tokens per IP per day (counted after each turn)
  THREAD_TURNS       messages in one conversation
  VOICE_PER_HOUR     recordings turned into text per IP per hour

Counters live in Neon (no extra service). IPs are stored only as salted hashes.
"""

from __future__ import annotations

import hashlib
import os
import random
from collections import defaultdict
from datetime import UTC, datetime
from typing import Literal, Protocol

from psycopg_pool import AsyncConnectionPool

IP_PER_HOUR = 20
IP_TOKENS_PER_DAY = 20_000
THREAD_TURNS = 30
VOICE_PER_HOUR = 20

Verdict = Literal["rate_limited", "thread_full"] | None

SCHEMA = """
CREATE TABLE IF NOT EXISTS usage_counters (
  key        text NOT NULL,
  bucket     text NOT NULL,
  count      integer NOT NULL DEFAULT 0,
  tokens     integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, bucket)
);
"""


def ip_key(ip: str) -> str:
    """Salted hash of the visitor's IP. The salt defaults to one derived from the database
    URL, a secret every deployment already has, so a stored hash can't be reversed by
    hashing all IPv4 addresses."""
    salt = os.environ.get("RATE_LIMIT_SALT") or hashlib.sha256((os.environ.get("DATABASE_URL") or "").encode()).hexdigest()
    return "ip:" + hashlib.sha256(f"{salt}:{ip}".encode()).hexdigest()[:32]


def client_ip(headers, peer: str = "") -> str:
    """Vercel puts the visitor's address first in x-forwarded-for; without a proxy (local
    dev) the socket's peer address is the visitor."""
    fwd = headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or headers.get("x-real-ip", "") or peer or "unknown"


def _buckets(now: datetime) -> tuple[str, str]:
    return now.strftime("h%Y%m%d%H"), now.strftime("d%Y%m%d")


class Limiter(Protocol):
    async def check(self, ip: str, thread_id: str) -> Verdict: ...
    async def check_voice(self, ip: str) -> Verdict: ...
    async def add_tokens(self, ip: str, tokens: int) -> None: ...


def _verdict(hour_count: int, day_tokens: int, thread_count: int) -> Verdict:
    if hour_count > IP_PER_HOUR or day_tokens >= IP_TOKENS_PER_DAY:
        return "rate_limited"
    if thread_count > THREAD_TURNS:
        return "thread_full"
    return None


class PgLimiter:
    def __init__(self, p: AsyncConnectionPool):
        self.p = p
        self._ready = False

    async def _setup(self) -> None:
        if not self._ready:
            async with self.p.connection() as c:
                await c.execute(SCHEMA)
            self._ready = True

    async def check(self, ip: str, thread_id: str) -> Verdict:
        """Count this message, then judge. One round trip."""
        await self._setup()
        hour, day = _buckets(datetime.now(UTC))
        sql = """
          WITH bumped AS (
            INSERT INTO usage_counters (key, bucket, count) VALUES (%(ip)s, %(hour)s, 1), (%(thread)s, 'all', 1)
            ON CONFLICT (key, bucket) DO UPDATE SET count = usage_counters.count + 1, updated_at = now()
            RETURNING key, count)
          SELECT
            (SELECT count FROM bumped WHERE key = %(ip)s) AS hour_count,
            (SELECT count FROM bumped WHERE key = %(thread)s) AS thread_count,
            (SELECT coalesce(max(tokens), 0) FROM usage_counters WHERE key = %(ip)s AND bucket = %(day)s) AS day_tokens"""
        args = {"ip": ip_key(ip), "thread": f"thread:{thread_id}", "hour": hour, "day": day}
        async with self.p.connection() as c:
            row = await (await c.execute(sql, args)).fetchone()
            if random.random() < 0.01:  # old buckets aren't needed; prune now and then
                await c.execute("DELETE FROM usage_counters WHERE updated_at < now() - interval '3 days'")
        return _verdict(row["hour_count"], row["day_tokens"], row["thread_count"])

    async def check_voice(self, ip: str) -> Verdict:
        """Recordings have their own counter: each one is followed by an ordinary message."""
        await self._setup()
        sql = """
          INSERT INTO usage_counters (key, bucket, count) VALUES (%s, %s, 1)
          ON CONFLICT (key, bucket) DO UPDATE SET count = usage_counters.count + 1, updated_at = now()
          RETURNING count"""
        async with self.p.connection() as c:
            row = await (await c.execute(sql, [ip_key(ip), "v" + _buckets(datetime.now(UTC))[0]])).fetchone()
        return "rate_limited" if row["count"] > VOICE_PER_HOUR else None

    async def add_tokens(self, ip: str, tokens: int) -> None:
        if tokens <= 0:
            return
        _, day = _buckets(datetime.now(UTC))
        sql = """
          INSERT INTO usage_counters (key, bucket, tokens) VALUES (%s, %s, %s)
          ON CONFLICT (key, bucket) DO UPDATE SET tokens = usage_counters.tokens + EXCLUDED.tokens, updated_at = now()"""
        async with self.p.connection() as c:
            await c.execute(sql, [ip_key(ip), day, tokens])


class MemoryLimiter:
    """Same rules in memory, for tests."""

    def __init__(self) -> None:
        self.counts: dict[tuple[str, str], int] = defaultdict(int)
        self.tokens: dict[tuple[str, str], int] = defaultdict(int)

    async def check(self, ip: str, thread_id: str) -> Verdict:
        hour, day = _buckets(datetime.now(UTC))
        self.counts[(ip, hour)] += 1
        self.counts[(thread_id, "all")] += 1
        return _verdict(self.counts[(ip, hour)], self.tokens[(ip, day)], self.counts[(thread_id, "all")])

    async def check_voice(self, ip: str) -> Verdict:
        key = (ip, "v" + _buckets(datetime.now(UTC))[0])
        self.counts[key] += 1
        return "rate_limited" if self.counts[key] > VOICE_PER_HOUR else None

    async def add_tokens(self, ip: str, tokens: int) -> None:
        self.tokens[(ip, _buckets(datetime.now(UTC))[1])] += tokens
