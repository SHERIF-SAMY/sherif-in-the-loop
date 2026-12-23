"""Limits on messages and on money: the Gemini key is a paid one, so nobody may run it dry.

Per visitor (by IP):
  IP_PER_HOUR      messages an hour
  VOICE_PER_HOUR   recordings turned into text an hour
  IP_USD_PER_DAY   what one visitor can cost in a day
Per conversation:
  THREAD_TURNS     messages in one thread
For the whole site, however many visitors or IPs the traffic comes from:
  site_budget()    US dollars a day and a month (DAILY_BUDGET_USD, MONTHLY_BUDGET_USD)

A turn's cost is known only when it ends, so each one first sets aside RESERVE_USD and is
settled to the real cost afterwards. If the visitor leaves mid-answer the reserve stays, so
hanging up early can't make questions free. Only requests checked at the very same moment can
pass the budget together, a few cents at most; Google's own monthly spend cap sits behind this.

Counters live in Neon (no extra service). IPs are stored only as salted hashes. Production
and previews share the database, so they share the budget too.
"""

from __future__ import annotations

import hashlib
import ipaddress
import os
import random
from collections import defaultdict
from datetime import UTC, datetime
from typing import Literal, Protocol

from psycopg_pool import AsyncConnectionPool

IP_PER_HOUR = 20
VOICE_PER_HOUR = 20
THREAD_TURNS = 30
IP_USD_PER_DAY = 0.05
RESERVE_USD = 0.003

# rate_limited: this visitor asked too much. busy: the whole site is over its budget.
Verdict = Literal["rate_limited", "thread_full", "busy"] | None

SCHEMA = """
CREATE TABLE IF NOT EXISTS usage_counters (
  key        text NOT NULL,
  bucket     text NOT NULL,
  count      integer NOT NULL DEFAULT 0,
  tokens     integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, bucket)
);
CREATE TABLE IF NOT EXISTS spend (
  key        text NOT NULL,
  bucket     text NOT NULL,
  micros     bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, bucket)
);
"""


def _budget(name: str, default: float) -> float:
    """An unreadable value must not switch the budget off, so it falls back to the default."""
    try:
        value = float(os.environ.get(name, "").strip().strip("\"'") or default)
    except ValueError:
        return default
    return value if 0 <= value < float("inf") else default


def site_budget() -> tuple[float, float]:
    """US dollars the assistant may spend in a day and in a month."""
    return _budget("DAILY_BUDGET_USD", 0.50), _budget("MONTHLY_BUDGET_USD", 5.0)


def ip_key(ip: str) -> str:
    """Salted hash of the visitor's IP. The salt defaults to one derived from the database
    URL, a secret every deployment already has, so a stored hash can't be reversed by
    hashing all IPv4 addresses. An IPv6 visitor controls a whole /64 network, so all of its
    addresses count as one."""
    try:
        addr = ipaddress.ip_address(ip)
        if addr.version == 6:
            ip = str(addr.ipv4_mapped or ipaddress.ip_network(f"{ip}/64", strict=False))
    except ValueError:
        pass
    salt = os.environ.get("RATE_LIMIT_SALT") or hashlib.sha256((os.environ.get("DATABASE_URL") or "").encode()).hexdigest()
    return "ip:" + hashlib.sha256(f"{salt}:{ip}".encode()).hexdigest()[:32]


def client_ip(headers, peer: str = "") -> str:
    """Vercel puts the visitor's address first in x-forwarded-for; without a proxy (local
    dev) the socket's peer address is the visitor."""
    fwd = headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or headers.get("x-real-ip", "") or peer or "unknown"


def _buckets(now: datetime) -> tuple[str, str, str]:
    return now.strftime("h%Y%m%d%H"), now.strftime("d%Y%m%d"), now.strftime("m%Y%m")


class Limiter(Protocol):
    async def check(self, ip: str, thread_id: str) -> Verdict:
        """Count a message and say whether it may be answered. If so, RESERVE_USD is set aside."""

    async def check_voice(self, ip: str) -> Verdict:
        """The same for a recording. It has its own counter: an ordinary message follows it."""

    async def settle(self, ip: str, usd: float) -> None:
        """Replace the reserve of one allowed request with what it really cost."""


def _verdict(count: int, per_hour: int, thread_count: int, ip_day: float, site_day: float, site_month: float) -> Verdict:
    if count > per_hour or ip_day >= IP_USD_PER_DAY:
        return "rate_limited"
    if thread_count > THREAD_TURNS:
        return "thread_full"
    day, month = site_budget()
    if site_day >= day or site_month >= month:
        return "busy"
    return None


