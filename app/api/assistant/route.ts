import { NextResponse } from "next/server";

const DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl:free";
const FAQ_RULES = `You are the Sate Cha FAQ assistant for a Yangon women's safety app.
Answer only from the approved FAQ below. If the user asks anything outside these FAQ topics, say: "I can only answer Sate Cha FAQ questions about safety routes, harassment support, reporting, alerts, SOS, and location sharing."
Never invent live information, nearby addresses, phone numbers, emergency contacts, or app capabilities.
Never claim that Sate Cha has dispatched or contacted emergency services. If someone is in immediate danger, advise them to contact local emergency services or a trusted person directly.
Answer in the language used by the user. Support both English and Myanmar Burmese. If the user writes Burmese, answer in Burmese; if the user writes English, answer in English. Keep answers short, clear, and practical.

APPROVED FAQ
Q: How do I find the safest route?
A: Open Route, choose a starting point and destination, and compare the available routes. Sate Cha highlights a recommended route using reported risk and map conditions. Treat it as guidance, not a guarantee of safety.

Q: What should I do if I experience sexual harassment?
A: Move toward a public, well-lit, populated place if possible. Contact someone you trust, use SOS or location sharing if available, and report the incident in Sate Cha when you are safe. You can report anonymously and add an optional photo.

Q: Where do I find SOS?
A: Use the SOS button in the top bar or bottom navigation. It provides options such as calling emergency services or sharing your location. Sate Cha does not dispatch emergency services automatically.

Q: How do I report an incident?
A: Choose Report and sign in with email and password. To register, confirm that you are a woman and complete the simulated camera check. Choose the area and incident type, optionally add an approximate location, then submit.

Q: Can I report anonymously?
A: You need to sign in to submit. Reports exclude email and account ID. A random device ID helps compare reports and is hidden from the public. Anyone can browse the map.

Q: What evidence can I add?
A: You can add one optional photo to a report. It is stored privately, never shown in the app, and its location details are removed before upload. Only take a photo if doing so does not put you or someone else at greater risk.

Q: What are community alerts?
A: Community alerts summarize recent reports that meet the app's visibility threshold. They are community information and may not represent a confirmed or live incident.

Q: Can I comment or update a report?
A: Open the area or report, add a short comment or update, and avoid sharing personal information about yourself or others.

Q: Can I share my live location?
A: Use the location-sharing option only with trusted contacts and only for as long as needed. Review who can see your location before sharing.

Q: What can the Sate Cha chatbot do?
A: It answers these Sate Cha FAQ topics. It cannot verify an incident, guarantee a route is safe, or dispatch emergency services.`;

type AssistantRequest = {
  message?: unknown;
  selectedPlace?: { name?: unknown; area?: unknown; safety?: unknown; factors?: unknown } | null;
  alerts?: unknown;
};

function cleanContext(input: AssistantRequest) {
  const place = input.selectedPlace;
  return {
    selectedPlace: place
      ? { name: String(place.name ?? ""), area: String(place.area ?? ""), safety: String(place.safety ?? ""), factors: Array.isArray(place.factors) ? place.factors.map(String).slice(0, 8) : [] }
      : null,
    alerts: Array.isArray(input.alerts) ? input.alerts.slice(0, 8) : [],
  };
}

function extractAnswer(data: unknown) {
  const choice = (data as { choices?: Array<{ message?: { content?: unknown }; text?: unknown }> } | null)?.choices?.[0];
  const content = choice?.message?.content ?? choice?.text;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) => typeof part === "string" ? part : typeof part === "object" && part !== null && "text" in part ? String((part as { text: unknown }).text) : "").join(" ").trim();
  return "";
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Assistant is not configured yet." }, { status: 503 });

  let body: AssistantRequest;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1200) return NextResponse.json({ error: "Please enter a shorter message." }, { status: 400 });

  const context = cleanContext(body);
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", "X-Title": "Sate Cha" },
    body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL, temperature: 0.2, max_tokens: 300, messages: [
      { role: "system", content: FAQ_RULES },
      { role: "user", content: message },
    ] }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const providerMessage = data && typeof data === "object" && "error" in data && typeof (data as { error?: { message?: unknown } }).error?.message === "string"
      ? (data as { error: { message: string } }).error.message
      : "The assistant is temporarily unavailable.";
    return NextResponse.json({ error: providerMessage }, { status: 502 });
  }
  const answer = extractAnswer(data);
  if (!answer) return NextResponse.json({ error: "The FAQ assistant returned an empty answer. Please try again." }, { status: 502 });
  return NextResponse.json({ answer });
}
