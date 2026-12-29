import { expandRegion, motionAtTime } from "./motionTracks.js";

export const DEFAULT_REDACTION = Object.freeze({ mode: "mosaic", strength: 65, padding: 15 });
export const hasRedactions = (clip) => Boolean(clip?.redactions?.length);
const clamp = (value, max, fallback) =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback;

export function resolveRedactions(clip, time) {
  const masks = [];
  for (const rule of clip.redactions || []) {
    const track = clip.motionTracks?.find((item) => item.id === rule?.trackId);
    const region = motionAtTime(track, time);
    const box = region && expandRegion(region, clamp(rule.padding, 100, 15) / 100);
    if (!box) return [{ x: 0, y: 0, width: 1, height: 1, mode: "solid", lost: true }];
    masks.push({ ...box, mode: rule.mode, strength: clamp(rule.strength, 100, 65) });
  }
  return masks.sort((a, b) => Number(a.mode === "solid") - Number(b.mode === "solid"));
}

const buffers = new WeakMap();
function buffer(owner, slot, width, height) {
  let pool = buffers.get(owner);
  if (!pool) {
    pool = {};
    buffers.set(owner, pool);
  }
  const canvas = (pool[slot] ??=
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(width, height)
      : document.createElement("canvas"));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return canvas;
}

// Mask source pixels before cropping, fill backgrounds, depth, transitions,
// transforms and effects. Returned buffers are valid until the next call for
// the same output/slot. Never mutate a shared decoder frame.
export function redactVisualSource(source, clip, time, owner, slot = "primary") {
  if (!hasRedactions(clip) || !source) return source;
  const width = source.videoWidth || source.naturalWidth || source.displayWidth || source.width;
  const height =
    source.videoHeight || source.naturalHeight || source.displayHeight || source.height;
  if (!(width > 0 && height > 0)) throw new Error("REDACTION_FRAME_UNAVAILABLE");
  const canvas = buffer(owner, slot, width, height);
  const ctx = canvas.getContext("2d");
  const masks = resolveRedactions(clip, time);
  ctx.clearRect(0, 0, width, height);
  if (!masks[0]?.lost) ctx.drawImage(source, 0, 0, width, height);
  for (const mask of masks) {
    const x = Math.floor(mask.x * width),
      y = Math.floor(mask.y * height);
    const w = Math.ceil((mask.x + mask.width) * width) - x;
    const h = Math.ceil((mask.y + mask.height) * height) - y;
    ctx.save();
    if (mask.mode === "mosaic" || mask.mode === "blur") {
      const blurred = mask.mode === "blur";
      const block = Math.max(3, Math.min(w, h) / (24 - mask.strength * 0.21));
      const sw = Math.max(1, Math.round(w / block)),
        sh = Math.max(1, Math.round(h / block));
      const tiny = buffer(owner, "tiles", sw, sh);
      const sample = tiny.getContext("2d");
      sample.clearRect(0, 0, sw, sh);
      sample.imageSmoothingQuality = "high";
      // Read the already processed frame so overlapping rules cannot restore
      // pixels hidden by a previous solid mask.
      sample.drawImage(canvas, x, y, w, h, 0, 0, sw, sh);
      ctx.clearRect(x, y, w, h);
      ctx.imageSmoothingEnabled = blurred;
      if (blurred && "filter" in sample) {
        // Filter at low resolution. Keep an opaque downsample below the
        // blurred edges. Bilinear upsampling also works without filters.
        const soft = buffer(owner, "soft", sw, sh);
        const softened = soft.getContext("2d");
        softened.clearRect(0, 0, sw, sh);
        softened.filter = "blur(1px)";
        softened.drawImage(tiny, 0, 0);
        softened.filter = "none";
        sample.drawImage(soft, 0, 0);
      }
      ctx.drawImage(tiny, 0, 0, sw, sh, x, y, w, h);
    } else {
      ctx.fillStyle = "#101419";
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }
  return canvas;
}
