// Walking routes from the public FOSSGIS OSRM server (OpenStreetMap data), scored by the wards they pass.
import { pointInRing, type Polygon } from "./geo";

export type LatLng = { lat: number; lng: number };
export type RawRoute = { coords: number[][]; distance: number; duration: number };
export type ZoneLike = { id: string; polygon: Polygon };

const OSRM = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/";

async function fetchRoutes(points: LatLng[], alternatives: boolean): Promise<RawRoute[]> {
  const path = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
  const res = await fetch(`${OSRM}${path}?overview=full&geometries=geojson${alternatives ? "&alternatives=3" : ""}`);
  if (!res.ok) throw new Error("routing " + res.status);
  const j = await res.json();
  if (j.code !== "Ok") throw new Error("routing " + j.code);
  return j.routes.map((r: { geometry: { coordinates: number[][] }; distance: number; duration: number }) => ({ coords: r.geometry.coordinates, distance: r.distance, duration: r.duration }));
}

const R = 6371000, rad = Math.PI / 180;
export const metres = (a: number[], b: number[]) => R * Math.hypot((b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad), (b[1] - a[1]) * rad);

export function makeZoneLookup<T extends ZoneLike>(zones: T[]) {
  const boxed = zones.map((z) => {
    const pts = z.polygon.flat();
    return { z, w: Math.min(...pts.map((p) => p[0])), e: Math.max(...pts.map((p) => p[0])), s: Math.min(...pts.map((p) => p[1])), n: Math.max(...pts.map((p) => p[1])) };
  });
  return (lon: number, lat: number): T | undefined =>
    boxed.find((b) => lon >= b.w && lon <= b.e && lat >= b.s && lat <= b.n && b.z.polygon.some((r) => pointInRing(lon, lat, r)))?.z;
}

/** Distance-weighted average of zone scores along a route, plus the lowest-scoring zone passed. */
export function scoreRoute<T extends ZoneLike>(coords: number[][], zoneAt: (lon: number, lat: number) => T | undefined, scoreOf: (z: T) => number | null) {
  let sum = 0, len = 0, weakest: T | null = null, weakestScore = Infinity;
  const passed = new Map<string, number>();
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i], m = metres(a, b);
    const z = zoneAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    if (!z) continue;
    const sc = scoreOf(z); if (sc == null) continue;
    sum += sc * m; len += m; passed.set(z.id, (passed.get(z.id) ?? 0) + m);
    if (sc < weakestScore && m > 30) { weakestScore = sc; weakest = z; }
  }
  return { score: len ? sum / len : null, covered: len, weakest, weakestScore, zones: passed };
}

/**
 * Finds candidate walking routes: the service's own alternatives plus detours through a few
 * higher-scoring wards near the middle of the trip. Returns unique routes, at most 40% longer than the shortest.
 * `wide` searches further out (more detours, up to 80% longer), used when every normal route looks risky.
 */
export async function findRoutes<T extends ZoneLike & { centroid: number[] }>(start: LatLng, end: LatLng, goodZones: T[], wide = false): Promise<RawRoute[]> {
  const direct = await fetchRoutes([start, end], true);
  const shortest = Math.min(...direct.map((r) => r.distance));
  const mid = [(start.lng + end.lng) / 2, (start.lat + end.lat) / 2];
  const span = metres([start.lng, start.lat], [end.lng, end.lat]);
  const near = goodZones
    .map((z) => ({ z, d: metres(mid, z.centroid) }))
    .filter((v) => v.d < span * (wide ? 0.8 : 0.45))
    .sort((a, b) => a.d - b.d);
  // wide: skip the closest wards (already tried) and spread out over the next ones
  const vias = wide ? near.slice(4).filter((_, i) => i % 2 === 0).slice(0, 6) : near.slice(0, 4);
  const detours = await Promise.all(vias.map((v) => fetchRoutes([start, { lng: v.z.centroid[0], lat: v.z.centroid[1] }, end], false).catch(() => [] as RawRoute[])));
  const all = [...direct, ...detours.flat()].filter((r) => r.distance <= shortest * (wide ? 1.8 : 1.4));
  const seen = new Set<string>();
  return all.filter((r) => { const k = Math.round(r.distance / 20).toString(); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** One walking route between two points (used for the walks to and from a bus stop). */
export async function walkRoute(a: LatLng, b: LatLng): Promise<RawRoute> {
  return (await fetchRoutes([a, b], false))[0];
}

/** Nearest walkable path to a point: its street name, snapped location and distance in metres. */
export async function nearestPath(p: LatLng): Promise<{ name: string; location: LatLng; distance: number } | null> {
  try {
    const res = await fetch(`https://routing.openstreetmap.de/routed-foot/nearest/v1/foot/${p.lng.toFixed(6)},${p.lat.toFixed(6)}?number=1`);
    const j = await res.json();
    const w = j.waypoints?.[0];
    return w ? { name: w.name ?? "", location: { lng: w.location[0], lat: w.location[1] }, distance: w.distance } : null;
  } catch { return null; }
}
