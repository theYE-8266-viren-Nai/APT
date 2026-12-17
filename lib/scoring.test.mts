// Run with: npm test   (Node's built-in test runner, no extra packages)
import { test } from "node:test";
import assert from "node:assert/strict";
import { baseScore, scoreZone, type Report } from "./scoring.ts";

const now = new Date("2026-12-18T10:00:00+06:30");
const zone = {
  id: "demo-a",
  lighting: { value: 100 },
  crowd: { value: 50 },
  transport: { value: 80 },
};

let n = 0;
const r = (category: Report["category"], device: string, daysAgo: number): Report => ({
  id: "t" + ++n,
  zone_id: "demo-a",
  category,
  device_id: device,
  created_at: new Date(now.getTime() - daysAgo * 86400000).toISOString(),
});

// 3 sample reports with W = 3.5: two verified verbal (1 + 1), one unverified physical (1.5)
const sample = [r("verbal", "d1", 4), r("verbal", "d2", 2), r("physical", "d3", 3)];

test("base from CONTEXT.md example", () => {
  assert.equal(baseScore(zone), 77.5);
});

test("2 reports: conditions only, green", () => {
  const s = scoreZone(zone, sample.slice(0, 2), now);
  assert.equal(s.state, "conditions-only");
  assert.equal(s.score, 77.5);
  assert.equal(s.colour, "green");
});

test("3 sample reports: W 3.5, score 70.5, green", () => {
  const s = scoreZone(zone, sample, now);
  assert.equal(s.weight, 3.5);
  assert.equal(s.score, 70.5);
  assert.equal(s.colour, "green");
});

test("new unverified following report today: 68.5, yellow", () => {
  const s = scoreZone(zone, [...sample, r("following", "d4", 0)], now);
  assert.equal(s.weight, 4.5);
  assert.equal(s.score, 68.5);
  assert.equal(s.colour, "yellow");
});

test("second user reports following: 62.5, yellow", () => {
  const s = scoreZone(zone, [...sample, r("following", "d4", 0), r("following", "d5", 0)], now);
  assert.equal(s.weight, 7.5);
  assert.equal(s.score, 62.5);
  assert.equal(s.colour, "yellow");
});

test("same device twice does not verify", () => {
  const s = scoreZone(zone, [...sample, r("following", "d4", 0), r("following", "d4", 0)], now);
  assert.equal(s.weight, 5.5);
});

test("very high weight: 37.5, red with risk alert", () => {
  const many = Array.from({ length: 8 }, (_, i) => r("physical", "x" + i, 1));
  const s = scoreZone(zone, many, now);
  assert.equal(s.penalty, 40);
  assert.equal(s.score, 37.5);
  assert.equal(s.colour, "red");
  assert.equal(s.riskAlert, true);
});

test("low base with no reports never shows red", () => {
  const low = { id: "low", lighting: { value: 30 }, crowd: { value: 20 }, transport: { value: 0 } };
  const s = scoreZone(low, [], now);
  assert.equal(s.colour, "yellow");
  assert.equal(s.riskAlert, false);
});

test("missing lighting or crowd: grey, not enough data", () => {
  const s = scoreZone({ id: "x", lighting: null, crowd: { value: 50 }, transport: { value: 80 } }, [], now);
  assert.equal(s.state, "no-data");
  assert.equal(s.colour, "grey");
});

test("score never below 0", () => {
  const tiny = { id: "demo-a", lighting: { value: 20 }, crowd: { value: 20 }, transport: { value: 0 } };
  const many = Array.from({ length: 8 }, (_, i) => r("physical", "y" + i, 1));
  assert.equal(scoreZone(tiny, many, now).score, 0);
});
