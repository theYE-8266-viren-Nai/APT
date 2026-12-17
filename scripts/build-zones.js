// Builds data/zones.json (one zone per ward) and data/townships.json (outlines for the zoomed-out view).
// Usage: node scripts/build-zones.js <osm.json> <townships-osm.json> <wards-osm.json> <ybs/data dir> <out dir>
// All factor values are estimates from map proxies. See data/README.md.
const fs = require("fs");
const path = require("path");
const [osmP, twP, wdP, ybsDir, outDir] = process.argv.slice(2);

const BB = { s: 16.75, w: 95.95, n: 17.06, e: 96.40 };
const R = 6371000, rad = Math.PI / 180;
const dist = (a, b, c, d) => R * Math.hypot((d - b) * rad * Math.cos(((a + c) / 2) * rad), (c - a) * rad);
const isMy = (s) => (s && /[က-႟]/.test(s) ? s : null);

// ---- geometry helpers
function rings(rel) {
  const segs = rel.members.filter((m) => m.type === "way" && m.role !== "inner" && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  const key = (p) => p[0].toFixed(7) + "," + p[1].toFixed(7);
  const out = [];
  while (segs.length) {
    let r = segs.shift(), grew = true;
    while (key(r[0]) !== key(r[r.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], a = key(s[0]), b = key(s[s.length - 1]);
        if (a === key(r[r.length - 1])) r = r.concat(s.slice(1));
        else if (b === key(r[r.length - 1])) r = r.concat(s.slice().reverse().slice(1));
        else if (b === key(r[0])) r = s.concat(r.slice(1));
        else if (a === key(r[0])) r = s.slice().reverse().concat(r.slice(1));
        else continue;
        segs.splice(i, 1); grew = true; break;
      }
    }
    if (r.length > 3) out.push(r);
  }
  return out;
}
const pip = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const ringArea = (r) => { let a = 0; const k = Math.cos(r[0][1] * rad) * rad * R, m = rad * R; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * k * r[i][1] * m - r[i][0] * k * r[j][1] * m; return Math.abs(a) / 2 / 1e6; };
function rdp(p, eps) { if (p.length < 3) return p; let dm = 0, ix = 0; const a = p[0], b = p[p.length - 1]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-12; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs(dy * p[i][0] - dx * p[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dm) { dm = d; ix = i; } } return dm > eps ? rdp(p.slice(0, ix + 1), eps).slice(0, -1).concat(rdp(p.slice(ix), eps)) : [a, b]; }
const simplify = (rs, eps) => rs.map((r) => { const m = r.length >> 1; return rdp(r.slice(0, m + 1), eps).concat(rdp(r.slice(m), eps).slice(1)).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]); });
const slug = (s) => s.toLowerCase().replace(/township|\(|\)/g, "").trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function shape(e) {
  const rs = rings(e);
  const b = rs.flat().reduce((b, [x, y]) => ({ w: Math.min(b.w, x), e: Math.max(b.e, x), s: Math.min(b.s, y), n: Math.max(b.n, y) }), { w: 999, e: -999, s: 999, n: -999 });
  return { rs, bbox: b, area: rs.reduce((s, r) => s + ringArea(r), 0) };
}
const inside = (z, lon, lat) => lon >= z.bbox.w && lon <= z.bbox.e && lat >= z.bbox.s && lat <= z.bbox.n && z.rs.some((r) => pip(lon, lat, r));

// spatial index over bboxes
function index(items) {
  const G = 0.01, m = new Map();
  for (const it of items) for (let x = Math.floor(it.bbox.w / G); x <= Math.floor(it.bbox.e / G); x++) for (let y = Math.floor(it.bbox.s / G); y <= Math.floor(it.bbox.n / G); y++) { const k = x + "," + y; if (!m.has(k)) m.set(k, []); m.get(k).push(it); }
  return (lon, lat) => (m.get(Math.floor(lon / G) + "," + Math.floor(lat / G)) || []).find((it) => inside(it, lon, lat));
}

