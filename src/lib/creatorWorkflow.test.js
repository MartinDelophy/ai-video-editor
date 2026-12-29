import assert from "node:assert/strict";
import test from "node:test";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { CREATOR_WORKFLOW_COPY } from "../i18nCreatorWorkflow.js";
import { browserProjectFingerprint, restoreBrowserSegmentMedia } from "./browserEditPlan.js";
import { decodeAudioRange } from "./decodeAudioRange.js";
import { getCaptionOverrun, getExportContentDuration } from "./exportSettings.js";
import { buildFullFrameRecord, normalizeSmartFrame, resolveSmartFrameCropAtTime, smartFrameCropToPixels } from "./smartFrame.js";
import { sentenceAudioWindows } from "./sentencePreview.js";
import { buildSentenceCutReview, buildSilenceRemovalReview, collapseTime, planCaptionCuts } from "./silenceRemoval.js";
import { formatTime, getCaptionTimeline } from "./timeline.js";

const sample = () => ({
  script: "First\nCut this line\nLast", trackLocks: {}, sourceAudioLinked: true,
  visualSegments: [{ id: "take", type: "video", duration: 7.28, sourceStart: 0 }],
  audioSegments: [], musicSegments: [{ id: "score", start: 5, duration: 1 }],
  captionSegments: [
    { id: "a", text: "First", start: 0, end: 0.95 },
    { id: "b", text: "Cut this line", start: 2.42, end: 3.85 },
    { id: "c", text: "Last", start: 5.09, end: 7.26 },
  ],
});
const pauses = [{ start: 1.21, end: 2.18, enabled: true }, { start: 4.09, end: 4.87, enabled: true }];
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.000001, `${a} ≠ ${b}`);
function remove(p, syncCaptions = true, ripple = false, ranges = pauses) {
  return buildSilenceRemovalReview(p, p, "take", ranges, ripple, { syncCaptions });
}

test("caption-only sync removes the silent tail without moving music or enabling global ripple", () => {
  const p = sample();
  const review = remove(p);
  const cues = review.project.captionSegments;
  assert.deepEqual(review.captionImpact, { moved: 2, removed: 0, fixed: 0 });
  assert.deepEqual(cues[0], p.captionSegments[0]);
  close(cues[1].start, 1.45);
  close(cues[2].start, 3.34);
  close(cues[2].end, 5.51);
  close(review.duration, 5.53);
  close(getExportContentDuration({ visualDuration: review.duration, captionDuration: cues.at(-1).end }), review.duration);
  assert.equal(getCaptionOverrun(cues, getCaptionTimeline(cues), review.duration, true), null);
  assert.deepEqual(review.project.musicSegments, p.musicSegments);
  assert.equal(review.fingerprint, browserProjectFingerprint(p, false, p.visualSegments, p));
  assert.deepEqual(p, sample());
});

test("explicit opt-out, disabled candidates and track locks are honored", () => {
  const p = sample();
  const optOut = remove(p, false);
  assert.deepEqual(optOut.project.captionSegments, p.captionSegments);
  assert.equal(optOut.captionImpact.fixed, 2);
  const one = remove(p, true, false, [{ ...pauses[0], enabled: false }, pauses[1]]);
  close(one.project.captionSegments[1].start, 2.42);
  close(one.project.captionSegments[2].start, 4.31);
  p.trackLocks.caption = true;
  for (const ripple of [true, false]) {
    const locked = remove(p, true, ripple);
    assert.equal(locked.captionImpact.fixed, 2);
    assert.deepEqual(locked.project.captionSegments, p.captionSegments);
  }
  assert.throws(() => buildSentenceCutReview(p, p, "b", false), { code: "pauseLocked" });
  p.trackLocks = { image: true };
  assert.throws(() => remove(p), { code: "pauseLocked" });
  p.trackLocks = { source: true };
  p.sourceAudioBlob = new Blob(["locked"]);
  assert.throws(() => remove(p), { code: "pauseLocked" });
});

test("an unlinked generated voice still blocks a sentence cut while its clip exists", () => {
  const p = sample();
  p.audioSegments.push({ id: "generated", start: 2.42, duration: 1.43, sourceKind: "ai-voice" });
  p.captionSegments[1].detachedAudioSegmentId = "generated";
  for (const ripple of [true, false]) {
    assert.throws(() => buildSentenceCutReview(p, p, "b", ripple), { code: "cutSeparateVoice" });
  }
  assert.equal(p.audioSegments[0].start, 2.42);
  p.audioSegments.length = 0;
  close(buildSentenceCutReview(p, p, "b", false).duration, 5.85);
});

