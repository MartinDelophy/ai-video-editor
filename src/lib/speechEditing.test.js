import test from "node:test";
import assert from "node:assert/strict";
import { APP_LANGUAGES, createTranslator } from "../i18n.js";
import { SPEECH_EDITING_COPY } from "../i18nSpeechEditing.js";
import { runAnnaChatCut } from "./annaChatCut.js";
import { referencedSpeechEditor, buildCaptionTargets, sameCaptionTargets, timelineSpeechMedia } from "./browserCaptionTargets.js";
import { captionBatchIssue, generateCaptionBatch, mergeRecognizedCaptions } from "./browserCaptionGeneration.js";
import { createRecognitionCache, speechRanges, transcribeAnnaWindows } from "./browserFileSpeech.js";
import { createCaptionAudioReader } from "./captionAudioReader.js";
import { buildSpeechCutReview } from "./silenceRemoval.js";
import { analyzeSpeechPauses, buildFillerReview, fillerKind, findFillerCandidates, speechJoinWindows, speechVideos, timelinePauses } from "./speechEditing.js";
import { speechIntent, startSpeechReview } from "./speechIntent.js";

const movie = new Blob(["fixture"], { type: "video/mp4" });
function clip(id, duration, sourceStart = 0, rate = 1) {
  return { id, type: "video", assetId: "movie", duration, sourceStart, sourceDuration: duration * rate, playbackRate: rate };
}
function fixture() {
  const visualSegments = [clip("one", 3, 10), { id: "still", type: "image", duration: 2 }, clip("two", 1, 30), clip("three", 4, 50, 2)];
  const captionSegments = [
    { id: "a", text: "Opening", start: 0.2, end: 1 },
    { id: "b", text: "Um.", start: 5, end: 6, visualSegmentId: "two" },
    { id: "c", text: "Um, this whole sentence must stay.", start: 6.1, end: 7.4 },
    { id: "d", text: "结尾", start: 8.9, end: 9.8 },
  ];
  const script = captionSegments.map(cue => cue.text).join("\n");
  return { script, trackLocks: {}, audioSegments: [], captionSegments, visualSegments, sourceAudioLinked: true,
    musicSegments: [{ id: "score", start: 8, duration: 1 }], visualOverlaySegments: [], stickerSegments: [] };
}
const mediaFor = project => buildCaptionTargets(timelineSpeechMedia(project, [{ id: "movie", blob: movie }])).visuals;
function pcm(channels, length, rate) {
  const floats = Array.from({ length: channels }, () => new Float32Array(length));
  return { length, duration: length / rate, sampleRate: rate, numberOfChannels: channels,
    getChannelData: c => floats[c], copyToChannel: (data, c) => floats[c].set(data) };
}
const context = { createBuffer: pcm };
const close = (a,b) => assert.ok(Math.abs(a - b) < 1e-6, String(a) + " vs " + b);

test("all retained visual clips keep their actual timeline positions and asset references", () => {
  const project = fixture();
  project.audioSegments.push({ id: "voice", blob: movie, start: 2, duration: 0.5 });
  project.visualOverlaySegments.push({ ...clip("pip", 1), start: 3 });
  const assets = [{ id: "movie", type: "video", duration: 120, blob: movie }];
  const targets = buildCaptionTargets(timelineSpeechMedia(project, assets), assets);
  assert.deepEqual(targets.visuals.map(t => [t.clipId,t.timelineStart,t.sourceStart,t.sourceDuration]), [
    ["one",0,10,3], ["two",5,30,1], ["three",6,50,8],
  ]);
  assert.equal(targets.clips.length, 6);
  assert.equal(targets.media.at(-1), assets[0]);
  assert.equal(targets.visuals.every(t => t.blob === movie), true);
  assert.equal(sameCaptionTargets(targets.visuals, mediaFor(project)), true);
  project.visualSegments[1].duration++;
  assert.equal(sameCaptionTargets(targets.visuals, mediaFor(project)), false);
  assert.equal(sameCaptionTargets(targets.visuals, targets.visuals.slice(1)), false);
});

