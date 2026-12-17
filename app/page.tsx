"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import zonesData from "@/data/zones.json";
import sampleData from "@/data/sample-reports.json";
import townshipData from "@/data/townships.json";
import stopData from "@/data/stops.json";
import routeData from "@/data/route-demo.json";
import { createClient } from "@/lib/supabase/client";
import { findContaining, makeProjection, type Polygon } from "@/lib/geo";
import { scoreZone, type Category, type Colour, type Report, type ZoneScore } from "@/lib/scoring";

// ---------- data
type Zone = {
  id: string;
  name: string;
  name_mm?: string | null;
  level: "ward" | "township" | "demo";
  township_id?: string;
  township?: string;
  township_mm?: string | null;
  is_demo: boolean;
  polygon: Polygon;
  lighting: { value: number; source: string };
  crowd: { value: number; level: string; source: string };
  transport: { value: number; source: string };
  base: number;
  help_nearby: { police: number; hospital: number; clinic: number; pharmacy: number } | null;
};
type Township = { id: string; name: string; name_mm: string | null; polygon: Polygon };
type Stop = { id: string; name: string; name_mm: string; road: string; lat: number; lng: number; zone_id: string };
type StoredReport = Report & { time_of_day: string };
type Lang = "en" | "my";

const zones = zonesData.zones as Zone[];
const zoneById = new Map(zones.map((z) => [z.id, z]));
const realZones = zones.filter((z) => !z.is_demo);
const demoZones = zones.filter((z) => z.is_demo);
const townships = townshipData.townships as Township[];
const stops = stopData.stops as Stop[];
const seedReports = sampleData.reports as StoredReport[];

const geo = makeProjection(townships.map((t) => t.polygon));
const townshipPaths = townships.map((t) => ({ ...t, d: geo.path(t.polygon) }));
const zonePaths = realZones.map((z) => ({ z, d: geo.path(z.polygon) }));
type Route = { id: string; label: string; label_mm: string; coords: number[][]; length_m: number; zones: { zone_id: string; metres: number }[] };
const trip = routeData as { start: { label: string; label_mm: string; coord: number[] }; end: { label: string; label_mm: string | null; coord: number[] }; routes: Route[] };
const routeLine = (c: number[][]) => c.map((p) => geo.project(p).map((v) => v.toFixed(1)).join(",")).join(" ");
const tripView = geo.viewFor([trip.routes.map((r) => r.coords)], 0.15);