// ---- townships
const townships = JSON.parse(fs.readFileSync(twP)).elements.map((e) => {
  const name = (e.tags["name:en"] || e.tags.name).replace(" Township", "");
  return { id: slug(name), name, name_mm: isMy(e.tags["name:my"]) || isMy(e.tags.name), ...shape(e) };
});
for (const t of townships) { // share of township inside export bbox
  let inr = 0, inb = 0; const b = t.bbox;
  for (let i = 0; i < 50; i++) for (let j = 0; j < 50; j++) { const x = b.w + ((b.e - b.w) * (i + 0.5)) / 50, y = b.s + ((b.n - b.s) * (j + 0.5)) / 50; if (t.rs.some((r) => pip(x, y, r))) { inr++; if (x >= BB.w && x <= BB.e && y >= BB.s && y <= BB.n) inb++; } }
  t.frac = inb / (inr || 1);
}
const T = townships.filter((t) => t.frac >= 0.8);
const findTownship = index(T);

// ---- wards
let wards = JSON.parse(fs.readFileSync(wdP)).elements.map((e) => {
  const s = shape(e);
  const en = e.tags["name:en"] || (isMy(e.tags.name) ? null : e.tags.name);
  return { osm: e.id, name: en || e.tags.name, name_mm: isMy(e.tags["name:my"]) || isMy(e.tags.name), ...s };
}).filter((w) => w.rs.length && w.area > 0.005);
for (const w of wards) {
  // township = the one containing the ward's sample point nearest its centre
  const pts = w.rs[0];
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let t = inside(w, cx, cy) ? findTownship(cx, cy) : null;
  if (!t) for (const p of pts) { t = findTownship(p[0], p[1]); if (t) break; }
  w.township = t || null;
}
wards = wards.filter((w) => w.township);

// ward coverage per township, measured on street length (river and fields don't count)
const findWard = index(wards);
const osm = JSON.parse(fs.readFileSync(osmP)).elements;
for (const t of T) { t.roadL = 0; t.wardRoadL = 0; }
for (const e of osm) {
  if (e.type !== "way" || !(e.tags || {}).highway || !e.geometry) continue;
  const g = e.geometry;
  for (let i = 1; i < g.length; i++) {
    const la = (g[i - 1].lat + g[i].lat) / 2, lo = (g[i - 1].lon + g[i].lon) / 2, t = findTownship(lo, la);
    if (!t) continue;
    const L = dist(g[i - 1].lat, g[i - 1].lon, g[i].lat, g[i].lon);
    t.roadL += L; if (findWard(lo, la)) t.wardRoadL += L;
  }
}
for (const t of T) t.wardCoverage = t.wardRoadL / (t.roadL || 1);
const fallback = T.filter((t) => t.wardCoverage < 0.7);
const zonesRaw = [
  ...wards.filter((w) => !fallback.includes(w.township)).map((w) => ({ ...w, level: "ward" })),
  ...fallback.map((t) => ({ ...t, township: t, level: "township" })),
];
zonesRaw.forEach((z) => { z.lightL = 0; z.lightW = 0; z.nearL = 0; z.places = 0; z.help = {}; z.stops = 0; z.routes = new Set(); });
// When a township is a fallback zone, its wards are excluded above, so points match one zone at most.
const findZone = index(zonesRaw);