class PgLimiter:
    def __init__(self, p: AsyncConnectionPool):
        self.p = p
        self._ready = False

    async def check(self, ip: str, thread_id: str) -> Verdict:
        return await self._check(ip, "", IP_PER_HOUR, thread_id)

    async def check_voice(self, ip: str) -> Verdict:
        return await self._check(ip, "v", VOICE_PER_HOUR, None)

    async def _check(self, ip: str, kind: str, per_hour: int, thread_id: str | None) -> Verdict:
        if not self._ready:
            async with self.p.connection() as c:
                await c.execute(SCHEMA)
            self._ready = True
        hour, day, month = _buckets(datetime.now(UTC))
        thread = "" if thread_id is None else ", (%(thread)s, 'all', 1)"
        sql = f"""
          WITH bumped AS (
            INSERT INTO usage_counters (key, bucket, count) VALUES (%(ip)s, %(hour)s, 1){thread}
            ON CONFLICT (key, bucket) DO UPDATE SET count = usage_counters.count + 1, updated_at = now()
            RETURNING key, count)
          SELECT
            (SELECT count FROM bumped WHERE key = %(ip)s) AS n,
            coalesce((SELECT count FROM bumped WHERE key = %(thread)s), 0) AS turns,
            coalesce((SELECT micros FROM spend WHERE key = %(ip)s AND bucket = %(day)s), 0) AS ip_day,
            coalesce((SELECT micros FROM spend WHERE key = 'site' AND bucket = %(day)s), 0) AS site_day,
            coalesce((SELECT micros FROM spend WHERE key = 'site' AND bucket = %(month)s), 0) AS site_month"""
        args = {"ip": ip_key(ip), "thread": f"thread:{thread_id}", "hour": kind + hour, "day": day, "month": month}
        async with self.p.connection() as c:
            r = await (await c.execute(sql, args)).fetchone()
            if random.random() < 0.01:  # old buckets aren't needed; prune now and then
                await c.execute("DELETE FROM usage_counters WHERE updated_at < now() - interval '3 days'")
                await c.execute("DELETE FROM spend WHERE key <> 'site' AND updated_at < now() - interval '3 days'")
        verdict = _verdict(r["n"], per_hour, r["turns"], r["ip_day"] / 1e6, r["site_day"] / 1e6, r["site_month"] / 1e6)
        if verdict is None:
            await self._spend(ip, RESERVE_USD)
        return verdict

    async def settle(self, ip: str, usd: float) -> None:
        await self._spend(ip, usd - RESERVE_USD)

    async def _spend(self, ip: str, usd: float) -> None:
        _, day, month = _buckets(datetime.now(UTC))
        sql = """
          INSERT INTO spend (key, bucket, micros) VALUES (%(ip)s, %(day)s, %(n)s), ('site', %(day)s, %(n)s), ('site', %(month)s, %(n)s)
          ON CONFLICT (key, bucket) DO UPDATE SET micros = spend.micros + EXCLUDED.micros, updated_at = now()"""
        async with self.p.connection() as c:
            await c.execute(sql, {"ip": ip_key(ip), "day": day, "month": month, "n": round(usd * 1e6)})


class MemoryLimiter:
    """Same rules in memory, for tests."""

    def __init__(self) -> None:
        self.counts: dict[tuple[str, str], int] = defaultdict(int)
        self.spent: dict[tuple[str, str], float] = defaultdict(float)

    async def check(self, ip: str, thread_id: str) -> Verdict:
        self.counts[(thread_id, "all")] += 1
        return self._check(ip, "", IP_PER_HOUR, self.counts[(thread_id, "all")])

    async def check_voice(self, ip: str) -> Verdict:
        return self._check(ip, "v", VOICE_PER_HOUR, 0)

    def _check(self, ip: str, kind: str, per_hour: int, turns: int) -> Verdict:
        hour, day, month = _buckets(datetime.now(UTC))
        self.counts[(ip, kind + hour)] += 1
        verdict = _verdict(self.counts[(ip, kind + hour)], per_hour, turns, self.spent[(ip, day)], self.spent[("site", day)], self.spent[("site", month)])
        if verdict is None:
            self._spend(ip, RESERVE_USD)
        return verdict

    async def settle(self, ip: str, usd: float) -> None:
        self._spend(ip, usd - RESERVE_USD)

    def _spend(self, ip: str, usd: float) -> None:
        _, day, month = _buckets(datetime.now(UTC))
        for key in ((ip, day), ("site", day), ("site", month)):
            self.spent[key] += usd
