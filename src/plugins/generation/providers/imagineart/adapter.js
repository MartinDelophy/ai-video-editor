import { referenceInput, referenceModels, putSignedMedia, referenceError } from "../../referenceVideo.js";
import { extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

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

// Stable codes let the UI show a localized message instead of raw
// transport/provider text (e.g. "Failed to fetch"). The English message
// stays as the fallback and the provider detail is kept on `detail`.
function imagineArtError(code, message, { status, detail } = {}) {
  const error = new Error(message);
  error.code = code;
  if (status) error.status = status;
  if (detail) error.detail = detail;
  return error;
}

function retryAfterMs(response) {
  const value = response.headers?.get?.("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(0, at - Date.now()) : null;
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
  async function requestJson(apiKey, path, { method = "GET", body, signal } = {}, rateLimitRetries = 3) {
    let response;
    try {
      response = await fetchImpl(`${IMAGINEART_API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal,
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
      throw imagineArtError(
        "imagineart_network_error",
        "Could not reach ImagineArt. Check your connection and try again.",
        { detail: error?.message },
      );
    }
    // A transient 429 while polling (or checking the key) is not a failed
    // generation: wait out Retry-After and ask again. Submits are never
    // retried, so a rate-limited POST cannot double-charge.
    if (response.status === 429 && method === "GET" && rateLimitRetries > 0) {
      await sleep(retryAfterMs(response) ?? pollIntervalMs, signal);
      return requestJson(apiKey, path, { method, body, signal }, rateLimitRetries - 1);
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = errorMessage(payload, "");
      if (response.status === 401 || response.status === 403) {
        throw imagineArtError(
          "imagineart_unauthorized",
          "ImagineArt rejected this API key. Check the key and try again.",
          { status: response.status, detail },
        );
      }
      if (response.status === 429) {
        throw imagineArtError(
          "imagineart_rate_limited",
          "ImagineArt is rate limiting requests. Wait a moment and try again.",
          { status: response.status, detail },
        );
      }
      throw imagineArtError(
        "imagineart_request_failed",
        `ImagineArt request failed (${response.status}).`,
        { status: response.status, detail },
      );
    }
    return payload?.data ?? payload ?? {};
  }

  async function uploadReference(apiKey, file, signal) {
    const upload = await requestJson(apiKey, "/assets/files/uploads", {
      method: "POST", body: { content_type: file.type, content_length: file.size }, signal,
    });
    if (!upload.id) throw referenceError("uploadFailed");
    await putSignedMedia(fetchImpl, upload.upload_url, file, signal);
    const id = encodeURIComponent(upload.id);
    const deadline = Date.now() + maxPollMs;
    while (Date.now() < deadline) {
      const asset = await requestJson(apiKey, "/assets/files/" + id + "/status", { signal });
      if (asset.status === "finished") return "https://asset.imagine.art/processed/" + id;
      if (asset.status === "error" || !asset.status) break;
      await sleep(pollIntervalMs, signal);
    }
    throw referenceError("uploadFailed");
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) {
        throw imagineArtError("imagineart_api_key_required", "Enter your ImagineArt API key to connect.");
      }
      // /usage/balance is authenticated (a bad key gets a 401), unlike the
      // public /models catalog, so connecting actually validates the key.
      await requestJson(apiKey, "/usage/balance", { signal });
      return { state: "connected", endpoint: IMAGINEART_API_BASE, apiKey };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) {
        throw imagineArtError("imagineart_api_key_required", "Connect ImagineArt with your API key first.");
      }
      const prompt = String(request.prompt || "").trim();
      if (!prompt) throw imagineArtError("imagineart_prompt_required", "Describe what to generate first.");
      const reference = referenceInput("imagineart", request, connection);
      const isVideo = Boolean(reference) || request.mode === "text-to-video";
      const model = reference ? request.model : isVideo ? IMAGINEART_VIDEO_MODEL : IMAGINEART_IMAGE_MODEL;
      const ratio = String(request.ratio || "16:9");
      const input = { prompt };
      if ((isVideo ? VIDEO_RATIOS : IMAGE_RATIOS).has(ratio)) input.aspect_ratio = ratio;
      if (isVideo) {
        const duration = Number(request.duration);
        if (Number.isFinite(duration)) input.duration = Math.min(45, Math.max(2, Math.round(duration)));
        if (reference) {
          const settings = referenceModels("imagineart").find(item => item.id === model);
          if (settings.durationString) input.duration = String(duration);
          if (settings.resolutions.length) input.resolution = request.resolution;
          if (settings.needsImage) {
            input.reference_image_urls = [await uploadReference(apiKey, request.referenceImage, signal)];
            signal?.throwIfAborted();
          }
          const url = typeof reference === "string" ? reference : await uploadReference(apiKey, reference, signal);
          input.reference_video_urls = [url];
          signal?.throwIfAborted();
        } else {
          input.resolution = "720P";
        }
      }

      let generation = await requestJson(apiKey, isVideo ? "/video/generate" : "/image/generate", {
        method: "POST",
        body: { model, input },
        signal,
      });
      if (!generation?.id) {
        throw imagineArtError("imagineart_request_failed", "ImagineArt did not return a generation id.");
      }

      const waitToRetry = (attempt) => sleep(pollIntervalMs * attempt, signal);
      const deadline = Date.now() + maxPollMs;
      const checkDeadline = (waitMs = 0) => {
        if (Date.now() + waitMs >= deadline) {
          throw imagineArtError(
            "imagineart_generation_timeout",
            `ImagineArt generation ${generation.id} did not finish in time.`,
          );
        }
      };
      while (!TERMINAL_STATUSES.has(generation.status)) {
        checkDeadline();
        onState?.("running");
        await sleep(pollIntervalMs, signal);
        const statusPath = `/generations/${encodeURIComponent(String(generation.id))}/status`;
        const update = await retryRead(() => requestJson(apiKey, statusPath, { signal }), (attempt) => {
          checkDeadline(pollIntervalMs * attempt);
          return waitToRetry(attempt);
        });
        // An answer cut off on the way has no id: keep the one from the submit.
        generation = { ...update, id: generation.id };
      }
      if (generation.status === "failed") {
        const detail = typeof generation.error === "string" ? generation.error : generation.error?.message;
        throw imagineArtError(
          "imagineart_generation_failed",
          detail || `ImagineArt generation ${generation.id} failed.`,
          { detail },
        );
      }

      const kind = isVideo ? "video" : "image";
      const urls = outputUrls(generation, kind);
      if (!urls.length) {
        throw imagineArtError(
          "imagineart_no_result",
          "ImagineArt completed without a downloadable result URL.",
        );
      }

      const outputs = [];
      for (const [index, url] of urls.entries()) {
        let blob;
        try {
          blob = await retryRead(async () => {
            const response = await fetchImpl(url, { signal });
            if (!response.ok) {
              throw imagineArtError(
                "imagineart_download_failed",
                `Could not download the generated ${kind} (${response.status}).`,
                { status: response.status },
              );
            }
            const file = await response.blob();
            if (!file.size) {
              throw imagineArtError("imagineart_download_failed", `ImagineArt returned an empty ${kind}.`);
            }
            return file;
          }, waitToRetry);
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
          throw imagineArtError(
            "imagineart_download_failed",
            `Could not download the generated ${kind}.`,
            { detail: error?.message },
          );
        }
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