test("linked original audio takes precedence over a muted/replaced video, without a second full-track upload", () => {
  const audio = new Blob(["voice"]);
  const project = { visualSegments: [{ ...clip("one", 4, 7), blob: movie, sourceAudioOffset: 12, sourceAudioTimelineOffset: 0.25 }],
    sourceAudioBlob: audio, sourceAudioDuration: 35, sourceAudioLinked: true };
  const [target, duplicate] = timelineSpeechMedia(project);
  assert.equal(duplicate, undefined);
  assert.equal(target.blob, audio);
  assert.equal(target.sourceStart, 19);
  assert.equal(target.timelineStart, 0.25);
  const detached = timelineSpeechMedia({ ...project, sourceAudioLinked: false, sourceAudioStart: 1.5 });
  assert.equal(detached[0].blob, movie);
  assert.equal(detached[1].track, "source");
  assert.equal(detached[1].timelineStart, 1.5);
});

test("a 25:17 recording split 200 times returns one complete ordered batch, including short final words", async () => {
  const visualSegments = Array.from({ length: 201 }, (_, i) => clip("take-" + i, 5, i * 7.5));
  const targets = mediaFor({ visualSegments });
  let calls = 0, progress = 0, disposed = false;
  const out = await generateCaptionBatch(targets, {
    reader: { dispose() { disposed = true; } },
    onProgress: value => { assert.ok(value >= progress && value <= 1); progress = value; },
    generate: async (blob, { clip: item, offset, onProgress }) => {
      assert.equal(blob, movie);
      assert.equal(item.sourceStart, calls * 7.5);
      assert.equal(offset, calls * 5);
      calls++;
      onProgress(0.7); onProgress(0.3);
      if (calls === 7) throw Object.assign(new Error(), { code: "no-audio" });
      return [{ id: item.id, text: "Um.", start: offset + 4.88, end: offset + 5 }];
    },
  });
  assert.equal(calls, 201);
  assert.equal(progress, 1);
  assert.equal(disposed, true);
  assert.deepEqual(out.skipped, [targets[6].id]);
  assert.equal(out.segments.length, 200);
  close(out.segments.at(-1).end, 1005);
  assert.deepEqual(mergeRecognizedCaptions(out.segments, out.segments), out.segments);
});

test("validate every target before the first billed request", async () => {
  const targets = mediaFor(fixture());
  for (const [patch, code] of [[{ preparing: true }, "missing-media"], [{ blob: undefined }, "missing-media"],
    [{ reverse: true }, "unsupported"], [{ sourceDuration: 1801 }, "too-long"], [{ sourceStart: Infinity }, "missing-media"]]) {
    const bad = [...targets, { ...targets[0], ...patch }];
    assert.equal(captionBatchIssue(bad), code);
    await assert.rejects(generateCaptionBatch(bad, { generate: () => assert.fail("unexpected recognition") }), { code });
  }
});

test("never return the first clip as a successful partial transcript on failure, cancellation or a stale project", async () => {
  for (const code of ["provider", "abort", "stale", "invalid-result", "empty"]) {
    const controller = new AbortController();
    let current = true, calls = 0, disposed = false;
    const run = generateCaptionBatch(mediaFor(fixture()), {
      signal: controller.signal, reader: { dispose() { disposed = true; } }, checkCurrent: () => current,
      generate: async (_blob, { offset }) => {
        calls++;
        if (code === "empty") return [];
        if (calls === 2) {
          if (code === "provider") throw Object.assign(new Error(), { code });
          if (code === "abort") controller.abort();
          if (code === "stale") current = false;
        }
        return [{ text: "text", start: offset, end: offset + (calls === 2 && code === "invalid-result" ? 10 : 0.5) }];
      },
    });
    await assert.rejects(run, code === "abort" ? { name: "AbortError" } : { code });
    assert.equal(calls, code === "empty" ? 3 : 2);
    assert.equal(disposed, true);
  }
});

