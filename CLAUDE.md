# Women's Safety Index (name undecided)

A mobile-first web app that shows how safe areas of Yangon are for women, using a transparent safety score and anonymous community reports. Built by a team of five at the APTYPS 2026 Vibe Coding Hackathon, UIT Yangon.

**Submission deadline: 18 December 2026, 12:00 (UTC+6:30).** Aim to submit by 11:30.

Read @CONTEXT.md before planning or writing code. It holds the decisions, formula, data sources and open questions.

## Core loop

See a zone's score and the reasons behind it → submit an anonymous report → the score changes → another user sees it.

This loop must work before anything else is built.

## Rules

- **Scope:** the feature list in CONTEXT.md is final. Do not add features.
- **Label everything:** mark features as real, simulated or planned. Simulated screens must say so in the UI.
- **Never claim safety:** say "lower reported risk", never "safe route" or "safe zone".
- **Scoring is a plain formula, not AI.** Keep it in one pure, tested function.
- **Privacy:** no exact harassment pins, names, real NRC numbers or real face photos. Show harassment details only once a zone has at least 3 reports.
- **No invented harassment reports on real, named streets.** Sample reports go in labelled demo zones.
- **Label estimates:** data derived from map proxies is "estimated", not measured.
- **Secrets:** keep API keys on the server and in an ignored `.env`. Never commit them.
- **UI:** small screens first, clear language, Burmese support, and empty, loading and error states.

## Working style

- Be concise and direct. Explain the concept first, then the implementation.
- Ground factual claims in real sources.
- Prefer the simplest thing that works in the demo.
- Do not guess the items under "Open questions" in CONTEXT.md. Ask.
- Record new decisions in CONTEXT.md.
- Keep a running list of AI tools, libraries, datasets and licences used, because the submission requires it.

## Commands

Stack: Next.js (App Router) + Supabase, hosted on Vercel.

- `npm install`, then `npm run dev` (http://localhost:3000)
- Rebuild zone data: see `data/README.md`

## Datasets and licences used

- © OpenStreetMap contributors (ODbL), via Overpass API
- YBS-Data by thantthet (CC BY-SA 4.0)
- OpenStreetMap tiles (tile.openstreetmap.org) and FOSSGIS OSRM walking routes (routing.openstreetmap.de)
- Leaflet 1.9.4 (BSD-2-Clause)
- Supabase Auth with @supabase/ssr 0.12.7 and @supabase/supabase-js 2.120.1 (MIT)
- OpenAI Codex for account UI, report access policies and testing
