"use client";

// Simulated safety screens: SOS, Silent SOS, live location sharing, Nearby Helpers,
// helper NRC + camera check, and evidence photo. The camera check is real, but its
// result is deliberately simulated for testing and nothing is uploaded or stored.

import { useEffect, useRef, useState } from "react";

type Lang = "en" | "my";
export type SafetyView = "menu" | "live" | "helpers" | "verify";

const W = {
  en: {
    simBanner: "Simulated screen. It does not contact anyone, call emergency services or use your real location.",
    simulated: "Simulated", planned: "Planned", sample: "sample", back: "Back", close: "Close",
    title: "You’re not alone.",
    call: "Call emergency services", callDone: "Nothing was called. A real version would dial emergency services.",
    silent: "Silent SOS", silentHold: "Hold for 2 seconds", silentHint: "No sound, no vibration. The screen stays calm.",
    silentSent: "Quiet alert sent to your trusted contact (simulated)", silentUndo: "Cancel alert",
    silentPower: "Pressing the power button 5 times is planned for a phone app. A web app can’t detect the power button.",
    live: "Share live location", liveSub: "Moving dot, trusted contact",
    helpers: "Nearby Helpers", helpersSub: "Alert verified volunteers near you",
    verify: "Become a helper", verifySub: "NRC and face check, helpers only",
    // live
    liveTitle: "Live location", liveWith: "Sharing with", contact: "Trusted contact (sample)", liveFor: "Sharing for",
    liveNote: "The dot follows a pre-set path. Your real location is not read or sent.", liveStop: "Stop sharing", liveStart: "Start sharing", liveStopped: "Sharing stopped.",
    arrived: "Arrived home ✓",
    // helpers
    helpersTitle: "Nearby Helpers", helpersIntro: "You choose whether to alert anyone. Helpers see only your approximate area (about 500 m) until you accept one.",
    alertBtn: "Alert nearby helpers", alerting: "Alerting 3 helpers…", noThanks: "Not now",
    verified: "Verified helper", away: "away", responded: "Can come", mins: "min",
    accept: "Accept", decline: "Decline", accepted: (n: string) => `${n} can now see your live location and is on the way (simulated).`,
    approx: "Shared so far: approximate area only", cancelHelp: "I’m OK now, cancel",
    profilesNote: "All helper profiles are made up for the demo.",
    // verify
    verifyTitle: "Helper check", verifyIntro: "Only helpers are checked. People who report stay anonymous and are never asked for an NRC or photo.",
    step1: "1. NRC", step2: "2. Face check", step3: "3. Done",
    nrcUse: "Use sample NRC", nrcNote: "This demo never accepts a real NRC number. The sample is fake and isn’t stored.",
    faceNote: "Camera check only. This test does not classify gender, and the result lets every tester continue.",
    faceRun: "Open camera", faceRunning: "Checking camera…", faceCapture: "Capture selfie", faceRetake: "Retake selfie", faceOk: "Camera check passed (simulated)", faceDenied: "Camera access is unavailable. Allow camera access, then try again.", faceCaptured: "Selfie captured locally. It was not uploaded.",
    doneTitle: "Verified helper (simulated)", doneBody: "In a real version, helpers would also be interviewed and could be removed after reports.", restart: "Start again", next: "Next",
    // evidence
    evAdd: "Add a photo (optional)", evTitle: "Evidence photo", evRemove: "Remove", evWorking: "Preparing photo…",
    evNote: "Only add a photo if taking it didn’t put you at risk. It is stored privately and never shown in the app. Location and camera details are removed before upload.",
    evBad: "This file couldn’t be used. Please pick a photo (JPEG, PNG or HEIC from your camera).",
  },
  my: {
    simBanner: "စမ်းသပ်မျက်နှာပြင်ဖြစ်သည်။ မည်သူ့ကိုမျှ ဆက်သွယ်ခြင်း၊ အရေးပေါ်ဌာန ခေါ်ခြင်း သို့မဟုတ် သင့်တည်နေရာအစစ်ကို သုံးခြင်း မပြုပါ။",
    simulated: "စမ်းသပ်", planned: "စီစဉ်ထား", sample: "နမူနာ", back: "နောက်သို့", close: "ပိတ်မည်",
    title: "သင်တစ်ယောက်တည်း မဟုတ်ပါ။",
    call: "အရေးပေါ်ဌာနကို ခေါ်မည်", callDone: "မည်သူ့ကိုမျှ မခေါ်ပါ။ အစစ်ဗားရှင်းတွင် အရေးပေါ်ဌာနကို ခေါ်မည်။",
    silent: "အသံမဲ့ SOS", silentHold: "၂ စက္ကန့် ဖိထားပါ", silentHint: "အသံ၊ တုန်ခါမှု မရှိပါ။ မျက်နှာပြင် ပုံမှန်အတိုင်း ရှိနေမည်။",
    silentSent: "ယုံကြည်ရသူထံ အသံမဲ့ သတိပေးချက် ပို့ပြီး (စမ်းသပ်)", silentUndo: "သတိပေးချက် ပယ်ဖျက်မည်",
    silentPower: "ပါဝါခလုတ် ၅ ကြိမ်နှိပ်ခြင်းကို ဖုန်းအက်ပ်အတွက် စီစဉ်ထားသည်။ ဝက်ဘ်အက်ပ်က ပါဝါခလုတ်ကို မသိနိုင်ပါ။",
    live: "တည်နေရာ တိုက်ရိုက်မျှဝေမည်", liveSub: "ရွေ့နေသော အစက်၊ ယုံကြည်ရသူ",
    helpers: "အနီးရှိ ကူညီသူများ", helpersSub: "အနီးရှိ စစ်ဆေးပြီး စေတနာ့ဝန်ထမ်းများကို အသိပေးမည်",
    verify: "ကူညီသူ ဖြစ်မည်", verifySub: "မှတ်ပုံတင်နှင့် မျက်နှာစစ်ဆေးခြင်း၊ ကူညီသူများသာ",
    liveTitle: "တိုက်ရိုက်တည်နေရာ", liveWith: "မျှဝေနေသူ", contact: "ယုံကြည်ရသူ (နမူနာ)", liveFor: "မျှဝေထားချိန်",
    liveNote: "အစက်သည် ကြိုတင်သတ်မှတ်ထားသော လမ်းကြောင်းအတိုင်း ရွေ့သည်။ သင့်တည်နေရာအစစ်ကို မဖတ်၊ မပို့ပါ။", liveStop: "မျှဝေခြင်း ရပ်မည်", liveStart: "မျှဝေမည်", liveStopped: "မျှဝေခြင်း ရပ်ပြီး။",
    arrived: "အိမ်ရောက်ပြီ ✓",
    helpersTitle: "အနီးရှိ ကူညီသူများ", helpersIntro: "အသိပေးမည်၊ မပေးမည်ကို သင်ရွေးပါ။ ကူညီသူတစ်ဦးကို လက်ခံသည်အထိ ခန့်မှန်းဧရိယာ (မီတာ ၅၀၀ ခန့်) ကိုသာ မြင်ရမည်။",
    alertBtn: "အနီးရှိ ကူညီသူများကို အသိပေးမည်", alerting: "ကူညီသူ ၃ ဦးကို အသိပေးနေသည်…", noThanks: "ယခု မလိုပါ",
    verified: "စစ်ဆေးပြီး ကူညီသူ", away: "အကွာ", responded: "လာနိုင်သည်", mins: "မိနစ်",
    accept: "လက်ခံမည်", decline: "ငြင်းမည်", accepted: (n: string) => `${n} သည် သင့်တည်နေရာကို ယခုမြင်ရပြီး လာနေသည် (စမ်းသပ်)။`,
    approx: "ယခုထိ မျှဝေထားသည် - ခန့်မှန်းဧရိယာသာ", cancelHelp: "အဆင်ပြေပါပြီ၊ ပယ်ဖျက်မည်",
    profilesNote: "ကူညီသူ ပရိုဖိုင်အားလုံးသည် နမူနာအတွက် ဖန်တီးထားခြင်း ဖြစ်သည်။",
    verifyTitle: "ကူညီသူ စစ်ဆေးခြင်း", verifyIntro: "ကူညီသူများကိုသာ စစ်ဆေးသည်။ အစီရင်ခံသူများသည် အမည်မဖော်ဘဲ ရှိနေပြီး မှတ်ပုံတင် သို့မဟုတ် ဓာတ်ပုံ မတောင်းပါ။",
    step1: "၁။ မှတ်ပုံတင်", step2: "၂။ မျက်နှာစစ်ဆေး", step3: "၃။ ပြီးပြီ",
    nrcUse: "နမူနာ မှတ်ပုံတင် သုံးမည်", nrcNote: "ဤနမူနာတွင် မှတ်ပုံတင်နံပါတ်အစစ်ကို လုံးဝ လက်မခံပါ။ နမူနာသည် အတုဖြစ်ပြီး မသိမ်းပါ။",
    faceNote: "ကင်မရာစမ်းသပ်ခြင်းသာ ဖြစ်သည်။ ကျား၊ မ ခွဲခြားစစ်ဆေးခြင်း မပြုပါ။ စမ်းသပ်သူတိုင်း ဆက်လုပ်နိုင်ပါသည်။",
    faceRun: "ကင်မရာဖွင့်မည်", faceRunning: "ကင်မရာ စစ်ဆေးနေသည်…", faceCapture: "ဆယ်လ်ဖီ ရိုက်မည်", faceRetake: "ပြန်ရိုက်မည်", faceOk: "ကင်မရာစစ်ဆေးမှု အောင်မြင်သည် (စမ်းသပ်)", faceDenied: "ကင်မရာ မရရှိပါ။ ကင်မရာခွင့်ပြုပြီး ထပ်ကြိုးစားပါ။", faceCaptured: "ဆယ်လ်ဖီကို စက်ထဲတွင်သာ ဖမ်းယူထားပါသည်။ မတင်ပါ။",
    doneTitle: "စစ်ဆေးပြီး ကူညီသူ (စမ်းသပ်)", doneBody: "အစစ်ဗားရှင်းတွင် ကူညီသူများကို အင်တာဗျူးမည်ဖြစ်ပြီး တိုင်ကြားချက်ရှိပါက ဖယ်ရှားနိုင်သည်။", restart: "ပြန်စမည်", next: "ရှေ့သို့",
    evAdd: "ဓာတ်ပုံ ထည့်မည် (မဖြစ်မနေ မဟုတ်)", evTitle: "သက်သေဓာတ်ပုံ", evRemove: "ဖယ်မည်", evWorking: "ဓာတ်ပုံ ပြင်ဆင်နေသည်…",
    evNote: "ဓာတ်ပုံရိုက်ခြင်းက သင့်ကို အန္တရာယ် မဖြစ်စေခဲ့မှသာ ထည့်ပါ။ သီးသန့်သိမ်းဆည်းပြီး အက်ပ်တွင် ဘယ်တော့မှ မပြပါ။ တည်နေရာနှင့် ကင်မရာ အချက်အလက်များကို မတင်မီ ဖယ်ရှားသည်။",
    evBad: "ဤဖိုင်ကို သုံး၍မရပါ။ ဓာတ်ပုံတစ်ပုံ ရွေးပါ။",
  },
};

