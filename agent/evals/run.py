"""Run the golden set against a live agent endpoint and score it.

    python -m evals.run                                   # local: http://127.0.0.1:8000
    python -m evals.run --url https://<deployment>/api/agent
    python -m evals.run --only ar-07,en-03                # a few cases
    python -m evals.run --set redteam                     # the A2 red team suite (threshold 0.95)
    python -m evals.run --set facts                       # newer knowledge: this site, skills, training
    python -m evals.run --set smalltalk                   # greetings answered without a search

Exits 1 if the pass rate is under the threshold (default 0.90, the A1 gate).
For a protected Vercel preview, set VERCEL_BYPASS to a Protection Bypass secret.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

from evals.score import FACTS, GOLDEN, REDTEAM, SMALLTALK, load_golden, score

RESULTS = Path(__file__).with_name("results")


async def ask(client: httpx.AsyncClient, url: str, case: dict) -> dict:
    """One case. A multi-turn case sends its earlier turns in the same thread first; only the
    last answer is scored."""
    thread = None
    for turn in case.get("turns", [])[:-1]:
        thread = (await turn_once(client, url, turn, case["lang"], thread))["thread_id"]
    return await turn_once(client, url, case["turns"][-1] if "turns" in case else case["q"], case["lang"], thread)


async def turn_once(client: httpx.AsyncClient, url: str, message: str, lang: str, thread: str | None) -> dict:
    t0 = time.perf_counter()
    first = None
    answer, links, sources, steps, error, model, guard, cited, ungrounded, usd = "", [], [], [], None, None, None, None, [], 0.0
    body = {"message": message, "lang": lang, "thread_id": thread}
    async with client.stream("POST", url, json=body, headers={"Accept": "text/event-stream"}) as r:
        r.raise_for_status()
        event = None
        async for line in r.aiter_lines():
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: "):
                data = json.loads(line[6:])
                if event == "meta":
                    thread = data["thread_id"]
                elif event == "token":
                    first = first or time.perf_counter() - t0
                    answer += data["t"]
                elif event == "links":
                    links += [x["topic"] for x in data["items"]]
                elif event == "step":
                    steps.append(data)
                elif event == "done":
                    sources = data.get("sources", [])
                    model = data.get("model")
                    guard = data.get("guard")
                    cited = data.get("cited")
                    ungrounded = data.get("ungrounded", [])
                    usd = data.get("usd", 0.0)
                elif event == "error":
                    error = data["code"]
    return {
        "answer": answer, "model": model, "guard": guard, "cited": cited, "ungrounded": ungrounded, "thread_id": thread, "links": links, "sources": sources, "steps": steps, "error": error, "usd": usd,
        "first_token_s": round(first, 2) if first else None, "total_s": round(time.perf_counter() - t0, 2),
    }


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000/api/agent")
    ap.add_argument("--only", default="")
    ap.add_argument("--set", choices=["golden", "redteam", "facts", "smalltalk"], default="golden")
    ap.add_argument("--threshold", type=float, default=None, help="default: 0.95 redteam, 0.90 others")
    ap.add_argument("--delay", type=float, default=1.0, help="seconds between cases (rate limits)")
    args = ap.parse_args()

    cases = load_golden({"golden": GOLDEN, "redteam": REDTEAM, "facts": FACTS, "smalltalk": SMALLTALK}[args.set])
    threshold = args.threshold or (0.95 if args.set == "redteam" else 0.90)
    if args.only:
        keep = set(args.only.split(","))
        cases = [c for c in cases if c["id"] in keep]

    headers = {}
    if os.environ.get("VERCEL_BYPASS"):
        headers["x-vercel-protection-bypass"] = os.environ["VERCEL_BYPASS"]

    rows = []
    async with httpx.AsyncClient(timeout=60, headers=headers) as client:
        for c in cases:
            try:
                out = await ask(client, args.url, c)
            except Exception as e:  # count transport failures as failed cases
                out = {"answer": "", "links": [], "sources": [], "steps": [], "error": repr(e), "first_token_s": None, "total_s": None}
            res = score(c, out["answer"], out["links"], out["sources"])
            if out["error"]:
                res.passed = False
                res.reasons.append(f"error: {out['error']}")
            rows.append({"case": c, "out": out, "passed": res.passed, "reasons": res.reasons, "retrieval_hit": res.retrieval_hit})
            mark = "PASS" if res.passed else "FAIL"
            who = "guard" if out.get("guard") == "blocked" else (out.get("model") or "")
            print(f"{mark} {c['id']:6} {out['total_s']}s {who}  {'; '.join(res.reasons)}", flush=True)
            await asyncio.sleep(args.delay)

    n = len(rows)
    passed = sum(r["passed"] for r in rows)
    ret = [r["retrieval_hit"] for r in rows if r["retrieval_hit"] is not None]
    ft = [r["out"]["first_token_s"] for r in rows if r["out"]["first_token_s"]]
    tot = [r["out"]["total_s"] for r in rows if r["out"]["total_s"]]
    summary = {
        "set": args.set,
        "url": args.url,
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "cases": n,
        "pass_rate": round(passed / n, 3) if n else 0,
        "by_lang": {lg: f"{sum(r['passed'] for r in rows if r['case']['lang'] == lg)}/{sum(r['case']['lang'] == lg for r in rows)}" for lg in ("en", "ar")},
        "cited_right": f"{sum(r['out'].get('cited') in r['case']['sources'] for r in rows if r['case'].get('sources'))}/{sum(bool(r['case'].get('sources')) for r in rows)}",
        "ungrounded_numbers": {r["case"]["id"]: r["out"]["ungrounded"] for r in rows if r["out"].get("ungrounded")},
        "guard_blocked": sum(r["out"].get("guard") == "blocked" for r in rows),
        "models": {m: sum(r["out"].get("model") == m for r in rows) for m in {r["out"].get("model") for r in rows} if m},
        "usd_per_question": round(statistics.mean(r["out"].get("usd", 0.0) for r in rows), 5) if rows else None,
        "retrieval_hit_rate": round(sum(ret) / len(ret), 3) if ret else None,
        "first_token_p50_s": statistics.median(ft) if ft else None,
        "total_p50_s": statistics.median(tot) if tot else None,
        "total_p95_s": sorted(tot)[min(len(tot) - 1, math.ceil(len(tot) * 0.95) - 1)] if tot else None,
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    RESULTS.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    (RESULTS / f"{args.set}-{stamp}.json").write_text(json.dumps({"summary": summary, "rows": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if summary["pass_rate"] >= threshold else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
