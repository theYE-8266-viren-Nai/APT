// Approximate report locations. A tapped point is snapped to the centre of a ~165 m grid cell
// before it is saved, so no exact pin is ever stored. A cell becomes a visible "hotspot"
// only once it holds 3 or more reports (same threshold as zones, to protect the first reporters).
import { reportWeight, type Report } from "./scoring.ts";

export const CELL = 0.0015; // degrees, about 165 m north–south and 160 m east–west in Yangon
export const HOTSPOT_MIN = 3;

export type CellReport = Report & { cell_lat?: number | null; cell_lng?: number | null };
export type Hotspot = { key: string; lat: number; lng: number; count: number; weight: number };

/** Snap a point to the centre of its grid cell. */
export function snapToCell(lat: number, lng: number) {
  const c = (v: number) => Number(((Math.floor(v / CELL) + 0.5) * CELL).toFixed(5));
  return { lat: c(lat), lng: c(lng) };
}

/** Cells with at least HOTSPOT_MIN reports, with their summed report weight W. */
export function hotspots(reports: CellReport[], now: Date): Hotspot[] {
  const cells = new Map<string, Hotspot>();
  for (const r of reports) {
    if (r.cell_lat == null || r.cell_lng == null) continue;
    const key = `${r.cell_lat.toFixed(5)},${r.cell_lng.toFixed(5)}`;
    const h = cells.get(key) ?? { key, lat: r.cell_lat, lng: r.cell_lng, count: 0, weight: 0 };
    h.count += 1;
    h.weight += reportWeight(r, reports, now);
    cells.set(key, h);
  }
  return [...cells.values()].filter((h) => h.count >= HOTSPOT_MIN && h.weight > 0);
}

/** Hotspots a route passes within `radius` metres of. */
export function hotspotsOnRoute(coords: number[][], spots: Hotspot[], radius = 120): Hotspot[] {
  const rad = Math.PI / 180, R = 6371000;
  const near = (h: Hotspot) => coords.some(([lon, lat]) => R * Math.hypot((lon - h.lng) * rad * Math.cos(lat * rad), (lat - h.lat) * rad) <= radius);
  return spots.filter(near);
}
