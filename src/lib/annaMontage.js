import { AUTOMATIC_EFFECT_IDS } from "./webMcpOperationSchema.js";
import { MAX_TIMELINE_DURATION_SECONDS } from "../config/editor.js";

const MAX_EFFECTS = 6;
const MIN_EFFECT = 0.15;
const MAX_EFFECT = 0.8;
const ONSET_TOLERANCE = 0.001;

const shotSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
      assetId: {
        type: "string"
      },
      sourceStart: {
        type: "number",
        minimum: 0,
        description: "Absolute start in the source video, in seconds."
      },
      end: {
        type: "number",
        minimum: 0,
        description: "Cumulative end in the montage, in seconds. Two 2s shots end at 2 and 4."
      },
      transition: {
        enum: ["none", "fade", "zoom", "wipe-left"]
      }
    },
    required: ["assetId", "sourceStart", "end", "transition"]
  };
export function montageTool(template) {
  return {
    name: "timeline_montage_preview",
    description: "Preview an appended montage using the selected template strategy. With music, call timeline_music_rhythm first and use exact measured onsets for cuts and accents. Without music, use null and place accents at shot starts. Does not apply edits.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        musicAssetId: {
          type: ["string", "null"]
        },
        slots: {
          type: "array",
          minItems: 2,
          maxItems: 24,
          items: shotSchema
        },
        effects: {
          type: "array",
          maxItems: MAX_EFFECTS,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              effect: {
                enum: effectPalette(template)
              },
              start: {
                type: "number",
                minimum: 0
              },
              duration: {
                type: "number",
                minimum: MIN_EFFECT,
                maximum: MAX_EFFECT
              },
              intensity: {
                type: "number",
                minimum: .15,
                maximum: .7
              }
            },
            required: ["effect", "start", "duration", "intensity"]
          }
        },
        summary: {
          type: "string",
          minLength: 1,
          maxLength: 2e3
        }
      },
      required: ["musicAssetId", "slots", "effects", "summary"]
    }
  };
}

export const MONTAGE_PROMPT = "When the user requests a montage with the selected montage strategy, use the normal ChatCut inspection tools for the available video sources and timeline. Use visual samples when the request depends on scene content; filenames are not visual evidence. Use the selected template as a preference for shot lengths, transitions and sparse effects, and follow user refinements. Use the requested audio asset (or ask if several are plausible); call timeline_music_rhythm for it before planning if its waveform was not already attached, and use its waveform and exact measured onset times for internal cuts and effect starts. If making a montage without music, use musicAssetId:null and keep original source audio; time the cuts from the strategy and place effects at shot starts, without claiming beat synchronization. Do not generate music unless requested. Use timeline_montage_preview for the montage, not generic edit operations. Return a localized summary. Use 2–24 shots, each at least 0.3s, valid absolute source times, and no more than six accents, one per shot and at most 40% total coverage. Accents must fit inside their shot and last 0.15–0.8s (ripple at least 0.3s), intensity 0.15–0.7. No automatic face effects.";

export const PRESET_PROMPT = " The user clicked the preset to start automatically. Use the supplied sampled frames to select and order shots. The waveform and onset candidates, when attached, have already been measured. Use only automaticMontage.videoIds and its exact musicAssetId; null means retain source audio. When using music, put cuts and accents on measured onsets. Prefer the preset target duration and at least one suitable short effect. Call timeline_montage_preview directly once the edit is ready. Do not ask for manual configuration or claim results before tool success.";

function effectPalette(template) {
  const palette = [...new Set((template?.effects || []).filter(id => AUTOMATIC_EFFECT_IDS.includes(id)))];
  return palette.length ? palette : AUTOMATIC_EFFECT_IDS;
}

export function montageStrategy(template) {
  if (!template) return null;
  const { id, beats, bpm, duration, transition, instruction } = template;
  return { id, beats, bpm, duration, transition, effectPalette: effectPalette(template), preferences: instruction || "" };
}

function invalid(issue, details = {}, code = "PLAN_INVALID") {
  throw Object.assign(new Error(code), { issue, details });
}

