"use client";

import { useState } from "react";

type Safety = "safe" | "caution" | "unsafe";
type Place = { id: number; name: string; area: string; safety: Safety; factors: string[]; x: number; y: number };

const seedPlaces: Place[] = [
  { id: 1, name: "Kandawgyi Park", area: "Bahan", safety: "safe", factors: ["Well lit", "Active area", "Security nearby"], x: 44, y: 32 },
  { id: 2, name: "Sule Pagoda Road", area: "Kyauktada", safety: "caution", factors: ["Busy after dark", "Help nearby"], x: 59, y: 56 },
  { id: 3, name: "Hledan Junction", area: "Kamayut", safety: "unsafe", factors: ["Poor lighting", "Harassment reported"], x: 27, y: 46 },
  { id: 4, name: "People’s Park", area: "Dagon", safety: "safe", factors: ["Active area", "Security nearby"], x: 39, y: 68 },
  { id: 5, name: "Lanmadaw Station", area: "Lanmadaw", safety: "caution", factors: ["Busy after dark", "Poor lighting"], x: 69, y: 39 },
];

const alerts = [
  ["Incident", "Street harassment reported", "Near Hledan Junction", "12 min ago", "hot"],
  ["Safety update", "Security presence increased", "Kandawgyi Park", "34 min ago", "good"],
  ["Community note", "Use the main entrance after 8 PM", "Sule Pagoda Road", "1 hr ago", "warm"],
];

function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
    shield: "M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z M9 12l2 2 4-4",
    plus: "M12 5v14M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    phone: "M6 3h3l1.4 4-2 1.4a16 16 0 0 0 5.2 5.2l1.4-2 4 1.4v3c0 1.1-.9 2-2 2C10.4 18 6 13.6 6 8V5c0-1.1.9-2 2-2Z",
    image: "M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm3 12 3-3 2 2 2-2 3 3M15.5 8.5h.01",
    mic: "M12 15a3 3 0 0 0 3-3V7a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3ZM5 12a7 7 0 0 0 14 0M12 19v3",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>;
}

