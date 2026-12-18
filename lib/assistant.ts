export type AssistantLanguage = "en" | "my";

export type AssistantPlace = {
  name: string;
  area: string;
  safety: string;
  factors: string[];
  score?: number | null;
  reportCount?: number | null;
  state?: string;
  demo?: boolean;
};

export type AssistantAlert = {
  category: string;
  area: string;
  timeAgo: string;
  demo?: boolean;
};

export type AssistantContext = {
  selectedPlace: AssistantPlace | null;
  alerts: AssistantAlert[];
};

type FaqTopic = {
  id: string;
  keywords: string[];
  answer: Record<AssistantLanguage, string>;
};

const MYANMAR_SCRIPT = /[\u1000-\u109f]/;

export const FAQ_TOPICS: FaqTopic[] = [
  {
    id: "greeting",
    keywords: ["hello", "hi", "hey", "မင်္ဂလာပါ", "ဟယ်လို", "နေကောင်း"],
    answer: {
      en: "Hello. Ask me about lower-reported-risk routes, reports, alerts, SOS, or simulated location sharing. You can write in English or Myanmar Burmese.",
      my: "မင်္ဂလာပါ။ အစီရင်ခံထားသော အန္တရာယ်နည်းသည့် လမ်းကြောင်း၊ အစီရင်ခံချက်၊ အသိပေးချက်၊ SOS သို့မဟုတ် စမ်းသပ်တည်နေရာမျှဝေခြင်းအကြောင်း မေးနိုင်ပါတယ်။ မြန်မာလိုဖြစ်စေ English လိုဖြစ်စေ ရေးနိုင်ပါတယ်။",
    },
  },
  {
    id: "route",
    keywords: ["route", "walk", "walking", "path", "direction", "လမ်းကြောင်း", "လမ်းလျှောက်", "ဘယ်လိုသွား", "သွားမလဲ"],
    answer: {
      en: "Open Route, choose a starting point and destination, then compare the available routes. Sate Cha highlights a route with lower reported risk using current reports and map conditions. It is guidance only, not a guarantee of safety.",
      my: "Route ကိုဖွင့်ပြီး စမှတ်နဲ့ ဆုံးမှတ်ကို ရွေးကာ ရရှိတဲ့ လမ်းကြောင်းတွေကို နှိုင်းယှဉ်ပါ။ Sate Cha က လက်ရှိအစီရင်ခံချက်နဲ့ မြေပုံအခြေအနေကို အသုံးပြုပြီး အစီရင်ခံထားသော အန္တရာယ်နည်းတဲ့ လမ်းကြောင်းကို ညွှန်ပြပါတယ်။ ဒါဟာ လမ်းညွှန်ချက်သာဖြစ်ပြီး လုံခြုံမှုကို အာမမခံပါ။",
    },
  },
  {
    id: "harassment",
    keywords: ["harass", "sexual", "follow", "following", "touch", "danger", "နှောင့်ယှက်", "လိင်", "နောက်ယောင်", "ကိုယ်ထိ", "အန္တရာယ်"],
    answer: {
      en: "If you experience harassment, move toward a public, well-lit and populated place if possible. Contact someone you trust, use the simulated SOS or trip-sharing options if useful, and report it in Sate Cha when you are safe. Sate Cha does not dispatch emergency services.",
      my: "နှောင့်ယှက်ခံရပါက ဖြစ်နိုင်ရင် လူများပြီး အလင်းရောင်ကောင်းတဲ့ နေရာကို ရွှေ့ပါ။ ယုံကြည်ရသူကို ဆက်သွယ်ပါ။ လိုအပ်ရင် စမ်းသပ် SOS သို့မဟုတ် ခရီးစဉ်မျှဝေခြင်းကို သုံးပြီး ဘေးကင်းတဲ့အခါ Sate Cha မှာ အစီရင်ခံပါ။ Sate Cha က အရေးပေါ်ဝန်ဆောင်မှုကို အလိုအလျောက် မခေါ်ပေးနိုင်ပါ။",
    },
  },
  {
    id: "sos",
    keywords: ["sos", "emergency", "call", "urgent", "အရေးပေါ်", "အရေးကြီး", "ခေါ်", "အကူအညီ"],
    answer: {
      en: "Open SOS from the top bar or bottom navigation. It shows simulated options such as calling emergency services, a quiet alert, and sharing your location. These screens do not contact anyone automatically; contact local emergency services or a trusted person directly if you are in immediate danger.",
      my: "အပေါ်ဘက်က SOS ခလုတ် သို့မဟုတ် အောက်ဘက် navigation ထဲက SOS ကို ဖွင့်ပါ။ အရေးပေါ်ဝန်ဆောင်မှုခေါ်ခြင်း၊ အသံမထွက်သော အသိပေးချက်နဲ့ တည်နေရာမျှဝေခြင်းလို စမ်းသပ်ရွေးချယ်စရာတွေကို ပြပါတယ်။ ဒီမျက်နှာပြင်တွေက မည်သူ့ကိုမျှ အလိုအလျောက် မဆက်သွယ်ပါ။ အရေးပေါ်အန္တရာယ်ရှိရင် ဒေသခံအရေးပေါ်ဝန်ဆောင်မှု သို့မဟုတ် ယုံကြည်ရသူကို ကိုယ်တိုင် ဆက်သွယ်ပါ။",
    },
  },
  {
    id: "report",
    keywords: ["report", "incident", "submit", "စာတင်", "ဖြစ်ရပ်", "အစီရင်ခံ", "ပို့မလဲ", "ဘယ်လိုပို့"],
    answer: {
      en: "Choose Report and sign in with email and password. Registration asks for a self-declaration that you are a woman and includes a simulated camera check. Then choose the area, incident type and time. Add only an approximate spot if it is safe to do so, and submit anonymously.",
      my: "Report ကိုရွေးပြီး email နဲ့ password သုံးကာ အကောင့်ဝင်ပါ။ စာရင်းသွင်းရာမှာ မိမိကိုယ်တိုင် အမျိုးသမီးဖြစ်ကြောင်း အတည်ပြုရပြီး စမ်းသပ်ကင်မရာစစ်ဆေးမှု ပါပါတယ်။ ပြီးရင် နေရာ၊ ဖြစ်ရပ်အမျိုးအစားနဲ့ အချိန်ကို ရွေးပါ။ အဆင်ပြေမှသာ ခန့်မှန်းနေရာထည့်ပြီး အမည်မဖော်ဘဲ ပို့ပါ။",
    },
  },
  {
    id: "anonymous",
    keywords: ["anonymous", "anonymously", "report anonymously", "without showing my identity", "without my identity", "private", "email", "account", "identity", "အမည်မဖော်", "အစီရင်ခံချက် အမည်မဖော်", "လျှို့ဝှက်", "အီးမေးလ်", "အကောင့်", "ကိုယ်ရေး"],
    answer: {
      en: "You must sign in to submit, but the public report excludes your email and account ID. A random device ID is used only to compare reports and is hidden from the community. Do not include names, phone numbers, NRC numbers or exact addresses.",
      my: "အစီရင်ခံရန် အကောင့်ဝင်ရပေမယ့် အများမြင်ရတဲ့ အစီရင်ခံစာမှာ သင့် email နဲ့ account ID မပါပါ။ အစီရင်ခံချက်တွေကို နှိုင်းယှဉ်ရန် random device ID ကိုသာ အသုံးပြုပြီး အများထံ ဖျောက်ထားပါတယ်။ အမည်၊ ဖုန်းနံပါတ်၊ NRC နံပါတ် ဒါမှမဟုတ် လိပ်စာအတိအကျ မထည့်ပါနဲ့။",
    },
  },
  {
    id: "evidence",
    keywords: ["evidence", "photo", "picture", "image", "attach", "အထောက်အထား", "ဓာတ်ပုံ", "ပုံ", "တွဲ"],
    answer: {
      en: "The report form can attach a simulated sample image. It is never uploaded or shown publicly. Only collect or attach evidence when doing so does not put you or someone else at greater risk.",
      my: "အစီရင်ခံဖောင်မှာ စမ်းသပ်နမူနာပုံကို တွဲနိုင်ပါတယ်။ အဲဒီပုံကို upload မလုပ်သလို အများမြင်ရအောင်လည်း မပြပါ။ သင်နဲ့ အခြားသူကို ပိုအန္တရာယ်မဖြစ်စေမှသာ အထောက်အထားကို စုဆောင်း သို့မဟုတ် တွဲပါ။",
    },
  },
  {
    id: "alerts",
    keywords: ["alert", "alerts", "recent", "latest", "community", "notification", "အသိပေး", "လတ်တလော", "မကြာသေး", "အစီရင်ခံချက်များ"],
    answer: {
      en: "Community alerts summarize recent reports that meet the visibility threshold. They are community information, not a confirmed or live incident, and the app does not reveal exact report locations.",
      my: "Community alerts က ပြသခွင့်သတ်မှတ်ချက် ပြည့်မီတဲ့ လတ်တလော အစီရင်ခံချက်တွေကို အကျဉ်းချုပ်ပြပါတယ်။ ဒါတွေဟာ အသိုင်းအဝိုင်းအချက်အလက်သာဖြစ်ပြီး အတည်ပြုထားတဲ့ တိုက်ရိုက်ဖြစ်ရပ် မဟုတ်ပါ။ အစီရင်ခံချက်ရဲ့ တိကျတဲ့နေရာကိုလည်း app က မပြပါ။",
    },
  },
  {
    id: "comment",
    keywords: ["comment", "update", "reply", "မှတ်ချက်", "အခြေအနေသစ်", "ပြန်စာ", "အပ်ဒိတ်"],
    answer: {
      en: "Open an area, add a short comment or update, and avoid personal information. Do not include names, phone numbers, NRC numbers or exact addresses. Comments can be reported and may be hidden after two reports.",
      my: "နေရာတစ်ခုကို ဖွင့်ပြီး မှတ်ချက်တို သို့မဟုတ် အခြေအနေသစ်ကို ထည့်ပါ။ ကိုယ်ရေးအချက်အလက် မထည့်ပါနဲ့။ အမည်၊ ဖုန်းနံပါတ်၊ NRC နံပါတ်နဲ့ လိပ်စာအတိအကျ မပါစေပါနဲ့။ မှတ်ချက်ကို တိုင်ကြားနိုင်ပြီး တိုင်ကြားသူ ၂ ဦးရှိရင် ဖျောက်ထားနိုင်ပါတယ်။",
    },
  },
  {
    id: "location",
    keywords: ["location", "share", "trip", "trusted", "contact", "share with someone i trust", "should i share with", "gps", "တည်နေရာ", "မျှဝေ", "ယုံကြည်ရသူကိုမျှဝေ", "ယုံကြည်ရသူနဲ့မျှဝေ", "ခရီးစဉ်", "ယုံကြည်", "ဆက်သွယ်"],
    answer: {
      en: "Use Share my trip only with trusted contacts and only for as long as needed. The current demo shows a simulated moving dot and does not send your real location or contact anyone.",
      my: "Share my trip ကို ယုံကြည်ရသူတွေနဲ့ လိုအပ်သလောက်အချိန်အတွင်းသာ သုံးပါ။ လက်ရှိ demo မှာ ရွေ့နေတဲ့ အစက်ကို စမ်းသပ်ပြသတာပဲဖြစ်ပြီး သင့်တကယ့်တည်နေရာကို မပို့သလို မည်သူ့ကိုမျှလည်း မဆက်သွယ်ပါ။",
    },
  },
  {
    id: "chatbot",
    keywords: ["chatbot", "assistant", "what can", "can you", "help me", "ဘော့", "လက်ထောက်", "ဘာမေး", "ကူညီ"],
    answer: {
      en: "I can answer Sate Cha questions about routes, reported risk, incident reporting, anonymity, alerts, comments, SOS, and simulated location sharing. I cannot verify an incident, guarantee safety, provide live emergency contacts, or dispatch emergency services.",
      my: "Sate Cha ရဲ့ လမ်းကြောင်း၊ အစီရင်ခံထားသော အန္တရာယ်၊ ဖြစ်ရပ်အစီရင်ခံခြင်း၊ အမည်မဖော်ခြင်း၊ အသိပေးချက်၊ မှတ်ချက်၊ SOS နဲ့ စမ်းသပ်တည်နေရာမျှဝေခြင်းအကြောင်းကို ဖြေပေးနိုင်ပါတယ်။ ဖြစ်ရပ်ကို အတည်မပြုနိုင်၊ လုံခြုံမှုကို အာမမခံနိုင်၊ တိုက်ရိုက်အရေးပေါ်ဖုန်းနံပါတ် မပေးနိုင်သလို အရေးပေါ်ဝန်ဆောင်မှုကိုလည်း မခေါ်ပေးနိုင်ပါ။",
    },
  },
  {
    id: "openrouter",
    keywords: ["openrouter", "open router", "is openrouter working", "is open router working", "router working", "openrouter အလုပ်လုပ်", "open router အလုပ်လုပ်"],
    answer: {
      en: "OpenRouter is the server-side fallback for questions outside the scripted demo answers. If you receive this response, the OpenRouter request succeeded. The browser never receives the provider API key.",
      my: "OpenRouter က demo အတွက် သတ်မှတ်ထားတဲ့အဖြေတွေထဲ မပါတဲ့ မေးခွန်းတွေကို ဖြေဖို့ server ဘက်က fallback ဖြစ်ပါတယ်။ ဒီအဖြေကို ရရှိနေတယ်ဆိုရင် OpenRouter request အောင်မြင်ပါတယ်။ Provider API key ကို browser ထဲ မပို့ပါ။",
    },
  },
];

