import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { TRACKING_COPY } from "../i18nTracking.js";
import {
  expandRegion,
  firstMotionGap,
  motionAtTime,
  motionGapTail,
  motionSample,
  normalizeRegion,
  trackingPlan,
} from "./motionTracks.js";
import {
  estimateRegion,
  regionBounds,
  regionPoints,
  regionSignature,
  signatureDelta,
} from "./regionFlow.js";
import { redactVisualSource, resolveRedactions } from "./trackedRedaction.js";
import { getVisualSourceTime, updateVisualSegmentPlaybackRate } from "./visualEffects.js";
import { splitVisualSegmentState } from "./timelineCutActions.js";
import { createTimelineDurationActions } from "./timelineDurationActions.js";
import { createProjectArchive, readProjectArchive } from "./projectArchive.js";
import { requestPointFlow } from "./pointFlow.js";
import { replaceVisualClipMedia } from "./visualReplacement.js";
import { hasExportVisuals } from "./exportSettings.js";
import { buildFfmpegRenderPlan } from "./projectRenderPlan.js";

const box = { x: 0.2, y: 0.35, width: 0.25, height: 0.2 };
const sample = (time, manual = false) =>
  motionSample(time, { ...box, x: 0.1 + 0.1 * time }, 1, manual);
const moving = {
  id: "card",
  samples: Array.from({ length: 41 }, (_, i) => sample(i / 10, i === 20)),
};
const fixed = { id: "tag", fixed: true, samples: [motionSample(1, box, 1, true)] };
const clip = {
  id: "clip",
  type: "video",
  duration: 4,
  sourceDuration: 4,
  playbackRate: 1,
  redactions: [{ trackId: "card", mode: "mosaic", padding: 0, strength: 80 }],
  motionTracks: [moving, fixed],
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + " ≠ " + b);

test("interpolates normalized source positions without smearing over missing observations", () => {
  near(motionAtTime(moving, 1.55).x, 0.255);
  assert.equal(motionAtTime(moving, -0.02), null);
  assert.equal(motionAtTime(moving, 4.01), null);
  assert.equal(motionAtTime(moving, 0).x, 0.1);
  assert.equal(motionAtTime(moving, 4).x, 0.5);
  assert.equal(motionAtTime(fixed, 900).x, box.x);
  assert.equal(firstMotionGap(moving, 0, 4), null);
  const interrupted = {
    samples: [sample(0), sample(0.1), { time: 0.2, confidence: 0 }, sample(0.3)],
  };
  for (const time of [0.15, 0.2, 0.29]) assert.equal(motionAtTime(interrupted, time), null);
  assert.equal(motionAtTime(interrupted, 0.3).x, 0.13);
  near(firstMotionGap(interrupted, 0, 0.3), 0.1 + 1 / 24);
  assert.equal(firstMotionGap(interrupted, 0.3, 0.3), null);
  assert.equal(motionAtTime({ samples: [sample(0), sample(1)] }, 0.5), null);
});

test("normalizes edge padding and rejects malformed or empty boxes", () => {
  assert.equal(normalizeRegion({ ...box, x: NaN }), null);
  assert.equal(normalizeRegion({ ...box, height: -0.4 }), null);
  const padded = expandRegion({ x: 0, y: 0.4, width: 0.8, height: 0.6 }, 0.5);
  near(padded.x, 0);
  near(padded.width, 1);
  near(padded.y, 0.1);
  near(padded.height, 0.9);
});

test("a second correction preserves manual anchors, other intervals and trimmed samples", () => {
  const samples = moving.samples.map((s) => sample(s.time, [1, 2, 3].includes(s.time)));
  const plan = trackingPlan({ samples }, 1.45, 0.3, 3.8);
  assert.deepEqual(
    plan.keep,
    samples.filter((s) => s.time <= 1 || s.time >= 2),
  );
  assert.ok(plan.backward[0] < 1.45 && plan.backward.at(-1) > 1);
  assert.ok(plan.forward[0] > 1.45 && plan.forward.at(-1) < 2);
  const fresh = trackingPlan(null, 1, 0, 3);
  assert.equal(fresh.forward.at(-1), 3);
  assert.equal(fresh.backward.at(-1), 0);
  assert.equal(fresh.forward.length + fresh.backward.length, 45);
});