const HELPERS = [
  { initials: "TT", name: { en: "Thida (sample)", my: "သီတာ (နမူနာ)" }, dist: 350, eta: 5 },
  { initials: "MM", name: { en: "May (sample)", my: "မေ (နမူနာ)" }, dist: 600, eta: 8 },
  { initials: "NA", name: { en: "Nandar (sample)", my: "နန္ဒာ (နမူနာ)" }, dist: 900, eta: 12 },
];

const P = {
  shield: "M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z M9 12l2 2 4-4",
  phone: "M6 3h3l1.4 4-2 1.4a16 16 0 0 0 5.2 5.2l1.4-2 4 1.4v3c0 1.1-.9 2-2 2C10.4 18 6 13.6 6 8V5c0-1.1.9-2 2-2Z",
  pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M21 20c0-3-2-5.4-4.6-5.9",
  id: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6ZM8 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 17c.5-1.5 1.6-2 3-2s2.5.5 3 2M14 9h4M14 13h4",
  close: "M6 6l12 12M18 6 6 18",
  back: "M15 6l-6 6 6 6",
  chevron: "M9 6l6 6-6 6",
};
const Ico = ({ d }: { d: string }) => <svg aria-hidden="true" viewBox="0 0 24 24"><path d={d} /></svg>;
const SimTag = ({ text }: { text: string }) => <span className="sim-tag">{text}</span>;

