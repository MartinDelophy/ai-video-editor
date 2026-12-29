import { getSpeechMediaBlob } from "./mediaCompatibility.js";
import { getLinkedSourceAudioSegments } from "./sourceAudioSync.js";
import { getVisualSegmentTimeline, hasExplicitCaptionTiming } from "./timeline.js";

export const ALL_CAPTION_VISUALS = "caption-all-visuals";
export const MISSING_CAPTION_VISUALS = "caption-missing-visuals";

// An old project may have only the first clip transcribed. Keep every
// uncovered visual at its existing time. A visible, timed line is evidence
// of some coverage only, never a claim that every word was recognized.
export function missingCaptionVisuals(visuals, captions) {
  const byId = new Map(visuals.map(item => [item.clipId, item]));
  const intersects = (item, cue) => cue.start < item.timelineStart + item.duration - 1e-6 && cue.end > item.timelineStart + 1e-6;
  const explicit = new Set(), unbound = [];
  for (const cue of captions) {
    if (!hasExplicitCaptionTiming(cue) || !cue.text?.trim() || cue.hidden || cue.audioSegmentId
      || cue.detachedAudioSegmentId || (cue.speechSourceTrack && cue.speechSourceTrack !== "image")) continue;
    if (cue.visualSegmentId) {
      const target = byId.get(cue.visualSegmentId);
      if (target && intersects(target, cue)) explicit.add(target);
    } else unbound.push(cue);
  }
  unbound.sort((a, b) => a.start - b.start);
  let index = 0;
  return visuals.filter(item => {
    if (explicit.has(item)) return false;
    while (index < unbound.length && unbound[index].end <= item.timelineStart + 1e-6) index++;
    return index >= unbound.length || !intersects(item, unbound[index]);
  });
}

// Visual time includes images and gaps. Never collapse it by filtering first,
// and never substitute the full original asset for a trimmed timeline clip.
export function timelineSpeechMedia(project, assets = []) {
  const { visualSegments = [], audioSegments = [], sourceAudioBlob } = project;
  const sources = new Map(assets.filter(a => !a.preparing).map(a => [a.id, a]));
  const times = getVisualSegmentTimeline(visualSegments);
  const linked = sourceAudioBlob && project.sourceAudioLinked !== false
    ? getLinkedSourceAudioSegments(visualSegments, project.sourceAudioAssetId, project.sourceAudioDuration) : [];
  const pieces = new Map(linked.map(piece => [piece.id, piece]));
  const media = [];
  visualSegments.forEach((clip, index) => {
    if (clip.type !== "video") return;
    const blob = getSpeechMediaBlob(clip, sources.get(clip.assetId || clip.id));
    const piece = pieces.get(clip.id);
    // If the original audio is separate, follow its real trim and speed.
    const usePiece = Boolean(piece);
    media.push({
      ...clip, ...(usePiece ? piece : {}),
      blob: usePiece ? sourceAudioBlob : blob,
      timelineStart: usePiece ? piece.start : times[index].start,
      track: "image",
    });
  });
  for (const clip of audioSegments) media.push({
    ...clip, blob: getSpeechMediaBlob(clip, sources.get(clip.assetId || clip.id)),
    type: "audio", track: "audio", timelineStart: clip.start || 0,
  });
  if (sourceAudioBlob && !linked.length && (project.sourceAudioLinked === false || !media.some(item => item.type === "video"))) {
    media.push({ id: "source-audio", blob: sourceAudioBlob, type: "audio", track: "source",
      name: project.sourceAudioName, duration: project.sourceAudioDuration, timelineStart: project.sourceAudioStart || 0 });
  }
  const music = project.musicSegments?.length ? project.musicSegments
    : project.musicBlob && project.musicDuration ? [{ id: "music-audio", start: project.musicStart, duration: project.musicDuration }] : [];
  for (const clip of music) media.push({
    ...clip, name: clip.name || project.musicName, type: "audio", track: "music",
    timelineStart: clip.start || 0, blob: clip.blob || project.musicBlob,
  });
  for (const clip of project.visualOverlaySegments || []) if (clip.type === "video") media.push({
    ...clip, blob: getSpeechMediaBlob(clip, sources.get(clip.assetId)), track: "overlay", timelineStart: clip.start || 0,
  });
  return media;
}

export function buildCaptionTargets(timelineMedia = [], assets = [], captions = []) {
  const clips = timelineMedia.filter(item => ["video", "audio"].includes(item.type)).map(item => ({
    ...item, id: "caption-target-" + item.id, clipId: item.id,
    name: (item.name || "") + (Number.isFinite(item.timelineStart + item.duration) ? " (" + item.timelineStart.toFixed(2) + "–" + (item.timelineStart + item.duration).toFixed(2) + "s)" : ""),
  }));
  const originals = assets.filter(item => ["video", "audio"].includes(item.type) && !item.preparing && !item.mediaUnavailable && item.blob instanceof Blob)
    .map(item => item.compatibilityAudioBlob ? { ...item, blob: getSpeechMediaBlob(item) } : item);
  const visuals = clips.filter(item => item.type === "video" && item.track !== "overlay");
  return { clips, visuals, missing: missingCaptionVisuals(visuals, captions), media: [...clips, ...originals] };
}

export function captionTargetUnchanged(previous, current) {
  return Boolean(current && ["id", "clipId", "type", "track", "blob", "preparing", "sourceStart", "sourceDuration",
    "duration", "timelineStart", "playbackRate", "reversed", "reverse", "visualSegmentId"].every(key => previous[key] === current[key])
    && JSON.stringify(previous.speedCurve) === JSON.stringify(current.speedCurve));
}

export function sameCaptionTargets(previous, current) {
  return previous.length === current.length && previous.every((item, index) => captionTargetUnchanged(item, current[index]));
}

// @mentions refer to imported assets, not to the first clip using an asset.
// Filter the already-timed list so gaps occupied by other media remain intact.
// Keep this scope local to the chat review, never in the saved project.
export function referencedSpeechEditor(speech, references = []) {
  if (!references.length) return speech;
  const ids = new Set(references.map(item => item.assetId));
  const originals = speech.targets.media.filter(item => !item.clipId && ids.has(item.assetId || item.id));
  const blobs = new Set(originals.map(asset => asset.blob).filter(Boolean));
  const matches = item => ids.has(item.assetId || item.clipId) || (!item.assetId && blobs.has(item.blob));
  const clips = speech.targets.clips.filter(matches);
  const visuals = speech.targets.visuals.filter(matches);
  const clipIds = new Set(visuals.map(item => item.clipId));
  const { tool } = speech;
  const videos = tool.videos.filter(item => clipIds.has(item.id));
  const scope = clipIds.has(tool.scope) ? tool.scope : "";
  return {
    ...speech,
    referenceLabel: references.map(item => "@" + item.name).join(", "),
    targets: { clips, visuals, missing: (speech.targets.missing || []).filter(matches), media: [...clips, ...originals] },
    tool: {
      ...tool, scope, videos, selected: scope ? videos.filter(item => item.id === scope) : videos,
      run: (kind, targetId = scope) => tool.run(kind, targetId, clipIds),
    },
  };
}
