import test from "node:test";
import assert from "node:assert/strict";
import { createWebMcpAiJobs } from "./webMcpAiJobs.js";
import { createWebMcpLocalAiJobs } from "./webMcpLocalAiJobs.js";
import { createVoiceEditor } from "./annaVoiceNavigation.js";
import { resolveVoiceFastIntent } from "./annaVoiceFastActions.js";

const clip = { id: "introduction", type: "video", name: "Intro", duration: 2, playbackRate: 1.5, blob: new Blob(["movie"]) };
const input = { stateToken: "s", kind: "captions", clipId: clip.id };
function captionJob(confirmTranscription) {
  const editor = {
    visualSegments: [clip], confirmTranscription, aiSupport: () => ({ captions: true }),
    processAi: () => assert.fail("No audio should have been submitted"),
  };
  const jobs = createWebMcpAiJobs({ getEditor: () => editor, guard: () => {}, makeId: () => "result",
    capture: () => ({ project: { visualSegments: [clip] }, stateToken: "s", fingerprint: "same" }) });
  return { editor, jobs };
}

test("an agent cannot consent to a paid caption request or override a decline", async () => {
  let prompts = 0;
  const { jobs } = captionJob(({ name, duration, signal }) => {
    assert.equal(name, "Intro");
    assert.equal(duration, 3);
    assert.equal(signal.aborted, false);
    prompts++;
    return false;
  });
  await assert.rejects(jobs.process({ ...input, approved: true }), { code: "INVALID_ARGUMENT" });
  await assert.rejects(jobs.process(input), { name: "AbortError" });
  assert.equal(prompts, 1);
});

test("a substituted clip invalidates an agent caption approval even if metadata matches", async () => {
  const { editor, jobs } = captionJob(() => {
    editor.visualSegments = [{ ...clip, blob: new Blob(["replacement"]) }];
    return true;
  });
  await assert.rejects(jobs.process(input), { code: "STALE_STATE" });
});

test("agent transcription describes Anna CU usage and a declined job is cancelled before decode", async t => {
  const support = { AudioContext: globalThis.AudioContext, Worker: globalThis.Worker };
  t.after(() => {
    for (const [name, value] of Object.entries(support)) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  });
  globalThis.AudioContext = class {};
  globalThis.Worker = class {};
  const asset = { ...clip, type: "audio" };
  let prompts = 0;
  const editor = { assets: [asset], confirmTranscription: ({ name, duration }) => {
    assert.equal(name, "Intro");
    assert.equal(duration, 1);
    prompts++;
    return false;
  } };
  const jobs = createWebMcpLocalAiJobs(() => editor, { makeId: () => "id" });
  const request = { kind: "transcription", assetId: clip.id, sourceStart: 0.25, duration: 1 };
  const job = { request, requestId: "request", stateToken: "s", allowModelDownload: true };
  assert.equal(jobs.capabilities().transcription.requiresUserConfirmation, true);
  assert.equal(jobs.prepare({ request }).billing, "CU-per-audio-second");
  assert.equal(prompts, 0);
  const { jobId } = jobs.start(job);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(jobs.inspect({ jobId }).status, "cancelled");
  assert.equal(jobs.start(job).alreadyStarted, true);
  assert.equal(prompts, 1);
  assert.equal(jobs.isRunning(), false);
  jobs.close();
});

test("voice navigation opens processing tools and leaves export cards to text chat", async () => {
  assert.equal(resolveVoiceFastIntent("打开画面处理").destination, "clip-processing");
  assert.equal(resolveVoiceFastIntent("Open Image & Video Tools").destination, "clip-processing");
  const editor = createVoiceEditor({ tools: () => [{ name: "timeline_export_prepare" }] }, () => ({}));
  assert.equal(editor.tools().some(tool => tool.name === "timeline_export_prepare"), false);
  assert.deepEqual((await editor.execute("timeline_ui_inspect", {})).capabilities, []);
});
