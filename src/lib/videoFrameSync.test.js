import { test } from "node:test";
import assert from "node:assert/strict";
import { requestLatestVideoFrame, cancelLatestVideoFrameRequest } from "./videoFrameSync.js";
import { createPlaybackControls } from "./playbackControls.js";
import { getVisualSegmentTimeline } from "./timeline.js";

// Simulate the native decoder and the compositor separately. In particular,
// seeked may arrive without a frame callback while a video is paused.
function browser(t, hasVideoFrames = true) {
  const events = new EventTarget();
  const frames = new Map(), samples = new Map();
  let id = 0;
  events.requestAnimationFrame = fn => { frames.set(++id, fn); return id; };
  events.cancelAnimationFrame = key => frames.delete(key);
  const previous = new Map();
  for (const [key, value] of Object.entries({
    window: events, addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
  })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    globalThis[key] = value;
  }
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const flush = (map, ...args) => {
    for (const [key, fn] of Array.from(map)) if (map.delete(key)) fn(...args);
  };
  const video = new EventTarget();
  let time = 0;
  const seeks = [], reveals = [], decoded = [], presented = [];
  Object.assign(video, { readyState: 2, duration: 12, paused: true, seeking: false });
  Object.defineProperty(video, "currentTime", {
    get() { return time; },
    set(value) { time = value; seeks.push(value); video.seeking = true; },
  });
  if (hasVideoFrames) {
    video.requestVideoFrameCallback = fn => { samples.set(++id, fn); return id; };
    video.cancelVideoFrameCallback = key => samples.delete(key);
  }
  for (const name of ["timelineframedecoded", "timelineframepresented"]) video.addEventListener(name, e => reveals.push(e.type));
  const request = (target, options = {}) => requestLatestVideoFrame(video, target, {
    scrubbing: true, onPresented: value => presented.push(value), onDecoded: () => decoded.push(target), ...options,
  });
  const done = () => { video.seeking = false; video.dispatchEvent(new Event("seeked")); };
  return { video, events, frames, samples, seeks, reveals, decoded, presented, request, done,
    paint: () => flush(frames), present: mediaTime => flush(samples, 0, { mediaTime }) };
}

test("rapid scrub coalesces while decoding and an exact release wins over queued targets", t => {
  const d = browser(t);
  d.request(2); d.request(3); d.request(4);
  assert.deepEqual(d.seeks, [2]);
  d.done();
  assert.deepEqual(d.decoded, []);
  d.paint();
  assert.deepEqual(d.seeks, [2, 4]);
  d.request(5);
  const stale = Array.from(d.samples.values())[0];
  d.request(6, { immediate: true });
  stale(0, { mediaTime: 4 });
  d.present(4);
  d.done();
  d.present(5.98);
  assert.deepEqual(d.seeks, [2, 4, 6]);
  assert.deepEqual(d.decoded, [6]);
  assert.deepEqual(d.presented, [5.98]);
  assert.deepEqual(d.reveals, ["timelineframepresented"]);
  assert.equal(d.frames.size + d.samples.size, 0);
});

test("paused low-fps video is uncovered after two paints without inventing a timestamp", t => {
  const d = browser(t);
  d.request(4.19); d.done(); d.paint();
  assert.deepEqual(d.decoded, [4.19]);
  assert.deepEqual(d.reveals, []);
  d.paint();
  assert.deepEqual(d.reveals, ["timelineframedecoded"]);
  assert.deepEqual(d.presented, []);
  d.present(4.18);
  assert.deepEqual(d.presented, [4.18]);
  assert.equal(d.samples.size, 0);
});

test("a valid early PTS survives seek completion, but stale samples do not", t => {
  const d = browser(t);
  d.request(3.01); d.present(3); d.done(); d.paint(); d.paint();
  d.request(7); d.present(3); d.done(); d.paint(); d.paint();
  assert.deepEqual(d.presented, [3]);
  d.request(8); d.done(); d.present(8);
  assert.deepEqual(d.presented, [3, 8]);
  assert.equal(d.samples.size + d.frames.size, 0);
});

