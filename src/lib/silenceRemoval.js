import { browserProjectFingerprint, supportsBrowserTrim } from "./browserEditPlan.js";
import { materializeProjectCaptionTimings, diffProjects, inspectProject } from "./projectCommandEngine.js";
import { getLockedAudioIds, getVisualSegmentTimeline, getAudioLaneStateKeys } from "./timeline.js";
import { rebindMovedVisualGroup } from "./visualAssociations.js";
import { MIN_VISUAL_SEGMENT_SECONDS } from "../config/editor.js";
import { SILERO_SPEECH_SEGMENTATION } from "../config/sileroVad.js";

const EPS = 0.000001;
const fail = (code) => { throw Object.assign(new Error(code), { code }); };

export function canRemovePauses(clip, previous) {
  return supportsBrowserTrim({ ...clip, playbackRate: 1 })
    && !(previous?.transition?.id && previous.transition.id !== "none")
    && !Number(clip?.sourceAudioTimelineOffset)
    && !clip.sourceAudioTiming && (clip.playbackRate == null || Number(clip.playbackRate) > 0);
}

// VAD probabilities describe the original source clock. Convert to the clip's
// constant-speed timeline only once; curves are explicitly excluded by the gate.
export function findSpeechRanges(probabilities, duration, step = 512 / 16000) {
  const speech = [];
  let start = null;
  let quietStart = null;
  for (let i = 0; i < probabilities.length; i++) {
    const time = Math.min(duration, i * step);
    if (probabilities[i] >= SILERO_SPEECH_SEGMENTATION.threshold) { start ??= time; quietStart = null; }
    else if (start !== null && probabilities[i] < SILERO_SPEECH_SEGMENTATION.negativeThreshold) {
      quietStart ??= time;
      if (time - quietStart >= SILERO_SPEECH_SEGMENTATION.minimumSilenceSeconds) {
        speech.push({ start, end: quietStart }); start = null; quietStart = null;
      }
    }
  }
  if (start !== null) speech.push({ start, end: quietStart ?? duration });
  return speech;
}

export function findPauseCandidates(probabilities, clip, { minimum = 0.8, keep = 0.5 } = {}) {
  const duration = Number(clip.duration);
  const speech = findSpeechRanges(probabilities, duration, 512 / 16000 / (Number(clip.playbackRate) || 1));
  // Entirely non-speech footage is not evidence of a removable speaking pause.
  if (!speech.some((range) => range.end - range.start >= 0.1)) return [];
  const gaps = [];
  let end = 0;
  for (const range of [...speech, { start: duration, end: duration }]) {
    if (range.start - end >= minimum) {
      const from = end + (end > 0 ? keep / 2 : 0);
      const to = range.start - (range.start < duration ? keep / 2 : 0);
      if (to - from >= MIN_VISUAL_SEGMENT_SECONDS) gaps.push({ start: from, end: to });
    }
    end = range.end;
  }
  // Omit a candidate rather than extending it into a short spoken word to meet
  // the editor's minimum clip length. Any subset remains safe to apply.
  const safe = [];
  let cursor = 0;
  for (const gap of gaps) {
    if (gap.start > cursor + EPS && gap.start - cursor < MIN_VISUAL_SEGMENT_SECONDS) continue;
    if (gap.end < duration - EPS && duration - gap.end < MIN_VISUAL_SEGMENT_SECONDS) continue;
    if (gap.end - gap.start > duration - MIN_VISUAL_SEGMENT_SECONDS) continue;
    safe.push({ ...gap, id: `pause-${safe.length}`, enabled: true }); cursor = gap.end;
  }
  return safe;
}

export function retainedRanges(start, end, cuts) {
  const ranges = [];
  let cursor = start;
  for (const cut of cuts) {
    if (cut.end <= cursor || cut.start >= end) continue;
    if (cut.start > cursor + EPS) ranges.push({ start: cursor, end: Math.min(end, cut.start) });
    cursor = Math.max(cursor, cut.end);
  }
  if (cursor < end - EPS) ranges.push({ start: cursor, end });
  return ranges;
}