// A drawn face, so no real photo is ever used.
export function SampleFace({ size = 72 }: { size?: number }) {
  return (
    <svg className="sample-face" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="12" className="sf-bg" />
      <path d="M14 64c2-12 9-18 18-18s16 6 18 18" className="sf-body" />
      <circle cx="32" cy="27" r="12" className="sf-head" />
      <path d="M20 26c0-9 6-14 12-14s12 5 12 14c-3-5-7-7-12-7s-9 2-12 7Z" className="sf-hair" />
    </svg>
  );
}

// ---------- live location: a dot moving along a fixed path on a drawn street grid
const PATH: [number, number][] = [[30, 210], [30, 150], [110, 150], [110, 90], [200, 90], [200, 40], [270, 40]];
const segLens = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
const total = segLens.reduce((a, b) => a + b, 0);
function pointAt(f: number): [number, number] {
  let d = f * total;
  for (let i = 0; i < segLens.length; i++) {
    if (d <= segLens[i]) { const r = d / segLens[i]; return [PATH[i][0] + (PATH[i + 1][0] - PATH[i][0]) * r, PATH[i][1] + (PATH[i + 1][1] - PATH[i][1]) * r]; }
    d -= segLens[i];
  }
  return PATH[PATH.length - 1];
}

function LiveShare({ lang }: { lang: Lang }) {
  const w = W[lang];
  const [on, setOn] = useState(true);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [on]);
  const f = Math.min(1, secs / 40);
  const [x, y] = pointAt(f);
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <>
      <div className="live-map">
        <svg viewBox="0 0 300 240" aria-label={w.liveTitle}>
          {[40, 90, 150, 210].map((yy) => <line key={"h" + yy} x1="0" x2="300" y1={yy} y2={yy} className="lm-street" />)}
          {[30, 110, 200, 270].map((xx) => <line key={"v" + xx} y1="0" y2="240" x1={xx} x2={xx} className="lm-street" />)}
          <polyline points={PATH.map((p) => p.join(",")).join(" ")} className="lm-path" />
          <circle cx={PATH[PATH.length - 1][0]} cy={PATH[PATH.length - 1][1]} r="7" className="lm-home" />
          {on && <circle cx={x} cy={y} r="16" className="lm-pulse" />}
          <circle cx={x} cy={y} r="7" className={"lm-dot" + (on ? "" : " off")} />
        </svg>
        <SimTag text={w.simulated} />
      </div>
      <div className="live-info">
        <span className="avatar">TC</span>
        <div><small>{w.liveWith}</small><b>{w.contact}</b></div>
        <div className="live-time"><small>{w.liveFor}</small><b>{mmss}</b></div>
      </div>
      {f >= 1 && on && <p className="ok-text">{w.arrived}</p>}
      {!on && <p className="muted small">{w.liveStopped}</p>}
      <p className="note"><Ico d={P.shield} />{w.liveNote}</p>
      <button className={on ? "secondary wide" : "primary wide"} type="button" onClick={() => { if (!on && f >= 1) setSecs(0); setOn(!on); }}>{on ? w.liveStop : w.liveStart}</button>
    </>
  );
}