function montageEffects(effects, slots, rhythm, palette, repair) {
  if (!Array.isArray(effects) || effects.length > MAX_EFFECTS) invalid("EFFECT_COUNT");
  const onsets = rhythm?.onsets ?? slots.map((_, index) => ({ time: slots[index - 1]?.end ?? 0 }));
  const used = new Set();
  const accepted = [];
  let remaining = slots.at(-1).end * 0.4;
  for (const [index, item] of effects.entries()) {
    const { effect, start, duration, intensity } = item ?? {};
    const minimum = effect === "ripple" ? 0.3 : MIN_EFFECT;
    if (!palette.includes(effect) || !Number.isFinite(start) || !Number.isFinite(duration)
      || duration < minimum || duration > MAX_EFFECT || !Number.isFinite(intensity) || intensity < 0.15 || intensity > 0.7) {
      if (repair) continue;
      invalid("EFFECT_PARAMETERS", { effectIndex: index + 1 });
    }
    let onset = onsets.find(point => Math.abs(point.time - start) <= ONSET_TOLERANCE);
    if (!onset && repair && !rhythm && start >= 0 && start < slots.at(-1).end) {
      onset = onsets.filter(point => point.time <= start).at(-1);
    }
    const shot = onset ? slots.findIndex(slot => onset.time < slot.end) : -1;
    if (shot < 0 || used.has(shot)) {
      if (repair) continue;
      invalid("EFFECT_START", { effectIndex: index + 1 });
    }
    const available = Math.min(slots[shot].end - onset.time, remaining);
    const length = repair ? Math.min(duration, available) : duration;
    if (length < minimum - 1e-6 || length > available + 1e-6) {
      if (repair) continue;
      invalid("EFFECT_RANGE", { effectIndex: index + 1, available });
    }
    used.add(shot);
    remaining -= length;
    accepted.push({ effect, start: onset.time, duration: length, intensity });
  }
  return accepted.sort((left, right) => left.start - right.start);
}

// Times in a chat response are cumulative on the montage, but start positions
// are absolute on each input. Only automatic presets may repair a source offset.
export function validateMontage(input, videos, rhythm, template, { repairPreset = false } = {}) {
  if (!Array.isArray(input?.slots) || input.slots.length < 2 || input.slots.length > 24) invalid("SHOT_COUNT");
  let cursor = 0;
  const slots = input.slots.map((slot, index) => {
    const asset = videos.find(item => (item.assetId || item.id) === slot?.assetId);
    const shotIndex = index + 1;
    if (!asset || !Number.isFinite(slot?.end) || !Number.isFinite(slot.sourceStart)
      || !shotSchema.properties.transition.enum.includes(slot.transition)) invalid("SHOT_PARAMETERS", { shotIndex });
    let { end, sourceStart } = slot;
    if (rhythm && index < input.slots.length - 1) {
      const onset = rhythm.onsets.find(point => Math.abs(point.time - end) <= ONSET_TOLERANCE);
      if (!onset) invalid("SHOT_ONSET", { shotIndex, end }, "PLAN_NOT_ON_BEAT");
      end = onset.time;
    }
    const duration = end - cursor;
    if (duration < 0.3 - 1e-6 || end > (rhythm?.duration ?? MAX_TIMELINE_DURATION_SECONDS)) {
      invalid("SHOT_END", { shotIndex, previousEnd: cursor, end });
    }
    const sourceBase = Math.max(0, Number(asset.sourceStart) || 0);
    const sourceEnd = sourceBase + Math.min(Number(asset.duration), Number(asset.sourceDuration) || Infinity);
    const lastStart = sourceEnd - duration;
    if (repairPreset && lastStart >= sourceBase - 1e-6) sourceStart = Math.max(sourceBase, Math.min(sourceStart, lastStart));
    if (!Number.isFinite(lastStart) || sourceStart < sourceBase || sourceStart > lastStart + 1e-6) {
      invalid("SHOT_SOURCE_RANGE", { shotIndex, sourceBase, sourceEnd, duration });
    }
    cursor = end;
    return { assetId: slot.assetId, sourceStart, sourceBase, duration, end, transition: slot.transition };
  });
  return { slots, duration: cursor, effects: montageEffects(input.effects ?? [], slots, rhythm, effectPalette(template), repairPreset) };
}

export function montageOperations(plan, musicAssetId, atIndex, start, makeId = () => crypto.randomUUID()) {
  const clips = plan.slots.map(slot => ({ ...slot, clipId: makeId() }));
  const operations = clips.map((clip, index) => ({
    type: "asset.insert", track: "visuals", assetId: clip.assetId, clipId: clip.clipId, atIndex: atIndex + index,
    duration: clip.sourceStart - clip.sourceBase + clip.duration, muted: Boolean(musicAssetId),
  }));
  for (const clip of clips) {
    if (clip.sourceStart > clip.sourceBase) operations.push({
      type: "visual.trim", clipId: clip.clipId, sourceIn: clip.sourceStart, sourceOut: clip.sourceStart + clip.duration,
    });
  }
  for (const [index, clip] of clips.slice(0, -1).entries()) {
    if (clip.transition !== "none") operations.push({
      type: "transition.set", clipId: clip.clipId, transitionId: clip.transition,
      duration: Math.max(0.1, Math.min(0.2, clip.duration / 4, clips[index + 1].duration / 4)),
    });
  }
  if (musicAssetId) operations.push({ type: "asset.insert", track: "music", assetId: musicAssetId, clipId: makeId(), start, duration: plan.duration });
  for (const effect of plan.effects) operations.push({ type: "effect.add", clipId: makeId(), ...effect, start: start + effect.start });
  return operations;
}

