import { MIN_VISUAL_SEGMENT_SECONDS } from "../config/editor.js";
import { avatarAudioKey } from "./avatarAudio.js";
import { replaceVisualClipMedia } from "./visualReplacement.js";

// Background filmstrip extraction updates these fields while a job runs.
// Allow only these metadata changes. Edits, moves and media changes win.
const filmstripKeys = new Set(["trackFrames", "trackFrameDuration", "trackFrameSampling"]);
function unchangedTimeline(before, after) {
  if (before === after) return true;
  if (before.length !== after.length) return false;
  return before.every((a, i) => {
    const b = after[i];
    if (a === b) return true;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      if (!filmstripKeys.has(key) && !Object.is(a[key], b[key])) return false;
    }
    return true;
  });
}

export function applyAvatar(initial, current, asset) {
  const index = initial.previewVisualSegmentIndex;
  const start = initial.selectedAudioSegment?.start ?? 0;
  const segment = current.previewVisualSegment;
  if (
    initial.trackLocks.image ||
    current.trackLocks.image ||
    !(asset.duration > MIN_VISUAL_SEGMENT_SECONDS) ||
    current.previewVisualSrc !== initial.previewVisualSrc ||
    segment?.id !== initial.previewVisualSegment?.id ||
    current.previewVisualSegmentIndex !== index ||
    current.audioBlob !== initial.audioBlob ||
    current.selectedAudioSegment?.id !== initial.selectedAudioSegment?.id ||
    (current.selectedAudioSegment?.start ?? 0) !== start ||
    Math.abs((current.previewVisualRange?.start ?? 0) - start) > 0.025 ||
    avatarAudioKey(current.selectedAudioSegment) !== avatarAudioKey(initial.selectedAudioSegment) ||
    !unchangedTimeline(initial.visualSegments, current.visualSegments)
  )
    return false;
  if (segment) {
    // Never ripple neighboring clips on a duration mismatch. Preserve existing
    // transforms, clip IDs and associations even on a single-portrait track.
    if (
      index !== current.visualSegments.length - 1 &&
      Math.abs(segment.duration - asset.duration) > 0.025
    )
      return false;
    const next = current.visualSegments.slice();
    next[index] = replaceVisualClipMedia(
      { ...segment, duration: asset.duration },
      asset,
      { sourceStart: 0, sourceDuration: asset.duration, playbackRate: 1 },
      {},
    );
    current.commitVisualSegments(next, current.t("avatarTrackReplaced"), index);
  } else if (!current.visualSegments.length) {
    current.replaceVisualTimeline(asset, asset.duration);
  } else return false;
  current.setCurrentTime(start);
  return true;
}
