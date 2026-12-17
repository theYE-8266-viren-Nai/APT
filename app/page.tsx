"use client";

import { useEffect, useMemo, useState } from "react";
import zonesData from "@/data/zones.json";
import sampleData from "@/data/sample-reports.json";
import townshipData from "@/data/townships.json";
import { createClient } from "@/lib/supabase/client";
import { scoreZone, type Category, type Colour, type Report, type ZoneScore } from "@/lib/scoring";

type Zone = {
  id: string;
  name: string;
  name_mm?: string | null;
  level: "ward" | "township" | "demo";
  township_id?: string;
  township?: string;
  township_mm?: string | null;
  is_demo: boolean;
  area_km2?: number;
  polygon: number[][][];
  lighting: { value: number; source: string };
  crowd: { value: number; level: string; source: string };
  transport: { value: number; source: string };
  base: number;
  help_nearby: { police: number; hospital: number; clinic: number; pharmacy: number } | null;
};
type StoredReport = Report & { time_of_day: string; is_demo?: boolean };

const zones = zonesData.zones as Zone[];
const realZones = zones.filter((z) => !z.is_demo);
const demoZones = zones.filter((z) => z.is_demo);
const seedReports = sampleData.reports as StoredReport[];

// Simple equirectangular projection of the township outlines into an SVG viewBox.
type Township = { id: string; name: string; name_mm: string | null; polygon: number[][][] };
const townships = townshipData.townships as Township[];
const allPoints = townships.flatMap((t) => t.polygon.flat());
const minLon = Math.min(...allPoints.map((p) => p[0]));
const maxLon = Math.max(...allPoints.map((p) => p[0]));
const minLat = Math.min(...allPoints.map((p) => p[1]));
const maxLat = Math.max(...allPoints.map((p) => p[1]));
const kx = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
const VIEW_W = 1000;
const scale = VIEW_W / ((maxLon - minLon) * kx);
const VIEW_H = Math.round((maxLat - minLat) * scale);
const project = ([lon, lat]: number[]) => [((lon - minLon) * kx * scale).toFixed(1), ((maxLat - lat) * scale).toFixed(1)];
const pathFor = (z: { polygon: number[][][] }) => z.polygon.map((ring) => "M" + ring.map((p) => project(p).join(",")).join("L") + "Z").join("");
const FULL_VIEW = `0 0 ${VIEW_W} ${VIEW_H}`;
function viewFor(t: Township) {
  const pts = t.polygon.flat().map((p) => project(p).map(Number));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.08;
  return `${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${(x1 - x0 + 2 * pad).toFixed(1)} ${(y1 - y0 + 2 * pad).toFixed(1)}`;
}
const townshipPaths = townships.map((t) => ({ ...t, d: pathFor(t) }));
const zonePaths = realZones.map((z) => ({ z, d: pathFor(z) }));

const colourClass: Record<Colour, string> = { green: "safe", yellow: "caution", red: "unsafe", grey: "nodata" };
const categoryWords: Record<Category, { en: string; my: string }> = {
  verbal: { en: "Verbal harassment", my: "စကားဖြင့် နှောင့်ယှက်ခြင်း" },
  following: { en: "Being followed", my: "နောက်ယောင်ခံလိုက်ခြင်း" },
  physical: { en: "Physical harassment", my: "ကိုယ်ထိလက်ရောက် နှောင့်ယှက်ခြင်း" },
};

