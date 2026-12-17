"use client";

// Street map (OpenStreetMap tiles) with wards drawn as a coloured layer.
import { useEffect, useRef } from "react";
import L from "leaflet";

export type MapZone = { id: string; polygon: number[][][]; label: string };
export type MapRoute = { id: string; coords: number[][]; best: boolean; bus?: string }; // bus: line colour of a bus ride
export type LatLng = { lat: number; lng: number };
type Pin = LatLng & { snapped?: LatLng; snapGap?: number };

type Props = {
  zones: MapZone[];
  townships: { id: string; polygon: number[][][] }[];
  colours: Record<string, string>; // zone id -> css colour
  selectedId: string | null;
  theme: "dark" | "light";
  picking: boolean;
  onMapClick: (p: LatLng, zoom: number) => void;
  onZoneClick: (id: string, p: LatLng) => void;
  routes: MapRoute[];
  start: Pin | null;
  end: Pin | null;
  me: LatLng | null;
  fit: { key: number; bounds: [number, number][] } | null; // [lat, lng] points to fit
  hotspots: { key: string; lat: number; lng: number; count: number; weight: number }[];
  hotspotLabel: (n: number) => string;
  contributionLevels: Record<string, number>;
};

// Standard OpenStreetMap tiles (light use, with attribution). Dark mode inverts them with CSS.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const toLatLngs = (poly: number[][][]) => poly.map((ring) => ring.map(([lon, lat]) => [lat, lon] as [number, number]));
// Fill fades as you zoom in so street names stay readable; the ward outline keeps its colour.
const fillAt = (zoom: number) => (zoom <= 12 ? 0.42 : zoom === 13 ? 0.3 : zoom === 14 ? 0.2 : zoom === 15 ? 0.12 : 0.06);
const pin = (cls: string, text: string) => L.divIcon({ className: "", html: `<div class="map-pin ${cls}">${text}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
const wardCentre = (poly: number[][][]) => {
  const ring = poly[0] ?? [];
  if (!ring.length) return null;
  const sum = ring.reduce((a, [lng, lat]) => ({ lng: a.lng + lng, lat: a.lat + lat }), { lng: 0, lat: 0 });
  return { lat: sum.lat / ring.length, lng: sum.lng / ring.length };
};
const contributionIcon = (level: number) => L.divIcon({ className: "", html: `<div class="contribution-bars" aria-hidden="true"><i style="height:${Math.max(28, level * .55)}%"></i><i style="height:${Math.max(35, level * .82)}%"></i><i style="height:${Math.max(24, level * .64)}%"></i><i style="height:${Math.max(42, level)}%"></i></div>`, iconSize: [30, 30], iconAnchor: [15, 27] });

export default function LeafletMap(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const zoneLayers = useRef(new Map<string, L.Polygon>());
  const overlay = useRef<L.LayerGroup | null>(null);
  const hotLayer = useRef<L.LayerGroup | null>(null);
  const contributionLayer = useRef<L.LayerGroup | null>(null);
  const townshipLayers = useRef<L.Polygon[]>([]);
  const zoneRenderer = useRef<L.Canvas | null>(null);
  const routeRenderer = useRef<L.Canvas | null>(null);
  const cb = useRef(p);
  cb.current = p;

  // create once
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { preferCanvas: true, zoomControl: true, attributionControl: true }).setView([16.85, 96.15], 12);
    map.current = m;
    tiles.current = L.tileLayer(TILE_URL, { attribution: ATTRIB, maxZoom: 19, className: "osm-tiles" }).addTo(m);
    const renderer = L.canvas({ padding: 0.3, tolerance: 4 });
    zoneRenderer.current = renderer;
    // Routes and pins draw on their own canvas in a pane that ignores the pointer.
    // Without this, that canvas sits on top of the ward canvas and swallows clicks,
    // so wards could not be selected after a route or "My location" was shown.
    const routePane = m.createPane("routes");
    routePane.style.zIndex = "450";
    routePane.style.pointerEvents = "none";
    routeRenderer.current = L.canvas({ pane: "routes", padding: 0.3 });
    for (const z of cb.current.zones) {
      const layer = L.polygon(toLatLngs(z.polygon), { renderer, weight: 0.8, fillOpacity: 0.32, color: "#160d28", fillColor: "#888" });
      layer.bindTooltip(z.label, { sticky: true, direction: "top", className: "zone-tip" });
      layer.on("click", (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        if (cb.current.picking) cb.current.onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng }, m.getZoom());
        else cb.current.onZoneClick(z.id, { lat: e.latlng.lat, lng: e.latlng.lng });
      });
      layer.addTo(m);
      zoneLayers.current.set(z.id, layer);
    }
    townshipLayers.current = cb.current.townships.map((t) => L.polygon(toLatLngs(t.polygon), { renderer, interactive: false, fill: false, weight: 2, color: "#ed4f83", opacity: 0.7 }).addTo(m));
    m.on("zoomend", () => restyle.current());
    hotLayer.current = L.layerGroup().addTo(m);
    contributionLayer.current = L.layerGroup().addTo(m);
    overlay.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => { if (cb.current.picking) cb.current.onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng }, m.getZoom()); });
    const pts = cb.current.townships.flatMap((t) => t.polygon.flat()).map(([lon, lat]) => [lat, lon] as [number, number]);
    m.fitBounds(L.latLngBounds(pts), { padding: [10, 10] });
    return () => { m.remove(); map.current = null; zoneLayers.current.clear(); };
  }, []);

  // theme: dark mode darkens the tiles via CSS
  useEffect(() => { el.current?.classList.toggle("dark-tiles", p.theme === "dark"); }, [p.theme]);

  // zone colours, selection and zoom-dependent styling
  const restyle = useRef(() => {});
  restyle.current = () => {
    const m = map.current; if (!m) return;
    const z = m.getZoom(), close = z >= 15, fill = fillAt(z);
    const { colours, selectedId, theme } = cb.current;
    for (const [id, layer] of zoneLayers.current) {
      const sel = id === selectedId, c = colours[id] ?? "#888";
      layer.setStyle({
        fillColor: c,
        fillOpacity: sel ? Math.max(fill, 0.12) : fill,
        // zoomed out: thin dark separators; zoomed in: outline in the zone's own colour
        color: sel ? (theme === "dark" ? "#ed4f83" : "#24152f") : close ? c : theme === "dark" ? "#160d28" : "#ffffff",
        weight: sel ? 4 : close ? 2.5 : 0.6,
        opacity: sel ? 1 : close ? 0.85 : 0.6,
      });
      if (sel) layer.bringToFront();
    }
    for (const t of townshipLayers.current) t.setStyle({ weight: z >= 14 ? 1.5 : 2, opacity: z >= 15 ? 0.45 : 0.7 });
  };
  useEffect(() => { restyle.current(); }, [p.colours, p.selectedId, p.theme]);

  // cursor while picking
  useEffect(() => { el.current?.classList.toggle("picking", p.picking); }, [p.picking]);

  // routes and pins
  useEffect(() => {
    const g = overlay.current; if (!g) return;
    g.clearLayers();
    const sorted = [...p.routes].sort((a, b) => Number(a.best) - Number(b.best) || Number(!!a.bus) - Number(!!b.bus)); // best on top, bus ride above its walks
    for (const r of sorted) {
      const ll = r.coords.map(([lon, lat]) => [lat, lon] as [number, number]);
      if (r.bus) {
        L.polyline(ll, { renderer: routeRenderer.current ?? undefined, color: "#ffffff", weight: 10, opacity: 0.9, interactive: false }).addTo(g);
        L.polyline(ll, { renderer: routeRenderer.current ?? undefined, color: r.bus, weight: 6, opacity: 1, interactive: false }).addTo(g);
        for (const end of [ll[0], ll[ll.length - 1]]) L.circleMarker(end, { renderer: routeRenderer.current ?? undefined, radius: 7, color: r.bus, weight: 4, fillColor: "#ffffff", fillOpacity: 1, interactive: false }).addTo(g);
      } else if (r.best) {
        L.polyline(ll, { renderer: routeRenderer.current ?? undefined, color: "#ffffff", weight: 9, opacity: 0.9, interactive: false }).addTo(g);
        L.polyline(ll, { renderer: routeRenderer.current ?? undefined, color: "#ed4f83", weight: 6, opacity: 1, interactive: false }).addTo(g);
      } else {
        L.polyline(ll, { renderer: routeRenderer.current ?? undefined, color: p.theme === "dark" ? "#f6bd76" : "#8a5a00", weight: 5, opacity: 0.95, dashArray: "2 10", interactive: false }).addTo(g);
      }
    }
    // dotted link from a pin to the nearest walkable path, when they are apart
    for (const pt of [p.start, p.end]) if (pt?.snapped && (pt.snapGap ?? 0) > 15) L.polyline([[pt.lat, pt.lng], [pt.snapped.lat, pt.snapped.lng]], { renderer: routeRenderer.current ?? undefined, color: "#ffffff", weight: 3, dashArray: "1 7", opacity: 0.9, interactive: false }).addTo(g);
    if (p.start) L.marker([p.start.lat, p.start.lng], { icon: pin("start", "A"), interactive: false }).addTo(g);
    if (p.end) L.marker([p.end.lat, p.end.lng], { icon: pin("end", "B"), interactive: false }).addTo(g);
    if (p.me) L.circleMarker([p.me.lat, p.me.lng], { renderer: routeRenderer.current ?? undefined, radius: 8, color: "#fff", weight: 2, fillColor: "#4aa3ff", fillOpacity: 1, interactive: false }).addTo(g);
  }, [p.routes, p.start, p.end, p.me, p.theme]);

  // reported hotspots: soft circles about one grid cell wide, never exact points
  useEffect(() => {
    const g = hotLayer.current; if (!g) return;
    g.clearLayers();
    for (const h of p.hotspots) {
      const strength = Math.min(1, h.weight / 10);
      L.circle([h.lat, h.lng], { renderer: zoneRenderer.current ?? undefined, radius: 140, stroke: false, fillColor: "#f15d6d", fillOpacity: 0.18 + 0.25 * strength, interactive: true })
        .bindTooltip(p.hotspotLabel(h.count), { direction: "top", className: "zone-tip" }).addTo(g);
      L.circle([h.lat, h.lng], { renderer: zoneRenderer.current ?? undefined, radius: 70, stroke: false, fillColor: "#f15d6d", fillOpacity: 0.25 + 0.3 * strength, interactive: false }).addTo(g);
    }
  }, [p.hotspots, p.hotspotLabel]);

  useEffect(() => {
    const g = contributionLayer.current; if (!g) return;
    g.clearLayers();
    for (const [id, level] of Object.entries(p.contributionLevels)) {
      const zone = p.zones.find((item) => item.id === id);
      const point = zone ? wardCentre(zone.polygon) : null;
      if (!zone || !point) continue;
      L.marker([point.lat, point.lng], { icon: contributionIcon(level), interactive: false, opacity: .82 }).bindTooltip(`${zone.label}<br><small>Simulated contributions</small>`, { direction: "top", className: "zone-tip" }).addTo(g);
    }
  }, [p.contributionLevels, p.zones]);


  // fit to a requested area
  useEffect(() => {
    if (!p.fit || !map.current || !p.fit.bounds.length) return;
    map.current.fitBounds(L.latLngBounds(p.fit.bounds), { padding: [30, 30], maxZoom: 17 });
  }, [p.fit]);

  return <div ref={el} className="leaflet-host" role="application" aria-label="Map of Yangon wards coloured by reported risk" />;
}