test("one user-initiated retry reuses only completed results for the same source samples and language", async () => {
  const buffer = pcm(1, 2000, 1000), signal = new AbortController().signal;
  buffer.getChannelData(0).fill(0.2, 100, 450);
  buffer.getChannelData(0).fill(0.4, 980, 1650);
  const cache = createRecognitionCache();
  const reader = { async *read() { yield { buffer, offset: 0, duration: 2 }; } };
  let requests = 0;
  const recognize = async () => {
    requests++;
    if (requests === 2) throw Object.assign(new Error("failure"), { code: "provider" });
    return requests === 1 ? "Um." : "Next.";
  };
  const job = { reader, sourceStart: 4, sourceDuration: 2, context, cache, language: "en", signal, recognize };
  await assert.rejects(transcribeAnnaWindows(movie, job), { code: "provider" });
  assert.equal(requests, 2);
  assert.equal(cache.size, 1);
  const result = await transcribeAnnaWindows(movie, { ...job, offset: 10 });
  assert.equal(requests, 3);
  assert.deepEqual(result.map(cue => cue.text), ["Um.", "Next."]);
  assert.ok(result[0].start >= 10 && result.at(-1).end <= 12);
  await transcribeAnnaWindows(movie, { ...job, language: "zh" });
  await transcribeAnnaWindows(movie, { ...job, sourceStart: 5 });
  await transcribeAnnaWindows(new Blob(["other"]), job);
  assert.equal(requests, 9);
});

test("sequential source trims reuse bounded decoded audio, release on source changes and stop on abort", async () => {
  const controller = new AbortController();
  let opens = 0, disposals = 0;
  const reads = [];
  const reader = createCaptionAudioReader(context, controller.signal, async () => {
    opens++;
    return { end: 1517, dispose() { disposals++; }, async read(from,to) {
      reads.push([from,to]); assert.ok(to - from <= 32.000001);
      const b = pcm(1, Math.round((to - from) * 1000), 1000);
      b.getChannelData(0).fill(0.5);
      return b;
    } };
  });
  const consume = async (blob, start, duration) => {
    let seconds = 0;
    for await (const block of reader.read(blob, start, duration)) {
      close(block.offset, seconds);
      seconds += block.buffer.duration;
    }
    return seconds;
  };
  close(await consume(movie, 1, 3), 3);
  close(await consume(movie, 6, 2), 2);
  assert.equal(reads.length, 1);
  close(await consume(movie, 10, 1507), 1507);
  assert.equal(opens, 1);
  close(await consume(new Blob(["fresh"]), 1515, 4), 2);
  assert.equal(disposals, 1);
  controller.abort();
  await assert.rejects(consume(movie, 0, 3), { name: "AbortError" });
  reader.dispose();
  assert.equal(disposals, 2);
});

test("separate speech runs around a brief filler and never submit pure silence", () => {
  const audio = pcm(1, 13000, 1000);
  assert.deepEqual(speechRanges(audio, 16), []);
  const wave = audio.getChannelData(0);
  wave.fill(0.25, 400, 640); wave.fill(0.25, 1050);
  const ranges = speechRanges(audio, 16);
  assert.equal(ranges.length, 3);
  assert.ok(ranges[0].end < ranges[1].start);
  assert.ok(ranges.every(range => range.end - range.start <= 10));
  assert.equal(ranges.at(-1).end, 13);
});

test("only isolated timed, unambiguous fillers are cut; mixed speech is preserved", () => {
  const p = fixture();
  const before = structuredClone(p);
  const rows = findFillerCandidates(p, p);
  assert.deepEqual(rows.map(row => [row.id, row.enabled, row.reason]), [["b", true, ""], ["c", false, "mixedLine"]]);
  assert.equal(findFillerCandidates(p,p,"one").length, 0);
  const result = buildFillerReview(p, p, rows, false);
  assert.equal(result.duration, 9);
  assert.deepEqual(result.project.visualSegments.map(c => c.id), ["one", "still", "three"]);
  assert.deepEqual(result.project.captionSegments.map(c => c.id), ["a","c","d"]);
  close(result.project.captionSegments[1].start, 5.1);
  assert.equal(result.captionImpact.removed, 1);
  assert.equal(result.project.script, "Opening\nUm, this whole sentence must stay.\n结尾");
  assert.deepEqual(p, before);
  p.script = "My separate script";
  assert.equal(buildFillerReview(p, p, rows, false).project.script, p.script);
  p.captionSegments[1].text = "Actually keep this.";
  assert.throws(() => buildFillerReview(p, p, rows, false), { code: "cutStale" });
});

