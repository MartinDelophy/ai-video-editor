import { MIN_VISUAL_SEGMENT_SECONDS } from "../config/editor.js";
import { getCaptionTimeline, getTimedSegmentsEnd, getVisualSegmentTimeline, hasExplicitCaptionTiming } from "./timeline.js";
import { buildSpeechCutReview, canRemovePauses, findPauseCandidates, retainedRanges } from "./silenceRemoval.js";
import { analyzeVideoPauses, createVideoPauseWorker } from "./sileroVad.js";

const EPS = 1e-6;
const fail = code => { throw Object.assign(new Error(code), { code }); };

export function speechVideos(visualSegments, clipId = "", speechTargets = []) {
  const audio = new Map(speechTargets.map(target => [target.clipId, target]));
  const timeline = getVisualSegmentTimeline(visualSegments);
  return visualSegments.flatMap((clip, index) => {
    if (clip.type !== "video" || (clipId && clipId !== clip.id)) return [];
    const target = audio.get(clip.id);
    // A separated but still linked recording has its own source offset.
    // Use the same PCM as transcription, retaining the visual edit clock.
    const source = target?.blob && (target.blob !== clip.blob || target.sourceStart !== clip.sourceStart)
      ? { ...clip, blob: target.blob, compatibilityAudioBlob: null, sourceStart: target.sourceStart } : clip;
    return [{ clip: source, ...timeline[index], index, supported: canRemovePauses(clip, visualSegments[index - 1]) }];
  });
}

// For a very short filler the audible context may be in the neighboring
// clips. Walk the retained timeline in both directions, skipping other
// checked cuts. Do not invent continuity across a still or an excluded clip.
export function speechJoinWindows(videos, cut, checked = [], seconds = 1.5) {
  const origin = videos.findIndex(video => video.id === cut.clipId);
  if (origin < 0) return [];
  const cuts = new Map();
  for (const item of [...checked.filter(item => item !== cut), cut]) {
    if (item !== cut && (!item.enabled || item.id === cut.id)) continue;
    if (!cuts.has(item.clipId)) cuts.set(item.clipId, []);
    cuts.get(item.clipId).push(item);
  }
  for (const list of cuts.values()) list.sort((a, b) => a.start - b.start);
  const output = [];
  for (const direction of [-1, 1]) {
    const left = direction < 0;
    let remaining = seconds;
    for (let index = origin; videos[index] && remaining > EPS; index += direction) {
      const video = videos[index];
      if (!video.supported) break;
      if (index !== origin) {
        const previous = videos[index - direction];
        if (Math.abs(left ? previous.start - video.end : video.start - previous.end) > EPS) break;
      }
      const start = left ? video.start : Math.max(video.start, cut.end);
      const end = left ? Math.min(video.end, cut.start) : video.end;
      const pieces = retainedRanges(start, end, cuts.get(video.id) || []);
      const { clip } = video;
      const rate = Number(clip.playbackRate) || 1;
      for (const piece of left ? pieces.reverse() : pieces) {
        const length = Math.min(remaining, piece.end - piece.start);
        if (length <= EPS) break;
        const from = left ? piece.end - length : piece.start;
        const window = {
          clip, start: (Number(clip.sourceStart) || 0) + (from - video.start) * rate,
          duration: length * rate, rate,
        };
        if (left) output.unshift(window);
        else output.push(window);
        remaining -= length;
      }
    }
  }
  return output;
}

// One local model session per run. Each clip resets the recurrent state,
// since the next piece may be from another source or a non-contiguous trim.
export async function analyzeSpeechPauses(videos, {
  language, signal, onProgress, analyze = analyzeVideoPauses, createWorker = createVideoPauseWorker,
}) {
  signal.throwIfAborted();
  const supported = videos.filter(item => item.supported);
  if (!supported.length) fail("pauseUnsupported");
  const worker = createWorker();
  const results = [];
  const total = supported.reduce((sum, item) => sum + item.duration, 0);
  let elapsed = 0;
  try {
    for (const [index, item] of supported.entries()) {
      signal.throwIfAborted();
      try {
        const probabilities = await analyze(item.clip, {
          worker, language, signal,
          onProgress: (progress, phase) => onProgress?.((elapsed + progress * item.duration) / total, phase, index + 1, supported.length),
        });
        signal.throwIfAborted();
        results.push({ ...item, probabilities });
      } catch (error) {
        if (error.code !== "pauseNoAudio") throw error;
      }
      elapsed += item.duration;
    }
    signal.throwIfAborted();
    if (!results.length) fail("pauseNoAudio");
    return { results, skipped: videos.length - results.length };
  } finally {
    worker.terminate();
  }
}