// ---- bus stops
const rows = fs.readFileSync(path.join(ybsDir, "stops.tsv"), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
const S = new Map(rows.map((r) => [r[0], { lat: +r[1], lng: +r[2], routes: new Set() }]));
for (const f of fs.readdirSync(path.join(ybsDir, "routes"))) { const j = JSON.parse(fs.readFileSync(path.join(ybsDir, "routes", f))); for (const id of j.stops || []) { const s = S.get(String(id)); if (s) s.routes.add(j.route_id); } }
const stops = [...S.values()];
const sg = new Map(), SG = 0.005; for (const s of stops) { const k = Math.floor(s.lat / SG) + "," + Math.floor(s.lng / SG); if (!sg.has(k)) sg.set(k, []); sg.get(k).push(s); }
const nearStop = (la, lo) => { const a = Math.floor(la / SG), b = Math.floor(lo / SG); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of sg.get(a + i + "," + (b + j)) || []) if (dist(la, lo, s.lat, s.lng) <= 500) return true; return false; };
for (const s of stops) { const z = findZone(s.lng, s.lat); if (z) { z.stops++; s.routes.forEach((r) => z.routes.add(r)); } }

// ---- OSM features
const cls = (h) => (/^(motorway|trunk|primary|secondary)/.test(h) ? 70 : /^(tertiary|unclassified)/.test(h) ? 50 : 30);
for (const e of osm) {
  const t = e.tags || {};
  if (e.type === "way" && t.highway && e.geometry) {
    const g = e.geometry, v = t.lit === "yes" ? 100 : t.lit === "no" ? 20 : cls(t.highway);
    for (let i = 1; i < g.length; i++) {
      const la = (g[i - 1].lat + g[i].lat) / 2, lo = (g[i - 1].lon + g[i].lon) / 2, z = findZone(lo, la);
      if (!z) continue;
      const L = dist(g[i - 1].lat, g[i - 1].lon, g[i].lat, g[i].lon);
      z.lightL += L; z.lightW += L * v; if (nearStop(la, lo)) z.nearL += L;
    }
    continue;
  }
  const p = e.lat != null ? [e.lon, e.lat] : e.geometry ? [e.geometry.reduce((s, q) => s + q.lon, 0) / e.geometry.length, e.geometry.reduce((s, q) => s + q.lat, 0) / e.geometry.length] : e.bounds ? [(e.bounds.minlon + e.bounds.maxlon) / 2, (e.bounds.minlat + e.bounds.maxlat) / 2] : null;
  if (!p) continue;
  const z = findZone(p[0], p[1]); if (!z) continue;
  if (t.shop || /^(restaurant|cafe|fast_food|marketplace)$/.test(t.amenity)) z.places++;
  if (/^(police|hospital|clinic|pharmacy)$/.test(t.amenity)) z.help[t.amenity] = (z.help[t.amenity] || 0) + 1;
}

// ---- factors
const Z = zonesRaw.filter((z) => z.lightL > 0);
for (const z of Z) z.density = z.places / z.area;
const pct = (arr) => { const s = [...arr].sort((a, b) => a - b); return (v) => s.filter((x) => x < v).length / (s.length - 1 || 1); };
const pd = pct(Z.map((z) => z.density)), pr = pct(Z.map((z) => z.routes.size));
for (const z of Z) z.rank = (pd(z.density) + pr(z.routes.size)) / 2;
const ranks = Z.map((z) => z.rank).sort((a, b) => a - b), t1 = ranks[Math.floor(ranks.length / 3)], t2 = ranks[Math.floor((2 * ranks.length) / 3)];