test("do not offer automatic filler cuts for hidden, conflicting, detached, unmeasured or locked speech", () => {
  for (const intent of ["missing", "lock", "voice", "cross", "other", "duration", "overlap", "hidden", "separate", "speed"]) {
    const p = fixture(), cue = p.captionSegments[1];
    if (intent === "missing") { delete cue.start; delete cue.end; }
    if (intent === "lock") p.trackLocks.caption = true;
    if (intent === "voice") cue.audioSegmentId = "speech";
    if (intent === "cross") cue.end = 6.1;
    if (intent === "other") cue.visualSegmentId = "one";
    if (intent === "duration") { cue.start = 0.4; cue.end = 2.9; cue.visualSegmentId = "one"; }
    if (intent === "overlap") p.captionSegments[0].end = 5.4;
    if (intent === "hidden") cue.hidden = true;
    if (intent === "separate") { p.sourceAudioLinked = false; p.sourceAudioBlob = movie; }
    if (intent === "speed") p.visualSegments[2].speedCurve = { enabled: true };
    assert.equal(findFillerCandidates(p, p).some(item => item.enabled), false, intent);
  }
  for (const text of ["Um…", "uh", "嗯，呃。", "UHm", "Umm."]) assert.equal(fillerKind(text), "isolated", text);
  for (const text of ["Human", "album", "summer", "humour", "someone", "要做什么", ""]) assert.equal(fillerKind(text), "", text);
  for (const text of ["嗯，这一句不能删", "Um… but wait", "uh, actually", "Um.\n翻译"]) assert.equal(fillerKind(text), "mixed", text);
});

test("one review cuts different clips on their original clock, including 2× media, and respects locks", () => {
  const p = fixture();
  const cuts = [{ clipId: "three", start: 7.5, end: 8.5 }, { clipId: "one", start: 1, end: 2 }];
  const review = buildSpeechCutReview(p, p, cuts, false);
  assert.deepEqual(review.project.visualSegments.filter(s => s.type === "video").map(s => [s.sourceStart, s.sourceDuration]), [
    [10,1], [12,1], [30,1], [50,3], [55,3],
  ]);
  assert.equal(review.duration, 8);
  assert.equal(Object.keys(review.mediaOrigins).length, 2);
  close(review.project.captionSegments.at(-1).start, 6.9);
  assert.deepEqual(review.project.musicSegments, p.musicSegments);
  assert.equal(buildSpeechCutReview(p, p, cuts, true).project.musicSegments[0].start, 6.5);
  p.trackLocks.image = true;
  assert.throws(() => buildSpeechCutReview(p, p, cuts, false), { code: "pauseLocked" });
  p.trackLocks = { source: true };
  assert.throws(() => buildSpeechCutReview(p, { ...p, sourceAudioBlob: movie }, cuts, false), { code: "pauseLocked" });
  assert.throws(() => buildSpeechCutReview(p, p, [{ clipId: "two", start: 4.5, end: 5.5 }], false), { code: "pauseFailed" });
});

test("local pause analysis resets per clip, reports skipped inputs and releases its shared worker", async () => {
  const p = fixture(), videos = speechVideos(p.visualSegments);
  const controller = new AbortController();
  let stops = 0, inits = 0;
  const worker = { terminate() { stops++; } };
  const options = { signal: controller.signal, createWorker: () => { inits++; return worker; },
    analyze: async (item, opts) => {
      assert.equal(opts.worker, worker);
      if (item.id === "two") throw Object.assign(new Error(), { code: "pauseNoAudio" });
      const data = new Float32Array(Math.ceil(item.sourceDuration / 0.032));
      data.fill(0.98, 0, 23); data.fill(0.98, data.length - 24);
      return data;
    } };
  const { results, skipped } = await analyzeSpeechPauses(videos, options);
  assert.equal(skipped, 1); assert.equal(stops, 1); assert.equal(inits, 1);
  const candidates = timelinePauses(results, { minimum: 0.8, keep: 0.5 });
  assert.deepEqual(candidates.map(item => item.clipId), ["one", "three"]);
  assert.ok(candidates[1].start > 6 && candidates[1].end < 10);
  await assert.rejects(analyzeSpeechPauses(videos, { ...options, analyze: () => { controller.abort(); } }), { name: "AbortError" });
  assert.equal(stops, 2);
});