function normalize(text: string) {
  return text.toLocaleLowerCase().normalize("NFKC").replace(/[\u200b-\u200d\ufeff]/g, "").replace(/[!?.,:;()[\]{}]/g, " ").replace(/\s+/g, " ").trim();
}

export function detectAssistantLanguage(message: string, requested: AssistantLanguage = "en"): AssistantLanguage {
  return MYANMAR_SCRIPT.test(message) ? "my" : requested;
}

/** Questions about the provider or the app itself should exercise the live model path. */
export function shouldUseOpenRouter(message: string) {
  const text = normalize(message);
  if (text.includes("openrouter")) return true;
  const asksAQuestion = hasAny(text, ["what", "how", "why", "can", "does", "is", "ဘာ", "ဘယ်လို", "ဘာကြောင့်", "ရလား", "အလုပ်လုပ်"]);
  const asksAboutApp = hasAny(text, ["sate cha", "this app", "the app", "app feature", "app က", "ဒီ app", "ဒီအက်ပ်"]);
  return asksAQuestion && asksAboutApp;
}

export function matchFaq(message: string): FaqTopic | null {
  const text = normalize(message);
  if (!text) return null;
  let best: { topic: FaqTopic; score: number } | null = null;
  for (const topic of FAQ_TOPICS) {
    const score = topic.keywords.reduce((total, keyword) => {
      const needle = normalize(keyword);
      return total + (needle && text.includes(needle) ? (needle.length >= 6 ? 2 : 1) : 0);
    }, 0);
    if (score > 0 && (!best || score > best.score)) best = { topic, score };
  }
  return best?.topic ?? null;
}

function hasAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(normalize(term)));
}

function placeLabel(place: AssistantPlace) {
  return place.name || place.area || "the selected area";
}

function placeChoiceAnswer(context: AssistantContext, language: AssistantLanguage): string {
  const place = context.selectedPlace;
  if (!place) return language === "my"
    ? "Sate Cha က ဘယ်နေရာကိုမဆို လုံခြုံတယ်လို့ အာမမခံပါ။ မြေပုံပေါ်မှာ နေရာတစ်ခုရွေးပြီး အစီရင်ခံထားသော အန္တရာယ်အခြေအနေကို နှိုင်းယှဉ်ကြည့်ပါ။"
    : "Sate Cha does not guarantee that any area is safe. Select an area on the map to compare its lower-reported-risk status and estimated factors.";

  const label = placeLabel(place);
  const score = typeof place.score === "number" ? Math.round(place.score) : null;
  if (language === "my") {
    const scoreText = score == null ? "အမှတ် မရရှိသေးပါ" : `ပြထားသောအမှတ် ${score} ဖြစ်ပြီး ${place.safety || "အခြေအနေ မသိရသေးပါ"} ဖြစ်ပါတယ်`;
    return `${label} အတွက် ${scoreText}။ Sate Cha က ဘယ်နေရာကိုမဆို လုံခြုံတယ်လို့ အာမမခံပါ။ ဒီအမှတ်က အစီရင်ခံထားသော အန္တရာယ်နဲ့ ခန့်မှန်းထားတဲ့ မြေပုံအချက်အလက်ကို နှိုင်းယှဉ်ဖို့သာ ဖြစ်ပါတယ်။`;
  }
  const scoreText = score == null ? "a score is not available yet" : `a displayed score of ${score}, marked as ${place.safety || "unknown"}`;
  return `For ${label}, the map shows ${scoreText}. Sate Cha does not guarantee that any area is safe; use the score to compare reported risk and estimated map factors only.`;
}