export default function Home() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [language, setLanguage] = useState<"en" | "my">("en");
  const [places, setPlaces] = useState(seedPlaces);
  const [selected, setSelected] = useState(seedPlaces[1]);
  const [composer, setComposer] = useState(false);
  const [sos, setSos] = useState(false);
  const [status, setStatus] = useState<Safety>("safe");
  const [factors, setFactors] = useState<string[]>([]);
  const [shared, setShared] = useState(false);
  const options = ["Well lit", "Active area", "Security nearby", "Poor lighting", "Harassment concern"];
  const copy = language === "my" ? {
    map: "လုံခြုံရေးမြေပုံ", incidents: "ဖြစ်ရပ်များ", alerts: "သတိပေးချက်များ", community: "အသိုင်းအဝိုင်းမှ", recent: "လတ်တလော သတိပေးချက်များ", contribute: "ပါဝင်မျှဝေမည်", sos: "အရေးပေါ် SOS", needHelp: "အကူအညီလိုပါသလား?", eyebrow: "အမျိုးသမီးများ၏ လုံခြုံရေးအတွက်", headline: "မသွားမီ\nနေရာကို သိထားပါ", intro: "ရန်ကုန်တစ်ဝှမ်း အမျိုးသမီးများထံမှ လုံခြုံရေးအချက်အလက်များ။ သင်သိသမျှကို မျှဝေပြီး အချင်းချင်း ကူညီကြပါစို့။", update: "သင့်အချက်အလက်က တစ်စုံတစ်ယောက်ကို ကူညီနိုင်ပါတယ်။", share: "အသိုင်းအဝိုင်းနှင့် မျှဝေမည်", safer: "ပိုလုံခြုံသည်", care: "သတိထားပါ", risk: "အန္တရာယ်ပိုများသည်", close: "လုံခြုံပါပြီ — ပိတ်မည်"
  } : {
    map: "Safety map", incidents: "Incidents", alerts: "Recent alerts", community: "From the community", recent: "Recent alerts", contribute: "Contribute", sos: "Emergency SOS", needHelp: "Need immediate help?", eyebrow: "Women’s safety, together", headline: "Know the places\nbefore you go.", intro: "Real-time safety insights from women across Yangon. Share what you know, look out for each other.", update: "Your update can help someone.", share: "Share with the community", safer: "Feels safer", care: "Use care", risk: "Higher risk", close: "I’m safe — close"
  };

  function shareUpdate() {
    const newPlace = { id: Date.now(), name: "Sule Pagoda Road", area: "Kyauktada", safety: status, factors, x: 59, y: 56 };
    setPlaces((current) => [newPlace, ...current]);
    setSelected(newPlace);
    setShared(true);
    window.setTimeout(() => { setComposer(false); setShared(false); setFactors([]); }, 800);
  }

  return (
    <main className={"app-shell " + theme}>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Sate Cha home"><span className="brand-mark">✦</span>SATE CHA</a>
        <div className="location"><Icon name="pin" /> Yangon, Myanmar <span className="live-dot" /> <small>Live community map</small></div>
        <div className="top-actions"><button className="language" type="button" onClick={() => setLanguage(language === "en" ? "my" : "en")}>{language === "en" ? "EN" : "မြန်"} <span>{language === "en" ? "မြန်" : "EN"}</span></button><button className="theme-button" type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle light and dark mode">{theme === "dark" ? "Light" : "Dark"}</button><button className="icon-button" type="button" aria-label="Notifications"><Icon name="bell" /></button><div className="avatar">M</div></div>
      </header>

      <section className="intro" id="top">
        <div><p className="eyebrow">{copy.eyebrow}</p><h1>{copy.headline.split("\n")[0]}<br /><em>{copy.headline.split("\n")[1]}</em></h1><p className="intro-copy">{copy.intro}</p></div>
        <button className="sos-button" type="button" onClick={() => setSos(true)}><span className="sos-icon"><Icon name="shield" /></span><span><b>{copy.sos}</b><small>{copy.needHelp}</small></span><strong>→</strong></button>
      </section>

      <section className="workspace" aria-label="Sate Cha safety map">
        <div className="map-panel">
          <div className="map-toolbar"><div className="map-tabs"><button className="active" type="button">{copy.map}</button><button type="button">{copy.incidents} <span>8</span></button></div><button className="filter-button" type="button">Filter⌄</button></div>
          <div className="map-canvas">
            <svg className="streets" viewBox="0 0 800 570" preserveAspectRatio="none" aria-hidden="true"><path d="M-30 180C130 140 230 250 360 188s245-50 480 3M-40 370c150-95 240 45 400-10s300-20 470 70M155-20c30 145 45 230 8 620M380-20c-12 180 75 265 20 620M585-20c-80 180-20 250 100 620M-20 70c240 105 360 10 840 150M-20 500c250-100 440-80 840-180" /><path className="river" d="M700-20c-100 130-55 240-160 350s-100 180-40 260" /></svg>
            <div className="map-label label-one">Bahan</div><div className="map-label label-two">Downtown</div><div className="map-label label-three">Kamayut</div><div className="map-label label-four">Dagon</div>
            {places.map((place) => <button key={place.id} className={"map-pin " + place.safety + (place.id === selected.id ? " selected" : "")} style={{ left: place.x + "%", top: place.y + "%" }} onClick={() => setSelected(place)} aria-label={"View " + place.name}><span><Icon name="pin" /></span></button>)}
            <div className="map-legend"><span><i className="safe-dot" /> Feels safer</span><span><i className="caution-dot" /> Use care</span><span><i className="unsafe-dot" /> Higher risk</span></div>
            <div className="map-controls"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button><button type="button" aria-label="Use my location"><Icon name="pin" /></button></div>
          </div>
          <div className="selected-place"><div className={"status-orb " + selected.safety}><Icon name="shield" /></div><div className="place-copy"><div className="place-heading"><h2>{selected.name}</h2><span className={"status-label " + selected.safety}>{selected.safety === "safe" ? copy.safer : selected.safety === "unsafe" ? copy.risk : copy.care}</span></div><p>{selected.area} · {selected.factors.length + 8} community updates</p><div className="factor-list">{selected.factors.map((factor) => <span key={factor}>{factor}</span>)}</div></div><button className="text-button" type="button">View details →</button></div>
        </div>

        <aside className="alerts-panel" id="alerts"><div className="panel-heading"><div><p className="eyebrow">{copy.community}</p><h2>{copy.recent} <span>8</span></h2></div><button className="more-button" type="button" aria-label="More alerts">•••</button></div><div className="alert-list">{alerts.map((alert) => <article className="alert-item" key={alert[1]}><div className={"alert-icon " + alert[4]}><Icon name={alert[4] === "good" ? "shield" : "bell"} /></div><div><div className="alert-meta"><span>{alert[0]}</span><time>{alert[3]}</time></div><h3>{alert[1]}</h3><p><Icon name="pin" /> {alert[2]}</p></div></article>)}</div><button className="outline-button" type="button">See all alerts →</button><div className="contribute-card"><div className="sparkle">✦</div><div><h3>{copy.update}</h3><p>Tell the community what this place feels like today.</p></div><button type="button" onClick={() => setComposer(true)} aria-label="Add safety update"><Icon name="plus" /></button></div></aside>
      </section>

      <nav className="bottom-nav" aria-label="Main navigation"><a className="active" href="#top"><Icon name="pin" />{copy.map}</a><a href="#alerts"><Icon name="bell" />{copy.alerts} <b>8</b></a><button type="button" onClick={() => setComposer(true)}><span><Icon name="plus" /></span>{copy.contribute}</button><button type="button" onClick={() => setSos(true)}><Icon name="shield" />SOS</button><a href="#profile"><span className="nav-avatar">M</span>Profile</a></nav>

      {composer && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposer(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="composer-title"><div className="modal-head"><div><p className="eyebrow">Community contribution</p><h2 id="composer-title">Add a safety update</h2></div><button className="close-button" type="button" onClick={() => setComposer(false)} aria-label="Close"><Icon name="close" /></button></div><label className="field-label">Location<select defaultValue="Sule Pagoda Road"><option>Sule Pagoda Road</option><option>Kandawgyi Park</option><option>Hledan Junction</option><option>People’s Park</option></select></label><fieldset><legend>How does it feel here?</legend><div className="status-options"><button type="button" className={status === "safe" ? "chosen safe" : "safe"} onClick={() => setStatus("safe")}><i />{copy.safer}</button><button type="button" className={status === "unsafe" ? "chosen unsafe" : "unsafe"} onClick={() => setStatus("unsafe")}><i />{copy.risk}</button></div></fieldset><fieldset><legend>What did you notice?</legend><div className="factor-options">{options.map((factor) => <button type="button" key={factor} className={factors.includes(factor) ? "chosen" : ""} onClick={() => setFactors((current) => current.includes(factor) ? current.filter((item) => item !== factor) : [...current, factor])}>{factor}</button>)}</div></fieldset><label className="field-label">Add a note<textarea placeholder="Share what other women should know..." rows={3} /></label><div className="evidence-row"><button type="button"><Icon name="image" /> Add photo/video</button><button type="button"><Icon name="mic" /> Add voice note</button></div><p className="anonymous-note"><Icon name="shield" /> Your name will not be shown publicly. Moderators may trace reports to protect the community.</p><button className="primary-button" type="button" onClick={shareUpdate}>{shared ? "Update shared ✓" : copy.share}</button></section></div>}
      {sos && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSos(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="sos-title"><div className="modal-head"><div><p className="eyebrow">Emergency support</p><h2 id="sos-title">You’re not alone.</h2></div><button className="close-button" type="button" onClick={() => setSos(false)} aria-label="Close"><Icon name="close" /></button></div><div className="sos-notice"><div className="sos-large"><Icon name="shield" /></div><div><strong>SOS actions are ready</strong><p>This demo does not automatically dispatch emergency services. Choose the action you need.</p></div></div><div className="sos-actions"><button type="button"><Icon name="phone" /><span><b>Call emergency services</b><small>Connect to local support</small></span><span>→</span></button><button type="button"><Icon name="pin" /><span><b>Share live location</b><small>With trusted contacts</small></span><span>→</span></button></div><button className="outline-button full" type="button" onClick={() => setSos(false)}>{copy.close}</button></section></div>}
    </main>
  );
}

