const STORAGE_KEY = "timeline-studio:workspace-layout:v1";
const MIN_MEDIA = 248;
const MIN_INSPECTOR = 304;
const MIN_PREVIEW = 408;
const MIN_TOP_HEIGHT = 228;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function loadWorkspaceLayout() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    const sizes = {};
    for (const key of ["media", "inspector", "timeline"]) {
      if (Number.isFinite(saved?.[key]) && saved[key] > 0 && saved[key] <= 10000) {
        sizes[key] = saved[key];
      }
    }
    return sizes;
  } catch {
    return {};
  }
}

export function saveWorkspaceLayout(sizes) {
  try {
    if (Object.keys(sizes).length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sizes));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private windows may block storage. The current session still works.
  }
}

// Side panels use pixels so controls keep their size. The timeline uses a
// percentage of the viewport so taller windows gain space on both sides.
export function getWorkspaceLayout({ width, height, available, reservedHeight = 0 }, saved) {
  const wide = width >= 1600;
  const panelBudget = available - MIN_PREVIEW;
  const mediaDefault = wide ? clamp(width * 0.21, 340, 400) : clamp(width * 0.21, 272, 380);
  const inspectorDefault = wide ? clamp(width * 0.24, 390, 480) : clamp(width * 0.25, 340, 460);
  let media = clamp(saved.media ?? mediaDefault, MIN_MEDIA, panelBudget - MIN_INSPECTOR);
  let inspector = clamp(saved.inspector ?? inspectorDefault, MIN_INSPECTOR, panelBudget - MIN_MEDIA);

  // A window can narrow after the user sets both widths. Compress the
  // adjustable part of each panel without overwriting the saved preferences.
  if (media + inspector > panelBudget) {
    if (saved.inspector == null) media = panelBudget - inspector;
    else if (saved.media == null) inspector = panelBudget - media;
    else {
      const room = panelBudget - MIN_MEDIA - MIN_INSPECTOR;
      const ratio = (media - MIN_MEDIA) / (media + inspector - MIN_MEDIA - MIN_INSPECTOR);
      media = MIN_MEDIA + Math.round(room * ratio);
      inspector = panelBudget - media;
    }
  }

  const timelineDefault = height > 670 ? 38 : height > 540 ? 36 : 35;
  const maxTimeline = clamp(Math.floor((1 - (MIN_TOP_HEIGHT + reservedHeight) / height) * 100), 25, 54);
  return {
    media: { value: media, min: MIN_MEDIA, max: panelBudget - inspector },
    inspector: { value: inspector, min: MIN_INSPECTOR, max: panelBudget - media },
    timeline: { value: clamp(saved.timeline ?? timelineDefault, 25, maxTimeline), min: 25, max: maxTimeline },
  };
}