test("re-boxing after a cut preserves earlier tracking and covers only the gap", () => {
  const older = { samples: [...moving.samples.slice(0, 15), { time: 1.5, confidence: 0 }] };
  const tail = motionGapTail(older, 2.2, 0.1);
  const corrected = {
    samples: [sample(0, true), ...tail, ...moving.samples.slice(23)].sort(
      (a, b) => a.time - b.time,
    ),
  };
  near(motionAtTime(corrected, 0.8).x, 0.18);
  assert.equal(motionAtTime(corrected, 1.8), null);
  near(motionAtTime(corrected, 2.5).x, 0.35);
  near(firstMotionGap(corrected, 0, 4), 1.4 + 1 / 24);
  assert.equal(motionGapTail(moving, 2.2, 3.8).at(-1).time, 3.8);
});

test("temporal masks survive speed changes, split, trim and project round trip", async () => {
  const archive = await createProjectArchive({
    project: { visualSegments: [clip] },
    visualSegments: [{ ...clip, blob: new Blob(["video"], { type: "video/mp4" }) }],
  });
  const { payload } = await readProjectArchive(archive);
  const restored = payload.project.visualSegments[0];
  assert.deepEqual(restored.motionTracks, clip.motionTracks);
  assert.deepEqual(restored.redactions, clip.redactions);
  let trimmed;
  createTimelineDurationActions({
    selectedTrack: "image",
    trackLocks: {},
    visualSegments: [restored],
    imageSrc: "test.mp4",
    currentVisualSegmentIndex: 0,
    commitVisualSegments: (segments) => {
      trimmed = segments[0];
    },
  })(-1);
  assert.equal(trimmed.duration, 3);
  assert.deepEqual(trimmed.motionTracks, clip.motionTracks);
  assert.deepEqual(trimmed.redactions, clip.redactions);
  near(resolveRedactions(trimmed, getVisualSourceTime(trimmed, 2.75))[0].x, 0.375);

  const sped = updateVisualSegmentPlaybackRate(restored, 2);
  const [left, right] = splitVisualSegmentState(sped, 0.75, 1.25);
  near(resolveRedactions(left, getVisualSourceTime(left, 0.75))[0].x, 0.25);
  near(resolveRedactions(right, getVisualSourceTime(right, 0))[0].x, 0.25);
  near(resolveRedactions(right, getVisualSourceTime(right, 0.5))[0].x, 0.35);
  assert.notEqual(left.motionTracks, right.motionTracks);
  assert.equal(firstMotionGap(moving, 3.2, 4.5) > 4, true);
  const next = replaceVisualClipMedia(
    clip,
    { id: "new", type: "video", src: "other.mp4" },
    { duration: 4 },
    {},
  );
  assert.equal(next.redactions, undefined);
  assert.equal(next.motionTracks, undefined);
});

test("mask rules remain independent of tracks and fail closed on invalid references", () => {
  const source = {};
  assert.equal(redactVisualSource(source, {}, 0), source);
  const multiple = { ...clip, redactions: [{ trackId: "tag", mode: "solid" }, ...clip.redactions] };
  const rules = resolveRedactions(multiple, 1.1);
  assert.deepEqual(
    rules.map((r) => r.mode),
    ["mosaic", "solid"],
  );
  near(rules[0].x, 0.21);
  const altered = resolveRedactions(
    { ...clip, redactions: [{ ...clip.redactions[0], mode: "blur" }] },
    1.1,
  );
  near(altered[0].x, rules[0].x);
  for (const [source, time] of [
    [clip, -1],
    [multiple, 4.1],
    [{ ...clip, motionTracks: [] }, 1],
  ]) {
    assert.deepEqual(resolveRedactions(source, time), [
      { x: 0, y: 0, width: 1, height: 1, mode: "solid", lost: true },
    ]);
  }
  assert.throws(
    () => buildFfmpegRenderPlan({ project: { visualSegments: [clip] }, extractedFiles: new Map() }),
    { code: "UNSUPPORTED_RENDER_FEATURE", message: /tracked redaction/ },
  );
});

