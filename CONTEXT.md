# Project context

Handoff from the planning discussion, as of 17 December 2026, 14:40. Updated 17 Dec, 15:20 with the dataset decisions.

Status labels: **Decided** = agreed by Blueue. **Proposed** = suggested in discussion, not confirmed. **Open** = needs an answer.

## 1. Where we are

- MVP features: **decided**
- Scoring formula: **proposed**, latest version in section 4
- Data sources: **done**. `data/zones.json` has 32 Yangon townships and 2 demo zones (see `data/README.md`)
- Code: a teammate's demo page exists in `app/`. The scoring function is not written yet
- **Next step:** scoring function with the test cases in section 4 (build order step 2)

## 2. Event constraints

- Build sessions: 17 Dec until 17:00, 18 Dec from 09:00
- Submission: 18 Dec, 12:00
- Pitch: 18 Dec, 13:00–15:00. 5 minutes including the demo, then 3 minutes of Q&A
- Theme: a digital prototype addressing a clearly defined challenge experienced by women (SDG 5)

The participant guidelines require:
- A specific user group and problem, with evidence or assumptions
- One working end-to-end user journey
- Clear separation of implemented, simulated and planned features
- Synthetic or anonymised demo data, and minimal personal data
- No public disclosure of identities, sensitive experiences or precise locations
- Emergency features not presented as reliable services
- The main prototype built during the event, with pre-existing components disclosed

Deliverables: project overview, runnable prototype or source with setup steps and sample data, pitch deck, development disclosure, and testing and limitations notes. A demo recording is optional but worth having.

## 3. MVP features (decided)

The demo levels were proposed to fit the time available, and Blueue accepted the plan.

| Feature | Demo level | Notes |
|---|---|---|
| Safety map | Real | Zones coloured by score, not exact incident pins |
| Account | Real | Email and password, immediate sign-in, women-only self-declaration |
| Report an incident, anonymous to the community | Real | Sign-in required. Category, time of day, zone |
| Area community discussion | Simulated content with real message storage | Real ward locations, simulated seeded posts and replies, signed-in demo messages in Supabase |
| Community alerts | Real | Recent alerts from other users |
| Comment and update | Real | Include a "don't include names" note and a report button |
| Risk alert | Real | Banner for zones scoring below 40 |
| Evidence upload | Simulated | Sample image only, never public |
| SOS and Silent SOS | Simulated | Discreet on-screen button |
| Live location sharing | Simulated | Moving dot, trusted contact |
| Nearby Helpers | Simulated | Fake profiles |
| NRC and face verification | Simulated | Fake NRC and sample photo only |
| Safe route | Optional | Only if time allows. One fixed trip with 2 routes |

Notes:
- **Silent SOS:** a teammate suggested pressing the power button 5 times. A web app cannot detect that button, so show it as planned.
- **Accounts (decided 17 Dec):** the map remains public. Incident reports require Supabase sign-in. Registration requires self-declaring as a woman. Neither gender nor email ownership is independently verified. Report rows contain a random device ID but omit the account ID and email. Authenticated requests may still be linkable through infrastructure logs.
- **Signup camera check (decided 17 Dec):** every new account uses a real browser camera preview with a local selfie capture. The result is intentionally simulated and passes every tester. No gender classification, biometric matching or upload.
- **NRC and face checks (decided 17 Dec):** simulated for helpers only, using a fake NRC and sample drawings.
- **Nearby Helpers:** let her choose whether to alert helpers, and share only an approximate area until she accepts one.

Assistant (implemented 17 Dec): the Sate Cha assistant supports natural English and Myanmar Burmese FAQ paraphrases, explains the selected area's current score and visible synthetic alerts, and keeps a short in-panel conversation history. Approved FAQ answers can run locally; broader in-scope app questions use the server-side OpenRouter path, grounded in the current app capability notes. When the UI is set to Myanmar, Vapi waits for the localized answer and speaks only that answer, with the saved Vapi assistant configured for a Burmese-capable multilingual voice. It must not claim to verify incidents, guarantee safety or dispatch emergency services.

Future plans: AI assistant that turns Burmese text into report fields, commute partner matching, real GPS and SOS, adjusting reports by active users per zone.

## 4. Safety index formula (proposed, latest version)

This replaces the earlier `40% reports + 25% lighting + 20% crowd + 15% transport` version.

Conditions set the base. Reports can only lower it.

```
Base  = 0.40 × Lighting + 0.35 × Crowd + 0.25 × Transport
Score = Base − min(40, 2 × W)        (apply the penalty only when the zone has 3+ reports)
W     = sum over reports of (severity × recency × trust)
```

Never let Score go below 0. Compare unrounded values with the cutoffs.