const used = new Set();
const zones = Z.map((z) => {
  const level = z.rank < t1 ? "empty" : z.rank < t2 ? "moderate" : "packed";
  const crowd = { empty: 20, moderate: 100, packed: 50 }[level];
  const lighting = Math.round((z.lightW / z.lightL) * 10) / 10;
  const transport = Math.round((z.nearL / z.lightL) * 1000) / 10;
  const base = 0.4 * lighting + 0.35 * crowd + 0.25 * transport;
  let id = z.level === "township" ? "t-" + z.township.id : slug(z.township.id + "-" + (z.name || z.osm));
  while (used.has(id)) id += "-" + z.osm; used.add(id);
  z.outId = id;
  return {
    id, name: z.level === "township" ? z.township.name : z.name, name_mm: z.level === "township" ? z.township.name_mm : z.name_mm,
    level: z.level, township_id: z.township.id, township: z.township.name, township_mm: z.township.name_mm,
    is_demo: false, area_km2: +z.area.toFixed(2),
    polygon: simplify(z.rs, z.level === "ward" ? 0.00005 : 0.0002),
    lighting: { value: lighting, source: "estimated" },
    crowd: { value: crowd, level, source: "estimated", places: z.places, bus_routes: z.routes.size },
    transport: { value: transport, source: "ybs-data", stops: z.stops },
    base: Math.round(base * 10) / 10,
    help_nearby: { police: z.help.police || 0, hospital: z.help.hospital || 0, clinic: z.help.clinic || 0, pharmacy: z.help.pharmacy || 0 },
  };
}).sort((a, b) => a.township.localeCompare(b.township) || a.name.localeCompare(b.name));

// demo zones: fictional, no polygon. Demo A reproduces the CONTEXT.md test case (base 77.5).
zones.push(
  { id: "demo-a", name: "Demo Zone A", name_mm: "နမူနာဇုန် A", level: "demo", is_demo: true, polygon: [], lighting: { value: 100, source: "demo" }, crowd: { value: 50, level: "packed", source: "demo" }, transport: { value: 80, source: "demo" }, base: 77.5, help_nearby: null },
  { id: "demo-b", name: "Demo Zone B", name_mm: "နမူနာဇုန် B", level: "demo", is_demo: true, polygon: [], lighting: { value: 60, source: "demo" }, crowd: { value: 100, level: "moderate", source: "demo" }, transport: { value: 40, source: "demo" }, base: 69, help_nearby: null },
);

fs.writeFileSync(path.join(outDir, "zones.json"), JSON.stringify({
  generated: new Date().toISOString().slice(0, 10),
  sources: ["© OpenStreetMap contributors (ODbL)", "YBS-Data by thantthet (CC BY-SA 4.0)"],
  formula: "base = 0.40*lighting + 0.35*crowd + 0.25*transport; zones with fewer than 3 reports never show red (display floor 40)",
  zones,
}));
// bus stops for search, with the zone each stop sits in
const stopOut = rows.map((r) => { const z = findZone(+r[2], +r[1]); return z && z.outId ? { id: r[0], name: r[3], name_mm: r[4], road: r[5], lat: +(+r[1]).toFixed(5), lng: +(+r[2]).toFixed(5), zone_id: z.outId } : null; }).filter(Boolean);
fs.writeFileSync(path.join(outDir, "stops.json"), JSON.stringify({ source: "YBS-Data by thantthet (CC BY-SA 4.0), May 2019", stops: stopOut }));
console.log("stops with zone", stopOut.length);
fs.writeFileSync(path.join(outDir, "townships.json"), JSON.stringify({
  townships: T.map((t) => ({ id: t.id, name: t.name, name_mm: t.name_mm, ward_coverage: Math.round(t.wardCoverage * 100), polygon: simplify(t.rs, 0.0002) })),
}));

// summary
console.log("townships", T.length, "wards used", zones.filter((z) => z.level === "ward").length, "fallback townships", fallback.map((t) => t.name + " " + Math.round(t.wardCoverage * 100) + "%").join(", ") || "none");
console.log("coverage", T.map((t) => t.name + " " + Math.round(t.wardCoverage * 100) + "%").join(", "));
const real = zones.filter((z) => !z.is_demo), col = (b) => (b >= 70 ? "green" : b >= 40 ? "yellow" : "red raw");
console.log("colours", real.reduce((m, z) => ((m[col(z.base)] = (m[col(z.base)] || 0) + 1), m), {}));
console.log("area km2 median", real.map((z) => z.area_km2).sort((a, b) => a - b)[real.length >> 1], "unnamed", real.filter((z) => !z.name || /^\d+$/.test(z.name)).length, "no Burmese", real.filter((z) => !z.name_mm).length);
