import { firstMotionGap, motionAtTime, motionSample } from "./motionTracks.js";
import { sampleSourceTimes } from "./poseSubjects.js";
import { getVisualSourceTime, normalizeVisualPlaybackRate } from "./visualEffects.js";

// Camera keyframes live on the source clock, so they travel with a trim,
// split or speed-curve edit. The inspector navigates on the timeline clock.
export function framingLocalTime(segment, sourceTime) {
  let low = 0,
    high = Number(segment?.duration) || 0;
  if (!segment?.speedCurve?.enabled) {
    return Math.max(
      0,
      Math.min(
        high,
        (sourceTime - getVisualSourceTime(segment, 0)) /
          normalizeVisualPlaybackRate(segment?.playbackRate),
      ),
    );
  }
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (getVisualSourceTime(segment, mid) < sourceTime) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

const highlight =
  /重点|关键|注意|记住|重點|關鍵|要点|重要|핵심|중요|important|attention|key point|remember|clave|fíjate|wichtig|atenção|สำคัญ|quan trọng|важно|attenzione|penting|[!！]|\d+[%％]/iu;
export function emphasisCues(segment, start, markers = [], captions = [], timeline = []) {
  if (!segment) return [];
  const local = [
    ...markers.map((m) => m.time),
    ...timeline.flatMap((cue, index) =>
      highlight.test(captions[index]?.text || "") ? [cue.start] : [],
    ),
  ]
    .map((t) => t - start)
    .filter((t) => t >= 0 && t < segment.duration)
    .sort((a, b) => a - b);
  const cues = [];
  for (const t of local) {
    if (!cues.length || t - cues.at(-1) >= 1.5) cues.push(t);
  }
  return cues.map((t) => getVisualSourceTime(segment, t));
}

// Track sharing is by snapshot. Adjusting a camera path must never change
// what is hidden by an existing privacy mask (or vice versa).
export function cameraTrackFromMotion(segment, track) {
  if (!track?.samples?.length) return null;
  const start = getVisualSourceTime(segment, 0);
  const end = getVisualSourceTime(segment, segment.duration);
  const times = track.fixed
    ? sampleSourceTimes(start, end)
    : [start, ...track.samples.map((s) => s.time).filter((t) => t > start && t < end), end];
  const samples = [];
  for (const time of times) {
    const previous = samples.at(-1);
    if (previous && !track.fixed && time - previous.time > 0.25) {
      samples.push({
        time: (time + previous.time) / 2,
        subject: null,
        state: "lost",
        source: "region",
      });
    }
    const region = motionAtTime(track, time);
    let subject = null;
    if (region) {
      const { x, y, width, height, confidence } = region;
      const box = { xMin: x, yMin: y, xMax: x + width, yMax: y + height };
      subject = {
        box,
        label: track.detector === "face" ? "person" : "object",
        score: confidence,
        ...(track.detector === "face" ? { face: box } : {}),
      };
    }
    samples.push({ time, subject, source: "region", state: subject ? "tracked" : "lost" });
  }
  if (!samples.some((s) => s.subject)) return null;
  return {
    samples,
    sourceSize: { width: segment.width, height: segment.height },
    modelRevision: "motion-region",
    regionTrackId: track.id,
    runtimeBackend: "track",
  };
}

export function framingRegionTrack(segment) {
  const samples = segment?.smartFrame?.analysisTrack?.samples;
  if (segment?.type !== "video" || !samples?.length || samples[0]?.source !== "pose") return null;
  const start = getVisualSourceTime(segment, 0),
    end = getVisualSourceTime(segment, segment.duration);
  const regions = [];
  for (const sample of samples) {
    if (sample.cut && sample.time > start && sample.time < end) return null;
    const box = sample.subject?.box;
    if (!box) {
      regions.push({ time: sample.time, confidence: 0 });
      continue;
    }
    const { xMin, yMin, xMax, yMax } = box;
    regions.push(
      motionSample(
        sample.time,
        { x: xMin, y: yMin, width: xMax - xMin, height: yMax - yMin },
        sample.subject.score,
      ),
    );
  }
  const track = { samples: regions };
  if (firstMotionGap(track, start, end) !== null) return null;
  // Exclude gaps outside a trimmed selection and pin its two endpoints.
  const edge = (time) => motionSample(time, motionAtTime(track, time));
  return {
    samples: [edge(start), ...regions.filter((s) => s.time > start && s.time < end), edge(end)],
  };
}