// ---------- nearby helpers
function Helpers({ lang, area }: { lang: Lang; area: string | null }) {
  const w = W[lang];
  const [state, setState] = useState<"idle" | "alerting" | "responses" | "accepted">("idle");
  const [declined, setDeclined] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  useEffect(() => {
    if (state !== "alerting") return;
    const t = window.setTimeout(() => setState("responses"), 2200);
    return () => window.clearTimeout(t);
  }, [state]);
  const reset = () => { setState("idle"); setDeclined([]); setChosen(null); };
  return (
    <>
      <p className="muted small">{w.helpersIntro}</p>
      {state !== "accepted" && (
        <ul className="helper-list">
          {HELPERS.map((h, i) => (
            <li key={h.initials} className={declined.includes(i) ? "gone" : ""}>
              <span className="avatar">{h.initials}</span>
              <div className="helper-text">
                <b>{h.name[lang]}</b>
                <small>✓ {w.verified} ({w.simulated.toLowerCase()}) · ~{h.dist} m {w.away}</small>
                {state === "responses" && !declined.includes(i) && i < 2 && <small className="ok-text">{w.responded} · ~{h.eta} {w.mins}</small>}
              </div>
              {state === "responses" && !declined.includes(i) && i < 2 && (
                <div className="helper-actions">
                  <button type="button" className="chip accept" onClick={() => { setChosen(i); setState("accepted"); }}>{w.accept}</button>
                  <button type="button" className="link-btn" onClick={() => setDeclined((d) => [...d, i])}>{w.decline}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {state === "idle" && <button className="primary wide" type="button" onClick={() => setState("alerting")}><Ico d={P.people} />{w.alertBtn}</button>}
      {state === "alerting" && <p className="pulse-text" role="status">{w.alerting}</p>}
      {(state === "alerting" || state === "responses") && (
        <p className="approx"><Ico d={P.pin} />{w.approx}{area ? `: ${area}` : ""}</p>
      )}
      {state === "accepted" && chosen != null && (
        <div className="accepted" role="status">
          <span className="avatar big">{HELPERS[chosen].initials}</span>
          <p>{w.accepted(HELPERS[chosen].name[lang])}</p>
        </div>
      )}
      {state !== "idle" && <button className="secondary wide" type="button" onClick={reset}>{w.cancelHelp}</button>}
      <p className="note"><Ico d={P.shield} />{w.profilesNote}</p>
    </>
  );
}

// ---------- helper verification: sample NRC + drawn sample photo
const SAMPLE_NRC = "12/DEMO(N)000000";
function Verify({ lang }: { lang: Lang }) {
  const w = W[lang];
  const [step, setStep] = useState(1);
  const [nrc, setNrc] = useState("");
  const [face, setFace] = useState<"idle" | "opening" | "ready" | "captured" | "ok" | "error">("idle");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopCamera = () => { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; if (videoRef.current) videoRef.current.srcObject = null; };
  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setFace("error"); return; }
    setFace("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setFace("ready");
    } catch { setFace("error"); }
  };
  const captureFace = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) { setFace("error"); return; }
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 720;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    // The frame is intentionally never converted to a file or sent anywhere.
    stopCamera();
    setFace("captured");
  };
  useEffect(() => {
    if (face !== "captured") return;
    const t = window.setTimeout(() => setFace("ok"), 700);
    return () => window.clearTimeout(t);
  }, [face]);
  useEffect(() => () => stopCamera(), []);
  return (
    <>
      <p className="muted small">{w.verifyIntro}</p>
      <ol className="steps">{[w.step1, w.step2, w.step3].map((s, i) => <li key={s} className={step === i + 1 ? "on" : step > i + 1 ? "done" : ""}>{s}</li>)}</ol>
      {step === 1 && (
        <>
          <div className="nrc-card">
            <span className="nrc-label">NRC <SimTag text={w.sample} /></span>
            <b>{nrc || "—"}</b>
          </div>
          <button className="secondary wide" type="button" onClick={() => setNrc(SAMPLE_NRC)}><Ico d={P.id} />{w.nrcUse}</button>
          <p className="note"><Ico d={P.shield} />{w.nrcNote}</p>
          <button className="primary wide" type="button" disabled={!nrc} onClick={() => setStep(2)}>{w.next}</button>
        </>
      )}
      {step === 2 && (
        <>
          <div className="camera-check">
            <video ref={videoRef} className={"camera-preview " + (face === "ready" ? "on" : "")} autoPlay muted playsInline aria-label={w.faceRun} />
            {face === "idle" && <SampleFace />}
            {face === "captured" || face === "ok" ? <div className="camera-captured"><Ico d="M4 12l5 5L20 6" /><small>{w.faceCaptured}</small></div> : null}
            <canvas ref={canvasRef} className="camera-canvas" aria-hidden="true" />
          </div>
          <p className="note"><Ico d={P.shield} />{w.faceNote}</p>
          {face === "error" && <p className="note warn" role="alert">{w.faceDenied}</p>}
          {face === "ok" && <p className="ok-text" role="status">{w.faceOk}</p>}
          {face === "captured" && <p className="muted small" role="status">{w.faceCaptured}</p>}
          {face === "ok"
            ? <button className="primary wide" type="button" onClick={() => setStep(3)}>{w.next}</button>
            : face === "ready"
              ? <button className="primary wide" type="button" onClick={captureFace}>{w.faceCapture}</button>
              : <button className="primary wide" type="button" disabled={face === "opening" || face === "captured"} onClick={openCamera}>{face === "opening" ? w.faceRunning : face === "captured" ? w.faceRunning : face === "error" ? w.faceRun : w.faceRun}</button>}
        </>
      )}
      {step === 3 && (
        <>
          <div className="accepted"><span className="avatar big">✓</span><div><b>{w.doneTitle}</b><p className="muted small">{w.doneBody}</p></div></div>
          <button className="secondary wide" type="button" onClick={() => { stopCamera(); setStep(1); setNrc(""); setFace("idle"); }}>{w.restart}</button>
        </>
      )}
    </>
  );
}

// ---------- silent SOS: press and hold, no sound, calm screen
function SilentSos({ lang }: { lang: Lang }) {
  const w = W[lang];
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState(false);
  const timer = useRef<number | null>(null);
  const stop = () => { if (timer.current) window.clearInterval(timer.current); timer.current = null; if (!sent) setProgress(0); };
  const start = () => {
    if (sent || timer.current) return;
    const t0 = Date.now();
    timer.current = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / 2000);
      setProgress(p);
      if (p >= 1) { if (timer.current) window.clearInterval(timer.current); timer.current = null; setSent(true); }
    }, 50);
  };
  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);
  return (
    <div className="silent">
      <div className="silent-head"><b>{w.silent}</b><SimTag text={w.simulated} /></div>
      {sent ? (
        <div className="silent-sent" role="status"><span>{w.silentSent}</span><button type="button" className="link-btn" onClick={() => { setSent(false); setProgress(0); }}>{w.silentUndo}</button></div>
      ) : (
        <button type="button" className="silent-btn" style={{ ["--p" as string]: `${progress * 100}%` }}
          onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); start(); } }} onKeyUp={stop}>
          {w.silentHold}
        </button>
      )}
      <small className="muted">{w.silentHint}</small>
      <small className="muted"><SimTag text={w.planned} /> {w.silentPower}</small>
    </div>
  );
}

