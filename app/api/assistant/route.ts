import { NextResponse } from "next/server";
import {
  contextAnswer,
  detectAssistantLanguage,
  faqAnswer,
  faqReference,
  fallbackReply,
  shouldUseOpenRouter,
  type AssistantAlert,
  type AssistantLanguage,
  type AssistantPlace,
} from "@/lib/assistant";

const DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl:free";
const FAQ_RULES = `You are the Sate Cha assistant for a Yangon women's safety app.
Handle natural paraphrases, short questions, follow-up questions, mixed English and Myanmar Burmese, and Burmese script. Use the approved FAQ for FAQ questions, and answer broader Sate Cha app questions from the capability notes below and the current app context. If a question is unrelated to Sate Cha, say that you can help with the app's map, routes, reports, alerts, community, SOS, and simulated location sharing.
Never invent live information, nearby addresses, phone numbers, emergency contacts, or app capabilities. For questions about Sate Cha or OpenRouter itself, explain app behavior from the current context and approved FAQ. If the user asks whether OpenRouter is working, this response reached you through OpenRouter only when the provider request succeeds.
Never claim that Sate Cha has dispatched or contacted emergency services. If the user is in immediate danger, advise them to contact local emergency services or a trusted person directly.
Answer in the requested language, matching Burmese when the user writes Burmese. Keep answers short, clear, and practical. Never use "safe route" or "safe zone"; say "lower reported risk" and explain that this is not a guarantee of safety.

APPROVED FAQ
${faqReference()}

CURRENT APP CAPABILITIES
- Public Yangon ward and township map with estimated lighting, crowd and transport factors, search, and optional location access.
- Route tab compares walking routes by lower reported risk, can offer a direct YBS bus option, and uses current report/hotspot data when available.
- Signed-in users can submit anonymous community incident reports with an optional approximate spot; reports and comments are privacy-filtered.
- Area discussions, recent report feeds, and risk alerts are based on the app's current data and visibility thresholds.
- SOS, live trip sharing, nearby helpers, camera check, helper verification, and evidence photo are simulated demo screens; they do not contact people, send real location, upload photos, or verify identity.
- The assistant can answer in English or Myanmar Burmese. OpenRouter is a server-side fallback for broader in-scope app questions; its key is never sent to the browser.`;

type AssistantRequest = {
  message?: unknown;
  language?: unknown;
  selectedPlace?: {
    name?: unknown;
    area?: unknown;
    safety?: unknown;
    factors?: unknown;
    score?: unknown;
    reportCount?: unknown;
    state?: unknown;
    demo?: unknown;
  } | null;
  alerts?: unknown;
  history?: unknown;
};

function optionalNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function cleanContext(input: AssistantRequest): { selectedPlace: AssistantPlace | null; alerts: AssistantAlert[] } {
  const place = input.selectedPlace;
  return {
    selectedPlace: place
      ? {
          name: String(place.name ?? "").slice(0, 120),
          area: String(place.area ?? "").slice(0, 120),
          safety: String(place.safety ?? "").slice(0, 80),
          factors: Array.isArray(place.factors) ? place.factors.map(String).slice(0, 8) : [],
          score: optionalNumber(place.score),
          reportCount: optionalNumber(place.reportCount),
          state: String(place.state ?? "").slice(0, 40),
          demo: place.demo === true,
        }
      : null,
    alerts: Array.isArray(input.alerts)
      ? input.alerts.slice(0, 8).map((item): AssistantAlert | null => {
          if (Array.isArray(item)) return { category: String(item[0] ?? "").slice(0, 80), area: String(item[1] ?? "").slice(0, 120), timeAgo: String(item[2] ?? "").slice(0, 50) };
          if (typeof item === "object" && item !== null) {
            const alert = item as { category?: unknown; area?: unknown; timeAgo?: unknown; demo?: unknown };
            return { category: String(alert.category ?? "").slice(0, 80), area: String(alert.area ?? "").slice(0, 120), timeAgo: String(alert.timeAgo ?? "").slice(0, 50), demo: alert.demo === true };
          }
          return null;
        }).filter((item): item is AssistantAlert => Boolean(item && (item.category || item.area)))
      : [],
  };
}

function cleanHistory(input: unknown) {
  if (!Array.isArray(input)) return [];
  return input.slice(-8).flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const entry = item as { role?: unknown; content?: unknown };
    if ((entry.role !== "user" && entry.role !== "assistant") || typeof entry.content !== "string") return [];
    const content = entry.content.trim().slice(0, 700);
    return content ? [{ role: entry.role as "user" | "assistant", content }] : [];
  });
}

function extractAnswer(data: unknown) {
  const choice = (data as { choices?: Array<{ message?: { content?: unknown }; text?: unknown }> } | null)?.choices?.[0];
  const content = choice?.message?.content ?? choice?.text;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) => typeof part === "string" ? part : typeof part === "object" && part !== null && "text" in part ? String((part as { text: unknown }).text) : "").join(" ").trim();
  return "";
}

export async function POST(request: Request) {
  let body: AssistantRequest;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1200) return NextResponse.json({ error: "Please enter a shorter message." }, { status: 400 });

  const requestedLanguage: AssistantLanguage = body.language === "my" ? "my" : "en";
  const language = detectAssistantLanguage(message, requestedLanguage);
  const context = cleanContext(body);
  const useOpenRouter = shouldUseOpenRouter(message);
  const localAnswer = useOpenRouter ? null : contextAnswer(message, context, language) ?? faqAnswer(message, language);
  if (localAnswer) return NextResponse.json({ answer: localAnswer, source: "local" });

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: useOpenRouter
    ? (language === "my" ? "OpenRouter ကို မချိတ်ဆက်ရသေးပါ။ OPENROUTER_API_KEY ကို server environment မှာ ထည့်ပါ။" : "OpenRouter is not configured. Add OPENROUTER_API_KEY to the server environment.")
    : fallbackReply(language) }, { status: 503 });

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", "X-Title": "Sate Cha" },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
      temperature: 0.2,
      max_tokens: 300,
      messages: [
        { role: "system", content: `${FAQ_RULES}\n\nREQUESTED LANGUAGE: ${language === "my" ? "Myanmar Burmese" : "English"}\nCURRENT APP CONTEXT (may be empty; do not invent beyond it): ${JSON.stringify(context)}` },
        ...cleanHistory(body.history),
        { role: "user", content: message },
      ],
    }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const providerMessage = data && typeof data === "object" && "error" in data && typeof (data as { error?: { message?: unknown } }).error?.message === "string"
      ? (data as { error: { message: string } }).error.message
      : "The assistant is temporarily unavailable.";
    return NextResponse.json({ error: language === "my" ? "လက်ထောက်ကို ယခု ချိတ်ဆက်မရသေးပါ။ ခဏကြာပြီး ထပ်ကြိုးစားပါ။" : providerMessage }, { status: 502 });
  }
  const answer = extractAnswer(data);
  if (!answer) return NextResponse.json({ error: language === "my" ? "အဖြေမရရှိသေးပါ။ ထပ်ကြိုးစားပါ။" : "The FAQ assistant returned an empty answer. Please try again." }, { status: 502 });
  return NextResponse.json({ answer });
}