function timeAgo(iso: string, now: Date) {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return mins + " min ago";
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours + " hr ago";
  return Math.round(hours / 24) + " days ago";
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
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

export default function Home() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [language, setLanguage] = useState<"en" | "my">("en");
  const [localReports, setLocalReports] = useState<StoredReport[]>([]);
  const [remoteReports, setRemoteReports] = useState<StoredReport[]>([]);
  const [db, setDb] = useState<"connecting" | "live" | "offline">("connecting");
  const reports = useMemo(() => [...seedReports, ...remoteReports, ...localReports], [remoteReports, localReports]);
  const [selectedId, setSelectedId] = useState<string>("demo-a");
  const [composer, setComposer] = useState(false);
  const [sos, setSos] = useState(false);
  const [deviceId, setDeviceId] = useState("device-pending");
  const [form, setForm] = useState<{ zone: string; category: Category | null; time: string }>({ zone: "demo-a", category: null, time: "evening" });
  const [shared, setShared] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [focus, setFocus] = useState<string | null>(null); // township id when zoomed in

  // Anonymous but distinct: a random ID kept on this device only.
  // Shared reports: read the public view (no device ids) and refresh every 10 seconds.
  async function loadRemote() {
    try {
      const { data, error } = await createClient().from("reports_public").select("id, zone_id, category, time_of_day, created_at, verified").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      setRemoteReports((data ?? []).map((d) => ({ ...d, device_id: "shared-" + d.id }) as StoredReport));
      setDb("live");
      setNow(new Date());
    } catch {
      setDb("offline");
    }
  }
  useEffect(() => {
    loadRemote();
    const timer = window.setInterval(loadRemote, 10000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let id = window.localStorage.getItem("satecha-device");
    if (!id) {
      id = "dev-" + Math.random().toString(36).slice(2, 10);
      window.localStorage.setItem("satecha-device", id);
    }
    setDeviceId(id);
  }, []);

  const scores = useMemo(() => {
    const out: Record<string, ZoneScore> = {};
    for (const z of zones) out[z.id] = scoreZone(z, reports, now);
    return out;
  }, [reports, now]);

  const selected = zones.find((z) => z.id === selectedId) ?? zones[0];
  const s = scores[selected.id];
  const my = language === "my";
  const zoneName = (z: Zone) => (my && z.name_mm ? z.name_mm : z.name);
  const townshipName = (z: Zone) => (my && z.township_mm ? z.township_mm : z.township);
  const focusTownship = townships.find((t) => t.id === focus) ?? null;
  const viewBox = focusTownship ? viewFor(focusTownship) : FULL_VIEW;
  const sortedZones = useMemo(() => [...realZones].sort((a, b) => (a.township ?? "").localeCompare(b.township ?? "") || a.name.localeCompare(b.name)), []);
  const groups = useMemo(() => {
    const g = new Map<string, Zone[]>();
    for (const z of sortedZones) { const k = z.township ?? ""; if (!g.has(k)) g.set(k, []); g.get(k)!.push(z); }
    return [...g.entries()];
  }, [sortedZones]);

  function pickZone(z: Zone) {
    // Zoomed out: first tap zooms into the township. Zoomed in: tap selects the ward.
    if (!focus && z.level === "ward" && z.township_id) { setFocus(z.township_id); return; }
    setSelectedId(z.id);
    if (z.township_id) setFocus(z.township_id);
  }

  const copy = my ? {
    map: "မြေပုံ", alerts: "သတိပေးချက်များ", community: "အသိုင်းအဝိုင်းမှ", recent: "လတ်တလော အစီရင်ခံချက်များ", contribute: "အစီရင်ခံမည်", sos: "အရေးပေါ် SOS", needHelp: "အကူအညီလိုပါသလား?", eyebrow: "အမျိုးသမီးများ၏ လုံခြုံရေးအတွက်", headline: "မသွားမီ\nနေရာကို သိထားပါ", intro: "ရန်ကုန်မြို့နယ်တိုင်းအတွက် ခန့်မှန်းအခြေအနေများနှင့် အမည်မဖော်သော အစီရင်ခံချက်များ။", lower: "အန္တရာယ် နည်းသည်ဟု အစီရင်ခံ", care: "သတိထားပါ", higher: "အန္တရာယ် များသည်ဟု အစီရင်ခံ", nodata: "အချက်အလက် မလုံလောက်", close: "ပိတ်မည်",
  } : {
    map: "Risk map", alerts: "Alerts", community: "From the community", recent: "Recent reports", contribute: "Report", sos: "Emergency SOS", needHelp: "Need immediate help?", eyebrow: "Women’s safety, together", headline: "Know the places\nbefore you go.", intro: "Estimated conditions for every Yangon ward, updated by anonymous reports from women.", lower: "Lower reported risk", care: "Use care", higher: "Higher reported risk", nodata: "Not enough data", close: "Close",
  };
  const statusWord = (c: Colour) => (c === "green" ? copy.lower : c === "yellow" ? copy.care : c === "red" ? copy.higher : copy.nodata);

  // Details are shown only for zones with 3+ reports (privacy rule).
  const visibleReports = reports
    .filter((r) => scores[r.zone_id]?.reportCount >= 3)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  async function submitReport() {
    if (!form.category) return;
    const t = new Date();
    const row = { zone_id: form.zone, category: form.category, time_of_day: form.time, device_id: deviceId };
    let savedRemotely = false;
    if (db === "live") {
      const { error } = await createClient().from("reports").insert(row);
      if (!error) { savedRemotely = true; await loadRemote(); }
    }
    if (!savedRemotely) setLocalReports((current) => [{ ...row, id: "local-" + t.getTime(), created_at: t.toISOString() }, ...current]);
    setNow(new Date());
    setSelectedId(form.zone);
    setShared(true);
    window.setTimeout(() => { setComposer(false); setShared(false); setForm((f) => ({ ...f, category: null })); }, 900);
  }

  function openComposer() {
    setForm((f) => ({ ...f, zone: selected.id }));
    setComposer(true);
  }

  const stateLine =
    s.state === "no-data" ? copy.nodata
    : s.state === "conditions-only" ? (my ? "ခန့်မှန်းအခြေအနေများပေါ်တွင်သာ အခြေခံသည်" : "Based on conditions only (estimated)") + ` · ${s.reportCount} ${my ? "အစီရင်ခံချက်" : s.reportCount === 1 ? "report" : "reports"}`
    : (my ? "အခြေအနေနှင့် အစီရင်ခံချက်များပေါ်တွင် အခြေခံသည်" : "Based on conditions and reports") + ` · ${s.reportCount} ${my ? "အစီရင်ခံချက်" : "reports"}`;

  return (
    <main className={"app-shell " + theme}>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Sate Cha home"><span className="brand-mark">✦</span>SATE CHA</a>
        <div className="location"><Icon name="pin" /> Yangon, Myanmar <small>Prototype · map data © OpenStreetMap, YBS-Data</small></div>
        <div className="top-actions"><button className="language" type="button" onClick={() => setLanguage(my ? "en" : "my")}>{my ? "မြန်" : "EN"} <span>{my ? "EN" : "မြန်"}</span></button><button className="theme-button" type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle light and dark mode">{theme === "dark" ? "Light" : "Dark"}</button></div>
      </header>

      <section className="intro" id="top">
        <div><p className="eyebrow">{copy.eyebrow}</p><h1>{copy.headline.split("\n")[0]}<br /><em>{copy.headline.split("\n")[1]}</em></h1><p className="intro-copy">{copy.intro}</p></div>
        <button className="sos-button" type="button" onClick={() => setSos(true)}><span className="sos-icon"><Icon name="shield" /></span><span><b>{copy.sos}</b><small>{copy.needHelp}</small></span><strong>→</strong></button>
      </section>

      <section className="workspace" aria-label="Sate Cha risk map">
        <div className="map-panel">
          <div className="map-toolbar"><div className="map-tabs"><button className="active" type="button">{copy.map}</button></div>{focusTownship ? <button className="back-button" type="button" onClick={() => setFocus(null)}>← {my ? "ရန်ကုန်တစ်မြို့လုံး" : "All Yangon"} · {my && focusTownship.name_mm ? focusTownship.name_mm : focusTownship.name}</button> : <span className="map-note">{my ? "မြို့နယ်ကို နှိပ်၍ ချဲ့ကြည့်ပါ" : "Tap a township to zoom in"}</span>}</div>
          <div className="map-canvas">
            <svg className="zone-map" viewBox={viewBox} role="group" aria-label="Yangon wards coloured by score">
              {townshipPaths.map((t) => <path key={"bg-" + t.id} d={t.d} className="township-bg" />)}
              {zonePaths.map(({ z, d }) => (
                <path
                  key={z.id}
                  d={d}
                  className={"zone " + colourClass[scores[z.id].colour] + (z.id === selected.id ? " selected" : "") + (focus && z.township_id !== focus ? " dim" : "")}
                  role="button"
                  tabIndex={focus && z.township_id !== focus ? -1 : 0}
                  aria-label={`${z.name}, ${z.township}: ${statusWord(scores[z.id].colour)}`}
                  onClick={() => pickZone(z)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickZone(z); } }}
                ><title>{zoneName(z) + (z.level === "ward" ? " · " + townshipName(z) : "")}</title></path>
              ))}
              {townshipPaths.map((t) => <path key={"ln-" + t.id} d={t.d} className={"township-line" + (t.id === focus ? " focused" : "")} />)}
            </svg>
            <div className="map-legend"><span><i className="safe-dot" /> {copy.lower}</span><span><i className="caution-dot" /> {copy.care}</span><span><i className="unsafe-dot" /> {copy.higher}</span></div>
          </div>
          <div className="demo-zones">
            <span>{my ? "နမူနာဇုန်များ (စမ်းသပ်ဒေတာ)" : "Demo zones (synthetic data)"}</span>
            {demoZones.map((z) => <button key={z.id} type="button" className={"demo-chip " + colourClass[scores[z.id].colour] + (z.id === selected.id ? " selected" : "")} onClick={() => { setSelectedId(z.id); setFocus(null); }}><i />{zoneName(z)}</button>)}
          </div>
          {s.riskAlert && <div className="risk-banner" role="alert"><Icon name="bell" /> {my ? "ဤနေရာတွင် မကြာသေးမီက အစီရင်ခံချက်များ ရှိသည်။ သတိထားပါ။" : "Risk alert: recent reports in this area. Take extra care and share your trip with someone you trust."}</div>}
          <div className="selected-place">
            <div className={"status-orb " + colourClass[s.colour]}><b>{s.score == null ? "–" : Math.round(s.score)}</b></div>
            <div className="place-copy">
              <div className="place-heading"><h2>{zoneName(selected)}{selected.is_demo && <span className="demo-tag">DEMO</span>}</h2><span className={"status-label " + colourClass[s.colour]}>{statusWord(s.colour)}</span></div>
              <p>{selected.level === "ward" && <>{townshipName(selected)} · </>}{selected.level === "township" && <>{my ? "ရပ်ကွက်နယ်နိမိတ် မရှိသေး၍ မြို့နယ်တစ်ခုလုံး" : "Whole township (ward boundaries not mapped)"} · </>}{stateLine}</p>
              <div className="factor-list">
                <span>{my ? "အလင်းရောင်" : "Lighting"} {Math.round(selected.lighting.value)} · {selected.lighting.source}</span>
                <span>{my ? "လူစည်ကားမှု" : "Crowd"}: {selected.crowd.level} · {selected.crowd.source}</span>
                <span>{my ? "ဘတ်စ်ကားမှတ်တိုင်" : "Near a bus stop"}: {Math.round(selected.transport.value)}% {my ? "" : "of streets"}</span>
                {s.penalty > 0 && <span>{my ? "အစီရင်ခံချက်များကြောင့်" : "Reports"} −{s.penalty.toFixed(1)}</span>}
              </div>
              {selected.help_nearby && <p className="help-line">{my ? "အနီးရှိ အကူအညီ" : "Help nearby"}: {selected.help_nearby.police} police · {selected.help_nearby.hospital} hospitals · {selected.help_nearby.clinic} clinics · {selected.help_nearby.pharmacy} pharmacies</p>}
            </div>
            <button className="text-button" type="button" onClick={openComposer}>{copy.contribute} →</button>
          </div>
        </div>

        <aside className="alerts-panel" id="alerts">
          <div className="panel-heading"><div><p className="eyebrow">{copy.community}</p><h2>{copy.recent} <span>{reports.length}</span></h2></div></div>
          <div className="alert-list">
            {visibleReports.length === 0 && <p className="empty-note">{my ? "အစီရင်ခံချက် ၃ ခုနှင့်အထက်ရှိသော ဇုန်များကိုသာ ပြသည်။" : "Reports appear here once a zone has 3 or more, to protect the people who report."}</p>}
            {visibleReports.map((r) => {
              const z = zones.find((x) => x.id === r.zone_id);
              return (
                <article className="alert-item" key={r.id}>
                  <div className={"alert-icon " + (r.category === "verbal" ? "warm" : "hot")}><Icon name="bell" /></div>
                  <div><div className="alert-meta"><span>{z?.is_demo ? "Demo report" : "Report"}</span><time>{timeAgo(r.created_at, now)}</time></div><h3>{categoryWords[r.category][language]}</h3><p><Icon name="pin" /> {z ? zoneName(z) + (z.level === "ward" ? ", " + townshipName(z) : "") : r.zone_id} · {r.time_of_day}</p></div>
                </article>
              );
            })}
          </div>
          <p className="sync-note">{db === "live" ? (my ? "အစီရင်ခံချက်များကို ဖုန်းအားလုံးနှင့် မျှဝေထားသည်။" : "Live: reports are shared with everyone using the app.") : db === "connecting" ? (my ? "ချိတ်ဆက်နေသည်…" : "Connecting to shared reports…") : (my ? "အော့ဖ်လိုင်း: အစီရင်ခံချက်အသစ်များကို ဤဖုန်းတွင်သာ သိမ်းသည်။" : "Offline: new reports stay on this device for now.")}</p>
          <div className="contribute-card"><div className="sparkle">✦</div><div><h3>{my ? "သင့်အစီရင်ခံချက်က နောက်အမျိုးသမီးကို ကူညီနိုင်ပါတယ်။" : "Your report helps the next woman choose her route."}</h3><p>{my ? "အမည်မဖော်ပါ။" : "Anonymous. No names, no exact location."}</p></div><button type="button" onClick={openComposer} aria-label="Add a report"><Icon name="plus" /></button></div>
        </aside>
      </section>

      <nav className="bottom-nav" aria-label="Main navigation"><a className="active" href="#top"><Icon name="pin" />{copy.map}</a><a href="#alerts"><Icon name="bell" />{copy.alerts}</a><button type="button" onClick={openComposer}><span><Icon name="plus" /></span>{copy.contribute}</button><button type="button" onClick={() => setSos(true)}><Icon name="shield" />SOS</button></nav>

      {composer && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposer(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <div className="modal-head"><div><p className="eyebrow">{my ? "အမည်မဖော်သော အစီရင်ခံချက်" : "Anonymous report"}</p><h2 id="composer-title">{my ? "ဖြစ်ရပ်ကို အစီရင်ခံပါ" : "Report an incident"}</h2></div><button className="close-button" type="button" onClick={() => setComposer(false)} aria-label="Close"><Icon name="close" /></button></div>
        <label className="field-label">{my ? "ဇုန်" : "Zone"}<select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })}>
          <optgroup label="Demo zones">{demoZones.map((z) => <option key={z.id} value={z.id}>{zoneName(z)}</option>)}</optgroup>
          {groups.map(([t, zs]) => <optgroup key={t} label={t}>{zs.map((z) => <option key={z.id} value={z.id}>{z.level === "township" ? (my ? "မြို့နယ်တစ်ခုလုံး" : "Whole township") : zoneName(z)}</option>)}</optgroup>)}
        </select></label>
        <fieldset><legend>{my ? "ဘာဖြစ်ခဲ့သလဲ?" : "What happened?"}</legend><div className="factor-options">{(Object.keys(categoryWords) as Category[]).map((c) => <button type="button" key={c} aria-pressed={form.category === c} className={form.category === c ? "chosen" : ""} onClick={() => setForm({ ...form, category: c })}>{categoryWords[c][language]}</button>)}</div></fieldset>
        <label className="field-label">{my ? "အချိန်" : "Time of day"}<select value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="night">Night</option></select></label>
        <div className="evidence-row"><button type="button" disabled><Icon name="image" /> {my ? "ဓာတ်ပုံ (စမ်းသပ်)" : "Add photo (simulated, never public)"}</button></div>
        <p className="anonymous-note"><Icon name="shield" /> {my ? "သင့်အမည်ကို မပြပါ။ အခြားသူများ၏ အမည်ကိုလည်း မထည့်ပါနှင့်။" : "Your report is anonymous. Please don't include anyone's name."}</p>
        <button className="primary-button" type="button" onClick={submitReport} disabled={!form.category}>{shared ? (my ? "ပို့ပြီးပါပြီ ✓" : "Report added ✓") : (my ? "အစီရင်ခံမည်" : "Submit report")}</button>
      </section></div>}

      {sos && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSos(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="sos-title"><div className="modal-head"><div><p className="eyebrow">Simulated feature</p><h2 id="sos-title">You’re not alone.</h2></div><button className="close-button" type="button" onClick={() => setSos(false)} aria-label="Close"><Icon name="close" /></button></div><div className="sos-notice"><div className="sos-large"><Icon name="shield" /></div><div><strong>SOS is simulated in this prototype</strong><p>It does not contact anyone or dispatch emergency services.</p></div></div><div className="sos-actions"><button type="button"><Icon name="phone" /><span><b>Call emergency services</b><small>Simulated</small></span><span>→</span></button><button type="button"><Icon name="pin" /><span><b>Share live location</b><small>Simulated, with trusted contacts</small></span><span>→</span></button></div><button className="outline-button full" type="button" onClick={() => setSos(false)}>{copy.close}</button></section></div>}
    </main>
  );
}
