# Zone data

`zones.json` holds one zone per Yangon township (32 zones) with **estimated** base scores and English and Burmese names, plus 2 fictional demo zones. Generated 17 Dec 2026.

`sample-reports.json` holds synthetic reports for the demo zones only. Real townships start with no reports.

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

Then:

```
node scripts/build-zones.js data/yangon-osm.json data/yangon-townships-osm.json data/ybs/data data/zones.json
```

Townships with less than 80% of their area inside the bbox are left out (Thanlyin, Dala, Twantay, Hlegu, Hmawbi, Htantabin and rural townships). Seikkan has no boundary in OSM.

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
- Townships are large; one score hides differences inside (Mingaladon is ~125 km² including the airport).
- OSM place coverage follows where volunteers mapped; YBS-Data is from 2019.

## Scores

| Township | Lighting | Crowd | Transport | Base | Shown as (no reports) |
|---|---|---|---|---|---|
| Lanmadaw | 48.4 | moderate 100 | 100 | 79.4 | green |
| Pabedan | 43.8 | moderate 100 | 100 | 77.5 | green |
| Latha | 43.8 | moderate 100 | 100 | 77.5 | green |
| Botahtaung | 41.6 | moderate 100 | 99.5 | 76.5 | green |
| Yankin | 35.5 | moderate 100 | 95.5 | 73.1 | green |
| Ahlone | 38.3 | moderate 100 | 90.7 | 73 | green |
| Dagon | 41.4 | moderate 100 | 81 | 71.8 | green |
| Insein | 36.9 | moderate 100 | 75.1 | 68.5 | yellow |
| North Okkalapa | 35.4 | moderate 100 | 60.4 | 64.3 | yellow |
| North Dagon | 35.3 | moderate 100 | 58.8 | 63.8 | yellow |
| Mingaladon | 36.3 | moderate 100 | 48.9 | 61.7 | yellow |
| Kyauktada | 44.3 | packed 50 | 100 | 60.2 | yellow |
| Pazundaung | 41.8 | packed 50 | 100 | 59.2 | yellow |
| Mingala Taungnyunt | 40.4 | packed 50 | 97.6 | 58.1 | yellow |
| Sanchaung | 40.2 | packed 50 | 97.6 | 58 | yellow |
| Tamwe | 38.5 | packed 50 | 97.3 | 57.2 | yellow |
| South Okkalapa | 36.5 | packed 50 | 97.8 | 56.6 | yellow |
| Bahan | 39 | packed 50 | 89.4 | 55.5 | yellow |
| Kamaryut | 38.4 | packed 50 | 88.3 | 54.9 | yellow |
| Hlaing | 36.2 | packed 50 | 89.4 | 54.3 | yellow |
| Thingangyun | 36.5 | packed 50 | 87 | 53.9 | yellow |
| Mayangone | 36.4 | packed 50 | 68.5 | 49.2 | yellow |
| Thaketa | 36.2 | empty 20 | 94.3 | 45.1 | yellow |
| Dawbon | 33.2 | empty 20 | 98 | 44.8 | yellow |
| Kyeemyindaing | 36.6 | empty 20 | 54.8 | 35.3 | yellow (raw 35.3, floor 40) |
| South Dagon | 34.2 | empty 20 | 53.2 | 34 | yellow (raw 34, floor 40) |
| Hlaingtharya (West) | 36.8 | empty 20 | 46.2 | 33.3 | yellow (raw 33.3, floor 40) |
| Hlaingtharya (East) | 37.4 | empty 20 | 41.2 | 32.3 | yellow (raw 32.3, floor 40) |
| East Dagon | 36.2 | empty 20 | 40.6 | 31.6 | yellow (raw 31.6, floor 40) |
| Shwepyithar | 34.3 | empty 20 | 41.9 | 31.2 | yellow (raw 31.2, floor 40) |
| Dagon Seikkan | 34.7 | empty 20 | 26.5 | 27.5 | yellow (raw 27.5, floor 40) |
| Seikgyikanaungto | 35 | empty 20 | 0 | 21 | yellow (raw 21, floor 40) |