test("bidirectional flow consensus rejects outliers, weak tracks and cuts", () => {
  const points = regionPoints(box, 640, 360);
  const result = { points: points.slice(), valid: new Uint8Array(49).fill(1), meanError: 4 };
  for (let i = 0; i < 49; i++) {
    result.points[i * 2] += i < 10 ? -51 : 8;
    result.points[i * 2 + 1] += 5;
  }
  const position = estimateRegion(box, 640, 360, points, result);
  near(position.x, box.x + 8 / 640);
  near(position.y, box.y + 5 / 360);
  near(position.width, box.width);
  assert.equal(estimateRegion(box, 640, 360, points, { ...result, meanError: 55 }), null);
  result.valid.fill(0);
  assert.equal(estimateRegion(box, 640, 360, points, result), null);
  const pixels = new Uint8ClampedArray(24 * 24 * 4);
  const first = regionSignature(pixels, 24, 24, box);
  near(signatureDelta(first, regionSignature(pixels.fill(255), 24, 24, box)), 1);
});

test("a rotating, scaling target keeps its corners covered without compounding the bounds", () => {
  const width = 640,
    height = 360;
  const points = regionPoints(box, width, height);
  const cx = (box.x + box.width / 2) * width,
    cy = (box.y + box.height / 2) * height;
  const angle = 0.3,
    scale = 1.03;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const next = points.slice();
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] - cx,
      y = points[i + 1] - cy;
    next[i] = cx + 6 + scale * (x * cos - y * sin);
    next[i + 1] = cy - 4 + scale * (x * sin + y * cos);
  }
  const valid = new Uint8Array(49).fill(1);
  const rotated = estimateRegion(box, width, height, points, { points: next, valid, meanError: 3 });
  near(rotated.angle, angle);
  const bounds = regionBounds(rotated, width, height);
  near(bounds.width * width, scale * (box.width * width * cos + box.height * height * sin));
  near(bounds.height * height, scale * (box.width * width * sin + box.height * height * cos));
  near(bounds.x + bounds.width / 2, (cx + 6) / width);
  const back = estimateRegion(rotated, width, height, next, { points, valid, meanError: 3 });
  const original = regionBounds(back, width, height);
  for (const key of Object.keys(box)) near(original[key], box[key]);
});

test("an overlay-only protected composition is eligible for export when visible", () => {
  const overlay = { ...clip, src: "test.mp4", start: 1 };
  assert.equal(hasExportVisuals("", [overlay], {}), true);
  assert.equal(hasExportVisuals("", [overlay], { overlay: false }), false);
  assert.equal(hasExportVisuals("", [{ ...overlay, hidden: true }], {}), false);
  assert.equal(hasExportVisuals("", [], {}), false);
  assert.equal(hasExportVisuals("base.mp4", [], { image: false }), false);
  assert.equal(hasExportVisuals("base.mp4", [overlay], { image: false }), true);
  assert.equal(hasExportVisuals("base.mp4", [overlay], { image: false, overlay: false }), false);
});

test("a failed OpenCV startup can retry without reloading the editor", async () => {
  const original = globalThis.Worker;
  let attempts = 0,
    terminated = 0;
  globalThis.Worker = class {
    constructor() {
      attempts++;
      queueMicrotask(() =>
        this.onmessage({
          data: attempts === 1 ? { type: "fatal", message: "offline" } : { type: "ready" },
        }),
      );
    }
    postMessage({ requestId }) {
      this.onmessage({ data: { type: "result", requestId, accepted: 49 } });
    }
    terminate() {
      terminated++;
    }
  };
  try {
    await assert.rejects(requestPointFlow("first", "init", {}), /offline/);
    assert.equal(terminated, 1);
    assert.equal((await requestPointFlow("retry", "init", {})).accepted, 49);
    assert.equal(attempts, 2);
  } finally {
    if (original === undefined) delete globalThis.Worker;
    else globalThis.Worker = original;
  }
});

test("every supported UI language has the complete tracking vocabulary", () => {
  assert.deepEqual(Object.keys(TRACKING_COPY).sort(), APP_LANGUAGES.map((l) => l.id).sort());
  for (const { id } of APP_LANGUAGES) {
    const t = createTranslator(id);
    for (const key of Object.keys(TRACKING_COPY.en)) {
      const value = TRACKING_COPY[id][key];
      assert.ok(value?.trim(), id + " " + key);
      assert.equal(t(key), value);
      assert.deepEqual(value.match(/\{\w+\}/g), TRACKING_COPY.en[key].match(/\{\w+\}/g));
    }
  }
});
