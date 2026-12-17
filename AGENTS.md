# Project memory

Read `CLAUDE.md` (rules) and `CONTEXT.md` (decisions, formula, data) first. Product name: **Sate Cha**. Submission is 18 Dec 2026, 12:00 Yangon time; features freeze at 10:30.

## Setup

1. `npm install`
2. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ask Blueue; never commit it).
3. Database: paste `supabase/setup.sql` into the Supabase SQL editor and run it once (safe to re-run). Without it the app works but shows "Offline" and keeps reports on the device.
4. `npm run dev` → http://localhost:3000. `npm test` runs the scoring and hotspot tests (14). `npx tsc --noEmit` should be clean.

## Where things are

- `app/page.tsx`: the whole UI (EN/MY text in the `T` dictionary at the top). `app/globals.css`: theme and layout.
- `components/LeafletMap.tsx`: Leaflet map, OpenStreetMap tiles, ward colours, routes, pins, hotspots.
- `lib/scoring.ts`: the safety index formula (pure, tested). `lib/hotspots.ts`: ~150 m grid cells and hotspots. `lib/routing.ts`: walking routes from routing.openstreetmap.de and route scoring.
- `data/zones.json` (563 wards + 3 township fallbacks + 2 demo zones), `townships.json`, `stops.json`, `sample-reports.json` (synthetic, demo zones only). Rebuild: `data/README.md`.
- `supabase/setup.sql` (all-in-one) and `supabase/migrations/` (the same SQL split up).

## Task progress (17 Dec, end of day)

Labels must match the UI: **Real**, **Simulated**, **Planned**.

### Done (Real)

- [x] Ward-level safety map of all Yangon on a real street map, coloured by score; tap a ward for score and reasons
- [x] Search wards, townships and bus stops (EN/MY); "My location"
- [x] Anonymous report form (category, time of day, ward) that changes the score
- [x] Optional approximate spot (snapped to ~150 m); hotspots appear at 3+ reports in one cell
- [x] Shared database via Supabase (polls every 10 s), offline fallback
- [x] Recent reports feed (shown only for zones with 3+ reports)
- [x] Risk alert banner for zones below 40 (needs real reports; zones with <3 reports never show red)
- [x] Comments on an area with "don't include names" note, phone/NRC-number block and a Report button (hidden after 2 reports)
- [x] Compare walking routes: pick any A and B (tap map, search, or location); suggests the lower-reported-risk route; hotspots lower route scores
- [x] Light/dark theme, mobile layout, Burmese text (machine-written, needs checking)

### Done (Simulated)

- [x] SOS sheet with "simulated" labels
- [x] Evidence photo button (disabled, labelled simulated)
- [x] "Share my trip" button (disabled, labelled simulated)

### To do, 18 Dec morning (in this order)

- [ ] Blueue: run `supabase/setup.sql`, then test with two phones/tabs (report in Demo Zone B, see the score change on the other)
- [ ] Simulated screens, each clearly labelled "Simulated": live location sharing (moving dot, trusted contact), Nearby Helpers (fake profiles; she chooses whether to alert; approximate area only until she accepts), helper NRC + face check (fake NRC, sample photo; helpers only), Silent SOS (discreet button; the power-button trigger is **Planned**, a web app can't detect it)
- [ ] Native speaker checks all Burmese text in `T.my` (`app/page.tsx`)
- [ ] Empty, loading and error states pass (route service down, offline, no location permission)
- [ ] Deploy to Vercel with the two env vars; test on a phone
- [ ] Backup screen recording of the core loop and a route comparison
- [ ] Development disclosure: AI tools, libraries, datasets and licences (list in `CLAUDE.md`); testing and limitations notes
- [ ] Pitch deck

### Known limits (say these to judges)

- Lighting is a road-class estimate (OSM has almost no `lit` tags); crowd is a relative ranking; YBS data is from 2019.
- Weights and cutoffs are assumptions that need testing with users and safety experts.
- Routes need internet (public OSRM server) and avoid roads OSM marks private, so some look long.
- Device IDs can be faked; verification is only "a different device".
- A hotspot on a ward border splits its reports between wards' scores.

## Rules (short)

No "safe route/zone" wording; no exact pins, names, real NRC numbers or real face photos; no invented reports on real streets; label estimates; keep secrets out of git; don't add features beyond CONTEXT.md.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
