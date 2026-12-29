import { framingFace, largestCrop, planCamera } from "./cameraPath.js";
import { normalizeVisualPlaybackRate } from "./visualEffects.js";
import { sampleSourceTimes } from "./poseSubjects.js";

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number(value) || 0));

export const SMART_FRAME_VERSION = 3;
const select = (value, allowed) => (allowed.includes(value) ? value : allowed[0]);
function normalizeSettings(value = {}) {
  return {
    mode: select(value.mode, ["reframe", "camera", "protect"]),
    action: select(value.action, ["follow", "push", "pull", "pan", "emphasis"]),
    motion: select(value.motion, ["smooth", "locked", "responsive"]),
    preset: select(value.preset, ["", "speech", "dance", "interview", "sport"]),
    strength: clamp(value.strength ?? 0.4),
    padding: clamp(value.padding ?? 0.16, 0.04, 0.4),
    maxZoom: clamp(Number(value.maxZoom) || 1.45, 1, 2),
    ...(value.fullFrame ? { fullFrame: true } : {}),
  };
}

function normalizeBox(box) {
  if (!box) return null;
  const xMin = clamp(box.xMin ?? box.xmin);
  const yMin = clamp(box.yMin ?? box.ymin);
  const xMax = clamp(box.xMax ?? box.xmax);
  const yMax = clamp(box.yMax ?? box.ymax);
  if (xMax - xMin < 0.01 || yMax - yMin < 0.01) return null;
  return { xMin, yMin, xMax, yMax };
}

function normalizeSubject(subject) {
  const box = normalizeBox(subject?.box ?? subject);
  if (!box) return null;
  return {
    box,
    face: normalizeBox(subject?.face?.box ?? subject?.face),
    label: String(subject?.label || "object").toLowerCase(),
    score: clamp(subject?.score ?? 0),
    ...(subject?.pose
      ? {
          pose: true,
          edge: !!subject.edge,
          centerX: clamp(subject.centerX ?? (box.xMin + box.xMax) / 2),
        }
      : {}),
  };
}

function normalizeSamples(samples) {
  return (Array.isArray(samples) ? samples : [])
    .filter(
      (sample) =>
        (typeof sample?.time === "number" ||
          (typeof sample?.time === "string" && sample.time.trim())) &&
        Number.isFinite(Number(sample.time)),
    )
    .map((sample) => ({
      time: Math.max(0, Number(sample.time)),
      subject: normalizeSubject(sample.subject),
      confidence: clamp(sample.subject?.score ?? sample.confidence ?? 0),
      state: sample.state || (sample.subject ? "tracked" : "lost"),
      source: sample.source || "detector",
      ...(sample.cut ? { cut: true } : {}),
    }))
    .sort((a, b) => a.time - b.time);
}

function normalizeCrop(crop, adaptive = false) {
  if (!crop) return null;
  const max = adaptive ? 32 : 1;
  const width = clamp(crop.width, 0.001, max),
    height = clamp(crop.height, 0.001, max);
  return {
    x: width > 1 ? (1 - width) / 2 : clamp(crop.x, 0, 1 - width),
    y: height > 1 ? (1 - height) / 2 : clamp(crop.y, 0, 1 - height),
    width,
    height,
  };
}

export function solveSmartFrameCrop(sourceSize, targetSize, subject, options = {}) {
  const base = largestCrop(sourceSize, targetSize);
  return planCamera(
    [{ time: 0, subject: normalizeSubject(subject) }],
    base,
    normalizeSettings(options),
  )[0].crop;
}

function frameDistance(frame, start, end) {
  const span = Math.max(0.0001, end.time - start.time);
  const mix = clamp((frame.time - start.time) / span);
  return ["x", "y", "width", "height"].reduce((maximum, key) => {
    const expected = start.crop[key] + (end.crop[key] - start.crop[key]) * mix;
    return Math.max(maximum, Math.abs(frame.crop[key] - expected));
  }, 0);
}

function compressFrames(frames, tolerance) {
  if (frames.length <= 2) return frames;
  const keep = new Set([0, frames.length - 1]);
  const visit = (startIndex, endIndex) => {
    let maximum = 0;
    let maximumIndex = -1;
    for (let index = startIndex + 1; index < endIndex; index += 1) {
      const distance = frameDistance(frames[index], frames[startIndex], frames[endIndex]);
      if (distance > maximum) {
        maximum = distance;
        maximumIndex = index;
      }
    }
    if (maximumIndex < 0 || maximum <= tolerance) return;
    keep.add(maximumIndex);
    visit(startIndex, maximumIndex);
    visit(maximumIndex, endIndex);
  };
  let first = 0;
  for (let i = 1; i < frames.length; i++) {
    if (!frames[i].cut) continue;
    keep.add(i - 1);
    keep.add(i);
    visit(first, i - 1);
    first = i;
  }
  visit(first, frames.length - 1);
  return [...keep].sort((left, right) => left - right).map((index) => frames[index]);
}

