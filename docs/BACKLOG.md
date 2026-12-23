# Backlog

One GitHub issue per item, one branch per issue. Branch names are given so the issue and the branch match. Paste each item into a new issue (title from the heading, body from the text under it).

Labels used: `site`, `agent`, `infra`, `content`, `eval`.
Milestones: **M1 Site live** (S1–S4, C1), **M2 Assistant v1** (A0–A4), **M3 Launch** (A5–A6).

Order: S4 (deploy the site as it is) can go first so there is a live link to share while the agent is being built.

---

## Site

### S1. Project detail pages `/[lang]/work/[slug]`
Labels: `site` · Milestone: M1 · Branch: `feat/project-pages`

Each project in `site.ts` gets its own page with the full story: problem, what I built, architecture image or chart, result, stack, links.

- [ ] Route `src/app/[lang]/work/[slug]/page.tsx` with `generateStaticParams` for every project and locale
- [ ] Content comes from `site.ts` only (no copy in the component)
- [ ] Project rows on the home page link to their page
- [ ] `generateMetadata` per project, EN and AR
- [ ] Works in RTL

### S5. Redesign
Labels: `site` `agent` · Milestone: M1 · Branch: `feat/redesign`

- [x] New page in both languages: photo first, each project in its own colour, this site as a project with its real tests
- [x] The assistant stands at the side of the page, suggests questions per section and opens into the chat
- [x] Voice questions (ADR-007), reply in the visitor's language, and a source card per answer
- [x] Knowledge corrected and extended: skills, certificates, this site, RentHub accuracy
- [x] Scoutriq picture taken from the product's own how-to video

### S2. Mobile navigation menu
Labels: `site` · Milestone: M1 · Branch: `feat/mobile-nav`

Since the redesign the section links stay visible on phones as a row that scrolls sideways. Build a menu only if visitors miss the links at its end.

- [ ] Menu button in the header under 640px, opening the section links
- [ ] Keyboard and screen reader friendly (aria-expanded, Escape closes, focus returns)
- [ ] Doesn't collide with the floating assistant button

### S3. SEO and sharing
Labels: `site` · Milestone: M1 · Branch: `feat/seo`

- [ ] Open Graph and Twitter images per locale (`opengraph-image.tsx`)
- [ ] `Person` JSON-LD (name, jobTitle, sameAs: LinkedIn, GitHub, Hugging Face)
- [ ] `sitemap.ts` and `robots.ts` with both locales and `hreflang` alternates
- [ ] Lighthouse SEO and accessibility at 100 on both locales

### S4. Deploy the site to Vercel
Labels: `infra` · Milestone: M1 · Branch: `chore/vercel-deploy`

- [ ] Import the GitHub repo into Vercel, production branch `main`
- [ ] Preview deploys on every pull request
- [ ] `npm run build` passes in CI (GitHub Actions: lint, typecheck, build)
- [ ] Custom domain (optional, can wait for A6)

### C1. Content and consent follow-ups
Labels: `content` · Milestone: M1 · Branch: `content/assets`

- [ ] Higher resolution E-GNITE photo (current one is 480px wide)
- [x] Scoutriq pictures replaced with a frame from the product's how-to video
- [ ] Update the CV PDF with the Scoutriq numbers shown on the site

---

## Assistant agent

Built in phases, as defined in [AGENT_ARCHITECTURE.md](AGENT_ARCHITECTURE.md) section 12. Each phase is one issue and one pull request.

### A0. FastAPI skeleton and streaming to the chat widget
Labels: `agent` `infra` · Milestone: M2 · Branch: `feat/agent-phase-0`

- [ ] `api/` Python function on Vercel (FastAPI), `requirements.txt`, local run script
- [ ] `POST /api/agent` streams Server-Sent Events
- [ ] `AssistantWidget.tsx` sends the message and renders the stream instead of the "not connected" reply
- [ ] Done when: the widget gets a streamed echo, locally and on a Vercel preview
- [ ] Measure the Python cold start on Vercel (the main risk in the ATAM table)

### A1. Knowledge base and Q&A
Labels: `agent` · Milestone: M2 · Branch: `feat/agent-knowledge`

- [ ] Ingestion script: `site.ts` and docs, 300–500 token chunks, hash-based upsert into Neon pgvector
- [ ] Hybrid search (full-text + vector, RRF) behind `search_knowledge`
- [ ] `get_links` from a fixed registry
- [ ] LangGraph agent on Groq with answers that cite their source
- [ ] Done when: golden set (40 questions, EN and AR) ≥ 90%, zero made-up facts

### A2. Guards, limits and tracing
Labels: `agent` `eval` · Milestone: M2 · Branch: `feat/agent-guards`

- [x] Input and output guards (Prompt Guard 2 in parallel with retrieval; contact details stripped; ungrounded numbers flagged)
- [x] Rate limits per IP and per thread, max turns, daily budget (20 msg/hour and 20k tokens/day per IP, 30 msg/thread)
- [x] Langfuse traces, tokens per call, contact details masked (cost needs a price for gpt-oss in Langfuse; $0 on the free tier)
- [x] Done when: the 30-case red team suite passes (30/30, 2026-12-05; golden set 40/40 on the same code, 2026-12-06)

### A2.1. Gemini everywhere, spending limits, small talk
Labels: `agent` `eval` · Milestone: M2 · Branch: `feat/agent-gemini`

- [x] Answers, input guard, embeddings and voice all on Gemini (ADR-009)
- [x] Spending limits in US dollars: per visitor a day, whole site a day and a month
- [x] Greetings and thanks answered without a search or tools
- [x] Done when: golden set, red team and small talk pass on Gemini (40/40, 30/30, 10/10, 2026-12-23)

### A3. Message to Sherif and email verification
Labels: `agent` · Milestone: M2 · Branch: `feat/agent-messaging`

- [ ] `send_message_to_sherif` with a confirm step (LangGraph interrupt), recipient fixed in code
- [ ] `start_email_verification` and `verify_email_code` (6 digits, 10 minutes, attempt limits)
- [ ] Resend templates, Telegram notification
- [ ] Done when: a real message reaches Sherif, and the code reaches a test inbox

### A4. Meeting booking on Google Calendar
Labels: `agent` · Milestone: M2 · Branch: `feat/agent-booking`

- [ ] `check_availability`: Sun–Thu 10:00–18:00 Cairo, up to 14 days ahead, free slots only
- [ ] `book_meeting`: verified email only, freebusy re-check, Meet invite, idempotency key
- [ ] Meeting types: interview 30 min, intro call 15 min, consultation 45 min
- [ ] Confirmation email to the visitor, email and Telegram to Sherif, signed cancel link
- [ ] Turnstile before booking, one upcoming booking per email
- [ ] Done when: a real booking made from the chat reaches both calendars and inboxes

### A5. Job description match and public eval results
Labels: `agent` `eval` · Milestone: M3 · Branch: `feat/agent-job-match`

- [ ] `match_job_description`: a recruiter pastes a JD, the agent maps requirements to evidence with sources
- [ ] All eval suites run in CI and block the merge if they fail
- [ ] An evals page on the site showing the latest numbers

### A6. Launch
Labels: `infra` · Milestone: M3 · Branch: `chore/launch`

- [ ] Custom domain on Vercel
- [ ] Production env vars set by Sherif (Gemini, Google OAuth, Resend, Telegram, Neon, Langfuse)
- [ ] Remove the "Preview" status from the widget
- [ ] Launch post on LinkedIn
