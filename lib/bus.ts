// "Take the bus instead": walk to a nearby YBS stop, ride one bus line, walk from a stop near the destination.
// Pure planning over YBS-Data (CC BY-SA 4.0, May 2019). No transfers and no timetable: the data has none.

export type BusStop = { id: string; name: string; name_mm: string; lat: number; lng: number };
export type BusRoute = { id: string; num: string; name: string; color: string; stops: string[]; shape: number[][] };
export type BusPlan = {
  route: BusRoute;
  board: BusStop;
  alight: BusStop;
  rideStops: number; // stops travelled
  ride: number[][]; // [lon, lat] line of the ride
  rideMetres: number;
  walkTo: number; // straight-line metres from start to the boarding stop
  walkFrom: number; // straight-line metres from the alighting stop to the destination
};

const R = 6371000, rad = Math.PI / 180;
/** Metres between two [lon, lat] points (equirectangular, fine at city scale). */
export const dist = (a: number[], b: number[]) => R * Math.hypot((b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad), (b[1] - a[1]) * rad);
const lineLength = (line: number[][]) => line.reduce((s, p, i) => (i ? s + dist(line[i - 1], p) : 0), 0);

function nearestIndex(line: number[][], p: number[]) {
  let best = 0, bd = Infinity;
  line.forEach((q, i) => { const d = dist(q, p); if (d < bd) { bd = d; best = i; } });
  return best;
}

/** The ride's line: the route's drawn shape between the two stops, or the stops joined in order if the shape looks wrong. */
function rideLine(route: BusRoute, i: number, j: number, byId: Map<string, BusStop>) {
  const seq = (i < j ? route.stops.slice(i, j + 1) : route.stops.slice(j, i + 1).reverse()).map((id) => byId.get(id)!).map((s) => [s.lng, s.lat]);
  const viaStops = lineLength(seq);
  const a = nearestIndex(route.shape, seq[0]), b = nearestIndex(route.shape, seq[seq.length - 1]);
  const cut = a <= b ? route.shape.slice(a, b + 1) : route.shape.slice(b, a + 1).reverse();
  const viaShape = lineLength(cut);
  return cut.length > 1 && viaShape > viaStops * 0.8 && viaShape < viaStops * 1.5 ? cut : seq;
}

/**
 * Single-bus options from a to b, best first. A stop counts as nearby within `maxWalk` metres
 * in a straight line. Buses run both ways, so a route's stop list is used in either direction.
 * Options are ranked by walking distance (weighted ×3) plus distance ridden, one per bus line.
 */
export function planBus(a: { lat: number; lng: number }, b: { lat: number; lng: number }, stops: BusStop[], routes: BusRoute[], maxWalk = 700, limit = 2): BusPlan[] {
  const A = [a.lng, a.lat], B = [b.lng, b.lat];
  const span = dist(A, B);
  if (span < 800) return []; // too short to be worth a bus
  const byId = new Map(stops.map((s) => [s.id, s]));
  const near = (p: number[]) => new Map(stops.map((s) => [s.id, dist(p, [s.lng, s.lat])] as const).filter(([, d]) => d <= maxWalk));
  const nearA = near(A), nearB = near(B);
  if (!nearA.size || !nearB.size) return [];

  const best = new Map<string, { cost: number; i: number; j: number; wa: number; wb: number }>();
  for (const r of routes) {
    // distance along the route to each stop, so a ride is measured along the road, not as the crow flies
    const along = [0];
    for (let k = 1; k < r.stops.length; k++) { const p = byId.get(r.stops[k - 1])!, q = byId.get(r.stops[k])!; along.push(along[k - 1] + dist([p.lng, p.lat], [q.lng, q.lat])); }
    r.stops.forEach((sa, i) => {
      const wa = nearA.get(sa); if (wa == null) return;
      r.stops.forEach((sb, j) => {
        const wb = nearB.get(sb); if (wb == null || i === j) return;
        const s1 = byId.get(sa)!, s2 = byId.get(sb)!;
        const hop = dist([s1.lng, s1.lat], [s2.lng, s2.lat]);
        const ridden = Math.abs(along[j] - along[i]);
        if (hop < span * 0.5 || ridden > span * 2) return; // most of the way, without a long loop
        const cost = 3 * (wa + wb) + ridden;
        const cur = best.get(r.id);
        if (!cur || cost < cur.cost) best.set(r.id, { cost, i, j, wa, wb });
      });
    });
  }
  const byRoute = new Map(routes.map((r) => [r.id, r]));
  const plans = [...best.entries()].sort((x, y) => x[1].cost - y[1].cost).map(([id, c]) => {
    const route = byRoute.get(id)!;
    const ride = rideLine(route, c.i, c.j, byId);
    return { route, board: byId.get(route.stops[c.i])!, alight: byId.get(route.stops[c.j])!, rideStops: Math.abs(c.j - c.i), ride, rideMetres: lineLength(ride), walkTo: c.wa, walkFrom: c.wb };
  });
  // skip lines that use the same pair of stops as a better option
  const seen = new Set<string>();
  return plans.filter((p) => { const k = p.board.id + ">" + p.alight.id; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, limit);
}