test("without rVFC, a repeat target cancels obsolete motion and survives the native seek", t => {
  const d = browser(t, false);
  d.request(1); d.request(8); d.request(1);
  d.done(); d.paint(); d.paint();
  assert.deepEqual(d.seeks, [1]);
  assert.deepEqual(d.presented, [1]);
  d.request(-5); d.done(); d.paint(); d.paint();
  assert.deepEqual(d.presented, [1, 0]);
});

test("replacement or cancellation releases queued work and ignores delayed callbacks", t => {
  const d = browser(t);
  d.request(2, { scrubbing: false });
  cancelLatestVideoFrameRequest(d.video); d.paint();
  assert.deepEqual(d.seeks, []);
  for (const name of ["emptied", "error"]) {
    d.request(4);
    const stale = Array.from(d.samples.values())[0];
    d.video.dispatchEvent(new Event(name));
    stale(0, { mediaTime: 4 });
    d.done(); d.paint(); d.paint();
    assert.equal(d.samples.size + d.frames.size, 0);
    assert.deepEqual(d.reveals, []);
  }
});

function timeline(t) {
  const d = browser(t);
  const guide = [], times = [], scrubbing = { current: false };
  const clips = [{ id: "a", type: "video", duration: 5, sourceStart: 1, playbackRate: 2, sourceDuration: 10 },
    { id: "b", type: "video", duration: 5, sourceStart: 7, sourceDuration: 5 }];
  const dataset = { previewClipId: "a" };
  d.video.closest = () => ({ dataset });
  const controls = createPlaybackControls({
    visualSegments: clips, visualTimeline: getVisualSegmentTimeline(clips),
    timelineMarkers: [{ id: "range", type: "range", time: 2, endTime: 3 }],
    timelineDuration: 10, timelineDurationRef: { current: 10 },
    trackScrollRef: { current: { getBoundingClientRect: () => ({ left: 100, width: 1000 }) } },
    currentTimeRef: { current: 0 }, setCurrentTime: value => times.push(value),
    previewVideoRef: { current: d.video }, timelineScrubbingRef: scrubbing,
    audioSegments: [], audioSegmentRefs: { current: new Map() },
    musicRef: {}, sourceAudioRef: {}, setSnapGuide: value => guide.push(value),
  });
  const pointer = (type, x, props = {}) => {
    const event = Object.assign(new Event(type), { button: 0, clientX: x, pointerId: 1, altKey: false, ...props });
    if (type === "pointerdown") controls.startTimelineSeek(event);
    else d.events.dispatchEvent(event);
  };
  return { ...d, ...controls, pointer, guide, times, scrubbing, dataset };
}

test("ruler snaps both edges, bypasses with Alt and commits the last pointer on release", t => {
  const d = timeline(t);
  d.pointer("pointerdown", 303);
  assert.deepEqual(d.times, [2]);
  assert.equal(d.seeks[0], 5);
  assert.ok(d.scrubbing.current);
  d.pointer("pointerup", 630, { pointerId: 2 });
  assert.ok(d.scrubbing.current);
  d.pointer("pointermove", 232); d.pointer("pointermove", 394); d.paint();
  assert.deepEqual(d.times, [2, 3]);
  d.pointer("pointermove", 308); d.pointer("pointerup", 309, { altKey: true }); d.paint();
  assert.equal(d.times.at(-1), 2.09);
  assert.equal(d.seeks.at(-1), 5.18);
  assert.equal(d.guide.at(-1), null);
  assert.equal(d.scrubbing.current, false);
  d.pointer("pointermove", 500); d.paint();
  assert.equal(d.times.length, 3);
});

test("crossing a clip never seeks the outgoing element, and blur commits the pending pointer", t => {
  const d = timeline(t);
  d.pointer("pointerdown", 200);
  d.pointer("pointermove", 720);
  d.pointer("blur", 0);
  assert.deepEqual(d.times, [1, 6.2]);
  assert.equal(d.scrubbing.current, false);
  assert.deepEqual(d.seeks, [3]);
  d.dataset.previewClipId = "b";
  d.seekTo(999, { immediate: true });
  assert.equal(d.times.at(-1), 10);
  assert.ok(d.seeks.at(-1) < 12 && d.seeks.at(-1) >= 11.95);
});
