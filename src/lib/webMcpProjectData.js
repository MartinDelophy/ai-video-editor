import { VISUAL_SETTINGS_SCHEMA, CAPTION_SETTINGS_SCHEMA, AUDIO_PROCESSING_SCHEMA } from "./webMcpOperationSchema.js";
import { validateAnimationScene } from "./animationScene.js";
import { VISUAL_PROPERTY_KEYS } from "./visualEffects.js";
import { normalizeCinematicDepth } from "./depthOfField.js";
import { CAPTION_STYLE_PROPERTY_SCHEMA } from "./webMcpOperationSchema.js";

const COLLECTIONS = {
  visuals: "visualSegments", overlays: "visualOverlaySegments", audio: "audioSegments",
  captions: "captionSegments", stickers: "stickerSegments", music: "musicSegments", effects: "effectClips",
};
const FIELDS = [
  "effect", "intensity", "color", "width", "height", "id", "type", "name", "text", "start", "end", "duration", "sourceStart", "sourceDuration",
  "visualSegmentId", "spatialEffect", "spatialAmount", "processingRevision", "playbackRate", "volume", "fadeIn", "fadeOut", "muted", "layer", "lane", "hidden", "audioSegmentId",
  "sourceAudioDisabled", "sourceAudioUnmapped", "sourceAudioVolume", "audioSeparated",
  "detachedAudioSegmentId", "x", "y", "scale", "rotation", "opacity", "fontId",
];
const GLOBAL_FIELDS = ["script", "ratioId", "fitMode", "musicName", "musicDuration", "musicStart", "musicVolume", "sourceAudioStart", "sourceAudioVolume", "captionsEnabled", "trackVisibility", "trackLocks", "captionStyle", "captionSize", "captionStylePresetId", "captionPlacement", "captionPosition"];
const scalar = (value) => ["string", "boolean", "number"].includes(typeof value) || value === null;
const pick = (value, fields) => Object.fromEntries(fields.filter((key) => Object.hasOwn(value || {}, key) && scalar(value[key])).map((key) => [key, value[key]]));

const valueFields = keys => ({ type: "object", properties: Object.fromEntries(keys.map(key => [key, {}])) });
const structuredFields = {
  mask: valueFields(["type", "centerX", "centerY", "width", "height", "taper", "feather", "inverted", "cornerRadius", "size"]),
  splitScreenRect: valueFields(["x", "y", "width", "height"]),
  styleOverrides: { type: "object", properties: { ...CAPTION_STYLE_PROPERTY_SCHEMA, ...CAPTION_SETTINGS_SCHEMA.properties } }, audioProcessing: AUDIO_PROCESSING_SCHEMA, placement: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } } }, ...VISUAL_SETTINGS_SCHEMA.properties, transition: { type: "object", properties: { id: { type: "string" }, duration: { type: "number" } } } };
function pickStructured(value, schema) {
  if (schema.type !== "object") return scalar(value) ? value : null;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return Object.fromEntries(Object.entries(schema.properties).filter(([key]) => Object.hasOwn(value, key)).map(([key, child]) => [key, pickStructured(value[key], child)]));
}
const numericKeyframes = frames => frames.map(frame => Object.fromEntries(["time", ...VISUAL_PROPERTY_KEYS].filter(key => Number.isFinite(frame?.[key])).map(key => [key, frame[key]])));

const depthProperties = (value) => {
  const { enabled, output, quality, relight } = normalizeCinematicDepth(value);
  return { enabled, output, quality, relight };
};

export function browserVisualSettings(clip) {
  return { ...(Array.isArray(clip?.keyframes) ? { keyframes: numericKeyframes(clip.keyframes) } : {}), ...(clip?.cinematicDepth ? { cinematicDepth: depthProperties(clip.cinematicDepth) } : {}), ...Object.fromEntries(Object.entries(structuredFields).filter(([key]) => clip?.[key]).map(([key, schema]) => [key, pickStructured(clip[key], schema)])) };
}

export function browserReviewEntities(project) {
  return Object.fromEntries(Object.entries(COLLECTIONS).map(([track, key]) => [track, (project[key] || []).map((clip) => ({
    ...pick(clip, FIELDS), ...browserVisualSettings(clip),
  }))]));
}

export function browserAssetSummary(asset) {
  const hasMedia = asset?.blob instanceof Blob && asset.blob.size > 0;
  const validType = ["image", "video", "audio"].includes(asset?.type);
  const preparing = !asset?.mediaUnavailable && (asset?.preparing || (hasMedia && asset.type !== "image" && !(Number(asset.duration) > 0)));
  const ready = hasMedia && validType && !asset.mediaUnavailable && !preparing;
  let animationScene;
  if (asset.generation?.providerId === "remotion") {
    try { animationScene = validateAnimationScene(asset.generation.scene); } catch { /* Old/untrusted metadata cannot become an executable scene. */ }
  }
  return {
    assetId: String(asset.assetId || asset.id || ""), type: asset.type,
    name: String(asset.name || ""), duration: Math.max(0, Number(asset.duration) || (asset.type === "image" ? 4 : 0)),
    width: Math.max(0, Number(asset.width) || 0), height: Math.max(0, Number(asset.height) || 0),
    kind: asset.kind || "", bytes: hasMedia ? asset.blob.size : 0,
    ...(animationScene ? { animationScene } : {}),
    status: preparing ? "preparing" : ready ? "ready" : "unavailable",
    insertableTracks: !ready ? [] : asset.type !== "audio" ? ["visuals", "overlays"] : asset.kind === "music" ? ["music"] : ["audio", "music"],
  };
}

// A semantic diff may contain internal media metadata. Browser results only
// expose the fields the public edit contract can change or help review.
export function browserReviewDiff(diff) {
  const result = { ...diff };
  result.tracks = Object.fromEntries(Object.entries(diff.tracks || {}).map(([track, changes]) => [track, {
    ...changes,
    modified: (changes.modified || []).map((item) => {
      const fields = (item.fields || []).filter(field => ["cinematicDepth", "keyframes"].includes(field) || FIELDS.includes(field) || Object.hasOwn(structuredFields, field));
      const values = source => {
        const properties = { ...pick(source, FIELDS), ...browserVisualSettings(source) };
        return Object.fromEntries(fields.map(field => [field, properties[field] ?? null]));
      };
      return { id: item.id, fields, before: values(item.before), after: values(item.after) };
    }),
  }]));
  if (Array.isArray(diff.projectFields)) result.projectFields = diff.projectFields.filter((entry) => GLOBAL_FIELDS.includes(entry.field));
  return result;
}