test("chat directly opens the correct review without a model, edits, or charged transcription", async () => {
  const commands = {
    fillers: ["去掉 um 这样的停顿", "帮我把视频里 um uh 和嗯这些语气词都剪掉", "去掉所有视频片段里的嗯、呃", "帮我删除所有的嗯、呃", "remove um and uh", "Remove filler words", "查找语气词"],
    "remove-pauses": ["把没有声音部分的画面剪掉", "剪掉大段的停顿", "去除停顿", "Remove silences from the video"],
    "browser-captions": ["智能语音识别字幕", "我想直接智能语音识别字幕", "我想给全部片段加字幕", "帮我自动生成字幕", "把视频转字幕", "转字幕", "Transcribe all clips", "Generate subtitles"],
  };
  for (const [mode, messages] of Object.entries(commands)) for (const instruction of messages) {
    assert.equal(speechIntent(instruction), mode, instruction);
    const result = await runAnnaChatCut({ speechReview: true, instruction, autoApply: true, execute: assert.fail, complete: assert.fail });
    assert.equal(result.speechMode, mode, instruction);
  }
  for (const text of ["嗯".repeat(85) + "为什么", "不要删掉um", "只剪前20秒的静音", "给当前片段加字幕", "停顿是什么？", "先去停顿再生成字幕", "怎么转字幕", "and", "audio", "remove music", "请保留语气词", "字幕改成红色"]) {
    assert.equal(speechIntent(text), "", text);
  }
});

test("a scoped request keeps the agent path while an invalid review can never trigger processing", async () => {
  let inspections = 0;
  const options = { speechReview: true, instruction: "帮我复核一下整片", tools: [],
    execute: async name => { inspections++; assert.equal(name, "timeline_project_inspect"); return { ok: true }; },
    complete: async ({ catalog }) => {
      assert.ok(catalog.some(tool => tool.name === "timeline_speech_review"));
      return { type: "tool", name: "timeline_speech_review", arguments: { kind: "captions" } };
    } };
  assert.equal((await runAnnaChatCut(options)).speechMode, "browser-captions");
  await assert.rejects(runAnnaChatCut({ ...options, complete: () => ({ type: "tool", name: "timeline_speech_review", arguments: { kind: "fillers", unsafe: true } }) }), /Invalid speech review/);
  assert.equal(inspections, 2);
});

test("speech controls and dynamic placeholders resolve in every editor language", () => {
  const keys = Object.keys(SPEECH_EDITING_COPY.en);
  assert.equal(Object.keys(SPEECH_EDITING_COPY).length, APP_LANGUAGES.length);
  const placeholders = text => (text.match(/\{\w+\}/g) || []).sort();
  for (const [language, dict] of Object.entries(SPEECH_EDITING_COPY)) {
    assert.deepEqual(Object.keys(dict), keys);
    const t = createTranslator(language);
    for (const key of keys) {
      assert.equal(t(key), dict[key], language + "." + key);
      assert.deepEqual(placeholders(dict[key]), placeholders(SPEECH_EDITING_COPY.en[key]));
    }
  }
});

test("voice and chat share local review, and never spend CU by silently picking clip one", async () => {
  const calls = [];
  const speech = { tool: { videos: [{ supported: true }], job: {}, hasCaptions: false,
    reset() { calls.push("reset"); }, run(kind, id) { calls.push([kind, id]); } } };
  const result = await runAnnaChatCut({ speechReview: true, instruction: "把没有声音部分的画面剪掉",
    voice: true, autoApply: true, execute: assert.fail, complete: assert.fail });
  startSpeechReview(speech, result.speechMode);
  startSpeechReview(speech, "browser-captions");
  startSpeechReview(speech, "fillers");
  speech.tool.hasCaptions = true;
  startSpeechReview(speech, "fillers");
  speech.busy = true;
  startSpeechReview(speech, "remove-pauses");
  assert.deepEqual(calls, ["reset", ["remove-pauses", ""], "reset", "reset", "reset", ["fillers", ""]]);
  for (const voice of [true, false]) for (const kind of ["captions", "pauses"]) {
    const fallback = await runAnnaChatCut({ speechReview: true, voice, instruction: "请处理时间线上所有的片段", tools: [],
      execute(name) { assert.equal(name, "timeline_project_inspect"); return { ok: true }; },
      complete: () => ({ type: "tool", name: "timeline_ai_process", arguments: { kind, clipId: "first" } }),
    });
    assert.equal(fallback.speechMode, kind === "captions" ? "browser-captions" : "remove-pauses");
  }
});

