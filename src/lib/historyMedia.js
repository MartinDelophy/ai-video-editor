// Thumbnails, waveform peaks and decode progress arrive after import. They
// belong to a media file and must never create another undo step.
const PREPARED_FIELDS = [
  "preparing", "prepareProgress", "meta", "thumbnail", "peaks", "trackFrames",
  "trackFrameDuration", "trackFrameSampling", "trackFrameImportBudget", "timelineFrameError",
];

export function mediaIdentity(item) {
  const { blob, url, src, cutoutVisual, ...content } = item;
  for (const key of PREPARED_FIELDS) delete content[key];
  return { ...content, media: blob ? "blob" : src || url || "", hasCutout: Boolean(cutoutVisual) };
}

// A cut may have a new clip ID but the same media. Index once for the entire
// restore, including a hundreds-of-cuts timeline. Never carry over source trims,
// clip-specific gains, subtitles or a different version of a replaced file.
export function preparedMediaForRestore(project) {
  const latest = new Map();
  const waveforms = new Map();
  for (const group of [project.userAssets, project.visualSegments, project.visualOverlaySegments, project.audioSegments]) {
    for (const item of group || []) {
      if (!item.blob) continue;
      // Audio cuts already store sliced peaks. Only reuse them for the exact same slice.
      if (item.peaks?.length && item.id) waveforms.set(item.id, item);
      const prepared = latest.get(item.blob) || {};
      for (const key of PREPARED_FIELDS) {
        if (key !== "peaks" && Object.hasOwn(item, key) && !Object.hasOwn(prepared, key)) prepared[key] = item[key];
      }
      latest.set(item.blob, prepared);
    }
  }
  return saved => {
    const item = { ...saved, ...latest.get(saved.blob) };
    const audio = waveforms.get(saved.id);
    if (audio && audio.blob === saved.blob && audio.sourceStart === saved.sourceStart
      && audio.sourceDuration === saved.sourceDuration && audio.duration === saved.duration) {
      item.peaks = audio.peaks;
    }
    return item;
  };
}
