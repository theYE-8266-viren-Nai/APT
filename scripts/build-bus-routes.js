// Builds data/bus-routes.json from YBS-Data (CC BY-SA 4.0): each route's stop sequence
// (only stops in data/stops.json, the city area) and its drawn shape, rounded to 5 decimals.
// Usage: node scripts/build-bus-routes.js data/ybs/data data
const fs = require("fs");
const path = require("path");
const [src = "data/ybs/data", out = "data"] = process.argv.slice(2);
const known = new Set(JSON.parse(fs.readFileSync(path.join(out, "stops.json"), "utf8")).stops.map((s) => s.id));
const dir = path.join(src, "routes");
const routes = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const stops = (r.stops || []).map(String).filter((id) => known.has(id));
  if (stops.length < 2) continue;
  const num = (r.name.match(/^\(([^)]+)\)/) || [])[1] || r.route_id;
  routes.push({
    id: String(r.route_id),
    num, // Burmese numerals, as printed on the bus
    name: r.name.replace(/^\([^)]+\)\s*/, ""),
    color: "#" + (r.color || "405CAA"),
    stops,
    shape: r.shape.geometry.coordinates.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]),
  });
}
routes.sort((a, b) => Number(a.id) - Number(b.id) || a.id.localeCompare(b.id));
fs.writeFileSync(path.join(out, "bus-routes.json"), JSON.stringify({ source: "YBS-Data by thantthet (CC BY-SA 4.0), May 2019", routes }));
console.log(routes.length, "routes");