// Recalculating a movement after a split should span the new clip rather
// than the entire original asset. Retain the complete analysis for later trims.
function shotSamples(samples, segment, config) {
  if (!segment?.duration) return samples;
  if (segment.type === "image") {
    return config.mode === "camera"
      ? sampleSourceTimes(0, segment.duration).map((time) => ({ ...samples[0], time }))
      : samples;
  }
  const start = Math.max(0, Number(segment.sourceStart) || 0);
  const end =
    start +
    (Number(segment.sourceDuration) ||
      segment.duration * normalizeVisualPlaybackRate(segment.playbackRate));
  if (samples[0].time === start && samples.at(-1).time === end) return samples;
  const edge = (time) => {
    const nearest = samples.reduce((a, b) =>
      Math.abs(a.time - time) <= Math.abs(b.time - time) ? a : b,
    );
    if (Math.abs(nearest.time - time) > 0.25)
      return { time, subject: null, state: "lost", confidence: 0 };
    return { ...nearest, time, cut: nearest.cut && nearest.time === time };
  };
  return [
    edge(start),
    ...samples.filter((sample) => sample.time > start && sample.time < end),
    edge(end),
  ];
}

export function buildSmartFrameRecord({
  samples,
  sourceSize,
  targetSize,
  targetRatio,
  segment,
  settings = {},
  cues = [],
  modelRevision = "",
  regionTrackId = "",
  runtimeBackend = "unknown",
  analysisMs = 0,
}) {
  const config = normalizeSettings(settings);
  const rawSamples = normalizeSamples(samples);
  if (!rawSamples.length) throw new Error("NO_FRAMING_SAMPLES");
  const base = largestCrop(sourceSize, targetSize);
  const pathSamples = shotSamples(rawSamples, segment, config);
  const prepared = planCamera(pathSamples, base, config, cues);
  const compressed = compressFrames(prepared, Math.min(base.width, base.height) * 0.003);
  return normalizeSmartFrame({
    version: SMART_FRAME_VERSION,
    enabled: true,
    targetRatio,
    presentation: "adaptive",
    settings: config,
    sourceSize,
    sourceSignature: {
      assetId: segment?.assetId || segment?.id || "",
      sourceStart: Math.max(0, Number(segment?.sourceStart) || 0),
      sourceDuration: Math.max(
        0,
        Number(segment?.sourceDuration) || Number(segment?.duration) || 0,
      ),
      playbackRate: normalizeVisualPlaybackRate(segment?.playbackRate),
      modelRevision,
    },
    analysisTrack: {
      samples: rawSamples,
      ...(regionTrackId ? { regionTrackId } : {}),
      sourceSize,
      modelRevision,
      runtimeBackend,
      analysisMs: Math.max(0, Number(analysisMs) || 0),
    },
    stats: {
      sampleCount: rawSamples.length,
      poseCount: rawSamples.filter((s) => s.subject?.pose).length,
      cueCount: cues.length,
      anchorCount: rawSamples.filter((sample) => sample.source === "detector").length,
      flowCount: rawSamples.filter((sample) => sample.source === "flow").length,
      lostCount: rawSamples.filter((sample) => sample.state === "lost").length,
      runtimeBackend:
        runtimeBackend === "webgpu" ? "webgpu" : runtimeBackend === "wasm" ? "wasm" : "unknown",
      analysisMs: Math.max(0, Number(analysisMs) || 0),
    },
    cropKeyframes: compressed.map((frame) => ({
      time: frame.time,
      ...frame.crop,
      confidence: frame.confidence,
      state: frame.state,
      ...(frame.cut ? { cut: true } : {}),
    })),
  });
}

// Explicit full-frame mode uses the same contain/blur path in preview and
// export. It needs no detector samples and can retain a prior tracking pass.
export function buildFullFrameRecord(segment, targetRatio, settings, analysisTrack = null) {
  return normalizeSmartFrame({
    enabled: true,
    version: SMART_FRAME_VERSION,
    targetRatio,
    presentation: "safe-contain",
    settings: { ...settings, fullFrame: true },
    sourceSize: { width: segment.width, height: segment.height },
    sourceSignature: {
      assetId: segment.assetId || segment.id,
      sourceStart: segment.sourceStart || 0,
      sourceDuration: segment.sourceDuration || segment.duration,
      playbackRate: normalizeVisualPlaybackRate(segment.playbackRate),
    },
    analysisTrack,
    cropKeyframes: [{ time: 0, x: 0, y: 0, width: 1, height: 1, state: "fixed" }],
  });
}

