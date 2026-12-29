import assert from "node:assert/strict";
import { test } from "node:test";
import { visualTrackLayout } from "./visualTrackLayout.js";
import { getVisualSegmentTimeline } from "./timeline.js";

const segments = Array.from({ length: 382 }, (_, i) => ({ id: "c" + i, duration: [3.29, 0.88, 2.39, 4.3][i % 4] }));
const ranges = getVisualSegmentTimeline(segments);
const duration = ranges.at(-1).end;
const fit = { scrollLeft: 0, viewportWidth: 1076, contentWidth: 1076 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8);

test("fit view never overflows or pays for 382 hidden waveforms", () => {
  const positions = visualTrackLayout(ranges, duration, fit);
  assert.equal(positions.length, 382);
  assert.ok(positions.every(item => !item.detail && item.width > 0));
  close(positions.at(-1).end, 100);
  for (let i = 1; i < positions.length; i++) close(positions[i].start, positions[i-1].end);
});

test("zoom and scroll keep true positions while mounting only the nearby waveforms", () => {
  const first = visualTrackLayout(ranges, duration, { ...fit, contentWidth: 248448 });
  const last = visualTrackLayout(ranges, duration, { ...fit, contentWidth: 248448, scrollLeft: 248448 - fit.viewportWidth });
  assert.equal(first[0].detail, true);
  assert.equal(first.at(-1).detail, false);
  assert.equal(last[0].detail, false);
  assert.equal(last.at(-1).detail, true);
  assert.ok(last.filter(item => item.detail).length <= 5);
  close(last.at(-1).start, first.at(-1).start);
  close(last.at(-1).start + last.at(-1).width, 100);
});

test("a pending insert shifts every later cut and its junction without moving earlier clips", () => {
  const positions = visualTrackLayout(ranges, duration + 5, fit, 7, 5);
  const shift = 500 / (duration + 5);
  close(positions[6].shift, 0);
  close(positions[7].shift, shift);
  close(positions[7].start, positions[6].end);
  close(positions[8].start + positions[8].shift, positions[7].end);
  close(positions.at(-1).end, 100);
});