export function timelinePauses(results, settings) {
  return results.flatMap(({ clip, start, probabilities }) =>
    findPauseCandidates(probabilities, clip, settings).map(item => ({
      id: clip.id + ":" + item.id, clipId: clip.id, clip, enabled: true,
      start: start + item.start, end: start + item.end, localStart: item.start, localEnd: item.end,
    })));
}

// A match only identifies a caption. Anna supplies no word timestamps, so
// a mixed line is a navigation target, never a license to cut the sentence.
const FILLER = /(?:\b(?:u+h*m+|u+h+|e+r+m*|h+m+)\b|[嗯呃唔]+)/giu;
export function fillerKind(text) {
  const value = String(text || "").normalize("NFKC");
  const rest = value.replace(FILLER, "");
  if (value === rest) return "";
  return /[^\s\p{P}]/u.test(rest) ? "mixed" : "isolated";
}

export function findFillerCandidates(project, runtime, clipId = "") {
  const videos = speechVideos(runtime.visualSegments);
  const captions = project.captionSegments || [];
  const timeline = getCaptionTimeline(captions, getTimedSegmentsEnd(project.audioSegments || []));
  const liveAudio = new Set((project.audioSegments || []).map(item => item.id));
  const sorted = captions.map((cue, i) => ({ cue, ...timeline[i] })).sort((a, b) => a.start - b.start);
  const items = [];
  let lastEnd = -Infinity, videoIndex = 0;
  for (const [i, { cue, start, end }] of sorted.entries()) {
    const previousEnd = lastEnd;
    lastEnd = Math.max(lastEnd, end);
    const kind = fillerKind(cue.text);
    if (!kind || cue.hidden) continue;
    while (videos[videoIndex]?.end <= start + EPS) videoIndex++;
    const video = videos[videoIndex];
    const owned = video && start >= video.start - EPS && end <= video.end + EPS
      && (!cue.visualSegmentId || cue.visualSegmentId === video.id);
    if (clipId && (!owned || video.id !== clipId)) continue;
    let from = start, to = end, reason = "";
    if (kind === "mixed") reason = "mixedLine";
    else if (!hasExplicitCaptionTiming(cue) || end - start > 1.8) reason = "unmeasured";
    else if (cue.audioSegmentId || liveAudio.has(cue.detachedAudioSegmentId)
      || (cue.speechSourceTrack && cue.speechSourceTrack !== "image")
      || (runtime.sourceAudioBlob && project.sourceAudioLinked === false)) reason = "cutSeparateVoice";
    else if (!owned) reason = "cutSingleVideo";
    else if (!video.supported) reason = "pauseUnsupported";
    else if (project.trackLocks?.caption) reason = "pauseLocked";
    else {
      // Include an uneditable sliver only when no adjacent word is consumed.
      if (from - video.start < MIN_VISUAL_SEGMENT_SECONDS - EPS) from = video.start;
      if (video.end - to < MIN_VISUAL_SEGMENT_SECONDS - EPS) to = video.end;
      if (previousEnd > from + EPS || sorted[i + 1]?.start < to - EPS) reason = "cutOverlap";
      if (from === video.start && to === video.end && runtime.visualSegments.length === 1) reason = "cutWholeVideo";
    }
    items.push({
      id: cue.id, text: cue.text, clipId: owned ? video.id : "", clip: owned ? video.clip : null,
      start: reason ? start : from, end: reason ? end : to,
      localStart: owned ? (reason ? start : from) - video.start : 0,
      localEnd: owned ? (reason ? end : to) - video.start : 0,
      reason, enabled: !reason,
    });
  }
  return items;
}

export function buildFillerReview(project, runtime, requested, rippleEditing) {
  const selected = new Map(requested.filter(item => item.enabled).map(item => [item.id, item]));
  if (!selected.size) fail("pauseNoSelection");
  const candidates = findFillerCandidates(project, runtime).filter(item => selected.has(item.id));
  if (candidates.length !== selected.size || candidates.some(item => {
    const previous = selected.get(item.id);
    return item.reason || item.start !== previous.start || item.end !== previous.end
      || item.clipId !== previous.clipId || item.text !== previous.text;
  })) fail("cutStale");
  const review = buildSpeechCutReview(project, runtime, candidates, rippleEditing, { allowWholeFiller: true });
  if (review.captionImpact.removed !== selected.size
    || review.project.captionSegments.some(item => selected.has(item.id))) fail("cutStale");
  return review;
}
