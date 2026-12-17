"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { authConfigured, createClient } from "@/lib/supabase/client";
import styles from "./AccountSheet.module.css";

const words = {
  en: {
    signIn: "Sign in", signOut: "Sign out", create: "Create account", account: "Your account",
    report: "Sign in to report", close: "Close", checking: "Checking your session…",
    privacy: "Your report won’t include your email or account ID. You can browse the map without signing in.",
    join: "Sate Cha accounts are for women. Signup includes a camera test, but the selfie is not uploaded or stored.",
    declared: "I confirm that I’m a woman.", email: "Email", password: "Password",
    show: "Show password", hide: "Hide password", length: "Use at least 8 characters.", camera: "Camera check", cameraNote: "This camera test does not classify gender. Every tester can continue.", openCamera: "Open camera", openingCamera: "Opening camera…", capture: "Capture selfie", captured: "Selfie captured locally. It was not uploaded.", passed: "Camera check passed (simulated)", cameraError: "Camera access is unavailable. Allow camera access and try again.",
    existing: "Already have an account?", newcomer: "New to Sate Cha?",
    waiting: "Please wait…", back: "Back to map",
    invalid: "Check your email and password and try again.",
    duplicate: "This email is already registered. Try signing in.",
    weak: "Choose a stronger password with at least 8 characters.",
    limit: "Too many attempts. Wait a few minutes and try again.",
    failed: "Couldn’t connect to your account. Check your connection and try again.",
    unavailable: "Sign-in isn’t configured. You can still browse the map.",
    confirmation: "Email confirmation is enabled for this project. Check your inbox before signing in.",
  },
  my: {
    signIn: "အကောင့်ဝင်မည်", signOut: "အကောင့်ထွက်မည်", create: "အကောင့်ဖွင့်မည်", account: "သင့်အကောင့်",
    report: "အစီရင်ခံရန် အကောင့်ဝင်ပါ", close: "ပိတ်မည်", checking: "အကောင့် စစ်ဆေးနေသည်…",
    privacy: "အစီရင်ခံစာတွင် သင့်အီးမေးလ်နှင့် အကောင့် ID မပါဝင်ပါ။ အကောင့်မဝင်ဘဲ မြေပုံကို ကြည့်နိုင်ပါသည်။",
    join: "Sate Cha အကောင့်များသည် အမျိုးသမီးများအတွက်သာ ဖြစ်ပါသည်။ အကောင့်ဖွင့်ရာတွင် ကင်မရာ စမ်းသပ်မှု ပါဝင်သော်လည်း ဆယ်လ်ဖီကို မတင်ပါ၊ မသိမ်းပါ။",
    declared: "ကျွန်မသည် အမျိုးသမီးဖြစ်ကြောင်း အတည်ပြုပါသည်။", email: "အီးမေးလ်", password: "စကားဝှက်",
    show: "စကားဝှက်ပြမည်", hide: "စကားဝှက်ဖျောက်မည်", length: "အနည်းဆုံး စာလုံး ၈ လုံး သုံးပါ။", camera: "ကင်မရာ စစ်ဆေးမှု", cameraNote: "ကင်မရာစမ်းသပ်ခြင်းသာ ဖြစ်သည်။ ကျား၊ မ ခွဲခြားစစ်ဆေးခြင်း မပြုပါ။ စမ်းသပ်သူတိုင်း ဆက်လုပ်နိုင်ပါသည်။", openCamera: "ကင်မရာဖွင့်မည်", openingCamera: "ကင်မရာဖွင့်နေသည်…", capture: "ဆယ်လ်ဖီ ရိုက်မည်", captured: "ဆယ်လ်ဖီကို စက်ထဲတွင်သာ ဖမ်းယူထားပါသည်။ မတင်ပါ။", passed: "ကင်မရာစစ်ဆေးမှု အောင်မြင်သည် (စမ်းသပ်)", cameraError: "ကင်မရာ မရရှိပါ။ ခွင့်ပြုပြီး ထပ်ကြိုးစားပါ။",
    existing: "အကောင့်ရှိပြီးသားလား။", newcomer: "အကောင့်မရှိသေးဘူးလား။",
    waiting: "ခဏစောင့်ပါ…", back: "မြေပုံသို့ ပြန်မည်",
    invalid: "အီးမေးလ်နှင့် စကားဝှက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။",
    duplicate: "ဤအီးမေးလ်ဖြင့် အကောင့်ရှိပြီးသားပါ။ အကောင့်ဝင်ကြည့်ပါ။",
    weak: "အနည်းဆုံး စာလုံး ၈ လုံးပါသော ပိုမိုခိုင်မာသည့် စကားဝှက်ကို သုံးပါ။",
    limit: "ကြိုးစားမှုများလွန်းပါသည်။ မိနစ်အနည်းငယ်စောင့်ပြီး ထပ်ကြိုးစားပါ။",
    failed: "အကောင့်သို့ ချိတ်ဆက်၍ မရပါ။ အင်တာနက်စစ်ပြီး ထပ်ကြိုးစားပါ။",
    unavailable: "အကောင့်ဝင်ရန် မပြင်ဆင်ရသေးပါ။ မြေပုံကို ဆက်ကြည့်နိုင်ပါသည်။",
    confirmation: "အီးမေးလ်အတည်ပြုရန် လိုအပ်ပါသည်။ အကောင့်မဝင်မီ အီးမေးလ်စစ်ပါ။",
  },
};

