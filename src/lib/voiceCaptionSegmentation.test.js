import assert from "node:assert/strict";
import test from "node:test";
import { splitVoiceCaptionText } from "./voiceCaptionSegmentation.js";

test("a time or ratio stays in one voice segment", () => {
  for (const [script, segments] of [
    ["The show starts at 10:30.", ["The show starts at 10:30."]],
    ["Export a 16:9 video", ["Export a 16:9 video"]],
    ["It took 1:02:03 in total", ["It took 1:02:03 in total"]],
    ["会议在10：30开始", ["会议在10：30开始"]],
    ["Doors open to everyone at 10:30", ["Doors open to everyone", "at 10:30"]],
  ]) {
    assert.deepEqual(splitVoiceCaptionText(script), segments);
  }
});

test("a colon after a word or before a space still ends a phrase", () => {
  assert.deepEqual(splitVoiceCaptionText("Note: save first"), ["Note:", "save first"]);
  assert.deepEqual(splitVoiceCaptionText("Step 1: 20 clips"), ["Step 1:", "20 clips"]);
  assert.deepEqual(splitVoiceCaptionText("注意：先保存"), ["注意：", "先保存"]);
});
