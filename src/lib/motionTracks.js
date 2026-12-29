// Coordinates are relative to the untransformed source. Source seconds survive
// trims, splits and speed changes. No masking or DOM state belongs in a track.
const EPSILON = 0.00001;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function normalizeRegion(region) {
  if (!region || ![region.x, region.y, region.width, region.height].every(Number.isFinite))
    return null;
  const x = clamp(region.x, 0, 1);
  const y = clamp(region.y, 0, 1);
  const width = clamp(region.x + region.width, 0, 1) - x;
  const height = clamp(region.y + region.height, 0, 1) - y;
  if (width < 0.0001 || height < 0.0001) return null;
  return { x, y, width, height };
}

export function expandRegion(region, padding) {
  const dx = region.width * padding,
    dy = region.height * padding;
  return normalizeRegion({
    x: region.x - dx,
    y: region.y - dy,
    width: region.width + 2 * dx,
    height: region.height + 2 * dy,
  });
}

export function motionSample(time, box, confidence = 1, manual = false) {
  const region = normalizeRegion(box);
  if (!region || !Number.isFinite(time)) throw new Error("INVALID_MOTION_SAMPLE");
  const round = (value) => Math.round(value * 1000000) / 1000000;
  return {
    time: round(time),
    x: round(region.x),
    y: round(region.y),
    width: round(region.width),
    height: round(region.height),
    confidence: Math.round(clamp(confidence, 0, 1) * 100) / 100,
    ...(manual ? { manual: true } : {}),
  };
}

function validSample(sample) {
  return (
    sample &&
    Number.isFinite(sample.time) &&
    Number.isFinite(sample.confidence) &&
    sample.confidence > 0 &&
    normalizeRegion(sample)
  );
}

// A missing observation is a gap. Consumers decide whether to hide a sticker,
// ask for review, or cover the frame. Never clamp to a stale last-known box.
export function motionAtTime(track, time) {
  const samples = track?.samples;
  if (!Array.isArray(samples) || !samples.length || !Number.isFinite(time)) return null;
  const first = samples[0],
    last = samples.at(-1);
  if (track.fixed) return validSample(first) ? first : null;
  if (time < first?.time - EPSILON || time > last?.time + EPSILON) return null;
  let low = 0,
    high = samples.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (samples[mid]?.time < time - EPSILON) low = mid + 1;
    else high = mid;
  }
  const right = samples[low];
  if (!validSample(right)) return null;
  if (Math.abs(right.time - time) <= EPSILON) return right;
  const left = samples[low - 1];
  if (!validSample(left) || right.time <= left.time || right.time - left.time > 0.25) return null;
  const t = (time - left.time) / (right.time - left.time);
  const lerp = (key) => left[key] + (right[key] - left[key]) * t;
  return {
    time,
    x: lerp("x"),
    y: lerp("y"),
    width: lerp("width"),
    height: lerp("height"),
    confidence: Math.min(left.confidence, right.confidence),
  };
}

export function firstMotionGap(track, start, end) {
  if (!motionAtTime(track, start)) return start;
  if (track.fixed) return null;
  let previous = start;
  for (const sample of track.samples) {
    if (sample?.time <= start) continue;
    if (sample?.time > end) break;
    if (!validSample(sample) || sample.time - previous > 0.25) {
      return Math.min(end, previous + Math.min(1 / 24, ((sample?.time || end) - previous) / 2));
    }
    previous = sample.time;
  }
  return motionAtTime(track, end) ? null : Math.min(end, previous + 1 / 24);
}

// A correction after an occlusion may hit the same gap from the other
// direction. Retain observations beyond that gap instead of erasing a
// previously verified run back to the preceding manual anchor.
export function motionGapTail(track, failedAt, limit) {
  const tail = [{ time: failedAt, confidence: 0 }];
  if (!track || track.fixed || Math.abs(limit - failedAt) <= EPSILON) return tail;
  const dir = Math.sign(limit - failedAt);
  return tail.concat(
    track.samples.filter(
      (sample) =>
        (sample.time - failedAt) * dir > EPSILON && (limit - sample.time) * dir >= -EPSILON,
    ),
  );
}

// Re-run only between the nearest hand-set anchors. This also works when
// correcting a trimmed subclip of a source with an existing track.
export function trackingPlan(track, time, start, end, hz = 15) {
  const samples = track?.fixed ? [] : track?.samples || [];
  const anchors = samples.filter((s) => s.manual && s.time >= start && s.time <= end);
  const before = anchors.filter((s) => s.time < time - EPSILON).at(-1);
  const after = anchors.find((s) => s.time > time + EPSILON);
  const left = before?.time ?? start;
  const right = after?.time ?? end;
  const keep = samples.filter(
    (s) => s.time < left - EPSILON || s.time > right + EPSILON || s === before || s === after,
  );
  function steps(to, open) {
    const n = Math.ceil(Math.abs(to - time) * hz);
    if (Math.abs(to - time) < EPSILON) return [];
    return Array.from({ length: n - (open ? 1 : 0) }, (_, i) => time + ((to - time) * (i + 1)) / n);
  }
  return { keep, backward: steps(left, Boolean(before)), forward: steps(right, Boolean(after)) };
}
