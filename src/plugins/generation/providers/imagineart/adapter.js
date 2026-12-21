import { extensionForImageMime } from "../../host.js";

export const IMAGINEART_API_BASE = "https://api.imagine.art/v1";
export const IMAGINEART_IMAGE_MODEL = "imagineart-2.0";
export const IMAGINEART_VIDEO_MODEL = "happy-wan";

const TERMINAL_STATUSES = new Set(["completed", "failed"]);
const IMAGE_RATIOS = new Set(["1:1", "9:16", "16:9", "4:3", "3:4", "2:3", "3:2", "21:9", "4:5", "5:4"]);
const VIDEO_RATIOS = new Set(["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"]);

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
      return;
    }
    const timeoutId = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timeoutId);
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
    }, { once: true });
  });
}

function errorMessage(payload, fallback) {
  const detail = payload?.error?.message || payload?.error || payload?.message || payload?.detail;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

function outputUrls(generation, kind) {
  const entries = generation?.[kind === "video" ? "videos" : "images"];
  if (!Array.isArray(entries)) return [];
  return entries
    .map((entry) => (typeof entry === "string" ? entry : entry?.url || entry?.image_url || entry?.video_url))
    .filter((url) => typeof url === "string" && url.trim());
}

export function createImagineArtAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 3_000,
  maxPollMs = 600_000,
} = {}) {
  async function requestJson(apiKey, path, { method = "GET", body, signal } = {}) {
    const response = await fetchImpl(`${IMAGINEART_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(errorMessage(payload, `ImagineArt request failed (${response.status}).`));
    }
    return payload?.data ?? payload ?? {};
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) throw new Error("Enter your ImagineArt API key to connect.");
      // The model catalog is public, so this only proves the API is
      // reachable from the browser; a bad key surfaces on first generation.
      await requestJson(apiKey, "/models", { signal });
      return { state: "connected", endpoint: IMAGINEART_API_BASE, apiKey };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw new Error("Connect ImagineArt with your API key first.");
      const prompt = String(request.prompt || "").trim();
      if (!prompt) throw new Error("Describe what to generate first.");
      const isVideo = request.mode === "text-to-video";
      const model = isVideo ? IMAGINEART_VIDEO_MODEL : IMAGINEART_IMAGE_MODEL;
      const ratio = String(request.ratio || "16:9");
      const input = { prompt };
      if ((isVideo ? VIDEO_RATIOS : IMAGE_RATIOS).has(ratio)) input.aspect_ratio = ratio;
      if (isVideo) {
        const duration = Number(request.duration);
        if (Number.isFinite(duration)) input.duration = Math.min(45, Math.max(2, Math.round(duration)));
        input.resolution = "720P";
      }

      let generation = await requestJson(apiKey, isVideo ? "/video/generate" : "/image/generate", {
        method: "POST",
        body: { model, input },
        signal,
      });
      if (!generation?.id) throw new Error("ImagineArt did not return a generation id.");

      const deadline = Date.now() + maxPollMs;
      while (!TERMINAL_STATUSES.has(generation.status)) {
        if (Date.now() >= deadline) {
          throw new Error(`ImagineArt generation ${generation.id} did not finish in time.`);
        }
        onState?.("running");
        await sleep(pollIntervalMs, signal);
        generation = await requestJson(
          apiKey,
          `/generations/${encodeURIComponent(String(generation.id))}/status`,
          { signal },
        );
      }
      if (generation.status === "failed") {
        const detail = typeof generation.error === "string" ? generation.error : generation.error?.message;
        throw new Error(detail || `ImagineArt generation ${generation.id} failed.`);
      }

      const kind = isVideo ? "video" : "image";
      const urls = outputUrls(generation, kind);
      if (!urls.length) throw new Error("ImagineArt completed without a downloadable result URL.");

      const outputs = [];
      for (const [index, url] of urls.entries()) {
        const response = await fetchImpl(url, { signal });
        if (!response.ok) throw new Error(`Could not download the generated ${kind} (${response.status}).`);
        const blob = await response.blob();
        if (!blob.size) throw new Error(`ImagineArt returned an empty ${kind}.`);
        const mimeType = blob.type || (isVideo ? "video/mp4" : "image/png");
        const extension = isVideo ? "mp4" : extensionForImageMime(mimeType);
        outputs.push({
          type: kind,
          blob,
          mimeType,
          fileName: `${prompt.slice(0, 34) || "ImagineArt generation"}${urls.length > 1 ? `-${index + 1}` : ""}.${extension}`,
          ...(isVideo ? { durationSeconds: Number(request.duration) || 0 } : {}),
          prompt,
          providerLabel: `ImagineArt · ${model}`,
          provenance: {
            provider: "ImagineArt",
            model,
            generationId: generation.id,
            generatedAt: new Date().toISOString(),
          },
        });
      }
      return { outputs };
    },
  };
}
