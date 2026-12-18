"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import zonesData from "@/data/zones.json";
import sampleData from "@/data/sample-reports.json";
import townshipData from "@/data/townships.json";
import stopData from "@/data/stops.json";
import { createClient, publicClient } from "@/lib/supabase/client";
import { type Polygon } from "@/lib/geo";
import { findRoutes, makeZoneLookup, nearestPath, scoreRoute, walkRoute, type LatLng, type RawRoute } from "@/lib/routing";
import { planBus, type BusPlan, type BusRoute } from "@/lib/bus";
import { hotspots, hotspotsOnRoute, snapToCell, type Hotspot } from "@/lib/hotspots";
import { evidencePath, uuid } from "@/lib/evidence";
import SafetySheet, { EvidencePicker, type SafetyView } from "@/components/SafetySheet";
import { scoreZone, type Category, type Colour, type Report, type ZoneScore } from "@/lib/scoring";
import AssistantPanel from "@/components/AssistantPanel";
import AccountSheet, { useAccount } from "@/components/AccountSheet";
import CommunityPanel from "@/components/CommunityPanel";

const LeafletMap = dynamic(() => import("@/components/LeafletMap"), { ssr: false, loading: () => <div className="leaflet-host loading">Loading map…</div> });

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
type StoredReport = Report & { time_of_day: string; cell_lat?: number | null; cell_lng?: number | null };
type Lang = "en" | "my";
type Place = LatLng & { label: string; snapGap?: number; snapped?: LatLng };
type RouteOption = { id: string; coords: number[][]; distance: number; minutes: number; score: number; weakest: Zone | null; weakestScore: number; hot: number; role: "lower" | "shortest" | "alt" };
type RawBus = { plan: BusPlan; legs: RawRoute[] };
type BusOption = { id: string; plan: BusPlan; legs: number[][][]; walkMetres: number; walkMinutes: number; rideMinutes: number; score: number; weakest: Zone | null; weakestScore: number; hot: number };
// A walking route is "risky" when even the best one found scores below this, or passes a reported hotspot.
const RISKY_BELOW = 40;

const zones = zonesData.zones as Zone[];
const zoneById = new Map(zones.map((z) => [z.id, z]));
const realZones = zones.filter((z) => !z.is_demo);
const demoZones = zones.filter((z) => z.is_demo);
const townships = townshipData.townships as Township[];
const stops = stopData.stops as Stop[];
const seedReports = sampleData.reports as StoredReport[];
type Comment = { id: string; zone_id: string; body: string; created_at: string; mine?: boolean };
const seedComments = (sampleData as { comments?: Comment[] }).comments ?? [];
const seedCommentIds = new Set(seedComments.map((c) => c.id));
// Block things that look like phone numbers or NRC numbers before posting.
const looksPersonal = (text: string) => /\d[\d\s-]{6,}\d/.test(text) || /\d{1,2}\s*\/\s*[A-Za-z\u1000-\u109F]+\s*\(/.test(text);
const zoneAt = makeZoneLookup(realZones);
const centroid = (z: Zone) => { const r = z.polygon[0]; return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]; };
const mapZones = realZones.map((z) => ({ id: z.id, polygon: z.polygon, label: z.name + (z.level === "ward" ? " · " + z.township : "") }));
const DEMO_TRIP: [Place, Place] = [
  { lat: 16.82795, lng: 96.13044, label: "Hledan bus stop" },
  { lat: 16.8545, lng: 96.1195, label: "No (4) Ward, Hlaing" },
];