test("range decoding rejects sample-rate and channel changes before copying samples", async () => {
  const input = { getPrimaryAudioTrack: async () => ({ canDecode: async () => true }) };
  for (const change of [{ sampleRate: 48000 }, { numberOfChannels: 1 }]) {
    const base = { duration: 0.5, sampleRate: 44100, numberOfChannels: 2 };
    class ChangingAudio {
      async getBuffer() { return { timestamp: 0, buffer: base }; }
      async *buffers() { yield { timestamp: 0.5, buffer: { ...base, ...change } }; }
    }
    await assert.rejects(decodeAudioRange(input, 0, 1, null, ChangingAudio), /Audio format changed/);
  }
});

test("independent voice timings stay fixed unless a full ripple moves that voice", () => {
  const p = sample();
  p.audioSegments.push({ id: "voice", start: 2.42, duration: 1.43 });
  p.captionSegments[1].audioSegmentId = "voice";
  const local = remove(p);
  assert.equal(local.captionImpact.fixed, 1);
  assert.deepEqual(local.project.captionSegments[1], p.captionSegments[1]);
  assert.deepEqual(local.project.audioSegments, p.audioSegments);
  const ripple = remove(p, false, true);
  close(ripple.project.audioSegments[0].start, 1.45);
  close(ripple.project.captionSegments[1].start, 1.45);
  close(ripple.project.musicSegments[0].start, 3.25);
  assert.throws(() => buildSentenceCutReview(p, p, "b", false), { code: "cutSeparateVoice" });
  p.trackLocks["audio-0"] = true;
  assert.deepEqual(remove(p, true, true).project.captionSegments[1], p.captionSegments[1]);
});

test("a spanning cue stays a single cue, fully removed cues are reported and fragments are rejected", () => {
  const p = sample();
  p.captionSegments[1] = { ...p.captionSegments[1], start: 1, end: 4 };
  p.captionSegments[2] = { ...p.captionSegments[2], start: 4.1, end: 4.7 };
  const review = remove(p);
  assert.deepEqual(review.captionImpact, { moved: 1, removed: 1, fixed: 0 });
  assert.deepEqual(review.project.captionSegments.map((item) => item.id), ["a", "b"]);
  close(review.project.captionSegments[1].end, 3.03);
  assert.equal(review.project.script, "First\nCut this line");
  p.captionSegments[2].end = 4.95;
  assert.throws(() => remove(p), { code: "cutShortCaption" });
});

test("sentence cuts respect preceding clips, trim offsets and speed, and reuse the source media", () => {
  const p = sample();
  const clip = p.visualSegments[0];
  Object.assign(clip, { sourceStart: 8, playbackRate: 2, sourceDuration: 14.56 });
  p.visualSegments.unshift({ type: "image", id: "title", duration: 1 });
  p.captionSegments[2].visualSegmentId = "take";
  const blob = new Blob(["movie"]);
  const runtime = { ...p, visualSegments: [p.visualSegments[0], { ...clip, blob }] };
  const review = buildSentenceCutReview(p, runtime, "b", false);
  const restored = restoreBrowserSegmentMedia(review.project.visualSegments, runtime.visualSegments, review.mediaOrigins);
  assert.equal(restored.length, 3);
  assert.equal(restored[2].blob, blob);
  close(restored[1].sourceDuration, 2.84);
  close(restored[2].sourceStart, 13.7);
  close(review.focusTime, 2.42);
  close(review.duration, 6.85);
  assert.equal(review.project.captionSegments[1].visualSegmentId, restored[2].id);
  assert.equal(review.project.script, "First\nLast");
  close(review.project.captionSegments[1].start, 3.66);
  const [left, right] = sentenceAudioWindows(review.clip, review.cut);
  close(left.start, 8);
  close(left.duration, 2.84);
  close(right.start, 13.7);
  close(right.duration, 3);
  assert.equal(p.captionSegments.length, 3);
});

