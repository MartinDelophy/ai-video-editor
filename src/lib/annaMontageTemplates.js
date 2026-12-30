import { AUTOMATIC_EFFECT_IDS } from "./webMcpOperationSchema.js";

function withTiming(template, index) {
  const durations = template.beats.map(beats => beats * 60 / template.bpm);
  return { ...template, index, durations, duration: durations.reduce((total, duration) => total + duration, 0) };
}

export const MONTAGE_PRESETS = [{
    id: "daily",
    effects: ["glow", "vignette"],
    bpm: 120,
    beats: [4, 4, 2, 2, 4, 4],
    transition: "fade",
    color: "#48cbb5"
  }, {
    id: "food",
    effects: ["glow", "halo"],
    bpm: 100,
    beats: [4, 2, 2, 4, 4, 8],
    transition: "zoom",
    color: "#e7ad65"
  }, {
    id: "travel",
    effects: ["halo", "grain"],
    bpm: 96,
    beats: [8, 4, 4, 2, 2, 4],
    transition: "fade",
    color: "#70a9d9"
  }, {
    id: "product",
    effects: ["glow", "chromatic"],
    bpm: 110,
    beats: [4, 4, 2, 2, 8],
    transition: "wipe-left",
    color: "#a098e6"
  }, {
    id: "sport",
    effects: ["shake", "chromatic"],
    bpm: 144,
    beats: [4, 2, 2, 2, 2, 4, 4, 4],
    transition: "none",
    color: "#e87978"
  }, {
    id: "mood",
    effects: ["grain", "vignette"],
    bpm: 80,
    beats: [8, 8, 4, 4],
    transition: "fade",
    color: "#859bbd"
  }, {
    id: "compare",
    effects: ["chromatic", "glow"],
    bpm: 120,
    beats: [4, 4, 4, 4, 8, 8],
    transition: "wipe-left",
    color: "#65bcb6"
  }, {
    id: "highlights",
    effects: ["shake", "glitch", "ripple"],
    bpm: 140,
    beats: [2, 2, 2, 2, 4, 2, 2, 4],
    transition: "none",
    color: "#d993c4"
  }].map(withTiming);

export function readCustomMontages(projectId, storage) {
  try {
    const items = JSON.parse((storage || localStorage).getItem("montage-custom:" + (projectId || "local")) || "[]");
    if (!Array.isArray(items)) return [];
    return items.filter(item => item?.id === "custom" && typeof item.instruction === "string" && item.instruction.length <= 2000
      && Array.isArray(item.beats) && item.beats.length >= 2 && item.beats.length <= 24
      && item.beats.every(beats => Number.isFinite(beats) && beats > 0 && beats <= 2400)
      && Number.isFinite(item.bpm) && item.bpm >= 40 && item.bpm <= 240).slice(0, 12)
      .map(item => withTiming({
        ...MONTAGE_PRESETS[0], id: "custom", instruction: item.instruction, bpm: item.bpm, beats: item.beats,
        effects: Array.isArray(item.effects) ? item.effects.filter(effect => AUTOMATIC_EFFECT_IDS.includes(effect)) : [],
      }, 0));
  } catch {
    return [];
  }
}