export function collapseTime(time, cuts) {
  return time - cuts.reduce((sum, cut) => sum + Math.max(0, Math.min(time, cut.end) - cut.start), 0);
}

// Reuse one clock for the impact preview and the committed edit. Captions that
// straddle a pause stay a single cue unless their linked voice is itself split.
function cutClock(cuts) {
  let saved = 0;
  const offsets = cuts.map(({ start, end }) => {
    const seam = start - saved;
    saved += end - start;
    return { start, end, seam, saved };
  });
  return (time) => {
    let left = 0, right = offsets.length;
    while (left < right) {
      const mid = (left + right) >>> 1;
      if (time <= offsets[mid].start) right = mid;
      else left = mid + 1;
    }
    const cut = offsets[left - 1];
    return !cut ? time : time < cut.end ? cut.seam : time - cut.saved;
  };
}

export function planCaptionCuts(project, cuts, { rippleEditing, syncCaptions }) {
  const locks = project.trackLocks || {};
  const fixedAudio = getLockedAudioIds(project.audioSegments, locks, project.captionSegments);
  const clock = cutClock(cuts);
  const impact = { moved: 0, removed: 0, fixed: 0 };
  const timings = new Map();
  const voiceIds = new Set((project.audioSegments || []).map(item => item.id));
  for (const caption of project.captionSegments || []) {
    const start = clock(caption.start), end = clock(caption.end);
    if (Math.abs(end - caption.end) < EPS) continue;
    const voice = caption.audioSegmentId || (voiceIds.has(caption.detachedAudioSegmentId) && caption.detachedAudioSegmentId);
    if (locks.caption || fixedAudio.has(voice)
      || (!rippleEditing && (!syncCaptions || voice))) {
      impact.fixed++;
      continue;
    }
    timings.set(caption.id, { start, end });
    if (end - start > EPS) impact.moved++;
    else impact.removed++;
  }
  return { timings, impact, fixedAudio, clock };
}

function retimeCaptions(project, next, cuts, plan, audioPieces) {
  const { timings, clock } = plan;
  next.captionSegments = project.captionSegments.flatMap((caption) => {
    const timing = timings.get(caption.id);
    if (!timing) return [caption];
    if (timing.end - timing.start <= EPS) return [];
    const splitVoice = audioPieces.get(caption.audioSegmentId)?.length > 1;
    const parts = splitVoice ? retainedRanges(caption.start, caption.end, cuts)
      .map(({ start, end }) => ({ start: clock(start), end: clock(end) })) : [timing];
    return parts.map((range, i) => {
      if (range.end - range.start < Math.min(0.2, caption.end - caption.start) - EPS) fail("cutShortCaption");
      const item = { ...caption, ...range, id: i ? crypto.randomUUID() : caption.id };
      for (const field of ["audioSegmentId", "detachedAudioSegmentId"]) {
        if (!audioPieces.has(caption[field])) continue;
        const source = audioPieces.get(caption[field]).find((audio) => audio.start < item.end - EPS && audio.start + audio.duration > item.start + EPS);
        if (source) item[field] = source.id;
        else delete item[field];
      }
      return item.visualSegmentId ? rebindMovedVisualGroup([item], next.visualSegments)[0] : item;
    });
  });
  if ((plan.impact.removed || next.captionSegments.length !== project.captionSegments.length)
    && (!project.script?.trim() || project.script === project.captionSegments.map(cue => cue.text).join("\n"))) {
    next.script = next.captionSegments.map((caption) => caption.text).join("\n");
  }
}

