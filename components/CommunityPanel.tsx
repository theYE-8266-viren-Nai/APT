"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient, publicClient } from "@/lib/supabase/client";
import styles from "./CommunityPanel.module.css";

type Lang = "en" | "my";
type Message = { id: string; zone_id: string; body: string; author_label: string; avatar: string; parent_id: string | null; created_at: string; simulated?: boolean };

const seed = (zone: string, lang: Lang): Message[] => lang === "my" ? [
  { id: `seed-${zone}-1`, zone_id: zone, body: "ညနေ ၆ နာရီနောက်ပိုင်း ဒီနေရာမှာ လူသွားလူလာ ပိုများတယ်။", author_label: "မေ (နမူနာ)", avatar: "မေ", parent_id: null, created_at: new Date(Date.now() - 3600000).toISOString(), simulated: true },
  { id: `seed-${zone}-2`, zone_id: zone, body: "ဘတ်စ်ကားမှတ်တိုင်နားက ဆိုင်တွေ ဖွင့်နေသေးတယ်။", author_label: "User 24", avatar: "24", parent_id: null, created_at: new Date(Date.now() - 7200000).toISOString(), simulated: true },
  { id: `seed-${zone}-3`, zone_id: zone, body: "လမ်းမီး အခြေအနေကို သတိထားပါ။ လမ်းကြောင်းမပြောင်းခင် အခြားသူတွေကို အသိပေးပါ။", author_label: "သီတာ (နမူနာ)", avatar: "သီ", parent_id: `seed-${zone}-1`, created_at: new Date(Date.now() - 1800000).toISOString(), simulated: true },
] : [
  { id: `seed-${zone}-1`, zone_id: zone, body: "After 6pm this area feels busier, especially near the bus stop.", author_label: "May (sample)", avatar: "M", parent_id: null, created_at: new Date(Date.now() - 3600000).toISOString(), simulated: true },
  { id: `seed-${zone}-2`, zone_id: zone, body: "The shops by the stop are still open. I would stay on the main road.", author_label: "User 24", avatar: "24", parent_id: null, created_at: new Date(Date.now() - 7200000).toISOString(), simulated: true },
  { id: `seed-${zone}-3`, zone_id: zone, body: "Thanks. Has anyone noticed the lighting on the side street?", author_label: "Thida (sample)", avatar: "T", parent_id: `seed-${zone}-1`, created_at: new Date(Date.now() - 1800000).toISOString(), simulated: true },
];

const labels = {
  en: { simulated: "Simulated", levels: "Community levels", contributions: "contributions", activity: "activity", risk: "reported risk", discussion: "Community discussion", reply: "Reply", replyPlaceholder: "Reply to this discussion…", send: "Send", react: "Useful", empty: "Start the discussion for this area.", saved: "Shared with the community", noAccount: "Sign in to join the discussion", loading: "Loading discussion…" },
  my: { simulated: "စမ်းသပ်", levels: "အသိုင်းအဝိုင်း အဆင့်များ", contributions: "ပံ့ပိုးမှုများ", activity: "လှုပ်ရှားမှု", risk: "အစီရင်ခံအန္တရာယ်", discussion: "အသိုင်းအဝိုင်း ဆွေးနွေးချက်", reply: "ပြန်ဖြေမည်", replyPlaceholder: "ဤဆွေးနွေးချက်ကို ပြန်ဖြေပါ…", send: "ပို့မည်", react: "အသုံးဝင်သည်", empty: "ဤနေရာအတွက် ဆွေးနွေးမှုကို စတင်ပါ။", saved: "အသိုင်းအဝိုင်းနှင့် မျှဝေပြီးပါပြီ", noAccount: "ဆွေးနွေးရန် အကောင့်ဝင်ပါ", loading: "ဆွေးနွေးမှု ဖတ်နေသည်…" },
};