export function montageSources(assets, sequence = [], musicBlob) {
  const ready = assets.filter(item => !item.preparing && !item.mediaUnavailable && item.blob instanceof Blob && item.blob.size > 0 && Number.isFinite(item.duration) && item.duration > 0);
  const ranks = new Map(sequence.map((id, index) => [id, index]));
  const position = item => ranks.get(item.assetId || item.id) ?? Infinity;
  const videos = ready.filter(item => item.type === "video" && item.duration >= 0.3)
    .sort((a, b) => position(a) - position(b)).slice(0, 8);
  const audio = ready.filter(item => item.type === "audio" && item.kind !== "sound-effect");
  const music = audio.find(item => item.blob === musicBlob)
    || (musicBlob ? undefined : audio.find(item => item.kind === "music") || (audio.length === 1 ? audio[0] : undefined));
  return { videos, music };
}

const unavailable = (code, issue, details) => ({ ok: false, error: { code, issue, details } });
export function montageActions({ template, assets, execute, readRhythm, drawWaveform }) {
  const available = assets.filter(item => !item.preparing && !item.mediaUnavailable && item.blob instanceof Blob);
  const getAudio = assetId => available.find(item => item.type === "audio" && (item.assetId || item.id) === assetId);
  const measurements = new Map();
  return {
    async rhythm({ assetId }, { signal } = {}) {
      const asset = getAudio(assetId);
      if (!asset) return unavailable("ASSET_UNAVAILABLE");
      try {
        const analysis = measurements.get(assetId) ?? await readRhythm(asset.blob, signal);
        if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
        measurements.set(assetId, analysis);
        return { ok: true, assetId, analysis, waveformImage: drawWaveform(analysis) };
      } catch (error) {
        if (signal?.aborted) throw error;
        return unavailable("MONTAGE_RHYTHM_UNAVAILABLE");
      }
    },
    async preview(input, options = {}) {
      if (!template) return unavailable("MONTAGE_TEMPLATE_REQUIRED");
      const { musicAssetId, stateToken, summary } = input;
      if (!(musicAssetId === null || (typeof musicAssetId === "string" && getAudio(musicAssetId)))
        || typeof summary !== "string" || !summary.trim() || summary.length > 2000) return unavailable("PLAN_INVALID", "MUSIC_OR_SUMMARY");
      const rhythm = measurements.get(musicAssetId);
      if (musicAssetId && !rhythm) return unavailable("MONTAGE_RHYTHM_REQUIRED");
      let plan;
      try {
        plan = validateMontage(input, available.filter(item => item.type === "video"), rhythm, template, options);
      } catch (error) {
        return unavailable(error.message === "PLAN_NOT_ON_BEAT" ? error.message : "PLAN_INVALID", error.issue, error.details);
      }
      const visuals = await execute("timeline_track_inspect", { track: "visuals", limit: 1 }, options);
      if (!visuals?.ok || visuals.stateToken !== stateToken) return unavailable("STALE_STATE");
      if (options.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
      return execute("timeline_edit_preview", {
        stateToken, summary, operations: montageOperations(plan, musicAssetId, visuals.clipCount, visuals.duration),
      }, options);
    },
  };
}


export const rhythmTool = {
  name: "timeline_music_rhythm",
  description: "Analyze an imported audio asset locally. Returns waveform, estimated tempo, confidence and measured onsets. Onsets are amplitude events, not verified downbeats. Use exact candidate times for rhythm cuts.",
  inputSchema: { type: "object", additionalProperties: false, properties: { assetId: { type: "string" } }, required: ["assetId"] },
};

export const musicDraftTool = {
  name: "timeline_music_compose",
  description: "Open the Anna music form with a suggested prompt when requested. Does not create music or submit a billed job. Only the user can click Generate.",
  inputSchema: { type: "object", additionalProperties: false, properties: { prompt: { type: "string", maxLength: 4000 } }, required: ["prompt"] },
};

export function previewMontage(montage, input, evidence, options) {
  if (evidence && (input.musicAssetId !== evidence.musicAssetId || !Array.isArray(input.slots)
    || input.slots.some(slot => !evidence.videoIds.includes(slot?.assetId)))) {
    return unavailable("MONTAGE_SOURCE_MISMATCH");
  }
  return montage.preview(input, { ...options, repairPreset: Boolean(evidence) });
}