test("an explicitly named single clip retains the validated clip tool route", async () => {
  const calls = [];
  await runAnnaChatCut({ instruction: "给当前片段加字幕", speechReview: true, tools: [{ name: "timeline_ai_process" }],
    execute(name, args) { calls.push([name, args.clipId]); return { ok: true }; },
    complete: () => calls.length < 2
      ? { type: "tool", name: "timeline_ai_process", arguments: { kind: "captions", clipId: "chosen" } }
      : { type: "message", text: "OK" },
  });
  assert.deepEqual(calls, [["timeline_project_inspect", undefined], ["timeline_ai_process", "chosen"]]);
});

test("a referenced asset keeps every split at the original timeline offset and excludes other sources", async () => {
  const a = new Blob(["a"]), b = new Blob(["b"]);
  const pieces = [
    { id: "first", assetId: "a", type: "video", duration: 2, blob: a },
    { id: "other", assetId: "b", type: "video", duration: 7, blob: b },
    { id: "last", assetId: "a", type: "video", duration: 1, sourceStart: 12, blob: a },
  ];
  const targets = buildCaptionTargets(timelineSpeechMedia({ visualSegments: pieces }), [
    { id: "a", type: "video", blob: a }, { id: "b", type: "video", blob: b },
  ]);
  let allowed;
  const editor = { targets, tool: { videos: pieces, scope: "other",
    run: (kind, id, ids) => { allowed = [kind, id, ...ids]; } } };
  assert.equal(referencedSpeechEditor(editor, []), editor);
  const refs = [{ assetId: "a", name: "voice.mp4" }];
  const review = referencedSpeechEditor(editor, refs);
  assert.deepEqual(review.targets.visuals.map(item => item.timelineStart), [0, 9]);
  assert.deepEqual(review.targets.media.map(item => item.blob), [a, a, a]);
  assert.deepEqual(review.tool.selected.map(item => item.id), ["first", "last"]);
  review.tool.run("fillers");
  assert.deepEqual(allowed, ["fillers", "", "first", "last"]);
  assert.equal(referencedSpeechEditor(editor, [{ assetId: "removed" }]).targets.media.length, 0);
  const result = await runAnnaChatCut({ speechReview: true, instruction: "转字幕",
    referencedAssets: refs, execute: assert.fail, complete: assert.fail });
  assert.equal(result.speechMode, "browser-captions");
});

test("a word crossing a 32s decode boundary becomes one request at the correct source offset", async () => {
  const first = pcm(1, 32000, 1000), second = pcm(1, 3000, 1000);
  first.getChannelData(0).fill(0.3, 31600);
  second.getChannelData(0).fill(0.25, 0, 360);
  second.getChannelData(0).fill(0.28, 1600, 2100);
  const reader = { async *read() {
    yield { buffer: first, duration: 35, offset: 0 };
    yield { buffer: second, duration: 35, offset: 32 };
  } };
  const received = [];
  const result = await transcribeAnnaWindows(movie, { reader, context, offset: 10, sourceStart: 48, language: "en",
    recognize(_context, buffer, range) {
      const data = buffer.getChannelData(0).subarray(Math.round(range.start * 1000), Math.round(range.end * 1000));
      received.push(data.filter(x => x > .01).length);
      return received.length === 1 ? "Um" : "Hello";
    } });
  assert.deepEqual(received, [760, 500]);
  close(result[0].start, 41.48);
  close(result[0].end, 42.51);
  close(result[1].start, 43.48);
});

test("compatible audio covers cuts, overlays and originals without reusing audio from replaced movies", () => {
  const audio = new Blob(["decoded"], { type: "audio/wav" });
  const asset = { id: "movie", blob: movie, type: "video", compatibilityAudioBlob: audio };
  const replacement = new Blob(["other"]);
  const project = {
    visualSegments: [clip("library", 1, 7), { ...clip("ready", 2, 8), ...asset, id: "ready" },
      { ...clip("replaced", 3), blob: replacement }],
    visualOverlaySegments: [{ ...clip("overlay", 1), start: 1.5, blob: movie }],
  };
  const targets = buildCaptionTargets(timelineSpeechMedia(project, [asset]), [asset]);
  assert.deepEqual(targets.media.map(item => item.blob), [audio, audio, replacement, audio, audio]);
  assert.equal(targets.visuals[1].sourceStart, 8);
  assert.equal(targets.visuals[1].timelineStart, 1);
  assert.equal(asset.blob, movie);
});


