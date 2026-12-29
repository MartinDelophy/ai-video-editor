import assert from "node:assert/strict";
import test from "node:test";
import { createAssetDragControls, resolveAssetDropTrack } from "./assetDragControls.js";
import { createTimelineMoveControls } from "./timelineMoveControls.js";

const voice = { id: "voice", type: "audio", duration: 1.4 };
const music = { ...voice, kind: "music" };
const track = {
  dataset: { audioLaneIndex: "1" },
  getBoundingClientRect: () => ({ width: 1000, left: 10 }),
  classList: { contains: () => false },
};
const pointer = (clientX, altKey = false) => ({
  button: 0, clientX, clientY: 10, altKey, preventDefault() {}, stopPropagation() {},
});
const state = () => ({
  trackLocks: { "audio-1": true }, trackVisibility: { "audio-2": false },
  audioSegments: [{ id: "fixed", lane: 3, start: 4.5, duration: 2 }],
  captionSegments: [], visualSegments: [],
  currentTime: 5, currentTimeRef: { current: 5 }, timelineDuration: 10, timelineDurationRef: { current: 10 },
  trackScrollRef: { current: track },
});

test("audio preview uses pointer time, skips hidden, locked and occupied lanes, and honors Alt", () => {
  const controls = createAssetDragControls(state());
  const preview = controls.resolveAudioDrop(pointer(515), voice, track, "audio");
  assert.equal(preview.startTime, 5);
  assert.equal(preview.audioLane, 4);
  assert.equal(preview.guide.targetTrack, "playhead");
  const free = controls.resolveAudioDrop(pointer(515, true), voice, track, "audio");
  assert.equal(free.startTime, 5.05);
  assert.equal(free.guide, null);
  assert.equal(controls.resolveAudioDrop(pointer(710), voice, track, "audio").audioLane, 3);
  assert.equal(controls.resolveAudioDrop(pointer(345), music, track, "music").startTime, 3.35);
});

test("audio resolves the intended track and cannot be dropped onto a hidden or locked group", () => {
  const controls = createAssetDragControls({ ...state(), trackLocks: { music: true }, trackVisibility: { audio: false } });
  assert.equal(resolveAssetDropTrack(voice, "source"), "audio");
  assert.equal(resolveAssetDropTrack(music, "audio"), "music");
  assert.equal(resolveAssetDropTrack(music, "source"), "music");
  assert.equal(resolveAssetDropTrack({ type: "sticker" }, ""), "");
  assert.equal(controls.canDropAssetOnTrack(voice, "audio"), false);
  assert.equal(controls.canDropAssetOnTrack(music, "music"), false);
});

test("moving a clip skips conflicting lanes, keeps linked captions in sync and restores implicit lanes on cancel", t => {
  const handlers = new Map();
  const saved = [globalThis.addEventListener, globalThis.removeEventListener];
  globalThis.addEventListener = (type, handler) => handlers.set(type, handler);
  globalThis.removeEventListener = type => handlers.delete(type);
  t.after(() => { [globalThis.addEventListener, globalThis.removeEventListener] = saved; });
  const d = state();
  const initial = [{ id: "one", start: 0, duration: 1 }, { id: "two", start: 4, duration: 2 }];
  let clips = initial;
  let captions = [{ id: "text", audioSegmentId: "one", start: 0, end: 1 }];
  const controls = createTimelineMoveControls({
    ...d, audioSegments: initial, captionSegments: captions, setSelectedTrack() {}, setSelectedAudioSegmentId() {},
    setAudioSegments: fn => { clips = fn(clips); },
    setCaptionSegments: fn => { captions = fn(captions); },
    setTimelineHorizon() {}, setSnapGuide() {}, suppressTimelineClipClickRef: { current: "" }, t: key => key, notify() {},
  });
  controls.startAudioSegmentMove(pointer(10), "one", 0);
  handlers.get("pointermove")(pointer(515, true));
  assert.equal(clips[0].start, 5.05);
  assert.equal(clips[0].lane, 3);
  assert.equal(clips[1].lane, 0);
  assert.equal(captions[0].start, 5.05);
  handlers.get("pointercancel")();
  assert.equal(handlers.size, 0);
  assert.equal(clips[0].start, 0);
  assert.equal(clips[0].lane, undefined);
  assert.equal(clips[1].lane, undefined);
  assert.equal(captions[0].start, 0);
});