export default function CommunityPanel({ zoneId, zoneName, score, reportCount, lang, signedIn }: { zoneId: string; zoneName: string; score: number | null; reportCount: number; lang: Lang; signedIn: boolean }) {
  const t = labels[lang];
  const [remote, setRemote] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reacted, setReacted] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const seeded = useMemo(() => seed(zoneId, lang), [zoneId, lang]);
  const bars = useMemo(() => {
    const base = Math.max(28, Math.min(96, reportCount * 9 + 32));
    const risk = score == null ? 48 : Math.max(18, 100 - score);
    return [base, Math.min(100, base + 18), Math.max(22, risk), Math.min(100, base + 7), Math.max(25, risk + 16), Math.min(100, base + 28), Math.max(22, risk - 8), Math.min(100, base + 14), Math.max(25, risk + 8)];
  }, [reportCount, score]);
  const messages = [...seeded, ...remote].sort((a, b) => a.created_at.localeCompare(b.created_at));

  useEffect(() => {
    let active = true;
    setLoading(true);
    publicClient().from("community_messages").select("id, zone_id, body, author_label, avatar, parent_id, created_at, simulated").eq("zone_id", zoneId).order("created_at", { ascending: true }).limit(60)
      .then(({ data }) => { if (active) { setRemote((data ?? []) as Message[]); setLoading(false); } });
    return () => { active = false; };
  }, [zoneId]);

  async function send() {
    const body = text.trim();
    if (!body || !signedIn) return;
    const row = { zone_id: zoneId, body, author_label: "You", avatar: "Y", parent_id: replyTo, simulated: false };
    const { data, error } = await createClient().from("community_messages").insert(row).select("id, zone_id, body, author_label, avatar, parent_id, created_at, simulated").single();
    if (!error && data) setRemote((current) => [...current, data as Message]);
    if (!error) { setText(""); setReplyTo(null); setSent(true); window.setTimeout(() => setSent(false), 2200); }
  }

  return <section className={styles.panel} aria-labelledby="community-title">
    <div className={styles.panelHead}><div><span className={styles.eyebrow}>{t.simulated}</span><h3 id="community-title">{t.levels}</h3></div><span className={styles.area}>{zoneName}</span></div>
    <div className={styles.visual} aria-label={`${t.contributions}, ${t.activity}, ${t.risk}`}>
      <div className={styles.grid} />
      <div className={styles.bars}>{bars.map((height, i) => <span key={i} className={i % 3 === 2 ? styles.riskBar : styles.bar} style={{ height: `${height}%` }} />)}</div>
      <div className={styles.legend}><span><i className={styles.green} />{t.contributions}</span><span><i className={styles.blue} />{t.activity}</span><span><i className={styles.red} />{t.risk}</span></div>
    </div>
    <div className={styles.discussionHead}><h3>{t.discussion}</h3><span className={styles.simTag}>{t.simulated}</span></div>
    {loading && <p className={styles.muted}>{t.loading}</p>}
    {!loading && messages.length === 0 && <p className={styles.muted}>{t.empty}</p>}
    <div className={styles.chat}>{messages.map((message) => <article className={`${styles.message} ${message.parent_id ? styles.reply : ""}`} key={message.id}>
      <div className={styles.avatar}>{message.avatar}</div><div className={styles.bubble}><div className={styles.meta}><b>{message.author_label}</b>{message.simulated && <span>{t.simulated}</span>}</div><p>{message.body}</p><div className={styles.messageActions}><button type="button" className={reacted.includes(message.id) ? styles.reacted : ""} onClick={() => setReacted((current) => current.includes(message.id) ? current.filter((id) => id !== message.id) : [...current, message.id])}>♡ {t.react}{reacted.includes(message.id) ? " · 1" : ""}</button><button type="button" onClick={() => setReplyTo(message.id)}>{t.reply}</button></div></div>
    </article>)}</div>
    {replyTo && <p className={styles.replying}>{t.reply}</p>}
    <div className={styles.composer}><textarea value={text} onChange={(event) => setText(event.target.value)} rows={2} maxLength={280} disabled={!signedIn} placeholder={signedIn ? t.replyPlaceholder : t.noAccount} aria-label={signedIn ? t.replyPlaceholder : t.noAccount} /><button className={styles.send} type="button" onClick={send} disabled={!signedIn || !text.trim()}>{t.send}</button></div>
    {sent && <p className={styles.saved} role="status">{t.saved}</p>}
  </section>;
}
