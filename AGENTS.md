# Project memory

Read `CLAUDE.md` (rules) and `CONTEXT.md` (decisions, formula, data) first. Product name: **Sate Cha**. Submission is 18 Dec 2026, 12:00 Yangon time; features freeze at 10:30.

## Setup

1. `npm install`
2. Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ask Blueue; never commit it).
3. Database: run `supabase/setup.sql` in the Supabase SQL editor, then configure the signup hook and email provider per `supabase/README.md`. Without Auth the map is still public, but reports require sign-in.
4. `npm run dev` → http://localhost:3000. `npm test` runs the scoring, hotspot and bus tests (18). `npx tsc --noEmit` should be clean.

## Where things are

- `app/page.tsx`: the whole UI (EN/MY text in the `T` dictionary at the top). `app/globals.css`: theme and layout.
- `components/SafetySheet.tsx`: all simulated safety screens (SOS menu, Silent SOS, live location, Nearby Helpers, helper NRC + face check) and the real evidence photo picker, with their own EN/MY text. `lib/evidence.ts` re-encodes photos (strips metadata).
- `components/AccountSheet.tsx`: Supabase email/password signup, sign-in and sign-out. Women-only registration uses a self-declaration. No camera or ID is requested.
- `components/CommunityPanel.tsx`: simulated 3D community levels, seeded chat bubbles, replies and reactions for each selected area. Signed-in messages are stored in `community_messages`.
- `components/LeafletMap.tsx`: Leaflet map, OpenStreetMap tiles, ward colours, routes, pins, hotspots.
- `lib/scoring.ts`: the safety index formula (pure, tested). `lib/hotspots.ts`: ~150 m grid cells and hotspots. `lib/routing.ts`: walking routes from routing.openstreetmap.de and route scoring.
- `data/zones.json` (563 wards + 3 township fallbacks + 2 demo zones), `townships.json`, `stops.json`, `sample-reports.json` (synthetic, demo zones only). Rebuild: `data/README.md`.
- `supabase/setup.sql` (all-in-one) and `supabase/migrations/` (the same SQL split up).

## Task progress (17 Dec, evening)

Labels must match the UI: **Real**, **Simulated**, **Planned**.

### Done (Real)

- [x] Ward-level safety map of all Yangon on a real street map, coloured by score; tap a ward for score and reasons
- [x] Search wards, townships and bus stops (EN/MY); "My location"
- [x] Public map and signed-in incident reporting. Report rows contain a random device ID and omit email and account ID.
- [x] Area discussions: simulated contributions and replies appear for selected wards. Signed-in demo messages can be shared through Supabase.
- [x] Optional approximate spot (snapped to ~150 m); hotspots appear at 3+ reports in one cell
- [x] Shared database via Supabase (polls every 10 s). Signed-in users with a current session can keep a report in the current tab on network failure.
- [x] Recent reports feed (shown only for zones with 3+ reports)
- [x] Risk alert banner for zones below 40 (needs real reports; zones with <3 reports never show red)
- [x] Comments on an area with "don't include names" note, phone/NRC-number block and a Report button (hidden after 2 reports)
- [x] Compare walking routes: pick any A and B (tap map, search, or location); suggests the lower-reported-risk route; hotspots lower route scores
- [x] Alternative routes (17 Dec): when the best walking route scores below 40 or passes a hotspot, a warning appears, a wider search runs, and up to 3 more walking routes are listed. Tap any route card to show it on the map
- [x] Take the bus instead (17 Dec): one YBS line from a stop within 700 m of A to one near B (no transfers, no timetable), with real walking routes to and from the stops; the score covers the walking parts only. `lib/bus.ts` (tested), data in `data/bus-routes.json` (rebuild: `node scripts/build-bus-routes.js data/ybs/data data`)
- [x] Light/dark theme, mobile layout, Burmese text (machine-written, needs checking)
- [x] Map-first layout (17 Dec, chosen from mockups 01 + 03): full-screen map; phone has a sliding bottom sheet with Area / Route / Reports and a bottom nav; desktop has a floating side panel with tabs. Route tab is the "Where are you walking to?" commute planner. Mockups in `mockups/` (not committed unless asked)

- [x] Evidence photo: optional, one per report, re-encoded on the phone (no GPS/metadata), uploaded to the private `evidence` bucket after the report saves; never shown in the app. Needs `supabase/migrations/20261218_evidence.sql` (also in `setup.sql`)

### Done (Simulated)

Every screen shows a "Simulated" banner or tag. Nothing contacts anyone, reads the real location, uploads a file or stores an NRC.

- [x] SOS sheet: "Call emergency services" (does nothing, says so)
- [x] Silent SOS: hold 2 s, no sound, quiet "alert sent" with cancel. Power-button ×5 trigger labelled **Planned**
- [x] Live location sharing: dot moves along a pre-set path on a drawn map, sample trusted contact, timer, stop/start. Also opened by "Share my trip" on a zone
- [x] Nearby Helpers: 3 made-up profiles; she chooses to alert; only the approximate area is shared until she accepts one; accept/decline; cancel
- [x] Signup camera check: real browser camera preview and local selfie capture, then an intentionally simulated pass for every tester. No gender classification or upload.
- [x] Helper check: fake sample NRC `12/DEMO(N)000000` and sample-only face comparison.
- [x] ~~Evidence photo (simulated)~~ now **Real**, see below

### To do, 18 Dec morning (in this order)

- [x] `supabase/setup.sql` run on the shared project (17 Dec); app shows Live
- [ ] Test with two phones/tabs (report in Demo Zone B, see the score change on the other)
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

## Assistant architecture

- The Sate Cha assistant lives on `feature/sate-cha-vapi-assistant` and is opened from both the floating button and header.
- Typed messages call `app/api/assistant/route.ts`; OpenRouter credentials remain server-side.
- Vapi is an optional browser voice layer configured with `NEXT_PUBLIC_VAPI_PUBLIC_KEY` and `NEXT_PUBLIC_VAPI_ASSISTANT_ID`.
- Assistant context is limited to the selected in-memory map place and seeded alerts. It must not claim to dispatch emergency services.