test("an old first-clip-only transcript can fill gaps without retranscribing completed clips or collapsing image gaps", async () => {
  const project = fixture();
  const assets = [{ id: "movie", blob: movie, type: "video" }];
  const media = timelineSpeechMedia(project, assets);
  const first = { ...project.captionSegments[0], visualSegmentId: "one" };
  const old = [first, { ...project.captionSegments[1], hidden: true },
    { ...project.captionSegments[2], audioSegmentId: "voiceover" }];
  const targets = buildCaptionTargets(media, assets, old);
  assert.deepEqual(targets.missing.map(item => item.clipId), ["two", "three"]);
  const calls = [];
  const { segments } = await generateCaptionBatch(targets.missing, {
    generate: async (_, { clip: item, offset }) => {
      calls.push([item.clipId, item.sourceStart, offset]);
      return [{ id: "new-" + item.clipId, text: "Hi", start: offset, end: offset + 0.5, visualSegmentId: item.clipId }];
    },
  });
  assert.deepEqual(calls, [["two", 30, 5], ["three", 50, 6]]);
  const merged = mergeRecognizedCaptions(old, segments);
  assert.equal(merged[0], first);
  assert.equal(buildCaptionTargets(media, assets, merged).missing.length, 0);
  assert.equal(buildCaptionTargets(media, assets, [{ ...first, start: 4, end: 5 }]).missing.length, 3);
});

test("music, offsets, overlays, whole assets and detached voice text cannot trigger visual cuts", () => {
  for (const speechSourceTrack of ["music", "offset", "overlay", "asset", "source", "audio"]) {
    const p = fixture();
    const cue = { ...p.captionSegments[1], speechSourceTrack };
    p.captionSegments = [cue];
    const [candidate] = findFillerCandidates(p, p);
    assert.equal(candidate.enabled, false, speechSourceTrack);
    assert.equal(candidate.reason, "cutSeparateVoice");
    assert.equal(buildCaptionTargets(timelineSpeechMedia(p), [], p.captionSegments).missing.length, 3);
  }
});


test("audition crosses short clips, omits checked cuts, follows rate and never jumps over an image", () => {
  const timeline = [clip("a", 2, 5, 2), clip("b", 0.6, 11), clip("c", 3, 30)];
  const cut = { id: "um", clipId: "b", start: 2, end: 2.6, enabled: true };
  const pause = { id: "gap", clipId: "c", start: 3.1, end: 4.1, enabled: true };
  const sections = speechJoinWindows(speechVideos(timeline), cut, [cut, pause]);
  assert.deepEqual(sections.map(w => w.clip.id), ["a", "c", "c"]);
  close(sections[0].start, 6); close(sections[0].duration, 3); assert.equal(sections[0].rate, 2);
  close(sections[1].start, 30); close(sections[1].duration, 0.5);
  close(sections[2].start, 31.5); close(sections[2].duration, 1);
  const gap = { type: "image", duration: 1, id: "still" };
  const limited = speechJoinWindows(speechVideos([...timeline.slice(0, 2), gap, timeline[2]]), cut);
  assert.deepEqual(limited.map(w => w.clip.id), ["a"]);
});

test("pause review and join audition use the same linked audio trim as transcription", () => {
  const source = new Blob(["source"]);
  const main = { ...clip("a", 4, 10), blob: movie, sourceAudioOffset: 3, compatibilityAudioBlob: new Blob(["backup"]) };
  const project = { visualSegments: [main], sourceAudioBlob: source, sourceAudioDuration: 30, sourceAudioLinked: true };
  const targets = buildCaptionTargets(timelineSpeechMedia(project));
  const videos = speechVideos([main], "", targets.visuals);
  assert.equal(videos[0].clip.blob, source);
  assert.equal(videos[0].clip.sourceStart, 13);
  assert.equal(videos[0].clip.compatibilityAudioBlob, null);
  assert.equal(speechJoinWindows(videos, { clipId: "a", start: 1, end: 1.5 })[1].start, 14.5);
  assert.equal(main.sourceStart, 10);
  assert.equal(main.blob, movie);
});

