"use client";

import { useEffect, useRef, useState } from "react";
import { useVoiceInput } from "@/lib/useVoiceInput";

type AssistantPanelProps = { open: boolean; onClose: () => void; selectedPlace: { name: string; area: string; safety: string; factors: string[] }; alerts: string[][]; language: "en" | "my" };
type Message = { role: "user" | "assistant"; text: string };

export default function AssistantPanel({ open, onClose, selectedPlace, alerts, language }: AssistantPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "listening" | "error">("idle");
  const [voiceError, setVoiceError] = useState("");
  const vapiRef = useRef<{ start: (id: string) => Promise<void>; stop: () => void; say: (text: string) => void; on: (event: string, callback: (data: { type?: string; transcript?: string; role?: string; status?: string }) => void) => void } | null>(null);

  useEffect(() => {
    if (!open || !process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || !process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || vapiRef.current) return;
    import("@vapi-ai/web").then(({ default: Vapi }) => {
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
      vapi.on("call-start", () => { setVoiceState("listening"); setVoiceError(""); });
      vapi.on("call-end", () => setVoiceState("idle"));
      vapi.on("error", (error) => { setVoiceState("error"); setVoiceError(error instanceof Error ? error.message : "Check microphone permission and Vapi settings."); });
      vapiRef.current = vapi as unknown as NonNullable<typeof vapiRef.current>;
    }).catch(() => setVoiceState("error"));
  }, [open]);

  const { isSupported: speechSupported, isListening, error: speechError, start: startSpeech, stop: stopSpeech } = useVoiceInput({
    lang: language === "my" ? "my-MM" : "en-US",
    onInterim: (transcript) => setInput(transcript),
    onResult: (transcript) => { setInput(transcript); void sendMessage(transcript, true); },
  });

  if (!open) return null;
  const copy = language === "my" ? { kicker: "Sate Cha လမ်းညွှန်", title: "Sate Cha FAQ", subtitle: "လမ်းကြောင်း၊ report၊ နှောင့်ယှက်မှုအကူအညီနှင့် SOS အကြောင်း မေးပါ", placeholder: "Sate Cha FAQ မေးခွန်း ရိုက်ပါ...", send: "ပို့မည်", voice: "အသံဖြင့် မေးမည်", listening: "နားထောင်နေသည်... ယခု ပြောပါ", suggestions: ["အလုံခြုံဆုံးလမ်းကြောင်းကို ဘယ်လိုရှာမလဲ?", "လိင်ပိုင်းဆိုင်ရာ နှောင့်ယှက်ခံရရင် ဘာလုပ်ရမလဲ?"], welcome: "Sate Cha FAQ တွေကို မြန်မာ သို့မဟုတ် English နဲ့ ဖြေနိုင်ပါတယ်။ အရေးပေါ်ဝန်ဆောင်မှုတွေကို Sate Cha က အလိုအလျောက် မခေါ်ပေးနိုင်ပါ။", disclaimer: "လမ်းညွှန်ချက်အတွက်သာ ဖြစ်ပါသည်။ Sate Cha သည် အရေးပေါ်ဝန်ဆောင်မှုများကို မခေါ်ပေးနိုင်ပါ။" } : { kicker: "Sate Cha guide", title: "Sate Cha FAQ", subtitle: "Answers about routes, reports, harassment support, and SOS", placeholder: "Ask a Sate Cha FAQ question...", send: "Send", voice: "Ask by voice", listening: "Listening... speak now", suggestions: ["How do I find the safest route?", "What should I do after sexual harassment?"], welcome: "I can answer Sate Cha FAQs in English or Myanmar about safer routes, harassment support, reports, alerts, SOS, and location sharing. I can’t dispatch emergency services.", disclaimer: "For guidance only. Sate Cha does not dispatch emergency services." };

  async function speakAnswer(answer: string) {
    const id = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
    if (!id || !vapiRef.current) return;
    try { await vapiRef.current.start(id); vapiRef.current.say(answer); } catch { setVoiceError("The answer was ready, but voice playback could not start."); }
  }

  async function sendMessage(text = input, speak = false) {
    const message = text.trim(); if (!message || loading) return;
    setInput(""); setMessages((current) => [...current, { role: "user", text: message }]); setLoading(true);
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, selectedPlace, alerts }) });
      const data = await response.json();
      const answer = data.answer || data.error || "I couldn’t answer right now.";
      setMessages((current) => [...current, { role: "assistant", text: answer }]);
      if (speak && data.answer) await speakAnswer(data.answer);
    } catch { setMessages((current) => [...current, { role: "assistant", text: "I couldn’t connect right now. Please try again or use the map directly." }]); }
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
    <div className="assistant-suggestions">{messages.length === 0 && copy.suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => sendMessage(suggestion)}>{suggestion}</button>)}</div>
    <form className="assistant-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}><label className="sr-only" htmlFor="assistant-input">{copy.placeholder}</label><textarea id="assistant-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder={isListening ? copy.listening : copy.placeholder} rows={2} /><div className="assistant-actions"><button className={isListening ? "voice-button listening" : "voice-button"} type="button" onClick={() => void toggleVoice()} aria-label={copy.voice}>{isListening ? "Stop" : "◉"} <span>{isListening ? copy.listening : speechError || voiceError || copy.voice}</span></button><button className="primary-button" type="submit" disabled={loading || !input.trim()}>{copy.send}</button></div>{(speechError || voiceError) && <p className="assistant-voice-error" role="alert">{speechError || voiceError}</p>}</form>
    <p className="assistant-disclaimer">{copy.disclaimer}</p>
  </aside>;
}
