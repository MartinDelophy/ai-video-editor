import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvasScrubber } from "./canvasScrubber.js";
import { closestScrubFrame } from "./scrubFrames.js";

function setup(t) {
  const jobs = new Map();
  let id = 0;
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis;
  globalThis.requestAnimationFrame = (fn) => {
    jobs.set(++id, fn);
    return id;
  };
  globalThis.cancelAnimationFrame = (handle) => jobs.delete(handle);
  t.after(() => Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame }));
  const requests = [],
    paints = [];
  const video = new (class extends EventTarget {
    readyState = 2;
    time = 0;
    seeking = false;
    get currentTime() {
      return this.time;
    }
    set currentTime(n) {
      this.time = n;
      this.seeking = true;
      requests.push(n);
    }
    finish() {
      this.seeking = false;
      this.dispatchEvent(new Event("seeked"));
    }
  })();
  const errors = [];
  const scrubber = createCanvasScrubber(
    video,
    (settled) => paints.push([video.time, settled]),
    () => errors.push(video.time),
  );
  const tick = () => {
    const entries = [...jobs.values()];
    jobs.clear();
    entries.forEach((fn) => fn());
  };
  return { video, requests, paints, errors, tick, ...scrubber };
}

test("dragging coalesces each paint and never interrupts a slow seek", (t) => {
  const { request, requests, video, tick, paints } = setup(t);
  request(1);
  request(3.12);
  tick();
  request(6);
  tick();
  request(2);
  request(5.1);
  tick();
  assert.deepEqual(requests, [3.12]);
  video.finish();
  tick();
  video.finish();
  assert.deepEqual(requests, [3.12, 5.1]);
  assert.deepEqual(paints, [
    [3.12, false],
    [5.1, true],
  ]);
});
test("returning to the frame already in flight settles and closing stops pending work", (t) => {
  const { request, requests, video, tick, paints, dispose } = setup(t);
  request(0);
  tick();
  request(1);
  tick();
  request(3);
  request(1);
  video.finish();
  request(2);
  dispose();
  tick();
  video.finish();
  assert.deepEqual(requests, [1]);
  assert.deepEqual(paints, [
    [0, true],
    [1, true],
  ]);
});
test("only proximate thumbnail timestamps can be used for masked preview", () => {
  const frames = [{ timestamp: 0.1 }, { timestamp: 0.3 }];
  assert.equal(closestScrubFrame(frames, 0.24), frames[1]);
  assert.equal(closestScrubFrame(frames, 0.18), frames[0]);
  assert.equal(closestScrubFrame(frames, 0.55), null);
});

test("with cached previews, release flushes just the last full-resolution request", (t) => {
  const { request, flush, video, requests, tick, paints } = setup(t);
  request(1, true);
  tick();
  request(2, true);
  tick();
  assert.deepEqual(requests, []);
  request(5.1, true);
  flush();
  tick();
  assert.deepEqual(requests, [5.1]);
  video.finish();
  assert.deepEqual(paints, [[5.1, true]]);
});

test("media errors cancel both an in-flight seek and a deferred seek and notify once", (t) => {
  const { request, flush, video, requests, tick, errors, dispose } = setup(t);
  request(1);
  tick();
  request(4, true);
  video.dispatchEvent(new Event("error"));
  video.seeking = false;
  flush();
  tick();
  assert.deepEqual(requests, [1]);
  assert.deepEqual(errors, [1]);
  dispose();
  video.dispatchEvent(new Event("error"));
  assert.deepEqual(errors, [1]);
});