export function normalizeSmartFrame(value) {
  if (
    !value ||
    value.enabled === false ||
    !Array.isArray(value.cropKeyframes) ||
    !value.cropKeyframes.length
  )
    return null;
  const storedVersion = Math.max(1, Number(value.version) || 1);
  const adaptive = storedVersion >= 3 && value.presentation === "adaptive";
  const cropKeyframes = value.cropKeyframes
    .filter(Boolean)
    .map((frame) => ({
      time: Math.max(0, Number(frame.time) || 0),
      ...normalizeCrop(frame, adaptive),
      confidence: clamp(frame.confidence ?? 0),
      state: frame.state || "tracked",
      ...(frame.cut ? { cut: true } : {}),
      ...(frame.manual ? { manual: true } : {}),
    }))
    .sort((a, b) => a.time - b.time);
  if (!cropKeyframes.length) return null;
  const analysisSamples = normalizeSamples(value.analysisTrack?.samples);
  const contain = storedVersion >= 2 && value.presentation === "safe-contain";
  return {
    version: SMART_FRAME_VERSION,
    enabled: true,
    targetRatio: String(value.targetRatio || "16:9"),
    presentation: adaptive ? "adaptive" : contain ? "safe-contain" : "crop",
    settings: normalizeSettings({
      ...value.settings,
      fullFrame: contain && value.settings?.fullFrame === true,
    }),
    sourceSize: {
      width: Math.max(1, Number(value.sourceSize?.width) || 1),
      height: Math.max(1, Number(value.sourceSize?.height) || 1),
    },
    sourceSignature: value.sourceSignature || {},
    stats: value.stats || {},
    analysisTrack: analysisSamples.length
      ? {
          samples: analysisSamples,
          ...(value.analysisTrack?.regionTrackId
            ? { regionTrackId: String(value.analysisTrack.regionTrackId) }
            : {}),
          sourceSize: {
            width: Math.max(
              1,
              Number(value.analysisTrack?.sourceSize?.width) ||
                Number(value.sourceSize?.width) ||
                1,
            ),
            height: Math.max(
              1,
              Number(value.analysisTrack?.sourceSize?.height) ||
                Number(value.sourceSize?.height) ||
                1,
            ),
          },
          modelRevision: String(
            value.analysisTrack?.modelRevision || value.sourceSignature?.modelRevision || "",
          ),
          runtimeBackend: String(
            value.analysisTrack?.runtimeBackend || value.stats?.runtimeBackend || "unknown",
          ),
          analysisMs: Math.max(
            0,
            Number(value.analysisTrack?.analysisMs) || Number(value.stats?.analysisMs) || 0,
          ),
        }
      : null,
    cropKeyframes,
  };
}

// Runtime clips are immutable. Index each path once instead of re-sorting
// hundreds of pose samples on every video tick and again during export.
const frameIndex = new WeakMap();
export function resolveSmartFrameCropAtTime(value, requestedTime = 0) {
  if (!value?.cropKeyframes?.length || value.enabled === false) return null;
  let record = frameIndex.get(value);
  if (!record) {
    record = normalizeSmartFrame({ ...value, analysisTrack: null });
    if (!record) return null;
    frameIndex.set(value, record);
  }
  const time = Math.max(0, Number(requestedTime) || 0);
  const frames = record.cropKeyframes;
  let low = 0,
    high = frames.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (frames[mid].time < time) low = mid + 1;
    else high = mid;
  }
  const next = frames[low];
  const previous = frames[Math.max(0, low - 1)];
  const mix =
    next.cut && time < next.time
      ? 0
      : clamp((time - previous.time) / Math.max(0.000001, next.time - previous.time));
  const lerp = (key) => previous[key] + (next[key] - previous[key]) * mix;
  const { presentation } = record;
  return {
    ...normalizeCrop(
      { x: lerp("x"), y: lerp("y"), width: lerp("width"), height: lerp("height") },
      presentation === "adaptive",
    ),
    presentation,
  };
}

