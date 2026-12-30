// Static, low-cardinality vocabulary. Never derive event or parameter names
// from UI text, user-provided projects, provider responses or DOM attributes.
const providers = new Set([
  "atlascloud", "comfyui", "haryai", "imagineart", "litellm", "loopling",
  "magichour", "martllm", "puter", "studiorouter", "wan", "webui",
]);
const tools = new Set(["media", "caption", "smart", "audio", "effects", "specialEffects", "templates", "plugins", "stickers"]);
const smartTools = new Set(["auto-edit", "ai-music", "smart-frame", "avatar", "remove-pauses", "motion-tracking"]);
const features = new Set([
  ...smartTools, "auto-captions", "voiceover", "vocal-separation",
  "smart-denoise", "denoise-preview", "detail-restoration", "repair-preview", "video-repair",
  "subject-analysis", "depth-analysis", "relight", "depth-map", "face-swap",
]);
const templates = new Set([
  "3d-transform-beat", "memory-vortex-beat", "beat-montage", "card-rotation", "seven-slat-intro", "film-orbit-beat", "ripple-mask-beat", "staggered-mask-beat",
]);
const edits = new Set([
  "delete-visual", "duplicate-visual", "split-effect", "split-sticker", "split-visual", "split-caption", "split-overlay", "split-music", "split-voice",
  "undo", "redo", "add-sticker", "add-effect", "replace-visual", "add-marker",
  "add-overlay", "add-caption", "import-subtitles", "export-subtitles", "change-filter", "change-transition",
]);
const providerEvents = new Set([
  "provider_selected", "provider_key_click", "provider_connect_started", "provider_connected",
  "provider_connect_failed", "provider_connect_cancelled", "generation_started",
  "generation_completed", "generation_failed", "generation_cancelled",
]);
const exportEvents = new Set([
  "export_panel_opened", "video_export_start", "video_export_success", "video_export_failed",
  "video_export_cancelled", "video_export_blocked", "audio_export_start", "audio_export_success",
  "audio_export_failed", "audio_export_cancelled", "clip_batch_started", "clip_batch_completed",
]);
const simpleEvents = new Set([
  "editor_ready", "guide_shown", "guide_completed", "guide_dismissed", "preview_started", "canvas_ratio_changed",
  "project_import_started", "project_imported", "project_import_failed", "project_saved", "project_save_failed",
  "project_restored", "project_restore_failed", "autosave_failed", "language_changed",
]);
const mediaEvents = new Set([
  "media_import_started", "media_imported", "media_import_failed", "media_import_partial",
  "media_thumbnails_failed", "media_compatibility_started", "media_compatibility_ready", "media_compatibility_failed",
]);
const agentCommands = new Set([
  "timeline_edit_preview", "timeline_edit_apply", "timeline_edit_undo", "timeline_ai_start",
  "timeline_export_start", "timeline_project_save", "timeline_media_sample",
  "timeline_script_submit", "timeline_semantic_submit",
]);
const featureEvents = {
  agent_action_completed: agentCommands,
  agent_action_failed: agentCommands,
  panel_opened: new Set([
    "media-upload", "media-library", "media-mine", "voice-synthesis", "voice-mine", "voice-favorites",
    "voice-history", "caption-caption", "caption-voice", "visual-transform", "visual-mask", "visual-speed",
    "visual-audio", "visual-speedCurve", "visual-filters", "visual-animation", "visual-colorWheels",
    "visual-vector", "visual-timing", "visual-repair",
  ]),
  export_feature_used: new Set([
    "captions", "subtitles", "overlay", "effect", "music", "voice", "sound-effect", "audio-upload", "separated-audio", "stickers",
    "multiple-clips", "transition", "keyframes", "smart-frame", "filter", "speed-change",
  ]),
  tool_opened: tools,
  smart_tool_opened: smartTools,
  template_selected: templates,
  template_applied: templates,
  template_blocked: templates,
  timeline_action: edits,
  ai_task_started: features,
  ai_task_completed: features,
  ai_task_failed: features,
  ai_task_cancelled: features,
  ai_task_blocked: features,
  ai_result_applied: features,
};
const issues = new Set([
  "network", "memory", "storage", "unsupported", "timeout", "permission", "decode",
  "auth", "quota", "missing_media", "analysis_pending", "timeline_limit", "empty_result", "other",
]);

