import assert from "node:assert/strict";
import test from "node:test";
import { makePlayableVideo, repairSessionAudio } from "./playableImport.js";
import { getSpeechMediaBlob, localMediaFile } from "./mediaCompatibility.js";
import { prepareAnnaProjectSession, readAnnaProjectSession, restoreAnnaSessionItems } from "./annaProjectSession.js";
import { createAssetDragControls } from "./assetDragControls.js";
import { buildCaptionTargets } from "./browserCaptionTargets.js";

function encoder(codes) {
  const calls = [];
  return {
    calls,
    exec: async args => { calls.push(args); return codes.shift(); },
    readFile: async () => new Uint8Array([calls.length]),
    deleteFile: async () => {},
  };
}

const maps = ["-i", "video", "-i", "sound.wav", "-map", "0:v:0", "-map", "1:a:0"];
test("MKV keeps the original video stream if its MP4 has a real decodable frame", async () => {
  const ffmpeg = encoder([0]);
  const result = await makePlayableVideo(ffmpeg, maps, "out.mp4", async blob => blob.size > 0);
  assert.equal(result.type, "video/mp4");
  assert.equal(ffmpeg.calls.length, 1);
  assert.deepEqual(ffmpeg.calls[0].slice(0, maps.length + 2), [...maps, "-c:v", "copy"]);
});

test("a nonzero remux exit status or a sound-only MP4 triggers just one H.264 encode", async () => {
  for (const firstCode of [1, 0]) {
    const ffmpeg = encoder([firstCode, 0]);
    let reads = 0;
    const result = await makePlayableVideo(ffmpeg, maps, "out.mp4", async blob => {
      reads++;
      return new Uint8Array(await blob.arrayBuffer())[0] === 2;
    });
    assert.equal(reads, firstCode ? 1 : 2);
    assert.equal(ffmpeg.calls.length, 2);
    assert.deepEqual(ffmpeg.calls[1].slice(0, maps.length + 2), [...maps, "-c:v", "libx264"]);
    assert.equal(result.size, 1);
  }
});

test("an empty output, failed encode or second blank file never reports compatibility success", async () => {
  for (const mode of ["exit", "empty", "no frame"]) {
    const ffmpeg = encoder([1, mode === "exit" ? 2 : 0]);
    if (mode === "empty") ffmpeg.readFile = async () => new Uint8Array();
    await assert.rejects(makePlayableVideo(ffmpeg, maps, "out.mp4", () => mode !== "no frame"));
    assert.equal(ffmpeg.calls.length, 2);
  }
});

test("an old Anna session with cached peaks shares its repaired audio between library, music, voice and recognition", async () => {
  const raw = new File(["unsupported"], "demo.mka", { type: "audio/x-matroska" });
  const wav = new Blob(["wav"], { type: "audio/wav" });
  const cue = { id: "c", start: 1, end: 2, text: "test" };
  const voice = { id: "v", name: raw.name, start: 1, sourceStart: 3, duration: 2, peaks: [0.1], blob: raw };
  const session = await prepareAnnaProjectSession({
    project: { audioSegments: [{ id: "v", start: 1, sourceStart: 3, duration: 2 }], captionSegments: [cue] },
    audioSegments: [voice], audio: raw, music: raw, sourceAudio: raw,
    userAssets: [{ ...voice, type: "audio", id: "a" }],
  });
  let calls = 0;
  const decode = async input => { assert.equal(input, raw); calls++; return { normalizedBlob: wav }; };
  const fixed = await repairSessionAudio(session, decode, () => true);
  const result = readAnnaProjectSession(fixed, () => "blob:trial");
  const library = restoreAnnaSessionItems(fixed.userAssets, () => "blob:trial");
  assert.equal(calls, 1);
  assert.equal(result.audio, wav);
  assert.equal(result.sourceAudio, wav);
  assert.equal(result.music, wav);
  assert.equal(result.audioSegmentMedia.get("v").blob, wav);
  assert.equal(result.payload.project.audioSegments[0].sourceStart, 3);
  assert.deepEqual(result.payload.project.captionSegments, [cue]);
  assert.equal(buildCaptionTargets([], library).media[0].blob, wav);
  assert.equal(session.userAssets[0].blob, raw);
  assert.equal(session.music, raw);
  assert.equal(await repairSessionAudio(fixed, decode, () => true), fixed);
  assert.equal(calls, 1);
});

test("recovery ignores ordinary media, failed repairs and stale results", async () => {
  const ordinary = new Blob(["audio"], { type: "audio/ogg" });
  const raw = new Blob(["bad"], { type: "audio/ac3" });
  const session = { audio: ordinary, userAssets: [{ type: "audio", blob: raw }] };
  let calls = 0;
  assert.equal(await repairSessionAudio(session, async blob => {
    calls++;
    assert.equal(blob, raw);
    throw Error("corrupt");
  }, () => true), session);
  assert.equal(calls, 1);
  let active = true;
  assert.equal(await repairSessionAudio(session, async () => {
    active = false;
    return { normalizedBlob: ordinary };
  }, () => active), session);
  assert.equal(session.userAssets[0].blob, raw);
});

test("old JSON placeholders are not playable auxiliary tracks and unready audio cannot be dropped", () => {
  const video = new File(["movie"], "demo.mp4", { type: "video/mp4" });
  const wav = new Blob(["wav"], { type: "audio/wav" });
  const clip = { type: "video", blob: video, compatibilityAudioBlob: {} };
  assert.equal(localMediaFile(video), video);
  assert.equal(getSpeechMediaBlob(clip), video);
  assert.equal(getSpeechMediaBlob(clip, { blob: video, compatibilityAudioBlob: wav }), wav);
  assert.equal(getSpeechMediaBlob(clip, { blob: new Blob(["other"]), compatibilityAudioBlob: wav }), video);
  const { canDropAssetOnTrack } = createAssetDragControls({ trackLocks: {} });
  for (const state of [{ preparing: true }, { mediaUnavailable: true }]) {
    const item = { ...state, type: "audio", blob: wav };
    assert.equal(canDropAssetOnTrack(item, "audio"), false);
    assert.equal(canDropAssetOnTrack(item, "music"), false);
    assert.equal(buildCaptionTargets([], [item]).media.length, 0);
  }
});