export function smartFrameCropToPixels(crop, sourceSize, output = null) {
  let normalized = normalizeCrop(crop, crop?.presentation === "adaptive");
  if (!normalized) return null;
  const width = Math.max(1, Number(sourceSize?.width) || 1);
  const height = Math.max(1, Number(sourceSize?.height) || 1);
  if (output?.width && output?.height && crop.presentation !== "safe-contain") {
    // A later project ratio change must not stretch already framed clips.
    const aspect = (output.width / output.height) * (height / width);
    if (Math.abs(normalized.width / normalized.height / aspect - 1) > 0.01) {
      const w = Math.max(normalized.width, normalized.height * aspect);
      const h = w / aspect;
      normalized = normalizeCrop(
        {
          x: normalized.x + (normalized.width - w) / 2,
          y: normalized.y + (normalized.height - h) / 2,
          width: w,
          height: h,
        },
        true,
      );
    }
  }
  const { x, y, width: w, height: h } = normalized;
  const xMin = Math.max(0, x),
    yMin = Math.max(0, y),
    xMax = Math.min(1, x + w),
    yMax = Math.min(1, y + h);
  const expanded = w > 1.000001 || h > 1.000001;
  return {
    x: xMin * width,
    y: yMin * height,
    width: (xMax - xMin) * width,
    height: (yMax - yMin) * height,
    normalized: { xMin, yMin, xMax, yMax, width: xMax - xMin, height: yMax - yMin },
    ...(expanded
      ? {
          viewport: {
            x: (xMin - x) / w,
            y: (yMin - y) / h,
            width: (xMax - xMin) / w,
            height: (yMax - yMin) / h,
          },
        }
      : {}),
    presentation:
      crop.presentation === "safe-contain" ? "safe-contain" : expanded ? "adaptive" : "crop",
  };
}

export function editCameraKeyframe(record, time, base, patch) {
  const current = resolveSmartFrameCropAtTime(record, time);
  if (!current || current.presentation === "safe-contain") return record;
  const match = record.cropKeyframes.find((f) => Math.abs(f.time - time) < 0.001);
  const others = record.cropKeyframes.filter((f) => f !== match);
  if (patch === null)
    return !match || match.cut || !others.length ? record : { ...record, cropKeyframes: others };
  const zoom = clamp(
    patch.zoom ?? base.width / current.width,
    Math.min(base.width, base.height),
    2.5,
  );
  const width = base.width / zoom,
    height = base.height / zoom;
  const x = (patch.centerX ?? current.x + current.width / 2) - width / 2;
  const y = (patch.centerY ?? current.y + current.height / 2) - height / 2;
  const frame = {
    ...match,
    time: match?.time ?? time,
    manual: true,
    ...normalizeCrop({ x, y, width, height }, true),
  };
  return {
    ...record,
    presentation: "adaptive",
    cropKeyframes: [...others, frame].sort((a, b) => a.time - b.time),
  };
}

export function cameraReviews(record, start, end) {
  const warnings = [];
  if (!record?.analysisTrack || record.presentation === "safe-contain") return warnings;
  const samples = record.analysisTrack.samples;
  // A still only has one detection. A pan or manual zoom can introduce
  // clipping later, so check the camera keys against the same subject.
  const checks =
    samples.length === 1
      ? record.cropKeyframes.map((k) => ({ ...samples[0], time: k.time }))
      : samples;
  if (samples.length > 1 && start < samples[0].time - 0.001)
    warnings.push({ time: start, end: Math.min(end, samples[0].time), reason: "missing" });
  let previous = null;
  for (const sample of checks) {
    const { time, subject } = sample;
    if (time < start || time > end) continue;
    const crop = resolveSmartFrameCropAtTime(record, time);
    const box =
      record.settings.mode === "protect" || subject?.label !== "person"
        ? subject?.box
        : (framingFace(subject) ?? subject.box);
    let reason = null;
    if (!box) reason = "missing";
    else {
      const clearance = Math.min(
        (box.xMin - crop.x) / crop.width,
        (crop.x + crop.width - box.xMax) / crop.width,
        (box.yMin - crop.y) / crop.height,
        (crop.y + crop.height - box.yMax) / crop.height,
      );
      if (clearance < -0.002) reason = "clipped";
      else if (subject.edge && record.settings.mode === "protect") reason = "edge";
      else if (clearance < 0.03) reason = "near";
      else if (samples.length > 1 && previous !== null && time - previous > 0.26) reason = "sparse";
    }
    const last = warnings.at(-1);
    if (reason) {
      if (last?.reason === reason && previous === last.end && !sample.cut) last.end = time;
      else warnings.push({ time, end: time, reason });
    }
    previous = time;
  }
  if (samples.length > 1 && end > samples.at(-1).time + 0.001)
    warnings.push({ time: Math.max(start, samples.at(-1).time), end, reason: "missing" });
  return warnings;
}
