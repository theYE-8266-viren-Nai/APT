# Project memory

## Current state

- Greenfield Next.js App Router + TypeScript scaffold.
- Supabase browser and server client helpers are included in `lib/supabase/`.
- The initial page is intentionally a neutral hackathon landing shell until the product brief and brand direction are confirmed.
- The visual direction is documented in `DESIGN.md`; follow it when extending the UI.

## Setup

1. Copy `.env.example` to `.env.local` if it does not already exist.
2. Add the Supabase Project URL and publishable/anon key.
3. Run `npm install`, then `npm run dev`.

## Decisions

- Keep secrets out of Git; only public Supabase values belong in `NEXT_PUBLIC_*` variables.
- Use Supabase Auth and Row Level Security for user-owned data when the first domain model is defined.
- Add database types after the initial schema is agreed.

## Next steps

- Confirm the hackathon brief, app name, primary user, and first user journey.
- Connect the Supabase project and create the first schema/migration.
- Add auth flow, protected routes, and typed data access.

## Working notes

Update this file whenever a product or architecture decision changes. Keep it short and factual so a future agent can resume quickly.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
