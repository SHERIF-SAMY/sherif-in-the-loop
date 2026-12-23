# sherif-in-the-loop

Personal portfolio of Sherif Samy, AI engineer and co-founder of Scoutriq. English and Arabic (RTL), with an AI assistant that answers typed or spoken questions about his work and shows where each answer came from.

## Stack

- Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript
- `/en` and `/ar` routes, with `src/proxy.ts` picking the language from `Accept-Language`
- All content lives in `src/content/`: `site.ts` (facts), `ui.ts` (interface text) and `knowledge.ts` (deeper facts only the assistant uses). The assistant reads the same files, so the two can't disagree.

## Layout

- `src/`: the Next.js site
- `agent/`: the assistant, a FastAPI service (Python 3.12). `POST /api/agent` streams Server-Sent Events to the chat. `POST /api/agent/transcribe` turns a voice question into text.
- `vercel.json`: one Vercel project with two services. `/api/*` goes to `agent`, everything else to the site.

## How the assistant works

![Assistant workflow: offline indexing, the online request path, the database and every case](docs/images/assistant_workflow.png)

- **Offline:** `npm run knowledge` exports the site content to `agent/knowledge/site.json` (and the test questions to `src/content/tests.json`, for the dots in "This site"). `agent/ingest.py` splits it into chunks, embeds only text it hasn't embedded before (Gemini `gemini-embedding-001`, 768 dims) and stores them in Neon Postgres as a new version. A deployment reads the version that matches its own `site.json`, so indexing a branch doesn't change the live site. After changing content, run both: `npm run knowledge && npm run index:agent`.
- **Online:** each message is validated and checked against the limits, then the LangGraph graph runs the input guard and a hybrid search in parallel: pgvector and Postgres full-text, fused with RRF (k = 60), top 4 passages. The model (`gemini-3.5-flash-lite`, with `gemini-3.1-flash-lite` as fallback) answers from those passages or calls a tool, and the answer streams back over SSE through an output cleaner. It replies in the language of the question, and the source card is the retrieved document that shares the most of the answer's words and numbers.
- **Small talk:** a bare "hi", "thanks" or "who are you?" is spotted by a fixed list and gets a short reply without a search. A greeting with a question in it takes the normal path.
- **Limits:** 20 messages an hour and $0.05 a day per visitor, 30 messages per conversation, and $0.50 a day and $5 a month for the whole site (`DAILY_BUDGET_USD`, `MONTHLY_BUDGET_USD`). Costs come from the token counts Gemini reports and the prices in `agent/sherif_agent/costs.py`.
- **Voice:** the browser records up to a minute, Gemini Flash-Lite writes it down, and the text is then asked like any typed question. The recording isn't stored.
- **Tests:** `python -m evals.run` (from `agent/`) asks a running agent the 40-question golden set; `--set redteam` runs 30 attempts to trick it, `--set facts` checks newer knowledge and `--set smalltalk` checks greetings. Scoring is rules in code, no LLM judge.

## Run locally

```bash
npm install
npm run dev            # site on http://localhost:3000
```

The assistant, in a second terminal (Windows paths; on macOS/Linux use `.venv/bin/python`):

```bash
cd agent
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
cd ..
npm run dev:agent      # FastAPI on http://127.0.0.1:8000
npm run test:agent     # pytest
```

In development, `next dev` proxies `/api/*` to the local agent (see `next.config.ts`).

## Docs

- [Design plan](docs/DESIGN_PLAN.md)
- [Assistant agent architecture (SDD + ADRs)](docs/AGENT_ARCHITECTURE.md)

## Roadmap

Work is tracked in GitHub issues, one branch per issue. The assistant agent is built in phases 0–6, as defined in section 12 of the architecture doc.
