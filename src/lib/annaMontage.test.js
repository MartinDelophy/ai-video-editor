import test from "node:test";
import assert from "node:assert/strict";
import { MONTAGE_PRESETS, readCustomMontages } from "./annaMontageTemplates.js";
import { montageActions, montageOperations, montageSources, montageTool, previewMontage, validateMontage } from "./annaMontage.js";
import { measureRhythm, presetSamples, readRhythm } from "./annaMontageMedia.js";
import { runAnnaChatCut } from "./annaChatCut.js";
import { buildBrowserOperationReview, restoreBrowserProjectMedia } from "./browserEditPlan.js";

const template = MONTAGE_PRESETS[0];
const video = { id: "v", name: "clip", type: "video", duration: 5, sourceStart: 10, blob: new Blob(["video"]) };
const music = { id: "m", name: "beat", type: "audio", kind: "music", duration: 3, blob: new Blob(["audio"]) };
const existing = { id: "existing", duration: 5, type: "video", assetId: "first", sourceStart: 1, sourceDuration: 5 };
const project = { visualSegments: [existing], captionSegments: [], audioSegments: [], trackLocks: {}, trackVisibility: {} };
const slots = [{ assetId: "v", sourceStart: 10.2, end: 1.2, transition: "fade" },
  { assetId: "v", sourceStart: 13.8, end: 2.4, transition: "none" }];
const accent = { effect: "glow", start: 1.2, duration: 0.3, intensity: 0.6 };
const plan = { musicAssetId: null, summary: "Two shots", slots, effects: [accent] };
const evidence = { videoIds: ["v"], musicAssetId: null, frameCount: 4, stateToken: "now", content: [] };
const analysis = { duration: 3, onsets: [{ time: 1.2, strength: 0.8 }] };
const edit = (next, source = project, musicAssetId = null) => {
  let i = 0;
  const operations = montageOperations(next, musicAssetId, 1, 5, () => "generated-" + ++i);
  return buildBrowserOperationReview(source, { operations }, { assets: [video, music], runtimeProject: source });
};

test("all Anna presets retain validated effect palettes and saved custom timings", () => {
  assert.equal(new Set(MONTAGE_PRESETS.map(item => item.id)).size, 8);
  for (const item of MONTAGE_PRESETS) {
    assert.deepEqual(montageTool(item).inputSchema.properties.effects.items.properties.effect.enum, item.effects);
    assert.ok(item.duration > 0);
  }
  const saved = { id: "custom", beats: [1, 2, 3], bpm: 100, instruction: "test", effects: ["glow", "invalid"] };
  const results = readCustomMontages("one", { getItem(key) {
    assert.equal(key, "montage-custom:one");
    return JSON.stringify([saved, { ...saved, bpm: 0 }, null]);
  } });
  assert.equal(results.length, 1);
  assert.deepEqual(results[0].effects, ["glow"]);
  assert.deepEqual(results[0].durations, [0.6, 1.2, 1.8]);
});

test("preset sampling respects timeline priority, unavailable inputs and the active music source", async () => {
  const inputs = Array.from({ length: 10 }, (_, i) => ({ ...video, id: "v" + i }));
  const chosen = montageSources([{ ...video, preparing: true }, { ...video, mediaUnavailable: true }, ...inputs, music], ["v9"], music.blob);
  assert.equal(chosen.videos.length, 8);
  assert.equal(chosen.videos[0].id, "v9");
  assert.equal(chosen.music, music);
  assert.equal(montageSources([music], [], new Blob(["other"])).music, undefined);
  const samples = await presetSamples({ ...chosen,
    inspectMedia: async ({ assetId, times }) => {
      if (assetId === "v0") throw new Error("codec unavailable");
      assert.deepEqual(times, [11, 13.6]);
      return { frames: times.map(sourceTime => ({ sourceTime, data: assetId })) };
    },
    montage: { rhythm: async () => ({ ok: true, assetId: "m", analysis, waveformImage: "png" }) },
  });
  assert.equal(samples.frameCount, 14);
  assert.equal(samples.videoIds.includes("v0"), false);
  assert.equal(samples.musicAssetId, "m");
  assert.equal(samples.content.at(-1).mimeType, "image/png");
  const cancelled = AbortSignal.abort();
  await assert.rejects(presetSamples({ ...chosen, signal: cancelled }), { name: "AbortError" });
  await assert.rejects(readRhythm(music.blob, cancelled), { name: "AbortError" });
});

test("sparse transients yield measured onsets, silent audio does not create synthetic beats", () => {
  const pcm = new Float32Array(250);
  for (let i = 25; i < 250; i += 25) pcm[i] = 0.88;
  const result = measureRhythm(pcm, 50, 5);
  assert.equal(result.estimatedBpm, 120);
  assert.equal(result.waveform.length, 320);
  assert.equal(result.confidence, 1);
  assert.deepEqual(result.onsets.map(item => item.time), [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5]);
  assert.deepEqual(measureRhythm(new Float32Array(10), 50, 0.2).onsets, []);
});

