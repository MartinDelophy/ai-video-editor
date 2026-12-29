import { MIN_VISUAL_SEGMENT_SECONDS } from "../config/editor.js";
import { getCaptionTimeline, getTimedSegmentsEnd, getVisualSegmentTimeline, hasExplicitCaptionTiming } from "./timeline.js";
import { buildSpeechCutReview, canRemovePauses, findPauseCandidates, retainedRanges } from "./silenceRemoval.js";
import { getSpeechMediaBlob } from "./mediaCompatibility.js";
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
    for (const piece of item.parts || [item]) {
      if (!cuts.has(piece.clipId)) cuts.set(piece.clipId, []);
      cuts.get(piece.clipId).push(piece);
    }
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

// A manual split in an otherwise unedited recording must not reset the VAD
// in the middle of a word or put two checkboxes on the same pause. Decode a
// continuous run once. A gap, a real trim or a different source starts anew.
function continuousSpeechRuns(items) {
  const runs = [];
  for (const item of items) {
    const run = runs.at(-1);
    const previous = run?.members.at(-1);
    const a = previous?.clip, b = item.clip;
    const rate = Number(b.playbackRate) || 1;
    const sameSource = a && a.assetId === b.assetId && getSpeechMediaBlob(a)
      && getSpeechMediaBlob(a) === getSpeechMediaBlob(b);
    if (sameSource && previous.index + 1 === item.index && Math.abs(previous.end - item.start) < EPS
      && (Number(a.playbackRate) || 1) === rate
      && Math.abs((Number(a.sourceStart) || 0) + previous.duration * rate - (Number(b.sourceStart) || 0)) < EPS) {
      run.members.push(item);
      run.end = item.end;
      run.duration = run.end - run.start;
      run.clip = { ...run.clip, duration: run.duration, sourceDuration: run.duration * rate };
    } else runs.push({ ...item, members: [item] });
  }
  return runs;
}

export async function analyzeSpeechPauses(videos, {
  language, signal, onProgress, analyze = analyzeVideoPauses, createWorker = createVideoPauseWorker,
}) {
  signal.throwIfAborted();
  const supported = videos.filter(item => item.supported);
  if (!supported.length) fail("pauseUnsupported");
  const worker = createWorker();
  const results = [];
  const total = supported.reduce((sum, item) => sum + item.duration, 0);
  let elapsed = 0, processed = 0, skipped = videos.length - supported.length;
  try {
    for (const item of continuousSpeechRuns(supported)) {
      signal.throwIfAborted();
      try {
        const probabilities = await analyze(item.clip, {
          worker, language, signal,
          onProgress: (progress, phase) => {
            const time = item.start + progress * item.duration;
            const piece = item.members.findIndex(member => time < member.end);
            onProgress?.((elapsed + progress * item.duration) / total, phase,
              processed + (piece < 0 ? item.members.length : piece + 1), supported.length);
          },
        });
        signal.throwIfAborted();
        results.push({ ...item, probabilities });
      } catch (error) {
        if (error.code !== "pauseNoAudio") throw error;
        skipped += item.members.length;
      }
      processed += item.members.length;
      elapsed += item.duration;
    }
    signal.throwIfAborted();
    if (!results.length) fail("pauseNoAudio");
    return { results, skipped };
  } finally {
    worker.terminate();
  }
}

export function timelinePauses(results, settings) {
  const candidates = [];
  for (const result of results) {
    const { clip, start, probabilities, members = [result] } = result;
    let index = 0;
    for (const item of findPauseCandidates(probabilities, clip, settings)) {
      const from = start + item.start, to = start + item.end;
      while (members[index]?.end <= from + EPS) index++;
      const first = members[index];
      if (!first) continue;
      const parts = [];
      let safe = true;
      for (let j = index; members[j] && members[j].start < to - EPS; j++) {
        const span = members[j];
        const left = Math.max(span.start, from), right = Math.min(span.end, to);
        // Never drop an entire clip or manufacture a sub-minimum remnant.
        if ((left < span.start + EPS && right > span.end - EPS)
          || (left > span.start + EPS && left - span.start < MIN_VISUAL_SEGMENT_SECONDS - EPS)
          || (right < span.end - EPS && span.end - right < MIN_VISUAL_SEGMENT_SECONDS - EPS)) {
          safe = false;
          break;
        }
        parts.push({ clipId: span.clip.id, start: left, end: right });
      }
      if (!safe || !parts.length) continue;
      candidates.push({
        id: clip.id + ":" + item.id, clipId: first.clip.id, clip: first.clip, enabled: true,
        start: from, end: to, localStart: from - first.start, localEnd: to - first.start,
        ...(parts.length > 1 ? { parts } : {}),
      });
    }
  }
  return candidates;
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
