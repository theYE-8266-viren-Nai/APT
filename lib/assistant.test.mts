import { test } from "node:test";
import assert from "node:assert/strict";
import { contextAnswer, detectAssistantLanguage, faqAnswer, matchFaq, shouldUseOpenRouter, type AssistantContext } from "./assistant.ts";

const context: AssistantContext = {
  selectedPlace: {
    name: "Demo Zone A",
    area: "Hlaing",
    safety: "Lower reported risk",
    score: 71,
    reportCount: 3,
    state: "reported",
    demo: true,
    factors: ["Mostly main roads (demo)", "Some shops and buses around (demo)"],
  },
  alerts: [
    { category: "Verbal harassment", area: "Demo Zone A", timeAgo: "2 days ago", demo: true },
  ],
};

test("detects Burmese even when the UI language is English", () => {
  assert.equal(detectAssistantLanguage("ဒီနေရာရဲ့ အမှတ်က ဘာကြောင့်လဲ?", "en"), "my");
});

test("matches FAQ paraphrases in English and Burmese", () => {
  assert.equal(matchFaq("Can I send a report without showing my identity?")?.id, "anonymous");
  assert.equal(matchFaq("နှောင့်ယှက်ခံရရင် ဘာလုပ်ရမလဲ?")?.id, "harassment");
});

test("answers FAQ topics locally in Burmese", () => {
  const answer = faqAnswer("အစီရင်ခံချက်ကို အမည်မဖော်ဘဲ ပို့လို့ရမလား?", "my");
  assert.ok(answer?.includes("email"));
  assert.ok(answer?.includes("အကောင့်ဝင်"));
});

test("uses the current simulated area context for score questions", () => {
  const answer = contextAnswer("Why is this area's score shown this way?", context, "en");
  assert.ok(answer?.includes("71"));
  assert.ok(answer?.includes("3 reports"));
  assert.ok(answer?.includes("Demo Zone A"));
});

test("summarizes visible simulated alerts in Burmese", () => {
  const answer = contextAnswer("လတ်တလော အစီရင်ခံချက်တွေက ဘာတွေလဲ?", context, "my");
  assert.ok(answer?.includes("Verbal harassment"));
  assert.ok(answer?.includes("အသိုင်းအဝိုင်း"));
});

test("simulates a Burmese lower-reported-risk place answer", () => {
  const answer = contextAnswer("ဘယ်နေရာတွေက လုံခြုံလဲ?", context, "my");
  assert.ok(answer?.includes("Demo Zone A"));
  assert.ok(answer?.includes("လုံခြုံတယ်လို့ အာမမခံပါ"));
});

test("uses a clearly scripted demo answer for current-place safety questions", () => {
  const burmeseAnswer = contextAnswer("ဒီနေရာက လုံခြုံလား?", context, "my");
  const englishAnswer = contextAnswer("Is this area safe?", context, "en");
  assert.ok(burmeseAnswer?.includes("demo"));
  assert.ok(burmeseAnswer?.includes("အာမမခံပါ"));
  assert.ok(englishAnswer?.includes("scripted demo response"));
  assert.ok(englishAnswer?.includes("lower reported risk"));
});

test("answers the Burmese dorm route question like a working route result", () => {
  const answer = faqAnswer("ဒီနားက\u200bနေ အဆောင်ကိုပြန်ရင် ဘယ်လမ်းက စိတ်အချရဆုံးလဲ", "my");
  assert.ok(answer?.includes("Route A"));
  assert.ok(answer?.includes("အန္တရာယ်နည်းတဲ့ လမ်းကြောင်း"));
  assert.ok(answer?.includes("လက်ရှိအချက်အလက်အရ"));
  assert.ok(!answer?.includes("demo"));
  assert.ok(!answer?.includes("scripted"));
});

test("simulates the trusted-contact location FAQ in Burmese", () => {
  const answer = faqAnswer("ယုံကြည်ရသူကိုမျှဝေရလား?", "my");
  assert.ok(answer?.includes("ယုံကြည်ရသူ"));
  assert.ok(answer?.includes("စမ်းသပ်"));
});

test("routes provider and app questions to OpenRouter", () => {
  assert.equal(shouldUseOpenRouter("Is OpenRouter even working?"), true);
  assert.equal(shouldUseOpenRouter("What can this app do?"), true);
  assert.equal(shouldUseOpenRouter("How do I report anonymously?"), false);
});