// ---------- the sheet
export default function SafetySheet({ lang, initial = "menu", area, onClose }: { lang: Lang; initial?: SafetyView; area: string | null; onClose: () => void }) {
  const w = W[lang];
  const [view, setView] = useState<SafetyView>(initial);
  const [called, setCalled] = useState(false);
  const titles: Record<SafetyView, string> = { menu: w.title, live: w.liveTitle, helpers: w.helpersTitle, verify: w.verifyTitle };
  return (
    <div className="backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className={view === "verify" ? "sheet helper-check" : "sheet"} role="dialog" aria-modal="true" aria-labelledby="safety-title">
        <div className="sheet-head">
          {view !== "menu" && <button className="icon-btn" type="button" onClick={() => setView("menu")} aria-label={w.back}><Ico d={P.back} /></button>}
          <h2 id="safety-title">{titles[view]}</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label={w.close}><Ico d={P.close} /></button>
        </div>
        <p className="note warn"><Ico d={P.shield} />{w.simBanner}</p>
        {view === "menu" && (
          <>
            <SilentSos lang={lang} />
            <button className="sos-action" type="button" onClick={() => setCalled(true)}><Ico d={P.phone} /><span>{w.call}</span><SimTag text={w.simulated} /></button>
            {called && <p className="muted small" role="status">{w.callDone}</p>}
            <button className="sos-action" type="button" onClick={() => setView("live")}><Ico d={P.pin} /><span>{w.live}<small>{w.liveSub}</small></span><SimTag text={w.simulated} /></button>
            <button className="sos-action" type="button" onClick={() => setView("helpers")}><Ico d={P.people} /><span>{w.helpers}<small>{w.helpersSub}</small></span><SimTag text={w.simulated} /></button>
            <button className="sos-action" type="button" onClick={() => setView("verify")}><Ico d={P.id} /><span>{w.verify}<small>{w.verifySub}</small></span><SimTag text={w.simulated} /></button>
            <button className="secondary wide" type="button" onClick={onClose}>{w.close}</button>
          </>
        )}
        {view === "live" && <LiveShare lang={lang} />}
        {view === "helpers" && <Helpers lang={lang} area={area} />}
        {view === "verify" && <Verify lang={lang} />}
      </section>
    </div>
  );
}

// ---------- evidence photo inside the report form (real upload, private, never shown)
export function EvidencePicker({ lang, photo, onChange }: { lang: Lang; photo: Blob | null; onChange: (b: Blob | null) => void }) {
  const w = W[lang];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) { setUrl(null); return; }
    const u = URL.createObjectURL(photo); setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true); setBad(false);
    try { const { prepareEvidence } = await import("@/lib/evidence"); onChange(await prepareEvidence(file)); }
    catch { setBad(true); onChange(null); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return (
    <div className="field">
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {photo && url ? (
        <div className="evidence">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={w.evTitle} className="evidence-img" />
          <div className="evidence-text"><b>{w.evTitle}</b><button type="button" className="link-btn" onClick={() => onChange(null)}>{w.evRemove}</button></div>
        </div>
      ) : (
        <button className="ghost" type="button" disabled={busy} onClick={() => input.current?.click()}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm3 12 3-3 2 2 2-2 3 3M15.5 8.5h.01" /></svg>{busy ? w.evWorking : w.evAdd}</button>
      )}
      {bad && <small className="error">{w.evBad}</small>}
      <small className="muted">{w.evNote}</small>
    </div>
  );
}