test("compiled montage appends to the real editor without changing earlier clips or source times", () => {
  const preview = edit(validateMontage(plan, [video], null, template));
  const edited = restoreBrowserProjectMedia(preview.project, project, preview.mediaOrigins, [video]);
  assert.equal(edited.visualSegments.length, 3);
  assert.deepEqual(edited.visualSegments[0], existing);
  assert.equal(edited.visualSegments[1].blob, video.blob);
  assert.equal(edited.visualSegments[1].transition.id, "fade");
  assert.equal(edited.visualSegments[2].sourceStart, 13.8);
  assert.equal(edited.effectClips[0].start, 6.2);
  assert.equal(edited.visualSegments[1].muted, false);
  assert.equal(project.visualSegments.length, 1);
  const scored = edit(validateMontage(plan, [video], analysis, template), project, "m");
  assert.equal(scored.project.musicSegments[0].start, 5);
  assert.equal(scored.project.visualSegments[2].muted, true);
  assert.throws(() => edit(validateMontage(plan, [video], null, template),
    { ...project, trackLocks: { image: true } }), { code: "BROWSER_EDIT_TRACK_LOCKED" });
});

test("range repair applies only to automatic presets and cannot change the chosen source", async () => {
  const outside = { ...plan, slots: [slots[0], { ...slots[1], sourceStart: 15 }] };
  assert.throws(() => validateMontage(outside, [video], null, template), { issue: "SHOT_SOURCE_RANGE" });
  assert.equal(validateMontage(outside, [video], null, template, { repairPreset: true }).slots[1].sourceStart, 13.8);
  assert.throws(() => validateMontage(plan, [video], { ...analysis, onsets: [] }, template), /PLAN_NOT_ON_BEAT/);
  assert.throws(() => validateMontage({ ...plan, effects: [accent, accent] }, [video], null, template), { issue: "EFFECT_START" });
  const actions = montageActions({ assets: [video, music], template, execute: async () => ({ ok: true, stateToken: "newer" }) });
  assert.equal((await actions.preview({ ...plan, stateToken: "old" })).error.code, "STALE_STATE");
  assert.equal((await actions.preview({ ...plan, musicAssetId: "m" })).error.code, "MONTAGE_RHYTHM_REQUIRED");
  assert.equal((await previewMontage(actions, plan, { ...evidence, videoIds: [] })).error.code, "MONTAGE_SOURCE_MISMATCH");
  assert.equal((await previewMontage(actions, { ...plan, musicAssetId: "m" }, evidence)).error.code, "MONTAGE_SOURCE_MISMATCH");
});

test("auto presets cannot dispatch unrelated tools or apply before preview succeeds", async () => {
  const calls = [];
  const options = { instruction: "Montage", montageTemplate: template, presetEvidence: evidence,
    tools: [montageTool(template), { name: "timeline_image_generate" }], autoApply: true,
    execute: async (name, args) => {
      calls.push(name);
      if (name === "timeline_project_inspect") return { ok: true, stateToken: "now" };
      if (name === "timeline_montage_preview") {
        assert.equal(args.stateToken, "now");
        return { ok: true, previewId: "preview" };
      }
      assert.equal(name, "timeline_edit_apply");
      assert.deepEqual(args, { previewId: "preview" });
      return { ok: true, transactionId: "applied" };
    },
    complete: () => ({ type: "tool", name: "timeline_montage_preview", arguments: plan }),
  };
  await assert.rejects(runAnnaChatCut({ ...options, presetEvidence: { ...evidence, stateToken: "old" } }), /STALE_STATE/);
  await assert.rejects(runAnnaChatCut({ ...options, complete: () => ({ type: "tool", name: "timeline_image_generate", arguments: {} }) }), /Invalid model/);
  await assert.rejects(runAnnaChatCut({ ...options, complete: () => ({ type: "message", text: "Done" }) }), /MONTAGE_PREVIEW_REQUIRED/);
  assert.equal((await runAnnaChatCut({ ...options, presetEvidence: null })).review.status, "pending");
  assert.equal(calls.includes("timeline_edit_apply"), false);
  assert.equal((await runAnnaChatCut(options)).review.status, "applied");
  assert.equal(calls.filter(name => name === "timeline_edit_apply").length, 1);
});

test("a ChatCut export request prepares settings without starting a download", async () => {
  const result = await runAnnaChatCut({ instruction: "export", autoApply: true,
    tools: [{ name: "timeline_export_prepare" }, { name: "timeline_export_start" }],
    complete: ({ catalog }) => {
      assert.deepEqual(catalog.map(item => item.name), ["timeline_export_prepare"]);
      return { type: "tool", name: "timeline_export_prepare", arguments: {} };
    },
    execute: async (name, args) => {
      if (name === "timeline_project_inspect") return { ok: true, stateToken: "now" };
      assert.equal(name, "timeline_export_prepare");
      assert.equal(args.stateToken, "now");
      return { ok: true, exportId: "ready", range: { start: 0.2, end: 1.2 } };
    },
  });
  assert.equal(result.exportPlan.exportId, "ready");
  assert.equal(result.preview, undefined);
});
