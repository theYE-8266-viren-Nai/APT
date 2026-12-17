"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechAlternative { transcript: string }
interface SpeechResult { readonly length: number; isFinal: boolean; [index: number]: SpeechAlternative }
interface SpeechResults { readonly length: number; [index: number]: SpeechResult }
interface SpeechEvent extends Event { resultIndex: number; results: SpeechResults }
interface SpeechErrorEvent extends Event { error: string }
interface SpeechRecognitionInstance { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start: () => void; stop: () => void; abort: () => void; onresult: ((event: SpeechEvent) => void) | null; onerror: ((event: SpeechErrorEvent) => void) | null; onend: (() => void) | null }
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getRecognition() {
  if (typeof window === "undefined") return null;
  const browser = window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

export function useVoiceInput({ lang, onInterim, onResult }: { lang: string; onInterim: (text: string) => void; onResult: (text: string) => void }) {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const callbacks = useRef({ onInterim, onResult });
  const [isSupported, setIsSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");
  callbacks.current = { onInterim, onResult };

  useEffect(() => {
    const Recognition = getRecognition();
    if (!Recognition) { setIsSupported(false); return; }
    const recognition = new Recognition();
    recognition.lang = lang; recognition.interimResults = true; recognition.continuous = false; recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      let interim = ""; let final = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) { const text = event.results[i][0]?.transcript ?? ""; if (event.results[i].isFinal) final += text; else interim += text; }
      if (interim.trim()) callbacks.current.onInterim(interim.trim());
      if (final.trim()) callbacks.current.onResult(final.trim());
    };
    recognition.onerror = (event) => { setError(event.error === "not-allowed" || event.error === "service-not-allowed" ? "Microphone access was blocked. Allow it for localhost:3000." : "Voice input did not catch that. Please try again."); setIsListening(false); };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    return () => { recognition.onresult = null; recognition.onerror = null; recognition.onend = null; recognition.abort(); recognitionRef.current = null; };
  }, [lang]);

  const start = useCallback(() => { if (!recognitionRef.current) return; setError(""); try { recognitionRef.current.start(); setIsListening(true); } catch { /* already listening */ } }, []);
  const stop = useCallback(() => { recognitionRef.current?.stop(); setIsListening(false); }, []);
  return { isSupported, isListening, error, start, stop };
}