// ---------- words
const T = {
  en: {
    tagline: "Check an area before you go. Report what happened, anonymously.",
    search: "Search a ward, township or bus stop",
    locate: "My location", locating: "Finding you…", locateFail: "Couldn’t get your location.", outside: "You seem to be outside the mapped area.",
    allYangon: "All Yangon", tapTownship: "Tap a township to zoom in", tapWard: "Tap a ward for details",
    lower: "Lower reported risk", care: "Use care", higher: "Higher reported risk", nodata: "Not enough data",
    pick: "Pick an area", pickBody: "Search, tap the map, or use your location to see an area’s score and the reasons behind it.",
    why: "Why this score", help: "Help nearby", report: "Report an incident here", shareTrip: "Share my trip",
    simulated: "simulated", demo: "Demo", tryDemo: "Try the demo zones (synthetic data)", demoSub: "Demo zone, synthetic data",
    conditionsOnly: (n: number) => `Based on conditions only (${n === 1 ? "1 report" : n + " reports"} so far). Reports count once there are 3.`, withReports: "Conditions minus recent reports.",
    reportsWord: (n: number) => (n === 1 ? "1 report" : `${n} reports`),
    wholeTownship: "Whole township: ward boundaries aren’t mapped here.",
    riskAlert: "Recent reports here. Take extra care and share your trip with someone you trust.",
    alerts: "Recent reports", alertsEmpty: "Reports show here once a zone has 3 or more, to protect the people who report.",
    live: "Live", connecting: "Connecting…", offline: "Offline: new reports stay on this phone",
    how: "How scores work",
    howBody: "Each area starts with an estimate from map data: how much of it is main road (a stand-in for lighting, since street lights aren’t mapped), how busy it is, and how close bus stops are. Once 3 people report incidents there, recent reports lower the score. Scores show reported risk, not whether a place is safe.",
    sos: "SOS", map: "Map", alertsTab: "Reports", reportTab: "Report",
    formTitle: "Report an incident", formZone: "Where", formWhat: "What happened?", formWhen: "When", formSubmit: "Submit anonymously", formDone: "Report added ✓",
    formNote: "No name or exact location is stored. Please don’t include anyone’s name.", formPhoto: "Add photo (simulated, never public)",
    times: { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" },
    close: "Close", stop: "Bus stop", ward: "Ward", township: "Township",
    help_: { police: "police", hospital: "hospital", clinic: "clinic", pharmacy: "pharmac" } as Record<string, string>,
    sosTitle: "You’re not alone.", sosNote: "SOS is simulated in this prototype. It does not contact anyone or call emergency services.",
    sosCall: "Call emergency services", sosShare: "Share live location with a trusted contact",
    route: "Compare routes (demo trip)", routeSub: "Walking from Hledan bus stop to a ward in Hlaing. One fixed trip for the demo.",
    showRoute: "Show on map", hideRoute: "Hide routes", min: "min walk", routeScore: "Route score", weakest: "Lowest-scoring area on the way",
    suggested: "Suggested", routeNote: "Route scores average the areas you walk through, weighted by distance. They use estimates and reports, and are not a guarantee of safety.",
  },
  my: {
    tagline: "မသွားမီ နေရာကို စစ်ကြည့်ပါ။ ဖြစ်ခဲ့သည်ကို အမည်မဖော်ဘဲ အစီရင်ခံပါ။",
    search: "ရပ်ကွက်၊ မြို့နယ် သို့မဟုတ် ဘတ်စ်ကားမှတ်တိုင် ရှာရန်",
    locate: "ကျွန်ုပ်၏တည်နေရာ", locating: "ရှာနေသည်…", locateFail: "တည်နေရာ မရရှိပါ။", outside: "မြေပုံဧရိယာ အပြင်ဘက်တွင် ရှိနေပုံရသည်။",
    allYangon: "ရန်ကုန်တစ်မြို့လုံး", tapTownship: "မြို့နယ်ကို နှိပ်၍ ချဲ့ကြည့်ပါ", tapWard: "ရပ်ကွက်ကို နှိပ်၍ အသေးစိတ်ကြည့်ပါ",
    lower: "အန္တရာယ် နည်းသည်ဟု အစီရင်ခံ", care: "သတိထားပါ", higher: "အန္တရာယ် များသည်ဟု အစီရင်ခံ", nodata: "အချက်အလက် မလုံလောက်",
    pick: "နေရာတစ်ခုကို ရွေးပါ", pickBody: "ရှာပါ၊ မြေပုံကို နှိပ်ပါ၊ သို့မဟုတ် သင့်တည်နေရာကို သုံးပါ။",
    why: "ဤအမှတ်ရရှိရသည့် အကြောင်း", help: "အနီးရှိ အကူအညီ", report: "ဤနေရာတွင် ဖြစ်ရပ်ကို အစီရင်ခံမည်", shareTrip: "ခရီးစဉ်ကို မျှဝေမည်",
    simulated: "စမ်းသပ်", demo: "နမူနာ", tryDemo: "နမူနာဇုန်များ (စမ်းသပ်ဒေတာ)", demoSub: "နမူနာဇုန်၊ စမ်းသပ်ဒေတာ",
    conditionsOnly: (n: number) => `အခြေအနေများပေါ်တွင်သာ အခြေခံသည် (အစီရင်ခံချက် ${n} ခု)။ ၃ ခုရှိမှ ထည့်တွက်သည်။`, withReports: "အခြေအနေမှ လတ်တလော အစီရင်ခံချက်များကို နုတ်ထားသည်။",
    reportsWord: (n: number) => `အစီရင်ခံချက် ${n} ခု`,
    wholeTownship: "မြို့နယ်တစ်ခုလုံး - ဤနေရာတွင် ရပ်ကွက်နယ်နိမိတ် မရှိသေးပါ။",
    riskAlert: "မကြာသေးမီက အစီရင်ခံချက်များ ရှိသည်။ သတိထားပြီး ယုံကြည်ရသူကို ခရီးစဉ် မျှဝေပါ။",
    alerts: "လတ်တလော အစီရင်ခံချက်များ", alertsEmpty: "အစီရင်ခံသူများကို ကာကွယ်ရန် ဇုန်တစ်ခုတွင် ၃ ခုနှင့်အထက် ရှိမှသာ ပြသည်။",
    live: "တိုက်ရိုက်", connecting: "ချိတ်ဆက်နေသည်…", offline: "အော့ဖ်လိုင်း - ဤဖုန်းတွင်သာ သိမ်းသည်",
    how: "အမှတ်တွက်ပုံ",
    howBody: "နေရာတိုင်းကို မြေပုံဒေတာမှ ခန့်မှန်းထားသည် - လမ်းမကြီး အချိုး (လမ်းမီး ဒေတာမရှိ၍)၊ လူစည်ကားမှု နှင့် ဘတ်စ်ကားမှတ်တိုင် အကွာအဝေး။ လူ ၃ ဦး အစီရင်ခံပြီးနောက် လတ်တလော အစီရင်ခံချက်များက အမှတ်ကို လျှော့ချသည်။ အမှတ်သည် အစီရင်ခံထားသော အန္တရာယ်ကိုသာ ပြသည်၊ လုံခြုံကြောင်း အာမမခံပါ။",
    sos: "SOS", map: "မြေပုံ", alertsTab: "အစီရင်ခံချက်", reportTab: "အစီရင်ခံ",
    formTitle: "ဖြစ်ရပ်ကို အစီရင်ခံပါ", formZone: "နေရာ", formWhat: "ဘာဖြစ်ခဲ့သလဲ?", formWhen: "အချိန်", formSubmit: "အမည်မဖော်ဘဲ ပို့မည်", formDone: "ပို့ပြီးပါပြီ ✓",
    formNote: "အမည် သို့မဟုတ် တိကျသောနေရာကို မသိမ်းပါ။ မည်သူ၏အမည်ကိုမျှ မထည့်ပါနှင့်။", formPhoto: "ဓာတ်ပုံ (စမ်းသပ်၊ အများမမြင်ရ)",
    times: { morning: "မနက်", afternoon: "နေ့လယ်", evening: "ညနေ", night: "ည" },
    close: "ပိတ်မည်", stop: "မှတ်တိုင်", ward: "ရပ်ကွက်", township: "မြို့နယ်",
    help_: { police: "ရဲ", hospital: "ဆေးရုံ", clinic: "ဆေးခန်း", pharmacy: "ဆေးဆိုင်" },
    sosTitle: "သင်တစ်ယောက်တည်း မဟုတ်ပါ။", sosNote: "ဤစမ်းသပ်ဗားရှင်းတွင် SOS သည် စမ်းသပ်ချက်သာ ဖြစ်သည်။ မည်သူ့ကိုမျှ ဆက်သွယ်မည် မဟုတ်ပါ။",
    sosCall: "အရေးပေါ်ဌာနကို ခေါ်မည်", sosShare: "ယုံကြည်ရသူနှင့် တည်နေရာ မျှဝေမည်",
    route: "လမ်းကြောင်းများ နှိုင်းယှဉ်ရန် (နမူနာခရီး)", routeSub: "လှည်းတန်းမှတ်တိုင်မှ လှိုင်မြို့နယ်ရှိ ရပ်ကွက်တစ်ခုသို့ လမ်းလျှောက်ခြင်း။ နမူနာအတွက် ခရီးတစ်ခုသာ။",
    showRoute: "မြေပုံတွင် ပြမည်", hideRoute: "လမ်းကြောင်း ဖျောက်မည်", min: "မိနစ် လမ်းလျှောက်", routeScore: "လမ်းကြောင်း အမှတ်", weakest: "လမ်းတစ်လျှောက် အမှတ်အနိမ့်ဆုံးနေရာ",
    suggested: "အကြံပြု", routeNote: "လမ်းကြောင်းအမှတ်သည် ဖြတ်သွားသော နေရာများ၏ ပျမ်းမျှ ဖြစ်သည်။ ခန့်မှန်းချက်နှင့် အစီရင်ခံချက်များကို အသုံးပြုပြီး လုံခြုံမှုကို အာမမခံပါ။",
  },
};

const categoryWords: Record<Category, Record<Lang, string>> = {
  verbal: { en: "Verbal harassment", my: "စကားဖြင့် နှောင့်ယှက်ခြင်း" },
  following: { en: "Being followed", my: "နောက်ယောင်ခံလိုက်ခြင်း" },
  physical: { en: "Physical harassment", my: "ကိုယ်ထိလက်ရောက် နှောင့်ယှက်ခြင်း" },
};
const scoreColour = (v: number): Colour => (v >= 70 ? "green" : v >= 40 ? "yellow" : "red");
const colourClass: Record<Colour, string> = { green: "safe", yellow: "caution", red: "unsafe", grey: "nodata" };

// Plain-language reasons behind a zone's base score.
function reasons(z: Zone, lang: Lang): string[] {
  const l = z.lighting.value, my = lang === "my";
  const light = l >= 55
    ? (my ? "လမ်းမကြီးများ များသည် - အလင်းရောင် ပိုကောင်းနိုင်သည်" : "Mostly main roads, likely better lit")
    : l >= 40 ? (my ? "လမ်းမကြီးနှင့် လမ်းကြားများ ရောနှော" : "Mix of main roads and side streets")
    : (my ? "လမ်းကြားများ များသည် - ညဘက် မှောင်နိုင်သည်" : "Mostly side streets, may be darker at night");
  const crowd = z.crowd.level === "packed"
    ? (my ? "အလွန်စည်ကားသည် - လူအုပ်ထဲတွင်လည်း နှောင့်ယှက်မှု ဖြစ်နိုင်သည်" : "Very busy. Harassment also happens in crowds")
    : z.crowd.level === "moderate" ? (my ? "ဆိုင်များနှင့် ဘတ်စ်ကားများ အသင့်အတင့်ရှိ" : "Some shops and buses around")
    : (my ? "တိတ်ဆိတ်သည် - ဆိုင်နှင့် ဘတ်စ်ကား နည်း" : "Quiet, few shops or buses");
  const bus = my ? `လမ်းများ၏ ${Math.round(z.transport.value)}% သည် ဘတ်စ်ကားမှတ်တိုင်နှင့် မီတာ ၅၀၀ အတွင်း` : `${Math.round(z.transport.value)}% of streets within 500 m of a bus stop`;
  const est = z.is_demo ? (my ? " (နမူနာ)" : " (demo)") : (my ? " (ခန့်မှန်း)" : " (estimated)");
  return [light + est, crowd + est, bus];
}

function timeAgo(iso: string, now: Date, lang: Lang) {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (lang === "my") return mins < 60 ? `${mins} မိနစ်အကြာ` : mins < 1440 ? `${Math.round(mins / 60)} နာရီအကြာ` : `${Math.round(mins / 1440)} ရက်အကြာ`;
  return mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.round(mins / 60)} hr ago` : `${Math.round(mins / 1440)} days ago`;
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
    shield: "M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z M9 12l2 2 4-4",
    plus: "M12 5v14M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    phone: "M6 3h3l1.4 4-2 1.4a16 16 0 0 0 5.2 5.2l1.4-2 4 1.4v3c0 1.1-.9 2-2 2C10.4 18 6 13.6 6 8V5c0-1.1.9-2 2-2Z",
    image: "M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm3 12 3-3 2 2 2-2 3 3M15.5 8.5h.01",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
    locate: "M12 2v3M12 19v3M2 12h3M19 12h3M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    back: "M15 6l-6 6 6 6",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

type Result = { key: string; label: string; sub: string; kind: "township" | "ward" | "stop"; zone: Zone };

// ---------- page
export default function Home() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [lang, setLang] = useState<Lang>("en");
  const t = T[lang];
  const my = lang === "my";

  const [localReports, setLocalReports] = useState<StoredReport[]>([]);
  const [remoteReports, setRemoteReports] = useState<StoredReport[]>([]);
  const [db, setDb] = useState<"connecting" | "live" | "offline">("connecting");
  const reports = useMemo(() => [...seedReports, ...remoteReports, ...localReports], [remoteReports, localReports]);
  const [now, setNow] = useState(() => new Date());
  const [deviceId, setDeviceId] = useState("device-pending");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [myPoint, setMyPoint] = useState<[number, number] | null>(null);
  const [composer, setComposer] = useState(false);
  const [sos, setSos] = useState(false);
  const [form, setForm] = useState<{ zone: string; category: Category | null; time: string }>({ zone: "demo-a", category: null, time: "evening" });
  const [shared, setShared] = useState(false);
  const [showTrip, setShowTrip] = useState(false);
  const detailRef = useRef<HTMLElement>(null);

  // anonymous but distinct: a random ID kept only on this device
  useEffect(() => {
    let id = window.localStorage.getItem("satecha-device");
    if (!id) { id = "dev-" + Math.random().toString(36).slice(2, 10); window.localStorage.setItem("satecha-device", id); }
    setDeviceId(id);
  }, []);

  // shared reports: public view without device ids, refreshed every 10 s
  async function loadRemote() {
    try {
      const { data, error } = await createClient().from("reports_public").select("id, zone_id, category, time_of_day, created_at, verified").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      setRemoteReports((data ?? []).map((d) => ({ ...d, device_id: "shared-" + d.id }) as StoredReport));
      setDb("live");
      setNow(new Date());
    } catch { setDb("offline"); }
  }
  useEffect(() => { loadRemote(); const timer = window.setInterval(loadRemote, 10000); return () => window.clearInterval(timer); }, []);

  const scores = useMemo(() => {
    const out: Record<string, ZoneScore> = {};
    for (const z of zones) out[z.id] = scoreZone(z, reports, now);
    return out;
  }, [reports, now]);

  const selected = selectedId ? zoneById.get(selectedId) ?? null : null;
  const s = selected ? scores[selected.id] : null;
  const focusTownship = townships.find((x) => x.id === focus) ?? null;
  const viewBox = showTrip ? tripView : focusTownship ? geo.viewFor([focusTownship.polygon]) : geo.fullView;
  // live route scores: distance-weighted average of current zone scores, so new reports change them
  const routeStats = trip.routes.map((r) => {
    let sum = 0, len = 0, weakest: Zone | null = null, weakestScore = Infinity;
    for (const { zone_id, metres } of r.zones) {
      const sc = scores[zone_id]?.score; if (sc == null) continue;
      sum += sc * metres; len += metres;
      if (sc < weakestScore) { weakestScore = sc; weakest = zoneById.get(zone_id) ?? null; }
    }
    return { route: r, score: len ? sum / len : 0, minutes: Math.round(r.length_m / 80), weakest, weakestScore };
  });
  const bestRoute = routeStats.reduce((a, b) => (b.score > a.score ? b : a));
  const zName = (z: Zone) => (my && z.name_mm ? z.name_mm : z.name);
  const tName = (z: Zone) => (my && z.township_mm ? z.township_mm : z.township ?? "");
  const status = (c: Colour) => (c === "green" ? t.lower : c === "yellow" ? t.care : c === "red" ? t.higher : t.nodata);

  function select(z: Zone, scroll = true) {
    setSelectedId(z.id);
    setFocus(z.township_id ?? null);
    setQuery("");
    if (scroll && window.matchMedia("(max-width: 900px)").matches) window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  function tapZone(z: Zone) {
    if (!focus && !showTrip && z.level === "ward") { setFocus(z.township_id ?? null); return; } // first tap zooms into the township
    select(z);
  }

  // search over townships, wards and bus stops, in English or Burmese
  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hit = (v?: string | null) => !!v && v.toLowerCase().includes(q);
    const out: Result[] = [];
    for (const tw of townships) if (hit(tw.name) || hit(tw.name_mm)) {
      const z = realZones.find((x) => x.township_id === tw.id && x.level === "township") ?? realZones.find((x) => x.township_id === tw.id);
      if (z) out.push({ key: "t" + tw.id, label: my && tw.name_mm ? tw.name_mm : tw.name, sub: T[lang].township, kind: "township", zone: z });
    }
    for (const z of realZones) if (z.level === "ward" && (hit(z.name) || hit(z.name_mm))) out.push({ key: "w" + z.id, label: my && z.name_mm ? z.name_mm : z.name, sub: `${T[lang].ward} · ${my && z.township_mm ? z.township_mm : z.township}`, kind: "ward", zone: z });
    const seen = new Set<string>();
    for (const st of stops) if ((hit(st.name) || hit(st.name_mm)) && !seen.has(st.name + st.zone_id)) {
      const z = zoneById.get(st.zone_id); if (!z) continue;
      seen.add(st.name + st.zone_id);
      out.push({ key: "s" + st.id, label: my ? st.name_mm : st.name, sub: `${T[lang].stop} · ${my && z.name_mm ? z.name_mm : z.name}, ${my && z.township_mm ? z.township_mm : z.township}`, kind: "stop", zone: z });
    }
    return out.slice(0, 8);
  }, [query, lang, my]);

  function pickResult(r: Result) {
    if (r.kind === "township" && r.zone.level === "ward") { setFocus(r.zone.township_id ?? null); setSelectedId(null); setQuery(""); return; }
    select(r.zone);
  }

  function locate() {
    if (!navigator.geolocation) { setLocMsg(t.locateFail); return; }
    setLocMsg(t.locating);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lon, latitude: lat } = pos.coords;
        const z = findContaining(realZones, lon, lat);
        if (!z) { setLocMsg(t.outside); setMyPoint(null); return; }
        setMyPoint([lon, lat]); setLocMsg(null); select(z);
      },
      () => setLocMsg(t.locateFail),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  // privacy rule: details only for zones with 3+ reports
  const visibleReports = reports
    .filter((r) => scores[r.zone_id]?.reportCount >= 3)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 6);

  function openComposer(zoneId?: string) {
    setForm((f) => ({ ...f, zone: zoneId ?? selected?.id ?? f.zone, category: null }));
    setComposer(true);
  }
  async function submitReport() {
    if (!form.category) return;
    const row = { zone_id: form.zone, category: form.category, time_of_day: form.time, device_id: deviceId };
    let saved = false;
    if (db === "live") { const { error } = await createClient().from("reports").insert(row); if (!error) { saved = true; await loadRemote(); } }
    if (!saved) setLocalReports((c) => [{ ...row, id: "local-" + Date.now(), created_at: new Date().toISOString() }, ...c]);
    setNow(new Date());
    const z = zoneById.get(form.zone); if (z) select(z, false);
    setShared(true);
    window.setTimeout(() => { setComposer(false); setShared(false); }, 900);
  }

  const groups = useMemo(() => {
    const g = new Map<string, Zone[]>();
    for (const z of [...realZones].sort((a, b) => (a.township ?? "").localeCompare(b.township ?? "") || a.name.localeCompare(b.name))) {
      const k = z.township ?? ""; if (!g.has(k)) g.set(k, []); g.get(k)!.push(z);
    }
    return [...g.entries()];
  }, []);

  const myXY = myPoint ? geo.project(myPoint) : null;
  const help = selected?.help_nearby;
  const helpItems = help ? (Object.keys(help) as (keyof typeof help)[]).filter((k) => help[k] > 0) : [];

  return (
    <main className={"app " + theme} lang={my ? "my" : "en"}>
      <header className="topbar">
        <a className="brand" href="#top"><span className="brand-mark">✦</span>SATE CHA</a>
        <div className="top-actions">
          <button className="chip" type="button" onClick={() => setLang(my ? "en" : "my")} aria-label="Switch language">{my ? "EN" : "မြန်မာ"}</button>
          <button className="chip" type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "Light" : "Dark"}</button>
          <button className="sos-chip" type="button" onClick={() => setSos(true)}><Icon name="shield" />{t.sos}</button>
        </div>
      </header>

      <p className="tagline" id="top">{t.tagline}</p>

      <div className="search">
        <Icon name="search" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} />
        {results.length > 0 && (
          <ul className="results">
            {results.map((r) => (
              <li key={r.key}><button type="button" onClick={() => pickResult(r)}>
                <span className={"dot " + colourClass[scores[r.zone.id].colour]} />
                <span><b>{r.label}</b><small>{r.sub}</small></span>
              </button></li>
            ))}
          </ul>
        )}
      </div>

      <div className="layout">
        <section className="map-card" aria-label={t.map}>
          <div className="map-top">
            {showTrip
              ? <button className="chip" type="button" onClick={() => setShowTrip(false)}><Icon name="back" />{t.hideRoute}</button>
              : focusTownship
              ? <button className="chip" type="button" onClick={() => { setFocus(null); setSelectedId(null); }}><Icon name="back" />{t.allYangon}</button>
              : <span className="hint">{t.tapTownship}</span>}
            {!showTrip && focusTownship && <b className="map-title">{my && focusTownship.name_mm ? focusTownship.name_mm : focusTownship.name}</b>}
            <button className="chip" type="button" onClick={locate}><Icon name="locate" />{t.locate}</button>
          </div>
          {locMsg && <p className="loc-msg" role="status">{locMsg}</p>}
          <svg className="map" viewBox={viewBox} role="group" aria-label="Yangon wards coloured by reported risk">
            {townshipPaths.map((tw) => <path key={"bg" + tw.id} d={tw.d} className="tw-bg" />)}
            {zonePaths.map(({ z, d }) => {
              const off = !showTrip && !!focus && z.township_id !== focus;
              return (
                <path key={z.id} d={d}
                  className={"zone " + colourClass[scores[z.id].colour] + (z.id === selectedId ? " selected" : "") + (off ? " dim" : "")}
                  role="button" tabIndex={off ? -1 : 0}
                  aria-label={`${z.name}, ${z.township}: ${status(scores[z.id].colour)}`}
                  onClick={() => tapZone(z)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapZone(z); } }}>
                  <title>{zName(z) + (z.level === "ward" ? " · " + tName(z) : "")}</title>
                </path>
              );
            })}
            {townshipPaths.map((tw) => <path key={"ln" + tw.id} d={tw.d} className={"tw-line" + (tw.id === focus ? " on" : "")} />)}
            {showTrip && routeStats.map((rs) => <polyline key={rs.route.id} points={routeLine(rs.route.coords)} className={"route " + (rs === bestRoute ? "best" : "alt")} />)}
            {showTrip && [trip.start.coord, trip.end.coord].map((c, i) => { const [x, y] = geo.project(c); return <circle key={i} cx={x} cy={y} r={2.2} className={i ? "trip-end" : "trip-start"} />; })}
            {myXY && <circle cx={myXY[0]} cy={myXY[1]} r={focus ? 3 : 7} className="me" />}
          </svg>
          <div className="map-foot">
            <div className="legend"><span><i className="dot safe" />{t.lower}</span><span><i className="dot caution" />{t.care}</span><span><i className="dot unsafe" />{t.higher}</span></div>
            {focus && <span className="hint">{t.tapWard}</span>}
          </div>
        </section>

        <aside className="side">
          <section className="card detail" ref={detailRef} aria-live="polite">
            {!selected || !s ? (
              <div className="detail-empty">
                <h2>{t.pick}</h2>
                <p className="muted">{t.pickBody}</p>
                <p className="small muted">{t.tryDemo}</p>
                <div className="demo-row">{demoZones.map((z) => <button key={z.id} type="button" className="chip" onClick={() => select(z)}><i className={"dot " + colourClass[scores[z.id].colour]} />{zName(z)}</button>)}</div>
              </div>
            ) : (
              <>
                <div className="detail-head">
                  <div className={"score " + colourClass[s.colour]}><b>{s.score == null ? "–" : Math.round(s.score)}</b></div>
                  <div className="detail-title">
                    <h2>{zName(selected)}{selected.is_demo && <span className="tag">{t.demo}</span>}</h2>
                    <p className="muted small">{selected.level === "ward" ? tName(selected) : selected.level === "township" ? t.wholeTownship : t.demoSub}</p>
                    <p className={"status " + colourClass[s.colour]}><i className={"dot " + colourClass[s.colour]} />{status(s.colour)}</p>
                  </div>
                  <button className="icon-btn" type="button" onClick={() => setSelectedId(null)} aria-label={t.close}><Icon name="close" /></button>
                </div>
                {s.riskAlert && <div className="risk" role="alert"><Icon name="bell" />{t.riskAlert}</div>}
                <h3>{t.why}</h3>
                <ul className="reasons">
                  {reasons(selected, lang).map((r) => <li key={r}>{r}</li>)}
                  <li>{s.state === "reported" ? `${t.withReports} ${t.reportsWord(s.reportCount)} (−${s.penalty.toFixed(1)})` : t.conditionsOnly(s.reportCount)}</li>
                </ul>
                {helpItems.length > 0 && help && (
                  <><h3>{t.help}</h3><p className="help">{helpItems.map((k) => <span key={k}>{help[k]} {t.help_[k]}{!my && k === "pharmacy" ? (help[k] > 1 ? "ies" : "y") : !my && help[k] > 1 && k !== "police" ? "s" : ""}</span>)}</p></>
                )}
                <div className="actions">
                  <button className="primary" type="button" onClick={() => openComposer(selected.id)}><Icon name="plus" />{t.report}</button>
                  <button className="secondary" type="button" disabled><Icon name="pin" />{t.shareTrip} ({t.simulated})</button>
                </div>
              </>
            )}
          </section>

          <section className="card trip" id="route">
            <div className="feed-head"><h2>{t.route}</h2><span className="tag">{t.demo}</span></div>
            <p className="muted small">{t.routeSub}</p>
            <ul className="route-list">
              {routeStats.map((rs) => (
                <li key={rs.route.id} className={rs === bestRoute ? "best" : "alt"}>
                  <span className="route-swatch" />
                  <div className="route-text">
                    <b>{my ? rs.route.label_mm : rs.route.label}{rs === bestRoute && <span className="tag">{t.suggested}</span>}</b>
                    <small>{(rs.route.length_m / 1000).toFixed(1)} km · {rs.minutes} {t.min}</small>
                    {rs.weakest && <small>{t.weakest}: {zName(rs.weakest)}, {tName(rs.weakest)} ({Math.round(rs.weakestScore)})</small>}
                  </div>
                  <div className={"route-score " + colourClass[scoreColour(rs.score)]}><b>{Math.round(rs.score)}</b><small>{t.routeScore}</small></div>
                </li>
              ))}
            </ul>
            <button className={showTrip ? "secondary wide" : "primary wide"} type="button" onClick={() => { setShowTrip(!showTrip); setFocus(null); if (!showTrip) window.scrollTo({ top: 0, behavior: "smooth" }); }}>{showTrip ? t.hideRoute : t.showRoute}</button>
            <p className="muted small">{t.routeNote}</p>
          </section>

          <section className="card feed" id="reports">
            <div className="feed-head"><h2>{t.alerts}</h2><span className={"sync " + db}><i />{db === "live" ? t.live : db === "connecting" ? t.connecting : t.offline}</span></div>
            {visibleReports.length === 0 && <p className="muted small">{t.alertsEmpty}</p>}
            <ul className="feed-list">
              {visibleReports.map((r) => {
                const z = zoneById.get(r.zone_id);
                return (
                  <li key={r.id}><button type="button" onClick={() => z && select(z)}>
                    <span className={"feed-icon " + (r.category === "verbal" ? "warm" : "hot")}><Icon name="bell" /></span>
                    <span className="feed-text"><b>{categoryWords[r.category][lang]}</b><small>{z ? zName(z) + (z.level === "ward" ? ", " + tName(z) : "") : ""} · {t.times[r.time_of_day as keyof typeof t.times] ?? r.time_of_day} · {timeAgo(r.created_at, now, lang)}</small></span>
                    {z?.is_demo && <span className="tag">{t.demo}</span>}
                  </button></li>
                );
              })}
            </ul>
          </section>

          <details className="card how"><summary>{t.how}</summary><p>{t.howBody}</p><p className="muted small">© OpenStreetMap contributors (ODbL) · YBS-Data by thantthet (CC BY-SA 4.0)</p></details>
        </aside>
      </div>

      <nav className="bottom-nav" aria-label="Main">
        <a href="#top"><Icon name="pin" />{t.map}</a>
        <a href="#reports"><Icon name="bell" />{t.alertsTab}</a>
        <button type="button" className="nav-report" onClick={() => openComposer()}><span><Icon name="plus" /></span>{t.reportTab}</button>
        <button type="button" onClick={() => setSos(true)}><Icon name="shield" />{t.sos}</button>
      </nav>

      {composer && (
        <div className="backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setComposer(false); }}>
          <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="form-title">
            <div className="sheet-head"><h2 id="form-title">{t.formTitle}</h2><button className="icon-btn" type="button" onClick={() => setComposer(false)} aria-label={t.close}><Icon name="close" /></button></div>
            <label className="field">{t.formZone}
              <select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })}>
                <optgroup label={t.demo}>{demoZones.map((z) => <option key={z.id} value={z.id}>{zName(z)}</option>)}</optgroup>
                {groups.map(([tw, zs]) => <optgroup key={tw} label={tw}>{zs.map((z) => <option key={z.id} value={z.id}>{z.level === "township" ? tw : zName(z)}</option>)}</optgroup>)}
              </select>
            </label>
            <fieldset className="field"><legend>{t.formWhat}</legend>
              <div className="choices">{(Object.keys(categoryWords) as Category[]).map((c) => <button key={c} type="button" aria-pressed={form.category === c} className={form.category === c ? "on" : ""} onClick={() => setForm({ ...form, category: c })}>{categoryWords[c][lang]}</button>)}</div>
            </fieldset>
            <fieldset className="field"><legend>{t.formWhen}</legend>
              <div className="choices four">{(Object.keys(t.times) as (keyof typeof t.times)[]).map((k) => <button key={k} type="button" aria-pressed={form.time === k} className={form.time === k ? "on" : ""} onClick={() => setForm({ ...form, time: k })}>{t.times[k]}</button>)}</div>
            </fieldset>
            <button className="ghost" type="button" disabled><Icon name="image" />{t.formPhoto}</button>
            <p className="note"><Icon name="shield" />{t.formNote}</p>
            <button className="primary wide" type="button" onClick={submitReport} disabled={!form.category}>{shared ? t.formDone : t.formSubmit}</button>
          </section>
        </div>
      )}

      {sos && (
        <div className="backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSos(false); }}>
          <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sos-title">
            <div className="sheet-head"><h2 id="sos-title">{t.sosTitle}</h2><button className="icon-btn" type="button" onClick={() => setSos(false)} aria-label={t.close}><Icon name="close" /></button></div>
            <p className="note warn"><Icon name="shield" />{t.sosNote}</p>
            <button className="sos-action" type="button"><Icon name="phone" /><span>{t.sosCall}</span><small>{t.simulated}</small></button>
            <button className="sos-action" type="button"><Icon name="pin" /><span>{t.sosShare}</span><small>{t.simulated}</small></button>
            <button className="secondary wide" type="button" onClick={() => setSos(false)}>{t.close}</button>
          </section>
        </div>
      )}
    </main>
  );
}