**Decided (17 Dec):** a zone with fewer than 3 reports never shows red. Its colour uses max(Base, 40), so the red risk alert needs real reports.

**Why the change:** reports come only from users, so every zone starts with none. The old version left new zones grey, and skipping the missing factor could have made a score *rise* when the first reports arrived.

**Decided (17 Dec): approximate report locations.** A report can carry an optional spot, snapped to the centre of a 0.0015° grid cell (about 150 m) before saving; the database rejects anything that isn't a cell centre. A cell shows as a "reported hotspot" only once it holds 3+ reports. Routes lose 5 points per hotspot passed within 120 m, at most 20. Exact points are never stored or shown.

### Factor values (0–100, higher is better)

| Factor | Values |
|---|---|
| Lighting | poor 20, okay 60, good 100 |
| Crowd | empty 20, packed 50, moderate 100 |
| Transport (**decided 17 Dec**) | percent of the zone's street length within 500 m of a bus stop. Replaces distance from the zone centre, which failed at township size |

Lighting means how well she can see there at night, from any source. Packed scores below moderate because harassment also happens in crowds.

### Report weight

| Part | Values |
|---|---|
| Severity | verbal 1, following 2, physical 3 |
| Recency | last 7 days 1, 30 days 0.5, 90 days 0.25, older 0 |
| Trust | unverified 0.5, verified 1 |

A report becomes verified when a **different user** submits the same category in the same zone within 7 days. Both reports then count as verified. Never show users the severity numbers.

### Display

| Condition | Shown as |
|---|---|
| No lighting or crowd data | Grey, "not enough data" |
| Data, fewer than 3 reports | Base score, "based on conditions only" |
| 3 or more reports | Base score minus penalty |

Colours: 70 and above green, 40 to below 70 yellow, below 40 red with a risk alert.

Use the same "conditions only" label for 0, 1 and 2 reports. It avoids implying safety and protects the first person who reports.

### Test cases

Lighting 100, Crowd 50, Transport 80 gives Base 77.5.

| Case | W | Score | Colour |
|---|---|---|---|
| 2 reports | any | 77.5 | Green, conditions only |
| 3 sample reports | 3.5 | 70.5 | Green |
| New unverified "following" report today | 4.5 | 68.5 | Yellow |
| Second user reports "following" | 7.5 | 62.5 | Yellow |
| Very high weight | 20 or more | 37.5 | Red |

For these numbers to hold, the 3 sample reports must not include a recent "following" report.

### Admit to judges

- Weights and cutoffs are our assumptions and need testing with users and safety experts.
- Busy zones may collect more reports because more people pass through. Population is deliberately not a factor. The planned fix is reports per active user.

## 5. Data

There is no time to collect our own ratings. Use synthetic data as a last resort.

| Part | Source | Status |
|---|---|---|
| Transport | YBS-Data | Downloaded and checked |
| Lighting | OpenStreetMap roads, `lit` tags, street lamps | Export needed |
| Crowd | OpenStreetMap shops, food and markets, plus YBS routes per stop | Export needed |
| Reports | App users | Sample reports in demo zones only |

No ready-made Yangon dataset was found for street lighting, crowd level or harassment by location.

### YBS-Data

- Repo: https://github.com/thantthet/YBS-Data (CC BY-SA 4.0)
- `data/stops.tsv`: 2,093 stops with id, lat, lng, English and Burmese names, road and township
- `data/routes/*.json`: 125 route files with shapes and stop IDs. 7 have no stops: 47–52 and 67
- The latest commit is from May 2019, so some stops may be outdated

### Area: all of Yangon (decided 17 Dec)

One zone per ward (**decided 17 Dec, replaces one per township**), townships kept as the zoomed-out view, from OSM `admin_level=7` boundaries. Export bbox 16.75,95.95,17.06,96.40. 32 townships are scored; Thanlyin, Dala, Twantay, Hlegu, Hmawbi and Htantabin are left out because most of each lies outside the bbox. Seikkan has no OSM boundary.

Real counts for the area (OSM, 17 Dec): ~41,000 road ways but only 20 with a `lit` tag, 3 street lamps, ~4,900 shops, ~2,400 food places, 104 markets, 75 police, 206 hospitals, 437 clinics, 315 pharmacies. YBS: 1,619 stops in the city area, median 6 routes per stop.

**Verdict:** lighting cannot be measured from OSM. It is a road-class estimate and varies only 33–48 between townships. Crowd is usable for ranking townships against each other.

### Earlier area: Hlaing (superseded)

