import assert from "node:assert/strict";
import test from "node:test";
import { prepareTextForVoice } from "./ttsText.js";

const kokoro = { engine: "kokoro", language: "English" };

test("the English voice keeps typographic apostrophes, quotes and dashes", () => {
  for (const [script, text] of [
    ["We’re sure you’ll say “it’s great”.", "We’re sure you’ll say “it’s great”."],
    ["One tool—no upload.", "One tool—no upload."],
    ["One tool – no upload.", "One tool — no upload."],
    ["It takes 10–20 seconds.", "It takes 10-20 seconds."],
    ["A non\u2011breaking hyphen.", "A non-breaking hyphen."],
  ]) {
    assert.deepEqual(prepareTextForVoice(script, kokoro), { text, warningKey: "" });
  }
});

test("the English voice keeps the symbols it can say", () => {
  const script = "Save 50% on R&D for $5 or £4.";
  assert.deepEqual(prepareTextForVoice(script, kokoro), { text: script, warningKey: "" });
});

test("the English voice still drops what it cannot say", () => {
  assert.deepEqual(prepareTextForVoice("Hello 🎬 world ★", kokoro), {
    text: "Hello  world",
    warningKey: "ttsWarningEnglishCharactersCleaned",
  });
});

const hojo = { engine: "hojo", language: "中英双语" };

const cleaned = "ttsWarningChineseSymbolsCleaned";

test("the Hojo voices keep the numbers of a range or date apart", () => {
  for (const [script, text, warningKey] of [
    ["需要10～20分钟", "需要10-20分钟", ""],
    ["需要10~20分钟", "需要10-20分钟", ""],
    ["占比10%～20%", "占比10-20", cleaned],
    ["It takes 10–20 seconds", "It takes 10-20 seconds", ""],
    ["It takes 10\u201220 seconds", "It takes 10-20 seconds", ""],
    ["It takes 10  –  20 seconds", "It takes 10-20 seconds", ""],
    ["It costs $10 – $20", "It costs 10-20", cleaned],
    ["截止2026/12/29", "截止2026-12-29", ""],
  ]) {
    assert.deepEqual(prepareTextForVoice(script, hojo), { text, warningKey });
  }
});

test("the Hojo voices keep typographic apostrophes and quotes", () => {
  assert.deepEqual(prepareTextForVoice("We’re sure you’ll say “it’s great”", hojo), {
    text: `We're sure you'll say "it's great"`,
    warningKey: "",
  });
});

test("the Hojo voices still drop a tilde that is not a range", () => {
  assert.deepEqual(prepareTextForVoice("你好～", hojo), { text: "你好", warningKey: cleaned });
});