// Single-clip callers use local time. Batch candidates use the original
// project clock for every clip, including images between video clips.
export function buildSilenceRemovalReview(snapshot, runtime, clipId, candidates, rippleEditing, { syncCaptions = false } = {}) {
  const span = getVisualSegmentTimeline(runtime.visualSegments).find(item => item.id === clipId);
  if (!span) fail("pauseUnsupported");
  const cuts = candidates.filter(item => item.enabled).map(item => ({
    clipId, start: span.start + item.start, end: span.start + item.end,
  }));
  return buildSpeechCutReview(snapshot, runtime, cuts, rippleEditing, { syncCaptions });
}

/** One staged edit, one lock/fingerprint check and one Undo for the entire timeline. */
export function buildSpeechCutReview(snapshot, runtime, candidates, rippleEditing, { syncCaptions = true, allowWholeFiller = false } = {}) {
  const project = materializeProjectCaptionTimings(snapshot);
  const spans = getVisualSegmentTimeline(runtime.visualSegments);
  const indices = new Map(spans.map((span, index) => [span.id, index]));
  // One pause can straddle two continuous source pieces. Keep one review
  // decision, then validate each per-clip range against the live project.
  const cuts = candidates.filter(item => item.enabled !== false)
    .flatMap(item => item.parts || [item]).sort((a, b) => a.start - b.start);
  if (!cuts.length) fail("pauseNoSelection");
  if (project.trackLocks?.image || (runtime.sourceAudioBlob && project.sourceAudioLinked !== false && project.trackLocks?.source)) fail("pauseLocked");
  const groups = new Map();
  for (const [i, cut] of cuts.entries()) {
    const index = indices.get(cut.clipId);
    const live = runtime.visualSegments[index];
    if (!live || !canRemovePauses(live, runtime.visualSegments[index - 1])) fail("pauseUnsupported");
    const span = spans[index];
    if (project.visualSegments[index]?.id !== cut.clipId || Math.abs(span.duration - project.visualSegments[index].duration) > EPS) fail("cutStale");
    if (!Number.isFinite(cut.start) || !Number.isFinite(cut.end) || cut.start < span.start - EPS
      || cut.end > span.end + EPS || cut.end <= cut.start || (i && cut.start < cuts[i - 1].end - EPS)) fail("pauseFailed");
    if (!groups.has(index)) groups.set(index, []);
    groups.get(index).push(cut);
  }
  const next = structuredClone(project);
  const origins = Object.create(null);
  const newId = (clip, position) => {
    if (!position) return clip.id;
    const id = crypto.randomUUID(); origins[id] = { kind: "clip", id: clip.id }; return id;
  };
  const slice = (clip, offset, duration) => {
    const rate = Number(clip.playbackRate) || 1;
    return { ...clip, duration, sourceStart: (Number(clip.sourceStart) || 0) + offset * rate, sourceDuration: duration * rate };
  };
  next.visualSegments = next.visualSegments.flatMap((original, index) => {
    if (!groups.has(index)) return [original];
    const span = spans[index];
    const ranges = retainedRanges(span.start, span.end, groups.get(index));
    if ((!ranges.length && !allowWholeFiller)
      || ranges.some(range => range.end - range.start < MIN_VISUAL_SEGMENT_SECONDS - EPS)) fail("pauseTooShort");
    return ranges.map((range, i) => ({
      ...slice(original, range.start - span.start, range.end - range.start), id: newId(original, i),
    }));
  });
  if (!next.visualSegments.length) fail("cutWholeVideo");

  const plan = planCaptionCuts(project, cuts, { rippleEditing, syncCaptions });
  const audioPieces = new Map();
  if (rippleEditing) {
    const locks = project.trackLocks || {};
    const { fixedAudio } = plan;
    // Effect keyframes are indexed by source-local seconds. Each surviving
    // piece keeps its original phase, even if several cuts cross one effect.
    // Project markers stay on their absolute clock, like manual ripple edits.
    if (!locks.effects && project.effectClips?.length) {
      next.effectClips = project.effectClips.flatMap(clip => {
        const from = Number(clip.start) || 0;
        return retainedRanges(from, from + clip.duration, cuts).map(({ start, end }, i) => {
          if (end - start < 0.1 - EPS) fail("pauseComplexOverlap");
          return { ...clip, id: i ? crypto.randomUUID() : clip.id, start: plan.clock(start), duration: end - start,
            sourceOffset: (clip.sourceOffset || 0) + (start - from) };
        });
      });
    }
    for (const [key, locked] of [["audioSegments", false], ["visualOverlaySegments", locks.overlay], ["stickerSegments", locks.sticker], ["musicSegments", locks.music]]) {
      next[key] = (project[key] || []).flatMap((clip) => {
        if (locked || key === "audioSegments" && fixedAudio.has(clip.id)) return [clip];
        const from = Number(clip.start) || 0;
        const end = from + Number(clip.duration);
        const parts = retainedRanges(from, end, cuts);
        const trimmed = parts.length !== 1 || Math.abs((parts[0]?.end - parts[0]?.start) - clip.duration) > EPS;
        if (trimmed && (clip.speedCurve?.enabled || clip.reverse || clip.reversed
          || key === "visualOverlaySegments" && !supportsBrowserTrim({ ...clip, type: "video", playbackRate: 1 })
          || key === "stickerSegments" && (clip.keyframes?.length
            || [clip.animation?.in, clip.animation?.out].some((phase) => phase?.id && phase.id !== "none")))) fail("pauseComplexOverlap");
        const items = parts.map((range, i) => {
          const duration = range.end - range.start;
          const item = trimmed ? slice(clip, range.start - from, duration) : { ...clip };
          return { ...item, id: newId(clip, i), start: plan.clock(range.start),
            ...(Number.isFinite(clip.end) ? { end: plan.clock(range.end) } : {}),
            ...(trimmed && (key === "audioSegments" || key === "musicSegments") ? {
              fadeIn: range.start === from ? Math.min(Number(clip.fadeIn) || 0, duration) : Math.min(0.005, duration / 2),
              fadeOut: range.end === end ? Math.min(Number(clip.fadeOut) || 0, duration) : Math.min(0.005, duration / 2),
            } : {}),
          };
        });
        if (key === "audioSegments") audioPieces.set(clip.id, items);
        return items;
      });
    }
    if (!locks.music) {
      // Legacy unsegmented music/source tracks cannot represent holes: refuse
      // to silently desynchronize them. Segmented music is handled above.
      if (runtime.musicBlob && !project.musicSegments?.length && cuts.some((cut) => cut.start < project.musicStart + project.musicDuration && cut.end > project.musicStart)) fail("pauseLegacyOverlap");
      next.musicStart = next.musicSegments.length ? Math.min(...next.musicSegments.map((clip) => clip.start)) : collapseTime(project.musicStart || 0, cuts);
      if (project.musicSegments?.length && !next.musicSegments.length) next.musicDuration = 0;
    }
    if (runtime.sourceAudioBlob && project.sourceAudioLinked === false && !locks.source) {
      if (cuts.some((cut) => cut.start < project.sourceAudioStart + project.sourceAudioDuration && cut.end > project.sourceAudioStart)) fail("pauseLegacyOverlap");
      next.sourceAudioStart = collapseTime(project.sourceAudioStart || 0, cuts);
    }
  }
  if (plan.timings.size) retimeCaptions(project, next, cuts, plan, audioPieces);
  if (rippleEditing && plan.fixedAudio.size) {
    const before = getAudioLaneStateKeys(project.audioSegments);
    // Freeze implicit lane assignments if free audio moving earlier would
    // otherwise repack a protected clip onto another lane.
    const packed = getAudioLaneStateKeys(next.audioSegments);
    next.audioSegments = next.audioSegments.map(item => {
      if (!plan.fixedAudio.has(item.id)) return item;
      const key = String(item.id);
      return packed.get(key) === before.get(key) ? item : { ...item, lane: Number(before.get(key).slice(6)) };
    });
    const after = getAudioLaneStateKeys(next.audioSegments);
    for (const id of plan.fixedAudio) if (before.get(String(id)) !== after.get(String(id))) fail("pauseLocked");
  }
  const diff = diffProjects(project, next);
  const changes = Object.entries(diff.tracks).flatMap(([track, change]) => [
    ...change.added.map(id => ({ track, id, action: "added" })),
    ...change.removed.map(id => ({ track, id, action: "removed" })),
    ...change.modified.map(item => ({ track, id: item.id, action: "modified", fields: item.fields })),
  ]);
  for (const field of ["musicStart", "sourceAudioStart", "musicDuration"]) {
    if (project[field] !== next[field]) diff.projectFields.push({ field, before: project[field] ?? null, after: next[field] ?? null });
  }
  return {
    beforeProject: project, diff, changes, visualsChanged: true, beforeDuration: inspectProject(project).duration,
    project: next, mediaOrigins: origins, hasChanges: true,
    fingerprint: browserProjectFingerprint(snapshot, rippleEditing, runtime.visualSegments, runtime),
    duration: next.visualSegments.reduce((sum, clip) => sum + clip.duration, 0),
    captionImpact: plan.impact, focusTime: plan.clock(cuts[0].start),
    rows: Array.from(groups.keys(), index => ({ changed: true, index, start: spans[index].start })),
  };
}

