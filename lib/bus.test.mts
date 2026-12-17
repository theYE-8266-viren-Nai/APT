// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planBus, type BusRoute, type BusStop } from "./bus.ts";

// A straight north–south line of stops about 550 m apart.
const stops: BusStop[] = Array.from({ length: 8 }, (_, k) => ({ id: "s" + k, name: "S" + k, name_mm: "", lat: 16.80 + k * 0.005, lng: 96.15 }));
const line: BusRoute = { id: "1", num: "၁", name: "Test line", color: "#405CAA", stops: stops.map((s) => s.id), shape: stops.map((s) => [s.lng, s.lat]) };

test("rides one line between the stops nearest each end", () => {
  const [p] = planBus({ lat: 16.8002, lng: 96.1510 }, { lat: 16.8348, lng: 96.1508 }, stops, [line]);
  assert.equal(p.board.id, "s0");
  assert.equal(p.alight.id, "s7");
  assert.equal(p.rideStops, 7);
  assert.ok(p.walkTo < 200 && p.walkFrom < 200);
  assert.ok(Math.abs(p.rideMetres - 3890) < 100, String(p.rideMetres));
});

test("works in the opposite direction of the stop list", () => {
  const [p] = planBus({ lat: 16.835, lng: 96.15 }, { lat: 16.80, lng: 96.15 }, stops, [line]);
  assert.equal(p.board.id, "s7");
  assert.equal(p.alight.id, "s0");
  assert.equal(p.ride[0][1], 16.835);
});

test("no bus for short trips or when no stop is near", () => {
  assert.deepEqual(planBus({ lat: 16.80, lng: 96.15 }, { lat: 16.805, lng: 96.15 }, stops, [line]), []);
  assert.deepEqual(planBus({ lat: 16.80, lng: 96.25 }, { lat: 16.835, lng: 96.25 }, stops, [line]), []);
});

test("finds a bus for the demo trip on the real YBS data", () => {
  const s = JSON.parse(readFileSync(new URL("../data/stops.json", import.meta.url), "utf8")).stops;
  const r = JSON.parse(readFileSync(new URL("../data/bus-routes.json", import.meta.url), "utf8")).routes;
  const plans = planBus({ lat: 16.82795, lng: 96.13044 }, { lat: 16.8545, lng: 96.1195 }, s, r);
  assert.ok(plans.length > 0);
  assert.ok(plans[0].walkTo <= 700 && plans[0].walkFrom <= 700);
});