- 44 stops, median 9.5 routes per stop
- Stops are on Bayint Naung Road, Baho Road, Yangon-Insein Road and Pyay Road
- Bounding box with margin: south 16.828, west 96.105, north 16.864, east 96.145
- Planned split: 8–10 zones, not drawn yet

### OpenStreetMap export

Run at https://overpass-turbo.eu, then Export → GeoJSON:

```
[out:json][timeout:60][bbox:16.828,96.105,16.864,96.145];
(
  way[highway];
  node[highway=street_lamp];
  nwr[shop];
  nwr[amenity~"^(restaurant|cafe|fast_food|marketplace|bank|police|hospital|clinic|pharmacy|university)$"];
);
out body geom;
```

How well Hlaing is tagged has **not been checked**. Count `lit` tags first.

### Turning map data into factors (proposed)

- **Lighting:** `lit=yes` 100, `lit=no` 20. Untagged: main road 70, medium 50, small 30. Missing means unknown, not dark.
- **Crowd:** rank zones by places and bus routes. Few = empty, some = moderate, many = packed.
- **Transport:** distance from the zone centre to the nearest stop.
- Label all of these "estimated". User ratings replace the estimate when they exist.
- Police, hospitals and clinics appear as "help nearby" on the map and are not scored.

### Considered and rejected

- **NASA night lights:** about 500 m resolution, too coarse for streets
- **WorldPop population:** counts residents, not people on the street
- **ACLED:** tracks political violence, a different and sensitive topic
- **Kaggle "Mission SafeCity":** describes a fictional city
- **Safecity reports:** other cities, though its verbal, non-verbal and physical categories are a useful reference

### Attribution for the disclosure

- © OpenStreetMap contributors (ODbL)
- YBS-Data by thantthet (CC BY-SA 4.0)

## 6. Evidence and positioning

Check each source before quoting it on a slide.

- **UNDP, 2022:** almost one in three women in Myanmar reported not feeling safe in their own ward or village during the day. [Report](https://data.undp.org/sites/g/files/zskgke476/files/2023-01/Regressing-Gender-Equality-in-Myanmar-Women-Living-under-the-pandemic-and-military-rule-March-2022%20(1).pdf)
- **Yangon University of Economics, 2020:** thesis on harassment on Yangon buses, 200 women surveyed. Findings not read yet. [Record](https://meral.edu.mm/records/8686)
- **Review of women's perceived safety:** street lighting is among the built-environment factors most often linked to it. Supports using lighting, not our exact weight. [Paper](https://research-portal.uu.nl/ws/files/244404092/1-s2.0-S0264275124007480-main.pdf)
- **Closest existing product:** [Safetipin](https://en.wikipedia.org/wiki/Safetipin) (India), which scores places on nine factors including lighting, people and public transport

Our difference (proposed): Burmese-first, built around Yangon bus commutes, and updated by anonymous reports.

Pitch lines (proposed):
- "Every woman's report helps the next woman choose her route."
- "The map is useful from day one, and every report makes it more accurate."

## 7. Build order

1. `zones.json` with base scores
2. Scoring function with the test cases above
3. Map and zone details
4. Report form that updates the score
5. Shared database so a second phone sees the change
6. Alerts, comments and risk banner
7. Simulated screens: SOS, live location, helpers, verification, evidence
8. Burmese text, error states, testing, backup recording, disclosure
9. Safe route, only if everything else works

Target: steps 1–4 by 17:00 on 17 Dec, features frozen by 10:30 on 18 Dec, submitted by 11:30.

Suggested zone shape:

```json
{
  "id": "A",
  "name": "Zone A",
  "is_demo": false,
  "polygon": [],
  "lighting": { "value": 70, "source": "estimated" },
  "crowd": { "value": 100, "source": "estimated" },
  "transport": { "value": 80, "source": "ybs-data" }
}
```

## 8. Open questions

Answered 17 Dec: **2** Next.js + Supabase, hosted on Vercel. **4** All of Yangon, one zone per township. **5** Section 4 formula accepted, with the transport and no-red-without-reports changes. **7** A random device ID is enough for the demo.


1. **Project name.** "Phay Ma" was liked but sounds like a swear word. Sate Cha Lan and Sate Cha Mae were suggested.
2. **Tech stack and hosting.** Supabase was suggested for the shared database. Nothing is chosen.
3. **Target user.** Proposed: a female student in Yangon travelling home after evening class.
4. **Area.** Is Hlaing confirmed?
5. **Formula.** Does the team accept the version in section 4?
6. **NRC and face checks.** Answered 17 Dec. Helpers only, simulated.
7. **Anonymous but distinct users.** Verification needs "a different user" without revealing identity. A random device ID is the simplest option, but can be faked.
8. **Team roles.** Who codes, designs, tests and pitches?