export function issueGroup(error) {
  // Coarse local classification. Never return raw exceptions, codes or messages.
  try {
    const detail = [error?.name, error?.code, error?.message].filter((part) => typeof part === "string").join(" ");
    if (/QuotaExceeded|storage|cache.write|disk full|存储/i.test(detail)) return "storage";
    if (/out of memory|memory allocation|array buffer|内存/i.test(detail)) return "memory";
    if (/invalid.key|unauth|auth.failed|401|403/i.test(detail)) return "auth";
    if (/insufficient|credit|quota|rate.limit|429/i.test(detail)) return "quota";
    if (/timeout|timed.out|超时/i.test(detail)) return "timeout";
    if (/network|failed to fetch|download|网络|下载/i.test(detail)) return "network";
    if (/NotAllowed|permission|securityerror/i.test(detail)) return "permission";
    if (/NotSupported|unsupported|unavailable|不支持/i.test(detail)) return "unsupported";
    if (/decod|invalid.media|encodingerror|解码/i.test(detail)) return "decode";
  } catch { /* An external adapter can throw an arbitrary object. */ }
  return "other";
}

function elapsedBand(ms) {
  if (ms < 1000) return "under_1s";
  if (ms < 5000) return "1_to_5s";
  if (ms < 15000) return "5_to_15s";
  if (ms < 60000) return "15_to_60s";
  if (ms < 180000) return "1_to_3m";
  return "3m_plus";
}

export function eventParameters(name, fields) {
  const safe = {};
  if (Object.hasOwn(featureEvents, name)) {
    if (!featureEvents[name].has(fields.feature)) return null;
    safe.feature = fields.feature;
  } else if (providerEvents.has(name)) {
    if (!providers.has(fields.provider)) return null;
    safe.provider = fields.provider;
  } else if (exportEvents.has(name)) {
    if (name.startsWith("video_") && ["720", "1080", "1440", "2160"].includes(fields.size)) safe.export_size = fields.size + "p";
    if (name === "video_export_success" && ["mp4", "mov", "webm"].includes(fields.format)) safe.export_format = fields.format;
    if (name === "audio_export_success" && ["wav", "mp3"].includes(fields.format)) safe.export_format = fields.format;
    if (["compatible", "deterministic", "offline-audio"].includes(fields.engine)) safe.export_engine = fields.engine;
    if (["full", "custom"].includes(fields.range)) safe.export_scope = fields.range;
    if (["editor", "agent"].includes(fields.entry)) safe.export_entry = fields.entry;
  } else if (mediaEvents.has(name)) {
    if (["image", "video", "audio", "mixed"].includes(fields.kind)) safe.media_kind = fields.kind;
  } else if (!simpleEvents.has(name)) return null;
  if (issues.has(fields.issue)) safe.issue_group = fields.issue;
  if (Number.isFinite(fields.ms) && fields.ms >= 0) safe.elapsed_band = elapsedBand(fields.ms);
  if (["zh", "en", "ja", "ko", "es", "fr", "de", "pt", "th", "vi", "ru", "it", "id"].includes(fields.language)) safe.ui_language = fields.language;
  if (["16:9", "9:16", "1:1", "4:5"].includes(fields.ratio)) safe.canvas_ratio = fields.ratio;
  if (["webgpu", "no_webgpu"].includes(fields.runtime)) safe.runtime_support = fields.runtime;
  return safe;
}

export function compositionFeatures(composition) {
  const clips = composition.visualSegments;
  const visibleClips = [...clips, ...composition.visualOverlaySegments].filter((clip) => !clip.hidden);
  const hasVisible = (segments) => segments?.some((segment) => !segment.hidden);
  const inMix = (segment, fallback = 1) => segment.muted !== true && !segment.hidden &&
    (segment.volume ?? fallback) > 0 && (segment.start ?? 0) < (composition.duration ?? Infinity);
  const kinds = new Set(composition.voiceAudioSegments.filter((segment) => inMix(segment)).map((segment) => segment.sourceKind));
  const music = composition.musicSegments?.length ? composition.musicSegments : [{ start: composition.musicStart }];
  const used = {
    captions: composition.captionsEnabled && hasVisible(composition.captionSegments),
    overlay: hasVisible(composition.visualOverlaySegments),
    stickers: hasVisible(composition.stickerSegments),
    effect: hasVisible(composition.effectClips),
    music: Boolean(composition.musicBlob) && music.some((segment) => inMix(segment, composition.musicVolume)),
    voice: ["ai-voice", "ai-voiceover", "cloned-voiceover"].some((kind) => kinds.has(kind)),
    "sound-effect": kinds.has("sound-effect"),
    "audio-upload": kinds.has("upload"),
    "separated-audio": kinds.has("separated"),
    "multiple-clips": clips.length > 1,
    transition: clips.some((clip) => clip.transition?.id && clip.transition.id !== "none"),
    keyframes: visibleClips.some((clip) => clip.keyframes?.length),
    "smart-frame": visibleClips.some((clip) => clip.smartFrame?.enabled),
    filter: (clips.length > 0 && composition.filter && composition.filter !== "none") || visibleClips.some((clip) => clip.filterId && clip.filterId !== "none"),
    "speed-change": visibleClips.some((clip) => clip.speedCurve?.enabled || (clip.playbackRate && clip.playbackRate !== 1)),
  };
  return Object.keys(used).filter((key) => used[key]);
}
