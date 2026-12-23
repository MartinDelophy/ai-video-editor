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
