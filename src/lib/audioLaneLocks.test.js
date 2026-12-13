import assert from "node:assert/strict";
import test from "node:test";
import { buildBrowserOperationReview, buildBrowserTimelineReview } from "./browserEditPlan.js";
import { buildSilenceRemovalReview } from "./silenceRemoval.js";
import { getAudioLaneStateKeys, getLockedAudioIds, getTimedSegmentLaneStateKey } from "./timeline.js";
import { reconcileVisualAssociations } from "./visualAssociations.js";

function project() {
  return {
    visualSegments: [
      { id: "intro", type: "video", duration: 2 },
      { id: "main", type: "video", duration: 8 },
    ],
    audioSegments: [
      { id: "free", start: 3, duration: 1 },
      { id: "fixed", start: 3, duration: 1 },
    ],
    captionSegments: [
      { id: "a", text: "A", start: 3, end: 4, audioSegmentId: "free" },
      { id: "b", text: "B", start: 3, end: 4, audioSegmentId: "fixed" },
    ],
    trackLocks: { "audio-1": true },
  };
}

test("batch lane keys match single lookups for preferred, conflicting and implicit lanes", () => {
  const audio = [
    { id: "late", start: 4, duration: 1, lane: 3 },
    { id: "early", start: 1, duration: 3, lane: 3 },
    { id: "overlap", start: 2, duration: 1, lane: 3 },
    { id: "adjacent", start: 2.9995, duration: 1 },
    { id: 7, start: 0, duration: 2, lane: 2 },
    { id: "7", start: 0, duration: 2, lane: 1 },
  ];
  const keys = getAudioLaneStateKeys(audio);
  for (const { id } of audio) {
    assert.equal(keys.get(String(id)), getTimedSegmentLaneStateKey(audio, id));
  }
  assert.equal(keys.get("7"), "audio-1");
  assert.equal(keys.get("overlap"), keys.get("adjacent"));
});

test("a batch checks lane preferences at most once per implicit clip, only for lane locks", () => {
  let reads = 0;
  const audio = Array.from({ length: 100 }, (_, i) => ({
    id: String(i), start: i, duration: 1,
    get lane() { reads++; return undefined; },
  }));
  assert.equal(getLockedAudioIds(audio, { "audio-0": false }).size, 0);
  assert.equal(getLockedAudioIds(audio, { audio: true }).size, audio.length);
  assert.equal(reads, 0);
  assert.equal(getLockedAudioIds(audio, { "audio-0": true }).size, audio.length);
  assert.equal(reads, audio.length);
});

test("caption locks protect only active links when a visual is deleted", () => {
  const p = project();
  p.trackLocks = { caption: true };
  p.captionSegments[0] = { ...p.captionSegments[0], audioSegmentId: undefined, detachedAudioSegmentId: "free" };
  for (const clip of p.audioSegments) clip.visualSegmentId = "main";
  reconcileVisualAssociations(p, p.visualSegments, [p.visualSegments[0]], ["main"]);
  assert.deepEqual(p.audioSegments.map((clip) => clip.id), ["fixed"]);
  assert.equal(p.captionSegments.length, 2);
});

test("reviews recheck placement when a ripple would move an unchanged locked clip to another lane", () => {
  const p = project();
  const options = { rippleEditing: true, visualSegments: p.visualSegments };
  const clips = [{ clipId: "intro", sourceOut: 1 }, { clipId: "main" }];
  const operations = [{ type: "visual.trim", clipId: "intro", sourceIn: 0, sourceOut: 1 }];
  const locked = { code: "BROWSER_EDIT_TRACK_LOCKED" };
  assert.throws(() => buildBrowserTimelineReview(p, { clips }, options), locked);
  assert.throws(() => buildBrowserOperationReview(p, { operations }, options), locked);
  assert.deepEqual(p, project());
});

test("inserting a voice freezes implicit lanes before subsequent ripple edits", () => {
  const p = project();
  const operations = [
    { type: "asset.insert", track: "audio", clipId: "new", assetId: "speech", start: 5 },
    { type: "visual.trim", clipId: "intro", sourceIn: 0, sourceOut: 1 },
  ];
  const { project: next } = buildBrowserOperationReview(p, { operations }, {
    rippleEditing: true,
    assets: [{ id: "speech", type: "audio", duration: 1, blob: new Blob(["audio"]) }],
  });
  assert.deepEqual(next.audioSegments.map(({ start, lane }) => [start, lane]), [[2, 0], [3, 1], [4, 2]]);
  assert.deepEqual(next.captionSegments.map((clip) => clip.start), [2, 3]);
  assert.deepEqual(p, project());
});

test("pause removal keeps locked audio and its caption together", () => {
  const p = project();
  const cuts = [{ start: 0.5, end: 1.5, enabled: true }];
  const { project: next } = buildSilenceRemovalReview(p, p, "intro", cuts, true);
  assert.deepEqual(next.audioSegments.map((clip) => clip.start), [2, 3]);
  assert.deepEqual(next.captionSegments.map((clip) => clip.start), [2, 3]);
});
