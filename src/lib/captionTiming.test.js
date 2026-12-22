import assert from "node:assert/strict";
import test from "node:test";
import { getCaptionTimeline, getSegmentIndexAtTime } from "./timeline.js";

test("a shared cut belongs to the incoming caption on the exact export frame", () => {
  const captions = [
    { text: "A", start: 0, end: 1 },
    { text: "B", start: 1, end: 2 },
  ];
  assert.equal(getSegmentIndexAtTime(captions, 29 / 30), 0);
  assert.equal(getSegmentIndexAtTime(captions, 30 / 30), 1);
  assert.equal(getSegmentIndexAtTime(captions, 2), -1);
});

test("an explicit fractional end survives timeline construction without rounding past the cut", () => {
  const captions = [
    { text: "A", start: 0.06, end: 0.9 },
    { text: "B", start: 0.9, end: 0.95 },
  ];
  assert.equal(getCaptionTimeline(captions)[0].end, 0.9);
  assert.equal(getSegmentIndexAtTime(captions, 27 / 30), 1);
  assert.equal(getSegmentIndexAtTime(captions, 0.95), -1);
});

test("gaps begin at the outgoing end and overlapping captions keep their original priority", () => {
  const captions = [
    { text: "A", start: 0, end: 1 },
    { text: "B", start: 0.5, end: 1.5 },
    { text: "C", start: 2, end: 3 },
  ];
  assert.equal(getSegmentIndexAtTime(captions, 0.75), 0);
  assert.equal(getSegmentIndexAtTime(captions, 1.5), -1);
  assert.equal(getSegmentIndexAtTime(captions, 2), 2);
});

test("automatically timed captions switch at their shared boundary and stop at the target", () => {
  const captions = Array.from({ length: 10 }, () => ({ text: "a" }));
  const timeline = getCaptionTimeline(captions, 10);
  assert.equal(getSegmentIndexAtTime(captions, timeline[0].end, 10), 1);
  assert.equal(timeline.at(-1).end, 10);
  assert.equal(getSegmentIndexAtTime(captions, 10, 10), -1);
});
