import assert from "node:assert/strict";
import test from "node:test";
import { splitVoiceCaptionText } from "./voiceCaptionSegmentation.js";

// Runs the cases with Intl.Segmenter and with the fallback for browsers without it.
function assertSegments(cases) {
  const { Segmenter } = Intl;
  try {
    for (const segmenter of [Segmenter, undefined]) {
      Intl.Segmenter = segmenter;
      for (const [script, segments] of cases) {
        assert.deepEqual(splitVoiceCaptionText(script), segments);
      }
    }
  } finally {
    Intl.Segmenter = Segmenter;
  }
}

test("a time or ratio stays in one voice segment", () => {
  assertSegments([
    ["Doors open at 10:30.", ["Doors open at 10:30."]],
    ["Export a 16:9 video", ["Export a 16:9 video"]],
    ["It took 1:02:03 in total", ["It took 1:02:03 in total"]],
    ["会议在10：30开始", ["会议在10：30开始"]],
    ["会议在１０：３０开始", ["会议在１０：３０开始"]],
    ["Step 1:20 clips", ["Step 1:20 clips"]],
    ["Doors open to everyone at 10:30", ["Doors open to everyone", "at 10:30"]],
  ]);
});

test("a colon after a word or before a space still ends a phrase", () => {
  assertSegments([
    ["Note: save first", ["Note:", "save first"]],
    ["Step 1: 20 clips", ["Step 1:", "20 clips"]],
    ["注意：先保存", ["注意：", "先保存"]],
  ]);
});
