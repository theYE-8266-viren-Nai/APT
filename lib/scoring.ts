// Safety index scoring. A plain formula, not AI. See CONTEXT.md section 4.
//
// Base  = 0.40 × Lighting + 0.35 × Crowd + 0.25 × Transport
// Score = Base − min(40, 2 × W)   (penalty only once a zone has 3+ reports)
// W     = Σ severity × recency × trust
//
// Decided 17 Dec: a zone with fewer than 3 reports never shows red. Its colour
// uses max(Base, 40), so the red risk alert needs real reports.

export type Category = "verbal" | "following" | "physical";

export type Report = {
  id: string;
  zone_id: string;
  category: Category;
  device_id: string;
  created_at: string; // ISO date
  verified?: boolean; // set by the database view, which hides device ids
};

export type Factor = { value: number | null } | null | undefined;

export type ZoneFactors = {
  lighting: Factor;
  crowd: Factor;
  transport: Factor;
};

export type Colour = "green" | "yellow" | "red" | "grey";
export type ScoreState = "no-data" | "conditions-only" | "reported";

export type ZoneScore = {
  state: ScoreState;
  colour: Colour;
  base: number | null;
  score: number | null; // unrounded
  penalty: number;
  weight: number; // W
  reportCount: number;
  riskAlert: boolean;
};

export const MIN_REPORTS = 3;
export const GREEN_AT = 70;
export const RED_BELOW = 40;
export const MAX_PENALTY = 40;

const DAY = 24 * 60 * 60 * 1000;
const SEVERITY: Record<Category, number> = { verbal: 1, following: 2, physical: 3 };

export function baseScore(f: ZoneFactors): number | null {
  const l = f.lighting?.value;
  const c = f.crowd?.value;
  if (l == null || c == null) return null; // no lighting or crowd data
  const t = f.transport?.value ?? 0;
  return 0.4 * l + 0.35 * c + 0.25 * t;
}

export function recency(createdAt: string, now: Date): number {
  const age = (now.getTime() - new Date(createdAt).getTime()) / DAY;
  if (age <= 7) return 1;
  if (age <= 30) return 0.5;
  if (age <= 90) return 0.25;
  return 0;
}

/** Verified when a different device reported the same category in the same zone within 7 days. */
export function isVerified(report: Report, all: Report[]): boolean {
  if (report.verified !== undefined) return report.verified;
  const t = new Date(report.created_at).getTime();
  return all.some(
    (o) =>
      o.id !== report.id &&
      o.zone_id === report.zone_id &&
      o.category === report.category &&
      o.device_id !== report.device_id &&
      Math.abs(new Date(o.created_at).getTime() - t) <= 7 * DAY,
  );
}

export function reportWeight(report: Report, zoneReports: Report[], now: Date): number {
  const trust = isVerified(report, zoneReports) ? 1 : 0.5;
  return SEVERITY[report.category] * recency(report.created_at, now) * trust;
}

export function colourFor(value: number): Colour {
  if (value >= GREEN_AT) return "green";
  if (value >= RED_BELOW) return "yellow";
  return "red";
}

export function scoreZone(zone: ZoneFactors & { id: string }, reports: Report[], now: Date = new Date()): ZoneScore {
  const zoneReports = reports.filter((r) => r.zone_id === zone.id);
  const reportCount = zoneReports.length;
  const base = baseScore(zone);
  if (base == null) {
    return { state: "no-data", colour: "grey", base: null, score: null, penalty: 0, weight: 0, reportCount, riskAlert: false };
  }
  if (reportCount < MIN_REPORTS) {
    const colour = colourFor(Math.max(base, RED_BELOW));
    return { state: "conditions-only", colour, base, score: base, penalty: 0, weight: 0, reportCount, riskAlert: false };
  }
  const weight = zoneReports.reduce((sum, r) => sum + reportWeight(r, zoneReports, now), 0);
  const penalty = Math.min(MAX_PENALTY, 2 * weight);
  const score = Math.max(0, base - penalty);
  const colour = colourFor(score);
  return { state: "reported", colour, base, score, penalty, weight, reportCount, riskAlert: colour === "red" };
}
