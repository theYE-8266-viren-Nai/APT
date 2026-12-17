// Map geometry helpers: projection to SVG coordinates and point-in-polygon lookup.

export type Polygon = number[][][]; // rings of [lon, lat]

export function makeProjection(polygons: Polygon[], width = 1000) {
  const pts = polygons.flatMap((p) => p.flat());
  const minLon = Math.min(...pts.map((p) => p[0]));
  const maxLon = Math.max(...pts.map((p) => p[0]));
  const minLat = Math.min(...pts.map((p) => p[1]));
  const maxLat = Math.max(...pts.map((p) => p[1]));
  const kx = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const scale = width / ((maxLon - minLon) * kx);
  const height = Math.round((maxLat - minLat) * scale);
  const project = ([lon, lat]: number[]): [number, number] => [(lon - minLon) * kx * scale, (maxLat - lat) * scale];
  const path = (poly: Polygon) =>
    poly.map((ring) => "M" + ring.map((p) => project(p).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("");
  const viewFor = (polys: Polygon[], padRatio = 0.08) => {
    const xy = polys.flatMap((p) => p.flat()).map(project);
    const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const size = Math.max(x1 - x0, y1 - y0, 25);
    const pad = size * padRatio;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = size / 2 + pad;
    return `${(cx - half).toFixed(1)} ${(cy - half).toFixed(1)} ${(2 * half).toFixed(1)} ${(2 * half).toFixed(1)}`;
  };
  return { width, height, project, path, viewFor, fullView: `0 0 ${width} ${height}` };
}

export function pointInRing(lon: number, lat: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function findContaining<T extends { polygon: Polygon }>(items: T[], lon: number, lat: number): T | undefined {
  return items.find((it) => it.polygon.some((ring) => pointInRing(lon, lat, ring)));
}