// ---------- words
const T = {
  en: {
    tagline: "Check an area before you go. Compare routes. Sign in to report anonymously.", memberTagline: "Check an area before you go. Compare routes. Report what happened anonymously.", account: "Account", signIn: "Sign in",
    search: "Search a ward, township or bus stop",
    locate: "My location", locating: "Finding you…", locateFail: "Couldn’t get your location.", outside: "You seem to be outside the mapped area.",
    lower: "Lower reported risk", care: "Use care", higher: "Higher reported risk", nodata: "Not enough data",
    pick: "Pick an area", pickBody: "Search, tap a ward on the map, or use your location to see its score and the reasons behind it.",
    why: "Why this score", help: "Help nearby", report: "Report an incident here", shareTrip: "Share my trip",
    simulated: "simulated", demo: "Demo", tryDemo: "Try the demo zones (synthetic data)", demoSub: "Demo zone, synthetic data",
    conditionsOnly: (n: number) => `Based on conditions only (${n === 1 ? "1 report" : n + " reports"} so far). Reports count once there are 3.`,
    withReports: "Conditions minus recent reports.",
    reportsWord: (n: number) => (n === 1 ? "1 report" : `${n} reports`),
    wholeTownship: "Whole township: ward boundaries aren’t mapped here.",
    riskAlert: "Recent reports here. Take extra care and share your trip with someone you trust.",
    alerts: "Recent reports", alertsEmpty: "Reports show here once a zone has 3 or more, to protect the people who report.",
    live: "Live", connecting: "Connecting…", offline: "Offline: new reports stay on this phone",
    how: "How scores work",
    howBody: "Each area starts with an estimate from map data: how much of it is main road (a stand-in for lighting, since street lights aren’t mapped), how busy it is, and how close bus stops are. Once 3 people report incidents there, recent reports lower the score. Scores show reported risk, not whether a place is safe.",
    sos: "SOS", map: "Map", alertsTab: "Reports", reportTab: "Report", routeTab: "Route",
    formTitle: "Report an incident", formZone: "Where", formWhat: "What happened?", formWhen: "When", formSubmit: "Submit anonymously", formDone: "Report added ✓", formSending: "Sending…", photoFailed: "Report saved, but the photo didn’t upload. Check the connection.", photoOffline: "Report kept on this phone only. The photo wasn’t sent.",
    formNote: "Your report excludes your email, account ID and exact location. Please don’t include anyone’s name.",
    times: { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" },
    comments: "Comments and updates", commentsEmpty: "No comments yet. Share an update that could help others, like a broken light or a busy shop.",
    commentsLocked: "Comments show here once this area has 3 reports, to protect the people who post. You can still add one.",
    commentPlaceholder: "Add an update (no names, numbers or exact addresses)", commentPost: "Post", commentFlag: "Report", commentYours: "yours",
    commentNote: "Don’t include anyone’s name, phone number or exact address. Comments reported by 2 people are hidden.",
    commentDone: "Comment posted anonymously ✓", commentPersonal: "This looks like it has a phone or NRC number. Please remove it before posting.",
    spotZoom: "Zoomed in. Now tap the spot where it happened.",
    spotLabel: "Where exactly? (optional)", spotMap: "Mark on map", spotMe: "Use my location", spotRemove: "Remove",
    spotSet: "Spot marked, rounded to about 150 m", spotNote: "Only an approximate spot is saved, never the exact point. It shows on the map only as part of a hotspot of 3 or more reports.",
    hotLegend: "Reported hotspot (approx.)", hotTip: (n: number) => `${n} reports in this area (approximate, about 150 m)`,
    passesHot: (n: number) => (n === 1 ? "Passes 1 reported hotspot" : `Passes ${n} reported hotspots`),
    close: "Close", stop: "Bus stop", ward: "Ward", township: "Township",
    help_: { police: "police", hospital: "hospital", clinic: "clinic", pharmacy: "pharmacy" } as Record<string, string>,
    route: "Compare walking routes", from: "From", to: "To", tapMap: "Tap the map", tapping: "Now tap the map…", useMe: "Use my location",
    setFrom: "Set as start", setTo: "Set as destination", findRoutes: "Find routes", finding: "Finding routes…", clear: "Clear",
    demoTrip: "Demo trip: Hledan → Hlaing",
    whereTo: "Where are you walking to?", plannerHint: "Tap the pin to choose a spot on the map, or search above and tap A or B on a result.", notSet: "Not set",
    areaTab: "Area", expand: "Show more", collapse: "Show the map", cancel: "Cancel", routeHere: "Route to here", min: "min walk", routeScore: "score", weakest: "Lowest-scoring area on the way", suggested: "Suggested",
    shortest: "Shortest", lowerRisk: "Lower reported risk", sameRoute: "The shortest route is also the lowest-risk option found.",
    riskyTitle: "Low scores on every route found. ", riskyBody: "The best walking route scores below 40 or passes a reported hotspot. Compare the other routes below, or take the bus for part of the trip.",
    altRoute: (n: number) => `Other route ${n}`, walking: "walking",
    busTitle: "Take the bus instead", busLoading: "Looking for a YBS bus…", busNone: "No single YBS bus line runs between stops near A and B.", busFail: "Couldn’t plan the walk to a bus stop right now.",
    busLine: (n: string) => `YBS ${n}`, busStops: (a: string, b: string, n: number) => `Board at ${a}, get off at ${b} (${n} stops)`,
    busTime: (w: number, r: number) => `${w} min walk + about ${r} min ride`, walkScore: "walk score", weakestWalk: "Lowest-scoring area you walk through",
    busNote: "Bus lines and stops come from YBS-Data (2019), so check the bus still runs this way. Ride times are rough estimates with no waiting time. The score covers only the walking parts; the bus ride is not scored.",
    routeFail: "Couldn’t get routes right now. Check the connection and try again.",
    routeNote: "Walking routes come from routing.openstreetmap.de, which receives the two points (not stored by Sate Cha). They follow public paths only, so they go around roads marked private or no entry on OpenStreetMap, such as gated compounds and campuses. Route scores average the areas you pass, weighted by distance. They are estimates, not a guarantee of safety.",
  },
  my: {
    tagline: "မသွားမီ နေရာကို စစ်ကြည့်ပါ။ လမ်းကြောင်းများ နှိုင်းယှဉ်ပါ။ အမည်မဖော်ဘဲ အစီရင်ခံရန် အကောင့်ဝင်ပါ။", memberTagline: "မသွားမီ နေရာကို စစ်ကြည့်ပါ။ လမ်းကြောင်းများ နှိုင်းယှဉ်ပါ။ ဖြစ်ခဲ့သည်ကို အမည်မဖော်ဘဲ အစီရင်ခံပါ။", account: "အကောင့်", signIn: "အကောင့်ဝင်မည်",
    search: "ရပ်ကွက်၊ မြို့နယ် သို့မဟုတ် ဘတ်စ်ကားမှတ်တိုင် ရှာရန်",
    locate: "ကျွန်ုပ်၏တည်နေရာ", locating: "ရှာနေသည်…", locateFail: "တည်နေရာ မရရှိပါ။", outside: "မြေပုံဧရိယာ အပြင်ဘက်တွင် ရှိနေပုံရသည်။",
    lower: "အန္တရာယ် နည်းသည်ဟု အစီရင်ခံ", care: "သတိထားပါ", higher: "အန္တရာယ် များသည်ဟု အစီရင်ခံ", nodata: "အချက်အလက် မလုံလောက်",
    pick: "နေရာတစ်ခုကို ရွေးပါ", pickBody: "ရှာပါ၊ မြေပုံပေါ်ရှိ ရပ်ကွက်ကို နှိပ်ပါ၊ သို့မဟုတ် သင့်တည်နေရာကို သုံးပါ။",
    why: "ဤအမှတ်ရရှိရသည့် အကြောင်း", help: "အနီးရှိ အကူအညီ", report: "ဤနေရာတွင် ဖြစ်ရပ်ကို အစီရင်ခံမည်", shareTrip: "ခရီးစဉ်ကို မျှဝေမည်",
    simulated: "စမ်းသပ်", demo: "နမူနာ", tryDemo: "နမူနာဇုန်များ (စမ်းသပ်ဒေတာ)", demoSub: "နမူနာဇုန်၊ စမ်းသပ်ဒေတာ",
    conditionsOnly: (n: number) => `အခြေအနေများပေါ်တွင်သာ အခြေခံသည် (အစီရင်ခံချက် ${n} ခု)။ ၃ ခုရှိမှ ထည့်တွက်သည်။`,
    withReports: "အခြေအနေမှ လတ်တလော အစီရင်ခံချက်များကို နုတ်ထားသည်။",
    reportsWord: (n: number) => `အစီရင်ခံချက် ${n} ခု`,
    wholeTownship: "မြို့နယ်တစ်ခုလုံး - ဤနေရာတွင် ရပ်ကွက်နယ်နိမိတ် မရှိသေးပါ။",
    riskAlert: "မကြာသေးမီက အစီရင်ခံချက်များ ရှိသည်။ သတိထားပြီး ယုံကြည်ရသူကို ခရီးစဉ် မျှဝေပါ။",
    alerts: "လတ်တလော အစီရင်ခံချက်များ", alertsEmpty: "အစီရင်ခံသူများကို ကာကွယ်ရန် ဇုန်တစ်ခုတွင် ၃ ခုနှင့်အထက် ရှိမှသာ ပြသည်။",
    live: "တိုက်ရိုက်", connecting: "ချိတ်ဆက်နေသည်…", offline: "အော့ဖ်လိုင်း - ဤဖုန်းတွင်သာ သိမ်းသည်",
    how: "အမှတ်တွက်ပုံ",
    howBody: "နေရာတိုင်းကို မြေပုံဒေတာမှ ခန့်မှန်းထားသည် - လမ်းမကြီး အချိုး (လမ်းမီး ဒေတာမရှိ၍)၊ လူစည်ကားမှု နှင့် ဘတ်စ်ကားမှတ်တိုင် အကွာအဝေး။ လူ ၃ ဦး အစီရင်ခံပြီးနောက် လတ်တလော အစီရင်ခံချက်များက အမှတ်ကို လျှော့ချသည်။ အမှတ်သည် အစီရင်ခံထားသော အန္တရာယ်ကိုသာ ပြသည်၊ လုံခြုံကြောင်း အာမမခံပါ။",
    sos: "SOS", map: "မြေပုံ", alertsTab: "အစီရင်ခံချက်", reportTab: "အစီရင်ခံ", routeTab: "လမ်းကြောင်း",
    formTitle: "ဖြစ်ရပ်ကို အစီရင်ခံပါ", formZone: "နေရာ", formWhat: "ဘာဖြစ်ခဲ့သလဲ?", formWhen: "အချိန်", formSubmit: "အမည်မဖော်ဘဲ ပို့မည်", formDone: "ပို့ပြီးပါပြီ ✓", formSending: "ပို့နေသည်…", photoFailed: "အစီရင်ခံစာ သိမ်းပြီး၊ သို့သော် ဓာတ်ပုံ မတင်နိုင်ပါ။ အင်တာနက်ကို စစ်ပါ။", photoOffline: "အစီရင်ခံစာကို ဤဖုန်းတွင်သာ သိမ်းထားသည်။ ဓာတ်ပုံ မပို့ရသေးပါ။",
    formNote: "အစီရင်ခံစာတွင် အီးမေးလ်၊ အကောင့် ID နှင့် တည်နေရာအတိအကျ မပါပါ။ မည်သူ့အမည်ကိုမျှ မထည့်ပါနှင့်။",
    times: { morning: "မနက်", afternoon: "နေ့လယ်", evening: "ညနေ", night: "ည" },
    comments: "မှတ်ချက်နှင့် အခြေအနေသစ်များ", commentsEmpty: "မှတ်ချက် မရှိသေးပါ။ မီးပျက်နေခြင်း၊ ဆိုင်ဖွင့်ထားခြင်း စသည့် အခြားသူများကို အထောက်အကူဖြစ်မည့် အချက်များ မျှဝေပါ။",
    commentsLocked: "ပို့သူများကို ကာကွယ်ရန် ဤနေရာတွင် အစီရင်ခံချက် ၃ ခုရှိမှ မှတ်ချက်များကို ပြသည်။ မှတ်ချက် ထည့်နိုင်ပါသည်။",
    commentPlaceholder: "အခြေအနေသစ် ထည့်ပါ (အမည်၊ ဖုန်းနံပါတ်၊ လိပ်စာအတိ မထည့်ပါနှင့်)", commentPost: "ပို့မည်", commentFlag: "တိုင်ကြားမည်", commentYours: "သင့်မှတ်ချက်",
    commentNote: "မည်သူ၏ အမည်၊ ဖုန်းနံပါတ် သို့မဟုတ် လိပ်စာအတိကိုမျှ မထည့်ပါနှင့်။ လူ ၂ ဦး တိုင်ကြားသော မှတ်ချက်ကို ဖျောက်ထားမည်။",
    commentDone: "အမည်မဖော်ဘဲ ပို့ပြီးပါပြီ ✓", commentPersonal: "ဖုန်း သို့မဟုတ် မှတ်ပုံတင်နံပါတ် ပါနေပုံရသည်။ ဖယ်ရှားပြီးမှ ပို့ပါ။",
    spotZoom: "ချဲ့ပြီးပါပြီ။ ဖြစ်ခဲ့သည့်နေရာကို ယခု နှိပ်ပါ။",
    spotLabel: "အတိအကျ ဘယ်နေရာလဲ? (မဖြစ်မနေ မဟုတ်)", spotMap: "မြေပုံတွင် မှတ်မည်", spotMe: "ကျွန်ုပ်၏တည်နေရာ", spotRemove: "ဖယ်မည်",
    spotSet: "နေရာ မှတ်ပြီး (မီတာ ၁၅၀ ခန့်အထိ ချိန်ညှိထားသည်)", spotNote: "ခန့်မှန်းနေရာကိုသာ သိမ်းသည်၊ တိကျသောနေရာကို မသိမ်းပါ။ အစီရင်ခံချက် ၃ ခုနှင့်အထက် စုမိမှသာ မြေပုံတွင် ပြသည်။",
    hotLegend: "အစီရင်ခံချက်များသောနေရာ (ခန့်မှန်း)", hotTip: (n: number) => `ဤဧရိယာတွင် အစီရင်ခံချက် ${n} ခု (ခန့်မှန်း၊ မီတာ ၁၅၀ ခန့်)`,
    passesHot: (n: number) => `အစီရင်ခံချက်များသောနေရာ ${n} ခုကို ဖြတ်သွားသည်`,
    close: "ပိတ်မည်", stop: "မှတ်တိုင်", ward: "ရပ်ကွက်", township: "မြို့နယ်",
    help_: { police: "ရဲ", hospital: "ဆေးရုံ", clinic: "ဆေးခန်း", pharmacy: "ဆေးဆိုင်" } as Record<string, string>,
    route: "လမ်းလျှောက်လမ်းကြောင်း နှိုင်းယှဉ်ရန်", from: "မှ", to: "သို့", tapMap: "မြေပုံကို နှိပ်ပါ", tapping: "မြေပုံကို ယခု နှိပ်ပါ…", useMe: "ကျွန်ုပ်၏တည်နေရာ",
    setFrom: "စမှတ်အဖြစ် သတ်မှတ်", setTo: "ဆုံးမှတ်အဖြစ် သတ်မှတ်", findRoutes: "လမ်းကြောင်း ရှာမည်", finding: "ရှာနေသည်…", clear: "ရှင်းမည်",
    demoTrip: "နမူနာခရီး - လှည်းတန်း → လှိုင်",
    whereTo: "ဘယ်ကို လမ်းလျှောက်သွားမလဲ?", plannerHint: "မြေပုံပေါ်တွင် နေရာရွေးရန် ပင်ကို နှိပ်ပါ၊ သို့မဟုတ် အပေါ်တွင် ရှာပြီး A သို့မဟုတ် B ကို နှိပ်ပါ။", notSet: "မရွေးရသေး",
    areaTab: "နေရာ", expand: "ပိုပြရန်", collapse: "မြေပုံပြရန်", cancel: "မလုပ်တော့ပါ", routeHere: "ဤနေရာသို့ လမ်းကြောင်း", min: "မိနစ်", routeScore: "အမှတ်", weakest: "လမ်းတစ်လျှောက် အမှတ်အနိမ့်ဆုံးနေရာ", suggested: "အကြံပြု",
    shortest: "အတိုဆုံး", lowerRisk: "အန္တရာယ် နည်းသည်ဟု အစီရင်ခံ", sameRoute: "အတိုဆုံးလမ်းကြောင်းသည် အန္တရာယ်အနည်းဆုံး လမ်းကြောင်းလည်း ဖြစ်သည်။",
    riskyTitle: "တွေ့ရှိသော လမ်းကြောင်းအားလုံး အမှတ်နိမ့်သည်။ ", riskyBody: "အကောင်းဆုံး လမ်းလျှောက်လမ်းကြောင်းသည် ၄၀ အောက် ရသည် သို့မဟုတ် အစီရင်ခံထားသော နေရာကို ဖြတ်သွားသည်။ အောက်ပါ အခြားလမ်းကြောင်းများကို နှိုင်းယှဉ်ပါ၊ သို့မဟုတ် ခရီးတစ်စိတ်တစ်ပိုင်းကို ဘတ်စ်ကားစီးပါ။",
    altRoute: (n: number) => `အခြားလမ်းကြောင်း ${n}`, walking: "လမ်းလျှောက်",
    busTitle: "ဘတ်စ်ကား စီးမည်", busLoading: "YBS ဘတ်စ်ကား ရှာနေသည်…", busNone: "A နှင့် B အနီးရှိ မှတ်တိုင်များကြား တိုက်ရိုက်သွားသော YBS ကားလိုင်း မရှိပါ။", busFail: "ဘတ်စ်ကားမှတ်တိုင်သို့ လမ်းလျှောက်လမ်းကြောင်း ယခု မရရှိပါ။",
    busLine: (n: string) => `YBS ${n}`, busStops: (a: string, b: string, n: number) => `${a} တွင် တက်ပြီး ${b} တွင် ဆင်းပါ (မှတ်တိုင် ${n} ခု)`,
    busTime: (w: number, r: number) => `လမ်းလျှောက် ${w} မိနစ် + ကားစီး ${r} မိနစ်ခန့်`, walkScore: "လမ်းလျှောက်အမှတ်", weakestWalk: "လမ်းလျှောက်ရာတွင် အမှတ်အနိမ့်ဆုံးနေရာ",
    busNote: "ကားလိုင်းနှင့် မှတ်တိုင်များကို YBS-Data (၂၀၁၉) မှ ရယူသဖြင့် ယခုလည်း ဤလမ်းအတိုင်း ပြေးဆွဲခြင်း ရှိမရှိ စစ်ဆေးပါ။ ကားစီးချိန်သည် ခန့်မှန်းချက်သာ ဖြစ်ပြီး စောင့်ချိန် မပါဝင်ပါ။ အမှတ်သည် လမ်းလျှောက်အပိုင်းများအတွက်သာ ဖြစ်သည်။",
    routeFail: "လမ်းကြောင်း မရရှိပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။",
    routeNote: "လမ်းကြောင်းများကို routing.openstreetmap.de မှ ရယူသည် (Sate Cha က မသိမ်းပါ)။ ဝင်ခွင့်မရှိသော လမ်းများ (ဥပမာ ဝင်းအတွင်းလမ်း) ကို ရှောင်သည်။ အမှတ်သည် ခန့်မှန်းချက်သာ ဖြစ်ပြီး လုံခြုံမှုကို အာမမခံပါ။",
  },
};

const categoryWords: Record<Category, Record<Lang, string>> = {
  verbal: { en: "Verbal harassment", my: "စကားဖြင့် နှောင့်ယှက်ခြင်း" },
  following: { en: "Being followed", my: "နောက်ယောင်ခံလိုက်ခြင်း" },
  physical: { en: "Physical harassment", my: "ကိုယ်ထိလက်ရောက် နှောင့်ယှက်ခြင်း" },
};
const scoreColour = (v: number): Colour => (v >= 70 ? "green" : v >= 40 ? "yellow" : "red");
const colourClass: Record<Colour, string> = { green: "safe", yellow: "caution", red: "unsafe", grey: "nodata" };
const colourHex: Record<Colour, string> = { green: "#57c79f", yellow: "#f6bd76", red: "#f15d6d", grey: "#6d6478" };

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
    chat: "M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3-.5L4 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z M8 11h.01M12 11h.01M16 11h.01",
    account: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
    locate: "M12 2v3M12 19v3M2 12h3M19 12h3M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

type Tab = "area" | "route" | "reports";
type Result = { key: string; label: string; sub: string; kind: "township" | "ward" | "stop"; zone: Zone; point: LatLng };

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
  const [query, setQuery] = useState("");
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [fit, setFit] = useState<{ key: number; bounds: [number, number][] } | null>(null);
  const [composer, setComposer] = useState(false);
  const [sos, setSos] = useState<SafetyView | null>(null);
  const [form, setForm] = useState<{ zone: string; category: Category | null; time: string; spot: LatLng | null }>({ zone: "demo-a", category: null, time: "evening", spot: null });
  const [shared, setShared] = useState(false);
  const [sending, setSending] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [remoteComments, setRemoteComments] = useState<Comment[]>([]);
  const [localComments, setLocalComments] = useState<Comment[]>([]);
  const [hiddenComments, setHiddenComments] = useState<string[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentMsg, setCommentMsg] = useState<string | null>(null);
  const [commentsDb, setCommentsDb] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const email = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("area");
  const [sheet, setSheet] = useState<"peek" | "open">("peek");

  // route planner
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [picking, setPicking] = useState<"from" | "to" | "report" | null>(null);
  const [rawRoutes, setRawRoutes] = useState<{ coords: number[][]; distance: number }[]>([]);
  const [routeState, setRouteState] = useState<"idle" | "loading" | "error">("idle");
  const [rawBus, setRawBus] = useState<RawBus[]>([]);
  const [busState, setBusState] = useState<"idle" | "loading" | "none" | "error">("idle");
  const [selRoute, setSelRoute] = useState<string | null>(null);
  useEffect(() => { setSelRoute(null); if (!rawRoutes.length) { setRawBus([]); setBusState("idle"); } }, [rawRoutes]);

  useEffect(() => {
    let id = window.localStorage.getItem("satecha-device");
    if (!id) { id = "dev-" + Math.random().toString(36).slice(2, 10); window.localStorage.setItem("satecha-device", id); }
    setDeviceId(id);
    try { setHiddenComments(JSON.parse(window.localStorage.getItem("satecha-hidden-comments") ?? "[]")); } catch {}
  }, []);

  async function loadRemote() {
    try {
      const { data, error } = await publicClient().from("reports_public").select("*").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      setRemoteReports((data ?? []).map((d) => ({ ...d, device_id: "shared-" + d.id }) as StoredReport));
      setDb("live");
      setNow(new Date());
    } catch { setDb("offline"); }
    try {
      const { data, error } = await publicClient().from("comments_public").select("id, zone_id, body, created_at").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      setRemoteComments(data ?? []); setCommentsDb(true);
    } catch { setCommentsDb(false); }
  }
  const allComments = useMemo(() => [...localComments, ...remoteComments, ...seedComments], [localComments, remoteComments]);

  async function postComment(zoneId: string) {
    const body = commentText.trim();
    if (body.length < 3) return;
    if (looksPersonal(body)) { setCommentMsg(t.commentPersonal); return; }
    let saved = false;
    if (commentsDb) { const { error } = await publicClient().from("comments").insert({ zone_id: zoneId, body, device_id: deviceId }); if (!error) { saved = true; await loadRemote(); } }
    if (!saved) setLocalComments((c) => [{ id: "local-" + Date.now(), zone_id: zoneId, body, created_at: new Date().toISOString(), mine: true }, ...c]);
    setCommentText(""); setCommentMsg(t.commentDone);
    window.setTimeout(() => setCommentMsg(null), 2500);
  }
  async function flagComment(id: string) {
    const next = [...hiddenComments, id];
    setHiddenComments(next);
    window.localStorage.setItem("satecha-hidden-comments", JSON.stringify(next));
    if (commentsDb && !id.startsWith("local-") && !seedCommentIds.has(id)) await publicClient().from("comment_flags").insert({ comment_id: id, device_id: deviceId });
  }
  useEffect(() => { setCommentText(""); setCommentMsg(null); }, [selectedId]);
  useEffect(() => { loadRemote(); const timer = window.setInterval(loadRemote, 10000); return () => window.clearInterval(timer); }, []);

  const scores = useMemo(() => {
    const out: Record<string, ZoneScore> = {};
    for (const z of zones) out[z.id] = scoreZone(z, reports, now);
    return out;
  }, [reports, now]);
  const colours = useMemo(() => Object.fromEntries(realZones.map((z) => [z.id, colourHex[scores[z.id].colour]])), [scores]);
  // Keep the simulated skyline readable: one representative ward per small
  // wider grid cell gives city-wide coverage without placing a marker on every ward.
  const contributionZones = useMemo(() => {
    const cells = new Map<string, Zone>();
    for (const z of realZones.filter((item) => item.level === "ward")) {
      const [lng, lat] = centroid(z);
      const cell = `${Math.floor(lat / 0.012)}:${Math.floor(lng / 0.012)}`;
      const current = cells.get(cell);
      const hash = [...z.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
      const currentHash = current ? [...current.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) : -1;
      if (!current || hash < currentHash) cells.set(cell, z);
    }
    return [...cells.values()];
  }, []);
  const contributionLevels = useMemo(() => Object.fromEntries(contributionZones.map((z) => {
    const seed = [...z.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 31;
    return [z.id, Math.max(22, Math.min(96, 30 + seed + scores[z.id].reportCount * 10))];
  })), [contributionZones, scores]);
  const selected = selectedId ? zoneById.get(selectedId) ?? null : null;
  const s = selected ? scores[selected.id] : null;
  const zName = (z: Zone) => (my && z.name_mm ? z.name_mm : z.name);
  const tName = (z: Zone) => (my && z.township_mm ? z.township_mm : z.township ?? "");
  const status = (c: Colour) => (c === "green" ? t.lower : c === "yellow" ? t.care : c === "red" ? t.higher : t.nodata);

  function fitZone(z: Zone) { if (z.polygon.length) setFit({ key: Date.now(), bounds: z.polygon.flat().map(([lon, lat]) => [lat, lon]) }); }
  function select(z: Zone, opts: { fit?: boolean } = {}) {
    setSelectedId(z.id);
    setQuery("");
    setTab("area");
    setSheet("open");
    if (opts.fit) fitZone(z);
  }

  // search over townships, wards and bus stops, in English or Burmese
  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const hit = (v?: string | null) => !!v && v.toLowerCase().includes(q);
    const pt = (z: Zone): LatLng => { const c = centroid(z); return { lng: c[0], lat: c[1] }; };
    const out: Result[] = [];
    for (const tw of townships) if (hit(tw.name) || hit(tw.name_mm)) {
      const z = realZones.find((x) => x.township_id === tw.id && x.level === "township") ?? realZones.find((x) => x.township_id === tw.id);
      if (z) out.push({ key: "t" + tw.id, label: my && tw.name_mm ? tw.name_mm : tw.name, sub: T[lang].township, kind: "township", zone: z, point: pt(z) });
    }
    for (const z of realZones) if (z.level === "ward" && (hit(z.name) || hit(z.name_mm))) out.push({ key: "w" + z.id, label: my && z.name_mm ? z.name_mm : z.name, sub: `${T[lang].ward} · ${my && z.township_mm ? z.township_mm : z.township}`, kind: "ward", zone: z, point: pt(z) });
    const seen = new Set<string>();
    for (const st of stops) if ((hit(st.name) || hit(st.name_mm)) && !seen.has(st.name + st.zone_id)) {
      const z = zoneById.get(st.zone_id); if (!z) continue;
      seen.add(st.name + st.zone_id);
      out.push({ key: "s" + st.id, label: my ? st.name_mm : st.name, sub: `${T[lang].stop} · ${my && z.name_mm ? z.name_mm : z.name}, ${my && z.township_mm ? z.township_mm : z.township}`, kind: "stop", zone: z, point: { lat: st.lat, lng: st.lng } });
    }
    return out.slice(0, 8);
  }, [query, lang, my]);

  function pickResult(r: Result) {
    if (r.kind === "township") {
      const tw = townships.find((x) => x.id === r.zone.township_id);
      if (tw) setFit({ key: Date.now(), bounds: tw.polygon.flat().map(([lon, lat]) => [lat, lon]) });
      if (r.zone.level === "township") setSelectedId(r.zone.id); else setSelectedId(null);
      setQuery(""); return;
    }
    select(r.zone, { fit: true });
  }
  function resultToRoute(r: Result, which: "from" | "to") {
    const place = { ...r.point, label: r.label };
    if (which === "from") setFrom(place); else setTo(place);
    setQuery("");
    setRawRoutes([]);
  }

  function locate(then?: (p: LatLng) => void) {
    if (!navigator.geolocation) { setLocMsg(t.locateFail); return; }
    setLocMsg(t.locating);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const z = zoneAt(p.lng, p.lat);
        if (!z) { setLocMsg(t.outside); return; }
        setMe(p); setLocMsg(null);
        if (then) then(p); else select(z, { fit: true });
      },
      () => setLocMsg(t.locateFail),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function setReportSpot(p: LatLng) {
    const z = zoneAt(p.lng, p.lat);
    if (!z) { setLocMsg(t.outside); return; }
    setForm((f) => ({ ...f, zone: z.id, spot: snapToCell(p.lat, p.lng) }));
  }
  function onMapClick(p: LatLng, zoom: number) {
    if (!picking) return;
    if (picking === "report") {
      // zoomed out, one tap covers hundreds of metres: zoom in first, then take the second tap
      if (zoom < 15) { const d = 0.004; setFit({ key: Date.now(), bounds: [[p.lat - d, p.lng - d], [p.lat + d, p.lng + d]] }); setLocMsg(t.spotZoom); return; }
      setLocMsg(null); setReportSpot(p); setPicking(null); setComposer(true); return;
    }
    const which = picking;
    const z = zoneAt(p.lng, p.lat);
    const area = z ? `${z.name}${z.level === "ward" ? ", " + z.township : ""}` : `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
    const set = which === "from" ? setFrom : setTo;
    set({ ...p, label: area });
    setRawRoutes([]);
    setPicking(which === "from" && !to ? "to" : null);
    // name the pin after the nearest walkable street, and remember how far that path is
    nearestPath(p).then((n) => {
      if (!n) return;
      set((cur) => (cur && cur.lat === p.lat && cur.lng === p.lng ? { ...cur, label: n.name ? `${n.name} · ${area}` : area, snapGap: n.distance, snapped: n.location } : cur));
    });
  }
  function onZoneClick(id: string) {
    const z = zoneById.get(id); if (z) select(z);
  }

  async function runRoutes(a = from, b = to) {
    if (!a || !b) return;
    setRouteState("loading"); setPicking(null);
    try {
      const good = realZones.filter((z) => z.level === "ward" && (scores[z.id].score ?? 0) >= 65).map((z) => ({ ...z, centroid: centroid(z) }));
      const bus = findBus(a, b);
      let found = await findRoutes(a, b, good);
      // when even the best route looks risky, search further out for more alternatives
      const best = Math.max(...found.map((r) => scoreWalk(r.coords).score));
      if (best < RISKY_BELOW || found.every((r) => scoreWalk(r.coords).hot > 0)) {
        const more = await findRoutes(a, b, good, true).catch(() => [] as RawRoute[]);
        const seen = new Set(found.map((r) => Math.round(r.distance / 20)));
        found = [...found, ...more.filter((r) => { const k = Math.round(r.distance / 20); if (seen.has(k)) return false; seen.add(k); return true; })];
      }
      setRawRoutes(found);
      setRouteState("idle");
      setTab("route");
      const pts = found.flatMap((r) => r.coords).map(([lon, lat]) => [lat, lon] as [number, number]);
      if (pts.length) setFit({ key: Date.now(), bounds: pts });
      setRawBus(await bus);
    } catch { setRouteState("error"); setRawRoutes([]); }
  }

  // "Take the bus instead": one YBS line, with real walking routes to and from the stops
  async function findBus(a: LatLng, b: LatLng): Promise<RawBus[]> {
    setBusState("loading");
    try {
      const data = (await import("@/data/bus-routes.json")).default as { routes: BusRoute[] };
      const plans = planBus(a, b, stops, data.routes);
      const out = await Promise.all(plans.map(async (plan) => {
        const legs = await Promise.all([walkRoute(a, { lat: plan.board.lat, lng: plan.board.lng }), walkRoute({ lat: plan.alight.lat, lng: plan.alight.lng }, b)]);
        return { plan, legs };
      }));
      setBusState(out.length ? "idle" : "none");
      return out;
    } catch { setBusState("error"); return []; }
  }

  // Score a walking line: distance-weighted ward scores, minus 5 per reported hotspot passed (at most 20).
  function scoreWalk(coords: number[][]) {
    const sc = scoreRoute(coords, zoneAt, (z) => scores[z.id]?.score ?? null);
    const hot = hotspotsOnRoute(coords, spots).length;
    return { score: Math.max(0, (sc.score ?? 0) - Math.min(20, 5 * hot)), weakest: sc.weakest, weakestScore: sc.weakestScore, hot, covered: sc.covered, sum: (sc.score ?? 0) * sc.covered };
  }

  // score routes live, so new reports change them
  const spots = useMemo<Hotspot[]>(() => hotspots(reports.filter((r) => !zoneById.get(r.zone_id)?.is_demo), now), [reports, now]);
  const { routeOptions, risky } = useMemo(() => {
    const scored: RouteOption[] = rawRoutes.map((r, i) => {
      const w = scoreWalk(r.coords);
      return { id: "r" + i, coords: r.coords, distance: r.distance, minutes: Math.round(r.distance / 80), score: w.score, weakest: w.weakest, weakestScore: w.weakestScore, hot: w.hot, role: "alt" };
    });
    if (!scored.length) return { routeOptions: [] as RouteOption[], risky: false };
    const shortest = scored.reduce((a, b) => (b.distance < a.distance ? b : a));
    const safest = scored.reduce((a, b) => (b.score > a.score ? b : a));
    const main = safest === shortest || safest.score - shortest.score < 2 ? [{ ...shortest, role: "shortest" as const }] : [{ ...safest, role: "lower" as const }, { ...shortest, role: "shortest" as const }];
    const risky = main[0].score < RISKY_BELOW || main[0].hot > 0;
    if (!risky) return { routeOptions: main, risky };
    // risky: offer up to 3 more walking routes, best score first
    const used = new Set(main.map((r) => r.id));
    const more = scored.filter((r) => !used.has(r.id)).sort((a, b) => b.score - a.score || a.distance - b.distance).slice(0, 3);
    return { routeOptions: [...main, ...more], risky };
  }, [rawRoutes, scores, spots]);
  const busOptions = useMemo<BusOption[]>(() => rawBus.map((b, i) => {
    const w = [scoreWalk(b.legs[0].coords), scoreWalk(b.legs[1].coords)];
    const covered = w[0].covered + w[1].covered, hot = w[0].hot + w[1].hot;
    const base = covered ? (w[0].sum + w[1].sum) / covered : 0;
    const weak = w[0].weakestScore <= w[1].weakestScore ? w[0] : w[1];
    const walkMetres = b.legs[0].distance + b.legs[1].distance;
    return { id: "b" + i, plan: b.plan, legs: b.legs.map((l) => l.coords), walkMetres, walkMinutes: Math.round(walkMetres / 80), rideMinutes: Math.max(2, Math.round(b.plan.rideMetres / 250)), score: Math.max(0, base - Math.min(20, 5 * hot)), weakest: weak.weakest, weakestScore: weak.weakestScore, hot };
  }), [rawBus, scores, spots]);
  const activeRoute = selRoute && [...routeOptions, ...busOptions].some((r) => r.id === selRoute) ? selRoute : routeOptions[0]?.id ?? null;
  const activeBus = busOptions.find((b) => b.id === activeRoute) ?? null;
  const mapRoutes = [
    ...routeOptions.filter((r) => !activeBus || r.role !== "alt").map((r) => ({ id: r.id, coords: r.coords, best: r.id === activeRoute })),
    ...(activeBus ? [...activeBus.legs.map((c, i) => ({ id: activeBus.id + "w" + i, coords: c, best: true })), { id: activeBus.id + "ride", coords: activeBus.plan.ride, best: true, bus: activeBus.plan.route.color }] : []),
  ];

  const visibleReports = reports.filter((r) => scores[r.zone_id]?.reportCount >= 3).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);

  function openComposer(zoneId?: string) {
    setForm((f) => ({ ...f, zone: zoneId ?? selected?.id ?? f.zone, category: null, spot: null }));
    setPhotoMsg(null); setComposer(true);
  }
  async function submitReport() {
    if (!email) { setAccountOpen(true); return; }
    if (!form.category || sending) return;
    const id = uuid();
    const row = { id, zone_id: form.zone, category: form.category, time_of_day: form.time, device_id: deviceId, cell_lat: form.spot?.lat ?? null, cell_lng: form.spot?.lng ?? null };
    let saved = false;
    let photoNote: string | null = null;
    setSending(true);
    try {
      if (db === "live") {
        let { error } = await createClient().from("reports").insert(row);
        // older database without the location columns: save the report without them
        if (error && form.spot) ({ error } = await createClient().from("reports").insert({ id, zone_id: row.zone_id, category: row.category, time_of_day: row.time_of_day, device_id: row.device_id }));
        if (!error) {
          saved = true;
          if (photo) {
            // private bucket, path tied to the report; the database drops the uploader's account ID
                        const up = await createClient().storage.from("evidence").upload(evidencePath(id), photo, { contentType: "image/jpeg", upsert: false });
            if (up.error) photoNote = t.photoFailed;
          }
          await loadRemote();
        }
        else if (error.code === "42501" || error.code === "401") { await createClient().auth.signOut({ scope: "local" }); setAccountOpen(true); return; }
      }
      if (!saved) { setLocalReports((c) => [{ ...row, id: "local-" + Date.now(), created_at: new Date().toISOString() }, ...c]); if (photo) photoNote = t.photoOffline; }
    } finally { setSending(false); }
    setNow(new Date());
    const z = zoneById.get(form.zone); if (z) select(z);
    setPhoto(null); setPhotoMsg(photoNote);
    setShared(true);
    window.setTimeout(() => { setComposer(false); setShared(false); }, photoNote ? 3500 : 900);
  }

  const groups = useMemo(() => {
    const g = new Map<string, Zone[]>();
    for (const z of [...realZones].sort((a, b) => (a.township ?? "").localeCompare(b.township ?? "") || a.name.localeCompare(b.name))) {
      const k = z.township ?? ""; if (!g.has(k)) g.set(k, []); g.get(k)!.push(z);
    }
    return [...g.entries()];
  }, []);

  const help = selected?.help_nearby;
  const helpItems = help ? (Object.keys(help) as (keyof typeof help)[]).filter((k) => help[k] > 0) : [];
  const helpWord = (k: string, n: number) => (my ? t.help_[k] : k === "pharmacy" ? (n > 1 ? "pharmacies" : "pharmacy") : k === "police" ? "police" : t.help_[k] + (n > 1 ? "s" : ""));

  const goTab = (next: Tab) => { setTab(next); setSheet("open"); };
  const syncLabel = db === "live" ? t.live : db === "connecting" ? t.connecting : t.offline;

  return (
    <main className={"app " + theme + " sheet-" + sheet} lang={my ? "my" : "en"}>
      <div className="map-stage">
        <LeafletMap zones={mapZones} townships={townships} colours={colours} selectedId={selectedId} theme={theme}
          picking={!!picking} onMapClick={onMapClick} onZoneClick={onZoneClick}
          routes={mapRoutes} start={from} end={to} me={me} fit={fit} hotspots={spots} hotspotLabel={t.hotTip} contributionLevels={contributionLevels} />
      </div>

      {(picking || locMsg) && (
        <p className="map-toast" role="status">{locMsg ?? t.tapping}{picking && <button type="button" className="link-btn" onClick={() => setPicking(null)}>{t.cancel}</button>}</p>
      )}

      <div className="map-legend" aria-label="Legend">
        <span><i className="dot safe" />{t.lower}</span><span><i className="dot caution" />{t.care}</span><span><i className="dot unsafe" />{t.higher}</span><span><i className="dot nodata" />{t.nodata}</span><span><i className="dot hot" />{t.hotLegend}</span>
      </div>

      <div className="top-actions">
        <button className="chip" type="button" onClick={() => locate()}><Icon name="locate" />{t.locate}</button>
        <button className="assistant-header-button" type="button" onClick={() => setAssistantOpen(true)}><Icon name="chat" />Ask Sate Cha</button>
        <button className="chip account-trigger" type="button" onClick={() => setAccountOpen(true)} aria-haspopup="dialog" aria-label={email ? t.account : t.signIn}><Icon name="account" /><span>{email ? t.account : t.signIn}</span></button>
        <button className="chip" type="button" onClick={() => setLang(my ? "en" : "my")} aria-label="Switch language">{my ? "EN" : "မြန်မာ"}</button>
        <button className="chip" type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "Light" : "Dark"}</button>
        <span className={"chip sync " + db}><i />{syncLabel}</span>
        <button className="sos-chip" type="button" onClick={() => setSos("menu")}><Icon name="shield" />{t.sos}<small>{t.simulated}</small></button>
      </div>

      <div className="side-col">
        <header className="side-head" id="top">
          <a className="brand" href="#top"><span className="brand-mark">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo.png" alt="" width={22} height={26} /></span><span className="brand-name">SATE CHA</span></a>
          <div className="search">
            <Icon name="search" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} />
            {results.length > 0 && (
              <ul className="results">
                {results.map((r) => (
                  <li key={r.key}>
                    <button type="button" className="result-main" onClick={() => pickResult(r)}>
                      <span className={"dot " + colourClass[scores[r.zone.id].colour]} />
                      <span><b>{r.label}</b><small>{r.sub}</small></span>
                    </button>
                    <span className="result-route">
                      <button type="button" className="mini" onClick={() => { resultToRoute(r, "from"); goTab("route"); }} aria-label={`${t.setFrom}: ${r.label}`}>A</button>
                      <button type="button" className="mini" onClick={() => { resultToRoute(r, "to"); goTab("route"); }} aria-label={`${t.setTo}: ${r.label}`}>B</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        <section className="panel" aria-label={tab === "area" ? t.areaTab : tab === "route" ? t.routeTab : t.alertsTab}>
          <button type="button" className="grab" onClick={() => setSheet(sheet === "open" ? "peek" : "open")} aria-label={sheet === "open" ? t.collapse : t.expand} aria-expanded={sheet === "open"}><span /></button>
          <div className="panel-tabs" role="tablist">
            {(["area", "route", "reports"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                {k === "area" ? t.areaTab : k === "route" ? t.routeTab : t.alertsTab}
              </button>
            ))}
          </div>

          {tab === "area" && (
            <div className="detail" aria-live="polite">
              {!selected || !s ? (
                <div className="detail-empty">
                  <h2>{t.pick}</h2>
                  <p className="muted">{t.pickBody}</p>
                  <p className="small muted">{t.tryDemo}</p>
                  <div className="demo-row">{demoZones.map((z) => <button key={z.id} type="button" className="chip" onClick={() => select(z, { fit: true })}><i className={"dot " + colourClass[scores[z.id].colour]} />{zName(z)}</button>)}</div>
                  <p className="small muted tagline">{email ? t.memberTagline : t.tagline}</p>
                </div>
              ) : (
                <>
                  <div className="detail-head">
                    <div className={"score " + colourClass[s.colour]}><b>{s.score == null ? "–" : Math.round(s.score)}</b></div>
                    <div className="detail-title">
                      <p className="kicker">{selected.level === "ward" ? tName(selected) : selected.level === "township" ? t.township : t.demoSub}</p>
                      <h2>{zName(selected)}{selected.is_demo && <span className="tag">{t.demo}</span>}</h2>
                      <p className={"status " + colourClass[s.colour]}><i className={"dot " + colourClass[s.colour]} />{status(s.colour)}</p>
                    </div>
                    <button className="icon-btn" type="button" onClick={() => setSelectedId(null)} aria-label={t.close}><Icon name="close" /></button>
                  </div>
                  <p className="muted small basis">{s.state === "reported" ? `${t.withReports} ${t.reportsWord(s.reportCount)} (−${s.penalty.toFixed(1)})` : t.conditionsOnly(s.reportCount)}{selected.level === "township" ? " " + t.wholeTownship : ""}</p>
                  {s.riskAlert && <div className="risk" role="alert"><Icon name="bell" />{t.riskAlert}</div>}
                  <h3>{t.why}</h3>
                  <ul className="reasons">
                    {reasons(selected, lang).map((r) => <li key={r}>{r}</li>)}
                  </ul>
                  {helpItems.length > 0 && help && <><h3>{t.help}</h3><p className="help">{helpItems.map((k) => <span key={k}>{help[k]} {helpWord(k, help[k])}</span>)}</p></>}
                  <div className="actions">
                    <button className="primary" type="button" onClick={() => openComposer(selected.id)}><Icon name="plus" />{t.report}</button>
                    <button className="secondary" type="button" onClick={() => { const c = centroid(selected); setTo({ lng: c[0], lat: c[1], label: zName(selected) }); setRawRoutes([]); goTab("route"); }}><Icon name="route" />{t.routeHere}</button>
                    <button className="secondary span" type="button" onClick={() => setSos("live")}><Icon name="pin" />{t.shareTrip}<span className="sim-tag">{t.simulated}</span></button>
                  </div>
                  <CommunityPanel zoneId={selected.id} zoneName={zName(selected)} score={s.score} reportCount={s.reportCount} lang={lang} signedIn={Boolean(email)} />
                  <h3>{t.comments}</h3>
                  {(() => {
                    const list = allComments.filter((c) => c.zone_id === selected.id && !hiddenComments.includes(c.id));
                    const open = s.reportCount >= 3;
                    const shown = open ? list : list.filter((c) => c.mine);
                    return (
                      <>
                        {!open && <p className="muted small">{t.commentsLocked}</p>}
                        {open && shown.length === 0 && <p className="muted small">{t.commentsEmpty}</p>}
                        <ul className="comment-list">
                          {shown.map((c) => (
                            <li key={c.id}>
                              <p>{c.body}</p>
                              <div className="comment-meta">
                                <small>{timeAgo(c.created_at, now, lang)}{seedCommentIds.has(c.id) ? ` · ${t.demo}` : ""}{c.mine ? ` · ${t.commentYours}` : ""}</small>
                                {!c.mine && <button type="button" className="link-btn" onClick={() => flagComment(c.id)}>{t.commentFlag}</button>}
                              </div>
                            </li>
                          ))}
                        </ul>
                        <div className="comment-form">
                          <textarea value={commentText} maxLength={280} rows={2} onChange={(e) => { setCommentText(e.target.value); setCommentMsg(null); }} placeholder={t.commentPlaceholder} aria-label={t.commentPlaceholder} />
                          <button className="primary" type="button" disabled={commentText.trim().length < 3} onClick={() => postComment(selected.id)}>{t.commentPost}</button>
                        </div>
                        <p className="note"><Icon name="shield" />{t.commentNote}</p>
                        {commentMsg && <p className="small muted" role="status">{commentMsg}</p>}
                      </>
                    );
                  })()}
                </>
              )}
              <details className="how"><summary>{t.how}</summary><p>{t.howBody}</p><p className="muted small">Map and tiles © OpenStreetMap contributors (ODbL) · Bus data: YBS-Data by thantthet (CC BY-SA 4.0) · Routes: FOSSGIS OSRM</p></details>
            </div>
          )}

          {tab === "route" && (
            <div className="trip" id="route">
              <div className="planner-head">
                <h2>{t.whereTo}</h2>
                <div className="od">
                  {(["from", "to"] as const).map((w) => {
                    const place = w === "from" ? from : to;
                    return (
                      <div key={w} className={"od-row" + (picking === w ? " active" : "")}>
                        <span className={"od-pin " + (w === "from" ? "start" : "end")}>{w === "from" ? "A" : "B"}</span>
                        <div className="od-text"><small>{w === "from" ? t.from : t.to}</small><b>{place ? place.label : t.notSet}</b></div>
                        <button type="button" className="chip icon-only" aria-label={`${t.tapMap}: ${w === "from" ? t.from : t.to}`} onClick={() => { const next = picking === w ? null : w; setPicking(next); if (next) setSheet("peek"); }}><Icon name="pin" /></button>
                        {w === "from" && <button type="button" className="chip icon-only" aria-label={t.useMe} onClick={() => locate((p) => { setFrom({ ...p, label: t.useMe }); setRawRoutes([]); })}><Icon name="locate" /></button>}
                      </div>
                    );
                  })}
                </div>
                {[from, to].map((pl, i) => pl?.snapGap && pl.snapGap > 60 ? <p key={i} className="warn-text small">{my ? `${i ? "B" : "A"} သည် အနီးဆုံး လမ်းလျှောက်လမ်းမှ မီတာ ${Math.round(pl.snapGap)} ဝေးသည်။ လမ်းကြောင်းကို ထိုလမ်းမှ စတွက်သည်။` : `${i ? "B" : "A"} is ${Math.round(pl.snapGap)} m from the nearest public path, so the route ${i ? "ends" : "starts"} there.`}</p> : null)}
                <p className="muted small">{t.plannerHint}</p>
                <div className="trip-actions">
                  <button className="primary" type="button" disabled={!from || !to || routeState === "loading"} onClick={() => runRoutes()}><Icon name="route" />{routeState === "loading" ? t.finding : t.findRoutes}</button>
                  {(from || to) && <button className="secondary" type="button" onClick={() => { setFrom(null); setTo(null); setRawRoutes([]); setPicking(null); }}>{t.clear}</button>}
                </div>
                {!from && !to && <button className="chip demo-trip" type="button" onClick={() => { setFrom(DEMO_TRIP[0]); setTo(DEMO_TRIP[1]); runRoutes(DEMO_TRIP[0], DEMO_TRIP[1]); }}>{t.demoTrip}</button>}
              </div>
              {routeState === "error" && <p className="error" role="alert">{t.routeFail}</p>}
              {risky && <p className="risk-note" role="status"><b>{t.riskyTitle}</b>{t.riskyBody}</p>}
              {routeOptions.length > 0 && (
                <ul className="route-list">
                  {routeOptions.map((r, i) => (
                    <li key={r.id} className={r.id === activeRoute ? "best" : "alt"}>
                      <button type="button" className="route-pick" aria-pressed={r.id === activeRoute} onClick={() => setSelRoute(r.id)}>
                        <span className="route-swatch" />
                        <div className="route-text">
                          <b>{r.role === "lower" ? t.lowerRisk : r.role === "shortest" ? t.shortest : t.altRoute(i - (routeOptions.length - routeOptions.filter((o) => o.role === "alt").length) + 1)}{i === 0 && routeOptions.length > 1 && <span className="tag">{t.suggested}</span>}</b>
                          <small>{r.minutes} {t.min} · {(r.distance / 1000).toFixed(1)} km</small>
                          {r.hot > 0 && <small className="warn-text">{t.passesHot(r.hot)}</small>}
                          {r.weakest && <small>{t.weakest}: {zName(r.weakest)}{r.weakest.level === "ward" ? ", " + tName(r.weakest) : ""} ({Math.round(r.weakestScore)})</small>}
                        </div>
                        <div className={"route-score " + colourClass[scoreColour(r.score)]}><b>{Math.round(r.score)}</b><small>{t.routeScore}</small></div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {routeOptions.length === 1 && !risky && <p className="muted small">{t.sameRoute}</p>}
              {routeOptions.length > 0 && (busOptions.length > 0 || busState === "loading" || risky) && (
                <div className="bus-block">
                  <h3>{t.busTitle}</h3>
                  {busState === "loading" && <p className="muted small">{t.busLoading}</p>}
                  {busState === "none" && <p className="muted small">{t.busNone}</p>}
                  {busState === "error" && <p className="error small">{t.busFail}</p>}
                  {busOptions.length > 0 && (
                    <ul className="route-list">
                      {busOptions.map((b) => (
                        <li key={b.id} className={(b.id === activeRoute ? "best" : "alt") + " bus"}>
                          <button type="button" className="route-pick" aria-pressed={b.id === activeRoute} onClick={() => { setSelRoute(b.id); setFit({ key: Date.now(), bounds: [...b.legs.flat(), ...b.plan.ride].map(([lon, lat]) => [lat, lon] as [number, number]) }); }}>
                            <span className="route-swatch" style={{ background: b.plan.route.color }} />
                            <div className="route-text">
                              <b>{t.busLine(b.plan.route.num)}<span className="bus-name">{b.plan.route.name}</span></b>
                              <small>{t.busStops(my ? b.plan.board.name_mm || b.plan.board.name : b.plan.board.name, my ? b.plan.alight.name_mm || b.plan.alight.name : b.plan.alight.name, b.plan.rideStops)}</small>
                              <small>{t.busTime(b.walkMinutes, b.rideMinutes)} · {(b.walkMetres / 1000).toFixed(1)} km {t.walking}</small>
                              {b.hot > 0 && <small className="warn-text">{t.passesHot(b.hot)}</small>}
                              {b.weakest && <small>{t.weakestWalk}: {zName(b.weakest)} ({Math.round(b.weakestScore)})</small>}
                            </div>
                            <div className={"route-score " + colourClass[scoreColour(b.score)]}><b>{Math.round(b.score)}</b><small>{t.walkScore}</small></div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="muted small">{t.busNote}</p>
                </div>
              )}
              {routeOptions.length > 0 && <button className="secondary" type="button" onClick={() => setSos("live")}><Icon name="pin" />{t.shareTrip}<span className="sim-tag">{t.simulated}</span></button>}
              <p className="muted small">{t.routeNote}</p>
            </div>
          )}

          {tab === "reports" && (
            <div className="feed" id="reports">
              <div className="feed-head"><h2>{t.alerts}</h2><span className={"sync " + db}><i />{syncLabel}</span></div>
              {visibleReports.length === 0 && <p className="muted small">{t.alertsEmpty}</p>}
              <ul className="feed-list">
                {visibleReports.map((r) => {
                  const z = zoneById.get(r.zone_id);
                  return (
                    <li key={r.id}><button type="button" onClick={() => z && select(z, { fit: true })}>
                      <span className={"feed-icon " + (r.category === "verbal" ? "warm" : "hot")}><Icon name="bell" /></span>
                      <span className="feed-text"><b>{categoryWords[r.category][lang]}</b><small>{z ? zName(z) + (z.level === "ward" ? ", " + tName(z) : "") : ""} · {t.times[r.time_of_day as keyof typeof t.times] ?? r.time_of_day} · {timeAgo(r.created_at, now, lang)}</small></span>
                      {z?.is_demo && <span className="tag">{t.demo}</span>}
                    </button></li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <nav className="bottom-nav" aria-label="Main">
        <button type="button" className={tab === "area" ? "on" : ""} onClick={() => { setTab("area"); setSheet(sheet === "open" && tab === "area" ? "peek" : "open"); }}><Icon name="pin" />{t.map}</button>
        <button type="button" className={tab === "route" ? "on" : ""} onClick={() => goTab("route")}><Icon name="route" />{t.routeTab}</button>
        <button type="button" className="nav-report" onClick={() => openComposer()}><span><Icon name="plus" /></span>{t.reportTab}</button>
        <button type="button" className={tab === "reports" ? "on" : ""} onClick={() => goTab("reports")}><Icon name="bell" />{t.alertsTab}</button>
        <button type="button" className="nav-sos" onClick={() => setSos("menu")}><Icon name="shield" />{t.sos}</button>
      </nav>

      {(accountOpen || (composer && !email)) && <AccountSheet lang={lang} email={email} reporting={composer} onClose={() => { setAccountOpen(false); setComposer(false); }} />}

      {composer && email && (
        <div className="backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setComposer(false); }}>
          <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="form-title">
            <div className="sheet-head"><h2 id="form-title">{t.formTitle}</h2><button className="icon-btn" type="button" onClick={() => setComposer(false)} aria-label={t.close}><Icon name="close" /></button></div>
            <label className="field">{t.formZone}
              <select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value, spot: null })}>
                <optgroup label={t.demo}>{demoZones.map((z) => <option key={z.id} value={z.id}>{zName(z)}</option>)}</optgroup>
                {groups.map(([tw, zs]) => <optgroup key={tw} label={tw}>{zs.map((z) => <option key={z.id} value={z.id}>{z.level === "township" ? tw : zName(z)}</option>)}</optgroup>)}
              </select>
            </label>
            <div className="field spot">
              <span>{t.spotLabel}</span>
              {form.spot ? (
                <p className="spot-set"><Icon name="pin" />{t.spotSet}<button type="button" className="link-btn" onClick={() => setForm({ ...form, spot: null })}>{t.spotRemove}</button></p>
              ) : (
                <div className="spot-actions">
                  <button type="button" className="chip" onClick={() => { setComposer(false); setPicking("report"); setSheet("peek"); }}><Icon name="pin" />{t.spotMap}</button>
                  <button type="button" className="chip" onClick={() => locate((p) => setReportSpot(p))}><Icon name="locate" />{t.spotMe}</button>
                </div>
              )}
              <small className="muted">{t.spotNote}</small>
            </div>
            <fieldset className="field"><legend>{t.formWhat}</legend>
              <div className="choices">{(Object.keys(categoryWords) as Category[]).map((c) => <button key={c} type="button" aria-pressed={form.category === c} className={form.category === c ? "on" : ""} onClick={() => setForm({ ...form, category: c })}>{categoryWords[c][lang]}</button>)}</div>
            </fieldset>
            <fieldset className="field"><legend>{t.formWhen}</legend>
              <div className="choices four">{(Object.keys(t.times) as (keyof typeof t.times)[]).map((k) => <button key={k} type="button" aria-pressed={form.time === k} className={form.time === k ? "on" : ""} onClick={() => setForm({ ...form, time: k })}>{t.times[k]}</button>)}</div>
            </fieldset>
            <EvidencePicker lang={lang} photo={photo} onChange={(b) => { setPhoto(b); setPhotoMsg(null); }} />
            <p className="note"><Icon name="shield" />{t.formNote}</p>
            {photoMsg && <p className="warn-text small" role="status">{photoMsg}</p>}
            <button className="primary wide" type="button" onClick={submitReport} disabled={!form.category || sending}>{shared ? t.formDone : sending ? t.formSending : t.formSubmit}</button>
          </section>
        </div>
      )}

      {sos && <SafetySheet lang={lang} initial={sos} area={selected && !selected.is_demo ? zName(selected) : null} onClose={() => setSos(null)} />}
      <AssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        selectedPlace={selected ? { name: zName(selected), area: tName(selected), safety: s ? status(s.colour) : "unknown", factors: s ? reasons(selected, lang) : [] } : { name: "Yangon", area: "Yangon", safety: "unknown", factors: [] }}
        alerts={visibleReports.map((r) => { const z = zoneById.get(r.zone_id); return [categoryWords[r.category][lang], z ? zName(z) : "Yangon", timeAgo(r.created_at, now, lang)]; })}
        language={lang}
      />
    </main>
  );
}
