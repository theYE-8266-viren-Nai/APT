// Builds data/route-demo.json: one fixed demo trip with two walking routes,
// the shortest and a lower-risk one that avoids lower-scoring wards.
// Usage: node scripts/build-route.js <osm.json> <zones.json> <out.json> [startLat,startLon] [endLat,endLon]
// Without an end point it tries destinations around the start and keeps the one where the routes differ most.
const fs = require("fs");
const [osmP, zonesP, outP, startArg, endArg] = process.argv.slice(2);
const R = 6371000, rad = Math.PI / 180;
const dist = (a, b, c, d) => R * Math.hypot((d - b) * rad * Math.cos(((a + c) / 2) * rad), (c - a) * rad);
const pip = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };

const start = (startArg || "16.82795,96.13044").split(",").map(Number); // Hledan bus stop
const zones = JSON.parse(fs.readFileSync(zonesP)).zones.filter((z) => !z.is_demo);
for (const z of zones) { const pts = z.polygon.flat(); z.bb = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]; }
const zoneAt = (lon, lat) => zones.find((z) => lon >= z.bb[0] && lon <= z.bb[1] && lat >= z.bb[2] && lat <= z.bb[3] && z.polygon.some((r) => pip(lon, lat, r)));

// walking graph within ~4 km of the start
const box = { s: start[0] - 0.04, n: start[0] + 0.04, w: start[1] - 0.04, e: start[1] + 0.04 };
const walk = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|trunk)(_link)?$/;
const nodes = new Map(); // key -> {lat, lon, edges: [{to, len, zone}]}
const key = (p) => p.lat.toFixed(6) + "," + p.lon.toFixed(6);
for (const e of JSON.parse(fs.readFileSync(osmP)).elements) {
  if (e.type !== "way" || !e.geometry || !walk.test((e.tags || {}).highway || "")) continue;
  const g = e.geometry;
  if (!g.some((p) => p.lat > box.s && p.lat < box.n && p.lon > box.w && p.lon < box.e)) continue;
  for (let i = 1; i < g.length; i++) {
    const a = g[i - 1], b = g[i], ka = key(a), kb = key(b);
    if (!nodes.has(ka)) nodes.set(ka, { lat: a.lat, lon: a.lon, edges: [] });
    if (!nodes.has(kb)) nodes.set(kb, { lat: b.lat, lon: b.lon, edges: [] });
    const len = dist(a.lat, a.lon, b.lat, b.lon), z = zoneAt((a.lon + b.lon) / 2, (a.lat + b.lat) / 2);
    const edge = { len, zone: z ? z.id : null, base: z ? z.base : 50 };
    nodes.get(ka).edges.push({ to: kb, ...edge }); nodes.get(kb).edges.push({ to: ka, ...edge });
  }
}
const nearest = (lat, lon) => { let best = null, bd = Infinity; for (const [k, n] of nodes) { const d = dist(lat, lon, n.lat, n.lon); if (d < bd && n.edges.length) { bd = d; best = k; } } return best; };

// Dijkstra with a simple binary heap
function route(from, to, weight) {
  const D = new Map([[from, 0]]), P = new Map(), heap = [[0, from]];
  const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, k] = pop(); if (k === to) break; if (d > (D.get(k) ?? Infinity)) continue;
    for (const e of nodes.get(k).edges) { const nd = d + weight(e); if (nd < (D.get(e.to) ?? Infinity)) { D.set(e.to, nd); P.set(e.to, [k, e]); push([nd, e.to]); } }
  }
  if (!P.has(to)) return null;
  const path = [], segs = []; let k = to;
  while (k !== from) { const [prev, e] = P.get(k); path.push(k); segs.push(e); k = prev; }
  path.push(from); path.reverse(); segs.reverse();
  return { coords: path.map((k) => [+nodes.get(k).lon.toFixed(6), +nodes.get(k).lat.toFixed(6)]), segs };
}
const summarise = (r) => {
  const length = r.segs.reduce((s, e) => s + e.len, 0);
  const byZone = new Map(); for (const e of r.segs) if (e.zone) byZone.set(e.zone, (byZone.get(e.zone) || 0) + e.len);
  const avg = r.segs.reduce((s, e) => s + e.len * e.base, 0) / length;
  return { length_m: Math.round(length), avgBase: avg, zones: [...byZone].map(([zone_id, m]) => ({ zone_id, metres: Math.round(m) })) };
};
// lower-risk cost: metres through a zone count more the lower its base score
const riskWeight = (e) => e.len * (1 + 3 * Math.pow(Math.max(0, 75 - e.base) / 75, 1.5));

const from = nearest(start[0], start[1]);
let candidates = [];
if (endArg) candidates = [endArg.split(",").map(Number)];
else for (let a = 0; a < 360; a += 20) for (const km of [1.2, 1.6, 2, 2.4]) candidates.push([start[0] + (km / 111) * Math.cos(a * rad), start[1] + (km / (111 * Math.cos(start[0] * rad))) * Math.sin(a * rad)]);

let best = null;
for (const c of candidates) {
  const to = nearest(c[0], c[1]); if (!to) continue;
  const a = route(from, to, (e) => e.len), b = route(from, to, riskWeight); if (!a || !b) continue;
  const sa = summarise(a), sb = summarise(b);
  const gain = sb.avgBase - sa.avgBase, extra = sb.length_m / sa.length_m - 1;
  const score = extra <= 0.35 && sa.length_m > 1000 ? gain : -1;
  if (!best || score > best.score) best = { score, a, b, sa, sb, to };
}
const endZone = zoneAt(nodes.get(best.to).lon, nodes.get(best.to).lat);
const startZone = zoneAt(start[1], start[0]);
console.log("shortest", best.sa.length_m, "m avg", best.sa.avgBase.toFixed(1), "| lower-risk", best.sb.length_m, "m avg", best.sb.avgBase.toFixed(1), "| end", endZone && endZone.name, endZone && endZone.township);
fs.writeFileSync(outP, JSON.stringify({
  note: "Demo trip. Routes computed from OpenStreetMap roads; risk uses the wards' estimated base scores. Walking only.",
  start: { label: "Hledan bus stop", label_mm: "လှည်းတန်း မှတ်တိုင်", zone_id: startZone && startZone.id, coord: best.a.coords[0] },
  end: { label: endZone ? endZone.name : "Destination", label_mm: endZone ? endZone.name_mm : null, zone_id: endZone && endZone.id, coord: best.a.coords[best.a.coords.length - 1] },
  routes: [
    { id: "shortest", label: "Shortest", label_mm: "အတိုဆုံး", coords: best.a.coords, length_m: best.sa.length_m, zones: best.sa.zones },
    { id: "lower-risk", label: "Lower reported risk", label_mm: "အန္တရာယ် နည်းသည်ဟု အစီရင်ခံ", coords: best.b.coords, length_m: best.sb.length_m, zones: best.sb.zones },
  ],
}));
