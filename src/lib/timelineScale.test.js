import assert from "node:assert/strict";
import test from "node:test";
import { getTimelineFitZoom, getTimelineRulerTicks, getTimelineVisibleDuration, getTimelineZoomForVisibleDuration } from "./timelineScale.js";

function labels(duration, visibleSeconds, width, options = {}) {
  return getTimelineRulerTicks(duration, getTimelineZoomForVisibleDuration(visibleSeconds), 0, duration, {
    secondsPerPixel: visibleSeconds / width,
    ...options,
  }).filter((tick) => tick.isMajor);
}

test("narrowing the ruler hides crowded labels without shifting retained timecodes", () => {
  const wide = labels(10, 5, 1200);
  const narrow = labels(10, 5, 360);
  assert.equal(wide[1].label, "00:00.50");
  assert.equal(narrow[1].label, "00:01");
  assert.equal(narrow[1].left, wide[2].left);
  assert.equal(narrow[1].time, wide[2].time);
  assert.equal(narrow[1].label, wide[2].label);
});

test("the minimum label interval survives resize and a partial end tick", () => {
  const ticks = labels(7201, 7200, 1200, { minimumMajorStep: 3600 });
  assert.deepEqual(ticks.map((tick) => tick.time), [0, 3600, 7200]);
});

test("a full day fits the ruler even beside a landscape inspector", () => {
  const duration = 24 * 3600;
  for (const width of [300, 640, 1280, 2160]) {
    const ticks = labels(duration, duration, width);
    assert.ok(ticks.length >= 3);
    for (let i = 1; i < ticks.length; i += 1) {
      assert.ok((ticks[i].left - ticks[i - 1].left) * width / 100 >= 68);
    }
  }
});

test("fit frames the edit and includes effects and markers beyond the final media frame", () => {
  const span = (...args) => getTimelineVisibleDuration(getTimelineFitZoom(...args));
  assert.ok(Math.abs(span(12) - 12 / 0.9) < 0.0001);
  assert.ok(Math.abs(span(12, [{ type: "marker", time: 18 }]) - 20) < 0.0001);
  assert.ok(Math.abs(span(12, [{ type: "range", time: 2, endTime: 27 }]) - 30) < 0.0001);
  assert.ok(Math.abs(span(12, [], [{ start: 16, duration: 2 }]) - 20) < 0.0001);
  assert.ok(span(0) >= 10);
  assert.ok(span(0.4) >= 4.99);
});