test("a pause split into two short silences stays one audible and reversible edit", async () => {
  const project = {
    ...fixture(), captionSegments: [{ id: "b", text: "Second.", start: 3, end: 3.5, visualSegmentId: "b" }],
    visualSegments: [clip("a", 2, 13), clip("b", 2, 15)], musicSegments: [],
  };
  const runtime = { ...project, visualSegments: project.visualSegments.map(item => ({ ...item, blob: movie })) };
  const videos = speechVideos(runtime.visualSegments);
  const calls = [];
  const analysis = await analyzeSpeechPauses(videos, {
    signal: new AbortController().signal, createWorker: () => ({ terminate() {} }),
    analyze: async item => {
      calls.push([item.sourceStart, item.sourceDuration]);
      const frames = new Float32Array(125).fill(0.99);
      frames.fill(0, 45, 80); // each side of the cut is quieter for 0.56 s
      return frames;
    },
  });
  assert.deepEqual(calls, [[13, 4]]);
  assert.equal(analysis.skipped, 0);
  const cuts = timelinePauses(analysis.results, { minimum: 0.8, keep: 0.5 });
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].parts.length, 2);
  assert.equal(cuts[0].parts[0].end, 2);
  assert.equal(cuts[0].parts[1].start, 2);
  const windows = speechJoinWindows(videos, cuts[0], cuts);
  assert.equal(windows.length, 2);
  assert.ok(Math.abs(windows[0].start + windows[0].duration - 14.69) < 1e-7);
  assert.ok(Math.abs(windows[1].start - 15.31) < 1e-7);
  const review = buildSpeechCutReview(project, runtime, cuts, false);
  assert.ok(Math.abs(review.duration - 3.38) < 1e-7);
  assert.equal(review.project.visualSegments.length, 2);
  assert.ok(Math.abs(review.project.visualSegments[1].sourceStart - 15.31) < 1e-7);
  assert.ok(Math.abs(review.project.captionSegments[0].start - 2.38) < 1e-7);
  assert.equal(project.visualSegments[1].sourceStart, 15);
  assert.throws(() => buildSpeechCutReview(project, runtime, [{ ...cuts[0], enabled: false }], false), { code: "pauseNoSelection" });
});

test("real jump cuts, new audio, excluded clips and speed changes start a new pause analysis", async () => {
  const a = { ...clip("a", 2, 1), blob: movie };
  const b = { ...clip("b", 2, 3), blob: movie };
  for (const list of [[a, { ...b, sourceStart: 5 }], [a, { ...b, blob: new Blob(["other"]) }],
    [a, { ...b, assetId: "other" }], [a, { ...b, playbackRate: 0.5 }],
    [a, { id: "gap", type: "image", duration: 2 }, b]]) {
    const result = await analyzeSpeechPauses(speechVideos(list), {
      signal: new AbortController().signal, createWorker: () => ({ terminate() {} }),
      analyze: async () => new Float32Array(62).fill(0.98),
    });
    assert.equal(result.results.length, 2);
  }
});

test("ripple cuts preserve effect phase, absolute markers and locked effects", () => {
  const project = fixture();
  const parameterKeyframes = [{ time: 2, values: { intensity: 0.6 } }];
  project.effectClips = [{ id: "fx", effect: "glow", start: 0.5, duration: 2.3, sourceOffset: 0.25, parameterKeyframes },
    { id: "later", effect: "shake", start: 8, duration: 0.4, sourceOffset: 0 }];
  project.timelineMarkers = [{ id: "chapter", time: 8 }];
  const cut = [{ clipId: "one", start: 1.2, end: 1.8 }];
  const run = ripple => buildSpeechCutReview(project, project, cut, ripple).project;
  const edited = run(true);
  assert.deepEqual(edited.timelineMarkers, project.timelineMarkers);
  assert.equal(edited.effectClips.length, 3);
  const [first, second, later] = edited.effectClips;
  close(first.duration, 0.7);
  close(second.start, 1.2);
  close(second.duration, 1);
  close(second.sourceOffset, 1.55);
  assert.notEqual(second.id, "fx");
  assert.deepEqual(second.parameterKeyframes, parameterKeyframes);
  close(later.start, 7.4);
  assert.deepEqual(run(false).effectClips, project.effectClips);
  project.trackLocks.effects = true;
  assert.deepEqual(run(true).effectClips, project.effectClips);
});