test("end-of-video cuts show their true boundary, keep 50 ms pieces, and never remove the whole movie", () => {
  const p = sample();
  const review = buildSentenceCutReview(p, p, "c", false);
  close(review.range.end, 7.28);
  close(review.duration, 5.09);
  assert.equal(review.project.visualSegments.length, 1);
  assert.equal(sentenceAudioWindows(review.clip, review.cut).length, 1);
  p.captionSegments[2].end = 7.23;
  close(buildSentenceCutReview(p, p, "c", false).project.visualSegments.at(-1).duration, 0.05);
  p.captionSegments = [{ id: "all", text: "Speech", start: 0.01, end: 7.26 }];
  assert.throws(() => buildSentenceCutReview(p, p, "all", false), { code: "cutWholeVideo" });
  assert.equal(formatTime(2.42), "00:02.42");
  assert.equal(formatTime(59.999), "00:59.99");
  assert.equal(formatTime(60.01), "01:00.01");
});

test("cut review refuses ambiguous or outdated edits", () => {
  const p = sample();
  const plan = buildSentenceCutReview(p, p, "b", false);
  assert.equal(plan.project.visualSegments.length, 2);
  assert.equal(plan.captionImpact.removed, 1);
  assert.notEqual(plan.fingerprint, browserProjectFingerprint(p, true, p.visualSegments, p));
  p.captionSegments[1].text = "Edited";
  assert.notEqual(plan.fingerprint, browserProjectFingerprint(p, false, p.visualSegments, p));
  assert.throws(() => buildSentenceCutReview(p, p, "missing", false), { code: "cutStale" });
  p.visualSegments[0].reverse = true;
  assert.throws(() => buildSentenceCutReview(p, p, "b", false), { code: "pauseUnsupported" });
  p.visualSegments[0].reverse = false;
  p.captionSegments[0].end = 2.8;
  assert.throws(() => buildSentenceCutReview(p, p, "b", false), { code: "cutOverlap" });
  p.visualSegments[0].duration = 3;
  p.visualSegments.push({ type: "video", id: "next", duration: 4.28 });
  assert.throws(() => buildSentenceCutReview(p, p, "b", false), { code: "cutSingleVideo" });
});

test("impact preview and commit use the same clock across many cuts and their boundaries", () => {
  const cuts = Array.from({ length: 500 }, (_, i) => ({ start: i * 2, end: i * 2 + 0.73 }));
  const { clock } = planCaptionCuts(sample(), cuts, { syncCaptions: true });
  for (const { start } of cuts) {
    for (const offset of [0, 0.5, 0.73, 1, 2]) close(clock(start + offset), collapseTime(start + offset, cuts));
  }
});

test("export only flags visible non-empty captions beyond one frame of the main video", () => {
  const { captionSegments: cues } = sample();
  const warning = (duration, enabled = true) => getCaptionOverrun(cues, getCaptionTimeline(cues), duration, enabled);
  close(warning(5.53).seconds, 1.73);
  assert.equal(warning(5.53).id, "c");
  assert.equal(warning(7.24), null);
  assert.equal(warning(5.53, false), null);
  assert.equal(warning(0), null);
  cues[2].hidden = true;
  assert.equal(warning(5.53), null);
  cues[2].hidden = false;
  cues[2].text = "  ";
  assert.equal(warning(5.53), null);
});

test("every supported language resolves all workflow labels with the same placeholders", () => {
  const placeholders = (text) => (text.match(/\{\w+\}/g) || []).sort();
  for (const { id } of APP_LANGUAGES) {
    const t = createTranslator(id);
    for (const [key, reference] of Object.entries(CREATOR_WORKFLOW_COPY.en)) {
      const message = CREATOR_WORKFLOW_COPY[id][key];
      assert.ok(message?.trim(), `${id}.${key}`);
      assert.equal(t(key), message);
      assert.deepEqual(placeholders(message), placeholders(reference), `${id}.${key}`);
    }
  }
});

test("full-frame preview and export preserve the source at every time without fabricated detection data", () => {
  const video = { ...sample().visualSegments[0], width: 1920, height: 1080 };
  const frame = buildFullFrameRecord(video, "9:16", { motion: "smooth" });
  const saved = normalizeSmartFrame(JSON.parse(JSON.stringify(frame)));
  assert.equal(saved.analysisTrack, null);
  assert.equal(saved.settings.fullFrame, true);
  assert.equal(saved.targetRatio, "9:16");
  for (const time of [0, 2.5, 7.28]) {
    const crop = smartFrameCropToPixels(resolveSmartFrameCropAtTime(saved, time), video);
    assert.equal(crop.presentation, "safe-contain");
    assert.deepEqual([crop.x, crop.y, crop.width, crop.height], [0, 0, 1920, 1080]);
  }
});
