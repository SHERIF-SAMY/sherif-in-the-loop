# Sherif Samy — Portfolio

Personal portfolio of Sherif Samy, AI engineer and co-founder of Scoutriq. English and Arabic (RTL), light and dark mode, and an AI assistant that answers questions about his work and books meetings on his calendar.

## Stack

- Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript
- `/en` and `/ar` routes, with `src/proxy.ts` picking the language from `Accept-Language`
- All content lives in `src/content/site.ts` (facts) and `src/content/ui.ts` (interface text). The assistant reads the same file.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Docs

- [Design plan](docs/DESIGN_PLAN.md)
- [Assistant agent architecture (SDD + ADRs)](docs/AGENT_ARCHITECTURE.md)

## Roadmap

Work is tracked in GitHub issues, one branch per issue. The assistant agent is built in phases 0–6, as defined in section 12 of the architecture doc.
