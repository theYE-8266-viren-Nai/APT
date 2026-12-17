import { test } from "node:test";
import assert from "node:assert/strict";
import { CELL, hotspots, hotspotsOnRoute, snapToCell, type CellReport } from "./hotspots.ts";

const now = new Date("2026-12-17T12:00:00Z");
const at = (id: string, lat: number, lng: number, device = id): CellReport => ({ id, zone_id: "z", category: "verbal", device_id: device, created_at: "2026-12-16T12:00:00Z", cell_lat: snapToCell(lat, lng).lat, cell_lng: snapToCell(lat, lng).lng });

test("snapping never keeps the exact point and stays within half a cell", () => {
  const p = { lat: 16.85123, lng: 96.13077 };
  const s = snapToCell(p.lat, p.lng);
  assert.notDeepEqual(s, p);
  assert.ok(Math.abs(s.lat - p.lat) <= CELL / 2 + 1e-9 && Math.abs(s.lng - p.lng) <= CELL / 2 + 1e-9);
  assert.deepEqual(snapToCell(16.85101, 96.13051), snapToCell(16.85139, 96.13149)); // same cell
});

test("a cell needs 3 reports to become a hotspot", () => {
  const two = [at("a", 16.8512, 96.1307), at("b", 16.8513, 96.1308)];
  assert.equal(hotspots(two, now).length, 0);
  const three = [...two, at("c", 16.8511, 96.1306)];
  const h = hotspots(three, now);
  assert.equal(h.length, 1);
  assert.equal(h[0].count, 3);
});

test("reports without a location are ignored", () => {
  const r: CellReport = { id: "x", zone_id: "z", category: "physical", device_id: "x", created_at: "2026-12-16T12:00:00Z" };
  assert.equal(hotspots([r, r, r], now).length, 0);
});

test("routes count hotspots they pass within 120 m", () => {
  const spots = hotspots([at("a", 16.8512, 96.1307), at("b", 16.8512, 96.1307), at("c", 16.8512, 96.1307)], now);
  assert.equal(hotspotsOnRoute([[96.1300, 16.8512], [96.1310, 16.8512]], spots).length, 1);
  assert.equal(hotspotsOnRoute([[96.1400, 16.8600], [96.1410, 16.8600]], spots).length, 0);
});