// A sentence is a deliberate cut in the main video. Never guess which picture
// to remove for overlapping lines, a separate voiceover or a cross-clip cue.
export function buildSentenceCutReview(snapshot, runtime, captionId, rippleEditing) {
  const project = materializeProjectCaptionTimings(snapshot);
  const cue = project.captionSegments.find(({ id }) => id === captionId);
  if (!cue) fail("cutStale");
  if (project.trackLocks?.caption) fail("pauseLocked");
  // Unlinking a generated voice preserves its clip and a reference for
  // relinking. Do not leave that spoken line behind after cutting the video.
  const detachedVoice = cue.detachedAudioSegmentId &&
    project.audioSegments?.some((audio) => audio.id === cue.detachedAudioSegmentId);
  if (cue.audioSegmentId || detachedVoice || (runtime.sourceAudioBlob && project.sourceAudioLinked === false)) fail("cutSeparateVoice");
  const index = getVisualSegmentTimeline(runtime.visualSegments).findIndex((span) =>
    cue.start >= span.start - EPS && cue.end <= span.end + EPS);
  const clip = runtime.visualSegments[index];
  if (clip?.type !== "video" || (cue.visualSegmentId && cue.visualSegmentId !== clip.id)) fail("cutSingleVideo");
  const offset = runtime.visualSegments.slice(0, index).reduce((sum, item) => sum + item.duration, 0);
  const cut = { start: Math.max(0, cue.start - offset), end: Math.min(clip.duration, cue.end - offset), enabled: true };
  // Timed transcripts can end a few milliseconds before the actual media.
  // Include an uneditable sliver in the displayed and auditioned cut, but
  // never consume part of a neighbouring caption or an entire video clip.
  if (cut.start < MIN_VISUAL_SEGMENT_SECONDS - EPS) cut.start = 0;
  if (clip.duration - cut.end < MIN_VISUAL_SEGMENT_SECONDS - EPS) cut.end = clip.duration;
  if (cut.start === 0 && cut.end === clip.duration) fail("cutWholeVideo");
  const range = { start: offset + cut.start, end: offset + cut.end };
  if (project.captionSegments.some((other) => other.id !== captionId && other.end > range.start + EPS && other.start < range.end - EPS)) fail("cutOverlap");
  const review = buildSilenceRemovalReview(snapshot, runtime, clip.id, [cut], rippleEditing, { syncCaptions: true });
  if (review.captionImpact.removed !== 1 || review.project.captionSegments.some(({ id }) => id === captionId)) fail("cutStale");
  return { ...review, cue, clip, cut, range };
}