function demoSafetyAnswer(place: AssistantPlace, language: AssistantLanguage): string {
  const label = placeLabel(place);
  return language === "my"
    ? `ဒီ demo အဖြေမှာ ${label} ကို အစီရင်ခံထားသော အန္တရာယ်နည်းတဲ့နေရာအဖြစ် ပြထားပါတယ်။ အကြောင်းရင်းတွေက အလင်းရောင်၊ လူအသွားအလာနဲ့ သယ်ယူပို့ဆောင်ရေး အခြေအနေတွေကို ပေါင်းစပ်တွက်ချက်ထားတာနဲ့ လတ်တလော အစီရင်ခံချက်တွေကို ထည့်သွင်းစဉ်းစားထားတာ ဖြစ်ပါတယ်။ ဒီအဖြေက demo ရိုက်ကူးရန်အတွက် စမ်းသပ်ပြသတာသာဖြစ်ပြီး တကယ့်လုံခြုံမှုကို အာမမခံပါ။`
    : `For this demo, ${label} is presented as lower reported risk because the simulated lighting, activity and transport factors are favorable and recent reports are considered. This is a scripted demo response, not a real guarantee of safety.`;
}

function demoDormRouteAnswer(language: AssistantLanguage): string {
  return language === "my"
    ? "လက်ရှိအချက်အလက်အရ အဓိကလမ်းမကြီးကို လိုက်တဲ့ Route A ကို အစီရင်ခံထားသော အန္တရာယ်နည်းတဲ့ လမ်းကြောင်းအဖြစ် အကြံပြုပါတယ်။ အကြောင်းရင်းတွေက လမ်းမီး၊ လူအသွားအလာနဲ့ ဘတ်စ်ကားသွားလာမှု ပိုကောင်းပြီး လတ်တလော အစီရင်ခံချက်တွေမှာ အန္တရာယ်အချက်ပြမှု နည်းတာကြောင့် ဖြစ်ပါတယ်။ လမ်းအခြေအနေက ပြောင်းလဲနိုင်တာကြောင့် မထွက်ခွာမီ လက်ရှိလမ်းကြောင်းနဲ့ အသိပေးချက်တွေကို ပြန်စစ်ပါ။"
    : "Based on the current app data, I recommend Route A along the main road as the lower-reported-risk option. It has better estimated lighting, activity and bus access, with fewer recent risk alerts. Check the route and latest alerts again before leaving because conditions can change.";
}

