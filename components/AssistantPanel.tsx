"use client";

import { useEffect, useRef, useState } from "react";
import { useVoiceInput } from "@/lib/useVoiceInput";
import type { AssistantAlert, AssistantPlace } from "@/lib/assistant";

type AssistantPanelProps = { open: boolean; onClose: () => void; selectedPlace: AssistantPlace | null; alerts: AssistantAlert[]; language: "en" | "my" };
type Message = { role: "user" | "assistant"; text: string };

export default function AssistantPanel({ open, onClose, selectedPlace, alerts, language }: AssistantPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "listening" | "error">("idle");
  const [voiceError, setVoiceError] = useState("");
  const vapiCallRef = useRef(false);
  const vapiReadyRef = useRef<Promise<void> | null>(null);
  const vapiRef = useRef<{ start: (id: string, overrides?: { firstMessageMode?: "assistant-waits-for-user" }) => Promise<unknown>; stop: () => Promise<void>; say: (text: string, endCallAfterSpoken?: boolean) => void; on: (event: string, callback: (data: { type?: string; transcript?: string; role?: string; status?: string }) => void) => void } | null>(null);

  useEffect(() => {
    if (!open || !process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || !process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || vapiRef.current) return;
    vapiReadyRef.current = import("@vapi-ai/web").then(({ default: Vapi }) => {
      const vapi = new Vapi(process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY!);
      vapi.on("message", (event) => {
        const payload = event as { type?: string; role?: string; transcript?: string; content?: string; text?: string; message?: { role?: string; content?: string; transcript?: string }; transcriptType?: string; messages?: Array<{ role?: string; content?: string; transcript?: string }> };
        const candidates = [payload.transcript, payload.message?.transcript, payload.message?.content, payload.content, payload.text];
        const conversationUser = payload.messages?.slice().reverse().find((item) => item.role === "user");
        const transcript = candidates.find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? conversationUser?.transcript ?? conversationUser?.content ?? "";
        const role = payload.role ?? payload.message?.role ?? conversationUser?.role;
        if ((payload.type === "transcript" || payload.transcriptType || payload.type === "conversation-update") && role === "user" && transcript.trim()) {
          setInput(transcript.trim());
          setVoiceError("");
        }
      });
      vapi.on("speech-start", () => setVoiceState("listening"));
      vapi.on("call-start", () => { vapiCallRef.current = true; setVoiceState("listening"); setVoiceError(""); });
      vapi.on("call-end", () => { vapiCallRef.current = false; setVoiceState("idle"); });
      vapi.on("error", (error) => { setVoiceState("error"); setVoiceError(error instanceof Error ? error.message : "Check microphone permission and Vapi settings."); });
      vapiRef.current = vapi as unknown as NonNullable<typeof vapiRef.current>;
    }).catch(() => setVoiceState("error"));
  }, [open]);

  useEffect(() => {
    if (!open || !vapiRef.current || !vapiCallRef.current) return;
    void vapiRef.current.stop().catch(() => undefined).finally(() => { vapiCallRef.current = false; setVoiceState("idle"); });
  }, [language, open]);

  const { isSupported: speechSupported, isListening, error: speechError, start: startSpeech, stop: stopSpeech } = useVoiceInput({
    lang: language === "my" ? "my-MM" : "en-US",
    onInterim: (transcript) => setInput(transcript),
    onResult: (transcript) => { setInput(transcript); void sendMessage(transcript, true); },
  });

  if (!open) return null;
  const copy = language === "my" ? {
    kicker: "Sate Cha လမ်းညွှန်", title: "Sate Cha FAQ", subtitle: "လမ်းကြောင်း၊ အစီရင်ခံချက်၊ အသိပေးချက်၊ SOS နဲ့ အကူအညီအကြောင်း မေးပါ", placeholder: "Sate Cha ကို မြန်မာလို မေးပါ...", send: "ပို့မည်", voice: "အသံဖြင့် မေးမည်", listening: "နားထောင်နေသည်... ယခု ပြောပါ", stop: "ရပ်မည်",
    suggestions: ["ဘယ်နေရာက အန္တရာယ်နည်းတယ်လို့ အစီရင်ခံထားလဲ?", "အမည်မဖော်ဘဲ ဘယ်လို အစီရင်ခံမလဲ?", "လတ်တလော အစီရင်ခံချက်တွေက ဘာတွေလဲ?", "ယုံကြည်ရသူကို တည်နေရာမျှဝေလို့ရမလား?"],
    welcome: "Sate Cha ကို မြန်မာလိုဖြစ်စေ English လိုဖြစ်စေ မေးနိုင်ပါတယ်။ လမ်းကြောင်း၊ အစီရင်ခံချက်၊ SOS နဲ့ တည်နေရာမျှဝေခြင်းအကြောင်း ဖြေပေးနိုင်ပါတယ်။ အရေးပေါ်ဝန်ဆောင်မှုကို Sate Cha က အလိုအလျောက် မခေါ်ပေးနိုင်ပါ။",
    disclaimer: "လမ်းညွှန်ချက်အတွက်သာ ဖြစ်ပါသည်။ Sate Cha သည် အရေးပေါ်ဝန်ဆောင်မှုများကို မခေါ်ပေးနိုင်ပါ။", error: "ယခု ချိတ်ဆက်မရသေးပါ။ မြေပုံကို တိုက်ရိုက်အသုံးပြုပါ သို့မဟုတ် ထပ်ကြိုးစားပါ.",
  } : {
    kicker: "Sate Cha guide", title: "Sate Cha FAQ", subtitle: "Ask about routes, reports, alerts, SOS, and support", placeholder: "Ask Sate Cha in English or Burmese...", send: "Send", voice: "Ask by voice", listening: "Listening... speak now", stop: "Stop",
    suggestions: ["Which area has lower reported risk?", "How do I report anonymously?", "What are the recent reports?", "Can I share my location with someone I trust?"],
    welcome: "Ask Sate Cha in English or Myanmar Burmese about routes, reports, alerts, SOS, comments, or simulated location sharing. I can’t dispatch emergency services.",
    disclaimer: "For guidance only. Sate Cha does not dispatch emergency services.", error: "I couldn’t connect right now. Use the map directly or try again.",
  };

  async function speakAnswer(answer: string) {
    const id = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
    if (!id) { setVoiceError(language === "my" ? "Vapi ကို မသတ်မှတ်ရသေးပါ။" : "Vapi is not configured."); return; }
    try {
      if (!vapiRef.current && vapiReadyRef.current) await vapiReadyRef.current;
      if (!vapiRef.current) throw new Error("Vapi did not load");
      if (vapiCallRef.current) await vapiRef.current.stop();
      vapiCallRef.current = false;
      // Keep Vapi silent until we pass it the already-localized answer. This prevents
      // an English first message from leaking into a Myanmar-language demo call.
      await vapiRef.current.start(id, { firstMessageMode: "assistant-waits-for-user" });
      vapiCallRef.current = true;
      vapiRef.current.say(answer, true);
    } catch { vapiCallRef.current = false; setVoiceError(language === "my" ? "အဖြေကို ပြင်ဆင်ပြီးပါပြီ၊ အသံနဲ့ မဖွင့်နိုင်သေးပါ။" : "The answer was ready, but voice playback could not start."); }
  }

  async function sendMessage(text = input, speak = false) {
    const message = text.trim(); if (!message || loading) return;
    const history = messages.slice(-8).map((item) => ({ role: item.role, content: item.text }));
    setInput(""); setMessages((current) => [...current, { role: "user", text: message }]); setLoading(true);
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, language, selectedPlace, alerts, history }) });
      const data = await response.json();
      const answer = data.answer || data.error || copy.error;
      setMessages((current) => [...current, { role: "assistant", text: answer }]);
      // In Myanmar mode, typed demo questions should also be read aloud by Vapi.
      // Voice-recognition questions already pass `speak=true`, so this does not
      // create a second playback request.
      if ((speak || language === "my") && data.answer) await speakAnswer(data.answer);
    } catch { setMessages((current) => [...current, { role: "assistant", text: copy.error }]); }
    finally { setLoading(false); }
  }

  async function toggleVoice() {
    if (!speechSupported) { setVoiceState("error"); setVoiceError("Voice input is not supported in this browser."); return; }
    if (isListening) { stopSpeech(); setVoiceState("idle"); return; }
    setVoiceState("listening"); setVoiceError(""); startSpeech();
  }

  return <aside className="assistant-panel" role="dialog" aria-modal="false" aria-labelledby="assistant-title">
    <div className="assistant-head"><div className="assistant-identity"><span className="assistant-logo" aria-hidden="true"><span>✦</span></span><div><p className="assistant-kicker">{copy.kicker}</p><h2 id="assistant-title">{copy.title}</h2><p>{copy.subtitle}</p></div></div><button className="close-button" type="button" onClick={onClose} aria-label={language === "my" ? "ပိတ်မည်" : "Close assistant"}>×</button></div>
    <div className="assistant-messages" aria-live="polite">{messages.length === 0 && <div className="assistant-message assistant">{copy.welcome}</div>}{messages.map((message, index) => <div className={`assistant-message ${message.role}`} key={`${message.role}-${index}`}>{message.text}</div>)}{loading && <div className="assistant-message assistant-loading">{language === "my" ? "စဉ်းစားနေသည်..." : "Thinking…"}</div>}</div>
    <div className="assistant-suggestions">{messages.length === 0 && copy.suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => void sendMessage(suggestion)}>{suggestion}</button>)}</div>
    <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}><label className="sr-only" htmlFor="assistant-input">{copy.placeholder}</label><textarea id="assistant-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder={isListening ? copy.listening : copy.placeholder} rows={2} /><div className="assistant-actions"><button className={isListening ? "voice-button listening" : "voice-button"} type="button" onClick={() => void toggleVoice()} aria-label={isListening ? copy.stop : copy.voice}>{isListening ? copy.stop : "◉"} <span>{isListening ? copy.listening : speechError || voiceError || copy.voice}</span></button><button className="primary-button" type="submit" disabled={loading || !input.trim()}>{copy.send}</button></div>{(speechError || voiceError) && <p className="assistant-voice-error" role="alert">{speechError || voiceError}</p>}</form>
    <p className="assistant-disclaimer">{copy.disclaimer}</p>
  </aside>;
}