// undefined while Supabase restores the browser session, null for a guest.
export function useAccount() {
  const [email, setEmail] = useState<string | null>();
  useEffect(() => {
    if (!authConfigured) { setEmail(null); return; }
    const { data } = createClient().auth.onAuthStateChange((_, session) => {
      setEmail(session?.user.email || null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return email;
}

type Props = {
  lang: keyof typeof words;
  email: string | null | undefined;
  reporting: boolean;
  onClose: () => void;
};

export default function AccountSheet({ lang, email, reporting, onClose }: Props) {
  const t = words[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const [signup, setSignup] = useState(false);
  const [show, setShow] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [camera, setCamera] = useState<"idle" | "opening" | "ready" | "captured" | "passed" | "error">("idle");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const title = email ? t.account : signup ? t.create : reporting ? t.report : t.signIn;

  useEffect(() => {
    const sheet = dialog.current!;
    sheet.showModal();
    return () => { stopCamera(); sheet.close(); };
  }, []);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) { setCamera("error"); return; }
    setCamera("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCamera("ready");
    } catch { setCamera("error"); }
  }

  function captureSelfie() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) { setCamera("error"); return; }
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 720;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    setCamera("captured");
    window.setTimeout(() => setCamera("passed"), 700);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (signup && (!eligible || camera !== "passed"))) return;
    const fields = new FormData(event.currentTarget);
    const credentials = { email: String(fields.get("email")).trim(), password: String(fields.get("password")) };
    setBusy(true);
    setError("");
    try {
      const { auth } = createClient();
      const { data, error } = signup
        ? await auth.signUp({ ...credentials, options: { data: { sate_cha_eligible: eligible } } })
        : await auth.signInWithPassword(credentials);
      if (error) {
        if (error.status === 429) setError(t.limit);
        else if (error.code === "weak_password") setError(t.weak);
        else if (error.code === "user_already_exists" || error.code === "email_exists") setError(t.duplicate);
        else if (error.code === "email_not_confirmed") setError(t.confirmation);
        else setError(error.status === 400 || error.status === 422 ? t.invalid : t.failed);
      } else if (!data.session) setError(t.confirmation);
    } catch { setError(t.failed); }
    finally { setBusy(false); }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) setError(t.failed);
      else onClose();
    } catch { setError(t.failed); }
    finally { setBusy(false); }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="account-title"
      onCancel={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={styles.body}>
        <div className="sheet-head">
          <h2 id="account-title">{title}</h2>
          <button className="icon-btn" type="button" onClick={onClose} aria-label={t.close}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {!authConfigured ? <p role="alert">{t.unavailable}</p> : email === undefined ? <p role="status">{t.checking}</p> : email ? (
          <>
            <strong className={styles.email}>{email}</strong>
            <p>{t.privacy}</p>
            {error && <p role="alert">{error}</p>}
            <button className={styles.action} type="button" onClick={onClose}>{t.back}</button>
            <button className="secondary" type="button" disabled={busy} onClick={signOut}>{busy ? t.waiting : t.signOut}</button>
          </>
        ) : (
          <>
            <p>{signup ? t.join : t.privacy}</p>
            <form onSubmit={submit} className={styles.form} method="post">
              <label className={styles.field}>{t.email}
                <input type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required />
              </label>
              <div className={styles.field}>
                <label htmlFor="member-password">{t.password}</label>
                <div className={styles.password}>
                  <input id="member-password" type={show ? "text" : "password"} name="password" required
                    autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : undefined}
                    aria-describedby={signup ? "password-help" : undefined} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? t.hide : t.show}>
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                      {show && <path d="M3 3l18 18" />}
                    </svg>
                  </button>
                </div>
                {signup && <small id="password-help">{t.length}</small>}
              </div>
              {signup && <div className={styles.cameraBlock}>
                <strong>{t.camera}</strong>
                <div className={styles.cameraFrame}>
                  <video ref={videoRef} className={camera === "ready" ? styles.cameraOn : styles.cameraVideo} autoPlay muted playsInline aria-label={t.camera} />
                  {camera === "idle" && <span className={styles.cameraPlaceholder}>◉</span>}
                  {(camera === "captured" || camera === "passed") && <span className={styles.cameraPassed}>✓<small>{t.captured}</small></span>}
                  <canvas ref={canvasRef} className={styles.cameraCanvas} aria-hidden="true" />
                </div>
                <small>{t.cameraNote}</small>
                {camera === "error" && <small className={styles.cameraError} role="alert">{t.cameraError}</small>}
                {camera === "passed" && <small className={styles.cameraSuccess} role="status">{t.passed}</small>}
                {camera === "ready"
                  ? <button className={styles.cameraButton} type="button" onClick={captureSelfie}>{t.capture}</button>
                  : <button className={styles.cameraButton} type="button" disabled={camera === "opening" || camera === "captured"} onClick={openCamera}>{camera === "opening" ? t.openingCamera : t.openCamera}</button>}
              </div>}
              {signup && (
                <label className={styles.declaration}>
                  <input type="checkbox" required checked={eligible} onChange={(event) => setEligible(event.target.checked)} />
                  {t.declared}
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button className={styles.action} disabled={busy || (signup && (!eligible || camera !== "passed"))} type="submit">
                {busy ? t.waiting : signup ? t.create : t.signIn}
              </button>
            </form>
            <p className={styles.switch}>
              {signup ? t.existing : t.newcomer}
              <button type="button" disabled={busy} onClick={() => {
                stopCamera(); setSignup(!signup); setError(""); setShow(false); setEligible(false); setCamera("idle");
              }}>{signup ? t.signIn : t.create}</button>
            </p>
          </>
        )}
      </div>
    </dialog>
  );
}