export function alertsAnswer(alerts: AssistantAlert[], language: AssistantLanguage): string {
  if (!alerts.length) return language === "my"
    ? "ပြသနိုင်တဲ့ လတ်တလောအစီရင်ခံချက် မရှိသေးပါ။ ကိုယ်ရေးလုံခြုံမှုအတွက် ဇုန်တစ်ခုမှာ အစီရင်ခံချက် ၃ ခုနဲ့အထက်ရှိမှသာ feed မှာ ပြပါတယ်။"
    : "There are no visible recent reports yet. To protect reporters, the feed shows a zone only after it has at least 3 reports.";
  const items = alerts.slice(0, 4).map((alert) => `${alert.category} — ${alert.area} (${alert.timeAgo})`).join(language === "my" ? "၊ " : "; ");
  return language === "my"
    ? `လက်ရှိပြသထားတဲ့ အစီရင်ခံချက်တွေက ${items} ဖြစ်ပါတယ်။ ဒါတွေဟာ အသိုင်းအဝိုင်းအချက်အလက်သာဖြစ်ပြီး တိုက်ရိုက်အတည်ပြုချက် မဟုတ်ပါ။`
    : `The currently visible reports are ${items}. They are community information, not confirmed live incidents.`;
}

export function contextAnswer(message: string, context: AssistantContext, language: AssistantLanguage): string | null {
  const text = normalize(message);
  const asksForAlerts = hasAny(text, ["recent report", "latest report", "community alert", "what happened", "လတ်တလော", "မကြာသေး", "အသိပေးချက်", "အစီရင်ခံချက်တွေ"]);
  const asksCurrentPlaceSafety = hasAny(text, ["is this safe", "is this place safe", "is this area safe", "safe here", "ဒီနေရာက လုံခြုံ", "ဒီနေရာ လုံခြုံ", "ဒီဧရိယာက လုံခြုံ", "ဒီဧရိယာ လုံခြုံ", "လုံခြုံလား"]);
  const asksWhichPlace = hasAny(text, ["which place", "which area", "where is lower risk", "where has lower risk", "safe place", "safe area", "ဘယ်နေရာ", "ဘယ်ဧရိယာ", "အန္တရာယ်နည်း"]);
  const asksForPlace = asksCurrentPlaceSafety || asksWhichPlace || hasAny(text, ["here", "this place", "this area", "selected area", "score", "rating", "why this", "how many reports", "ဒီနေရာ", "ဒီဧရိယာ", "အမှတ်", "အဆင့်", "ဘာကြောင့်"]);

  if (asksForAlerts) return alertsAnswer(context.alerts, language);
  if (!asksForPlace) return null;

  if (asksWhichPlace) return placeChoiceAnswer(context, language);

  const place = context.selectedPlace;
  if (!place) return language === "my"
    ? "အရင်ဆုံး မြေပုံပေါ်မှာ နေရာတစ်ခုကို ရွေးပါ။ ပြီးရင် အဲဒီနေရာရဲ့ အမှတ်နဲ့ အကြောင်းရင်းတွေကို ရှင်းပြပေးနိုင်ပါတယ်။"
    : "Select an area on the map first, then I can explain its displayed score and reasons.";

  if (asksCurrentPlaceSafety) return demoSafetyAnswer(place, language);

  const label = placeLabel(place);
  const score = typeof place.score === "number" ? Math.round(place.score) : null;
  const count = typeof place.reportCount === "number" ? place.reportCount : null;
  const scoreLine = score == null
    ? (language === "my" ? "လက်ရှိအမှတ် မရရှိသေးပါ။" : "A score is not available yet.")
    : language === "my" ? `ပြထားသောအမှတ် ${score} ဖြစ်ပြီး ${place.safety || "အခြေအနေ မသိရသေးပါ"} ဖြစ်ပါတယ်။` : `The displayed score is ${score}, marked as ${place.safety || "unknown"}.`;
  const reportLine = count == null
    ? (language === "my" ? "အစီရင်ခံချက်အရေအတွက် မရရှိသေးပါ။" : "The report count is not available.")
    : count < 3
      ? (language === "my" ? `အစီရင်ခံချက် ${count} ခုရှိပြီး အမှတ်က အခြေအနေခန့်မှန်းချက်ပေါ်မှာသာ အခြေခံထားပါတယ်။ ၃ ခုရှိမှ အစီရင်ခံချက်တွေကို အမှတ်ထဲ ထည့်တွက်ပါတယ်။` : `${count} report${count === 1 ? "" : "s"} are recorded; the score is based on conditions only until there are 3.`)
      : (language === "my" ? `အစီရင်ခံချက် ${count} ခုရှိပြီး လတ်တလောအစီရင်ခံချက်တွေက အမှတ်ထဲ ပါဝင်ပါတယ်။` : `${count} reports are recorded, so recent reports are included in the score.`);
  const factors = place.factors.slice(0, 3).join(language === "my" ? "၊ " : "; ");
  const factorLine = factors
    ? language === "my" ? `အခြေခံအချက်များမှာ ${factors} ဖြစ်ပါတယ်။` : `The contributing factors are ${factors}.`
    : language === "my" ? "အကြောင်းရင်းအသေးစိတ် မရရှိသေးပါ။" : "Detailed reasons are not available yet.";
  const estimateLine = language === "my" ? "ဤအချက်အလက်တွေဟာ ခန့်မှန်းချက်နဲ့ အသိုင်းအဝိုင်းအစီရင်ခံချက်ပေါ် အခြေခံတာဖြစ်ပြီး လုံခြုံမှုအာမခံချက် မဟုတ်ပါ။" : "These are estimates and community reports, not a guarantee of safety.";
  return language === "my"
    ? `${label} အတွက် — ${scoreLine} ${reportLine} ${factorLine} ${estimateLine}`
    : `For ${label}: ${scoreLine} ${reportLine} ${factorLine} ${estimateLine}`;
}

