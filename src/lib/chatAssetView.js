// Chat-only tool: lets Claude look at the user's imported assets (not just their
// metadata). Images are downscaled; videos are sampled at a few points in time.

const MAX_ASSETS = 6;
const MAX_EDGE = 768;

function scaledCanvas(width, height) {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  return canvas;
}

const toJpeg = (canvas) => canvas.toDataURL("image/jpeg", 0.8);

async function imageFrames(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = scaledCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return [{ time: 0, dataUrl: toJpeg(canvas) }];
}

async function videoFrames(blob, count, signal) {
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = url;
  const once = (event) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`video ${event} timeout`)), 15_000);
    video.addEventListener(event, () => { clearTimeout(timer); resolve(); }, { once: true });
    video.addEventListener("error", () => { clearTimeout(timer); reject(new Error("video cannot be decoded")); }, { once: true });
  });
  try {
    await once("loadeddata");
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const times = count === 1 || !duration ? [Math.min(duration / 2, 1)]
      : Array.from({ length: count }, (_, i) => Math.min(duration - 0.05, (duration * (i + 0.5)) / count));
    const frames = [];
    for (const time of times) {
      if (signal?.aborted) break;
      video.currentTime = Math.max(0, time);
      await once("seeked");
      const canvas = scaledCanvas(video.videoWidth, video.videoHeight);
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push({ time: Number(time.toFixed(2)), dataUrl: toJpeg(canvas) });
    }
    return frames;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export function createAssetViewTool(getAssets) {
  return {
    name: "timeline_asset_view",
    title: "View assets",
    description: "Look at the content of imported assets (My assets / media library), not only their metadata. "
      + "Returns downscaled images: the picture for image assets, evenly spaced frames for video assets. Audio assets return metadata only. "
      + "Use timeline_assets_inspect first to get assetIds. Max 6 assets per call.",
    inputSchema: {
      type: "object",
      properties: {
        assetIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: MAX_ASSETS },
        framesPerVideo: { type: "integer", minimum: 1, maximum: 6, description: "Frames per video asset (default 3)." },
      },
      required: ["assetIds"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute(input, options = {}) {
      const ids = Array.isArray(input?.assetIds) ? input.assetIds.slice(0, MAX_ASSETS).map(String) : [];
      if (!ids.length) return { ok: false, error: { code: "INVALID_ARGUMENT", message: "assetIds is required." } };
      const count = Math.min(6, Math.max(1, Number(input.framesPerVideo) || 3));
      const assets = getAssets() || [];
      const results = [];
      const frames = [];
      for (const id of ids) {
        const asset = assets.find((item) => String(item.assetId || item.id) === id);
        if (!asset) { results.push({ assetId: id, error: "ASSET_NOT_FOUND" }); continue; }
        const meta = { assetId: id, name: asset.name, type: asset.type, width: asset.width, height: asset.height, duration: asset.duration };
        if (!(asset.blob instanceof Blob) || asset.mediaUnavailable) { results.push({ ...meta, error: "ASSET_UNAVAILABLE" }); continue; }
        try {
          const shots = asset.type === "image" ? await imageFrames(asset.blob)
            : asset.type === "video" ? await videoFrames(asset.blob, count, options.signal) : [];
          results.push({ ...meta, frameTimes: shots.map((shot) => shot.time), imagesAttached: shots.length });
          for (const shot of shots) frames.push({ assetId: id, time: shot.time, mimeType: "image/jpeg", dataUrl: shot.dataUrl });
        } catch (error) {
          results.push({ ...meta, error: String(error?.message || error) });
        }
      }
      // `frames` uses the same shape as timeline_media_sample, so the chat sends them as images in order.
      return { ok: true, assets: results, frames };
    },
  };
}
