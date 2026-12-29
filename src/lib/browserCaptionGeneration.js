import { createCaptionAudioReader } from "./captionAudioReader.js";
import { transcribeBrowserFile } from "./browserFileSpeech.js";
import { getVisualSpeedCurveTimelineProgress } from "./visualSpeedCurve.js";

// Shared by the inspector and Agent; recognition times are source-relative.
export async function generateBrowserCaptionSegments(blob, { clip, language, offset = 0, signal, context, reader, translator, onProgress, beforeRequest, cache } = {}) {
  if (clip?.reversed || clip?.reverse) throw Object.assign(new Error("Reversed speech recognition unavailable"), { code: "unsupported" });
  const segments = await transcribeBrowserFile(blob, {
    language, offset: 0, sourceStart: clip ? clip.sourceStart || 0 : 0,
    sourceDuration: clip ? clip.sourceDuration || clip.duration * (clip.playbackRate || 1) : undefined,
    signal, context, reader, beforeRequest, cache, onProgress: value => onProgress?.(value * (translator ? 0.85 : 1)),
  });
  const mapTime = time => !clip ? time : clip.speedCurve?.enabled
    ? getVisualSpeedCurveTimelineProgress(clip.speedCurve, time / (clip.sourceDuration || clip.duration * (clip.playbackRate || 1))) * clip.duration
    : time / (clip.playbackRate || 1);
  for (const segment of segments) {
    segment.speechSourceTrack = clip ? clip.track || (clip.type === "video" ? "image" : "audio") : "asset";
    if (clip?.type === "video" && clip.track !== "overlay" && (clip.clipId || clip.id)) segment.visualSegmentId = clip.clipId || clip.id;
    if (clip?.visualSegmentId) segment.visualSegmentId = clip.visualSegmentId;
    if (clip?.track !== "source" && clip?.track !== "music" && (clip?.type === "audio" || clip?.track === "audio")) segment.audioSegmentId = clip.clipId || clip.segmentId || clip.id;
    segment.start = offset + Math.max(0, mapTime(segment.start));
    segment.end = offset + Math.min(clip?.duration ?? Infinity, mapTime(segment.end));
  }
  const valid = segments.filter(segment => segment.end > segment.start && segment.text?.trim());
  if (translator) for (let index = 0; index < valid.length; index++) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    valid[index].text += `\n${await translator.translate(valid[index].text, { signal })}`;
    onProgress?.(0.85 + (index + 1) / valid.length * 0.15);
  }
  return valid;
}

// A single job, independent of the number of edits on the timeline. No
// per-clip commits: silence is skippable, partial network failures are not.
const fail = code => { throw Object.assign(new Error(code), { code }); };

export function captionBatchIssue(targets) {
  if (!targets.length) return "empty";
  for (const target of targets) {
    if (target.preparing || target.mediaUnavailable || !(target.blob instanceof Blob) || !target.blob.size) return "missing-media";
    if (target.clipId && (!Number.isFinite(target.timelineStart) || target.timelineStart < 0
      || !(target.duration > 0) || !Number.isFinite(target.duration)
      || !Number.isFinite(target.sourceStart ?? 0) || target.sourceStart < 0
      || !Number.isFinite(target.sourceDuration ?? 0) || target.sourceDuration < 0
      || !Number.isFinite(target.playbackRate ?? 1) || (target.playbackRate ?? 1) <= 0)) return "missing-media";
    if (target.reversed || target.reverse) return "unsupported";
    if ((target.sourceDuration || target.duration * (target.playbackRate || 1)) > 1800) return "too-long";
  }
  return "";
}

export async function generateCaptionBatch(targets, {
  context, language, translator, offset, signal, onProgress, checkCurrent, cache,
  generate = generateBrowserCaptionSegments, reader = createCaptionAudioReader(context, signal),
} = {}) {
  const segments = [];
  const skipped = [];
  const weights = targets.map(item => item.sourceDuration || item.duration * (item.playbackRate || 1) || 1);
  const total = weights.reduce((sum, value) => sum + value, 0);
  let done = 0, last = 0;
  const check = () => {
    signal?.throwIfAborted();
    if (checkCurrent && !checkCurrent()) fail("stale");
  };
  try {
    const issue = captionBatchIssue(targets);
    if (issue) fail(issue);
    for (const [index, target] of targets.entries()) {
      check();
      const progress = fraction => {
        if (signal?.aborted) return;
        if (!Number.isFinite(fraction)) return;
        last = Math.max(last, Math.min(1, (done + weights[index] * fraction) / total));
        onProgress?.(last, index + 1, targets.length);
      };
      progress(0);
      const start = targets.length === 1 && Number.isFinite(offset) ? offset : target.timelineStart || 0;
      try {
        const generated = await generate(target.blob, {
          clip: target.clipId ? target : undefined, language, offset: start,
          signal, context, reader, translator, cache, onProgress: progress, beforeRequest: check,
        });
        check();
        const limit = target.clipId ? start + target.duration : Infinity;
        let added = 0;
        for (const cue of generated) {
          if (!cue.text?.trim() || !Number.isFinite(cue.start) || !Number.isFinite(cue.end)
            || cue.start < start - 1e-6 || cue.end > limit + 1e-6 || cue.end <= cue.start) fail("invalid-result");
          // Explicit speech cues keep their exact boundaries, including short interjections.
          const item = { ...cue, start: Math.max(start, cue.start), end: Math.min(limit, cue.end) };
          if (item.end <= item.start) continue;
          if (target.clipId && Math.abs(start - target.timelineStart) > 1e-6) {
            item.speechSourceTrack = "offset";
            delete item.visualSegmentId;
            delete item.audioSegmentId;
          }
          segments.push(item);
          added++;
        }
        if (!added) skipped.push(target.id);
      } catch (error) {
        check();
        if (!["empty", "no-speech", "no-audio"].includes(error.code)) throw error;
        skipped.push(target.id);
      }
      progress(1);
      done += weights[index];
    }
    check();
    if (!segments.length) fail("empty");
    return { segments, skipped, total: targets.length };
  } finally { reader.dispose(); }
}

export function mergeRecognizedCaptions(current, incoming) {
  const key = cue => JSON.stringify([cue.text, Math.round(cue.start * 1000), Math.round(cue.end * 1000)]);
  const seen = new Set(current.map(key));
  const merged = [...current];
  for (const cue of incoming) {
    const identity = key(cue);
    if (!seen.has(identity)) merged.push(cue);
    seen.add(identity);
  }
  return merged.sort((a, b) => a.start - b.start);
}