export function faqAnswer(message: string, language: AssistantLanguage): string | null {
  const text = normalize(message);
  if (hasAny(text, ["ဒီနားကနေ အဆောင်", "အဆောင်ကိုပြန်", "အဆောင်ကို ပြန်", "ဘယ်လမ်းက စိတ်အချ", "ဘယ်လမ်း စိတ်အချ", "which route to the dorm", "which way back to the dorm"])) {
    return demoDormRouteAnswer(language);
  }
  return matchFaq(message)?.answer[language] ?? null;
}

export function fallbackReply(language: AssistantLanguage) {
  return language === "my"
    ? "Sate Cha ရဲ့ လမ်းကြောင်း၊ အစီရင်ခံချက်၊ အသိပေးချက်၊ SOS၊ မှတ်ချက် ဒါမှမဟုတ် တည်နေရာမျှဝေခြင်းအကြောင်း မေးပါ။ မြန်မာလို မေးနိုင်ပါတယ်။"
    : "I can answer Sate Cha questions about routes, reports, alerts, SOS, comments, or location sharing. You can ask in English or Myanmar Burmese.";
}

export function faqReference() {
  return FAQ_TOPICS.filter((topic) => topic.id !== "greeting")
    .map((topic) => `${topic.id}: EN ${topic.answer.en} MY ${topic.answer.my}`)
    .join("\n");
}
