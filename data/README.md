# Zone data

`zones.json` holds one zone per Yangon **ward** (563 wards) with **estimated** base scores and English and Burmese names. Three townships with poor ward mapping stay as one zone each: Mingaladon, Hlaing Tharyar East and Hlaing Tharyar West. It also has 2 fictional demo zones. `townships.json` holds township outlines for the zoomed-out map. `stops.json` lists YBS bus stops with the zone each sits in, for search. `bus-routes.json` lists YBS lines (stop order and drawn shape, city stops only) for the "take the bus instead" option; rebuild it with `node scripts/build-bus-routes.js data/ybs/data data` after `build-zones.js`.

`sample-reports.json` holds synthetic reports for the demo zones only. Real wards start with no reports.

## Sources

- © OpenStreetMap contributors (ODbL): roads, shops, food places, markets, police, hospitals, clinics, pharmacies, township boundaries (admin_level 7)
- YBS-Data by thantthet (CC BY-SA 4.0), last updated May 2019: bus stops and routes

## Rebuild

```
git clone --depth 1 https://github.com/thantthet/YBS-Data data/ybs
```

Download two Overpass exports for bbox `16.75,95.95,17.06,96.40` from https://overpass-api.de/api/interpreter (send a User-Agent; the server often returns 502, so retry):

- `data/yangon-osm.json`: `way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(_link)?$"]; node[highway=street_lamp]; nwr[shop]; nwr[amenity~"^(restaurant|cafe|fast_food|marketplace|bank|police|hospital|clinic|pharmacy|university)$"]; out tags geom;`
- `data/yangon-townships-osm.json`: `rel[boundary=administrative][admin_level=7]; out geom;`
- `data/yangon-wards-osm.json`: `rel[boundary=administrative][admin_level=10]; out geom;` (653 wards)

Then:

```
node scripts/build-zones.js data/yangon-osm.json data/yangon-townships-osm.json data/yangon-wards-osm.json data/ybs/data data
```

A township falls back to one zone when less than 70% of its street length lies inside mapped wards. Some townships are 84–93% covered, so a few streets belong to no zone. Townships with less than 80% of their area inside the bbox are left out (Thanlyin, Dala, Twantay, Hlegu, Hmawbi, Htantabin and rural townships). Seikkan has no boundary in OSM.

## How factors are estimated

- **Lighting (estimated):** length-weighted road class. `lit=yes` 100, `lit=no` 20, untagged main road 70, medium 50, small 30. Only 20 of ~41,000 road ways have a `lit` tag and only 3 street lamps are mapped, so this mostly reflects the share of main roads.
- **Crowd (estimated):** average percentile of places per km² and distinct bus routes, split into thirds: empty 20, moderate 100, packed 50.
- **Transport (YBS-Data):** percent of street length within 500 m of a bus stop.
- **Base** = 0.40 × Lighting + 0.35 × Crowd + 0.25 × Transport.
- **Display rule:** a zone with fewer than 3 reports never shows red. Its colour uses max(base, 40). The red risk alert needs real reports.
- Police, hospitals, clinics and pharmacies are in `help_nearby`, not scored.

## Demo zones

Fictional zones with `is_demo: true` and no polygon, so no sample report sits on a real street.

- **Demo Zone A:** Lighting 100, Crowd 50, Transport 80, base 77.5. Its 3 sample reports give W = 3.5 (two verified verbal reports, 1 + 1, and one recent unverified physical report, 1.5), so its score is 70.5, matching the CONTEXT.md test case. A new unverified "following" report then drops it to 68.5 (yellow).
- **Demo Zone B:** Lighting 60, Crowd 100, Transport 40, base 69. It has 2 reports, so it shows "based on conditions only" until a third arrives.
- Sample report dates assume the demo runs on 17–18 Dec 2026. Past 21 Dec, recency changes the numbers.

## Known weaknesses

- Lighting barely varies (33–48) because the data is missing, not because lighting is similar.
- "Packed" scores below "moderate" by design, so busy downtown townships rank below quieter ones.
- Wards are small (median 0.45 km²), so the road-class lighting estimate is rough, and reports take longer to reach 3 per ward.
- Mingaladon (~125 km², including the airport) is still one zone because its wards are not mapped.
- OSM place coverage follows where volunteers mapped; YBS-Data is from 2019.

## Scores

Wards: 132 green, 296 yellow, 138 below 40 (shown yellow until they have 3 reports). Regenerate the numbers with the build script.

## Route comparison

Walking routes are fetched live from the FOSSGIS OSRM server (routing.openstreetmap.de, OpenStreetMap data): its own alternatives, plus detours through up to 4 nearby wards scoring 65 or more, capped at 40% longer than the shortest. The app scores each route as the distance-weighted average of the current ward scores (`lib/routing.ts`), so new reports change the suggestion. Only the start and end points are sent to that server. The UI says "lower reported risk", never "safe route".

The map uses standard OpenStreetMap tiles via Leaflet (light use, with attribution). Dark mode inverts them with a CSS filter.
