import { mediaDataUrl, referenceInput, publicVideoUrl, referenceError } from "../../referenceVideo.js";
import { extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

export const ATLASCLOUD_API_BASE = "https://api.atlascloud.ai/api/v1";
// The OpenAI-compatible /v1/models listing is authenticated (a bad key gets a
// 401), unlike the public /api/v1/models catalog, so it is used to check a key.
const ATLASCLOUD_KEY_CHECK_URL = "https://api.atlascloud.ai/v1/models";
export const ATLASCLOUD_IMAGE_MODEL = "black-forest-labs/flux-schnell";
export const ATLASCLOUD_VIDEO_MODEL = "bytedance/seedance-v1-pro-fast/text-to-video";

const DONE_STATUSES = new Set(["completed", "succeeded"]);
const FAILED_STATUSES = new Set(["failed", "canceled", "cancelled"]);
// FLUX takes a "width*height" size rather than an aspect ratio.
const IMAGE_SIZES = {
  "1:1": "1024*1024",
  "16:9": "1344*768",
  "9:16": "768*1344",
  "4:3": "1152*864",
  "3:4": "864*1152",
};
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
  const detail = payload?.error?.message || payload?.error || payload?.msg || payload?.message || payload?.detail;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

// Stable codes let the UI show a localized message instead of raw
// transport/provider text (e.g. "Failed to fetch"). The English message
// stays as the fallback and the provider detail is kept on `detail`.
function atlasCloudError(code, message, { status, detail } = {}) {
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

function outputUrls(prediction) {
  const entries = prediction?.outputs ?? prediction?.output;
  if (!Array.isArray(entries)) return [];
  return entries.filter((url) => typeof url === "string" && url.trim());
}

export function createAtlasCloudAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 3_000,
  maxPollMs = 600_000,
} = {}) {
  async function requestJson(apiKey, url, { method = "GET", body, signal } = {}, rateLimitRetries = 3) {
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
        signal,
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
      throw atlasCloudError(
        "atlascloud_network_error",
        "Could not reach Atlas Cloud. Check your connection and try again.",
        { detail: error?.message },
      );
    }
    // A transient 429 while polling (or checking the key) is not a failed
    // generation: wait out Retry-After and ask again. Submits are never
    // retried, so a rate-limited POST cannot double-charge.
    if (response.status === 429 && method === "GET" && rateLimitRetries > 0) {
      await sleep(retryAfterMs(response) ?? pollIntervalMs, signal);
      return requestJson(apiKey, url, { method, body, signal }, rateLimitRetries - 1);
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = errorMessage(payload, "");
      if (response.status === 401 || response.status === 403) {
        throw atlasCloudError(
          "atlascloud_unauthorized",
          "Atlas Cloud rejected this API key. Check the key and try again.",
          { status: response.status, detail },
        );
      }
      if (response.status === 429) {
        throw atlasCloudError(
          "atlascloud_rate_limited",
          "Atlas Cloud is rate limiting requests. Wait a moment and try again.",
          { status: response.status, detail },
        );
      }
      throw atlasCloudError(
        "atlascloud_request_failed",
        `Atlas Cloud request failed (${response.status}).`,
        { status: response.status, detail },
      );
    }
    return payload?.data ?? payload ?? {};
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) {
        throw atlasCloudError("atlascloud_api_key_required", "Enter your Atlas Cloud API key to connect.");
      }
      await requestJson(apiKey, ATLASCLOUD_KEY_CHECK_URL, { signal });
      return { state: "connected", endpoint: ATLASCLOUD_API_BASE, apiKey };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) {
        throw atlasCloudError("atlascloud_api_key_required", "Connect Atlas Cloud with your API key first.");
      }
      const prompt = String(request.prompt || "").trim();
      if (!prompt) throw atlasCloudError("atlascloud_prompt_required", "Describe what to generate first.");
      const reference = referenceInput("atlascloud", request, connection);
      const isVideo = Boolean(reference) || request.mode === "text-to-video";
      const model = reference ? request.model : isVideo ? ATLASCLOUD_VIDEO_MODEL : ATLASCLOUD_IMAGE_MODEL;
      const ratio = String(request.ratio || "16:9");
      const input = { model, prompt };
      if (reference) {
        let url = reference;
        if (reference instanceof Blob) {
          const form = new FormData();
          form.append("file", reference);
          const uploaded = await requestJson(apiKey, ATLASCLOUD_API_BASE + "/model/uploadMedia", { method: "POST", body: form, signal });
          url = uploaded.url;
          if (!publicVideoUrl(url)) throw referenceError("uploadFailed");
        }
        if (request.duration) input.duration = Number(request.duration);
        if (model.endsWith("/motion-control")) {
          input.image = await mediaDataUrl(request.referenceImage, signal);
          input.video = url;
          input.character_orientation = "video";
        } else if (model.startsWith("kwaivgi/")) {
          input.video = url;
          input.aspect_ratio = ratio;
        } else {
          if (model.startsWith("bytedance/")) {
            input.reference_videos = [url];
            if (model.includes("seedance-2.5/")) input.omni_reference_task_type = "reference";
          } else if (model.startsWith("alibaba/wan-2.7/")) {
            input.videos = [url];
          } else {
            input.refers = [{ url, type: "video" }];
          }
          input.ratio = ratio;
          input.resolution = request.resolution;
        }
        signal?.throwIfAborted();
      } else if (isVideo) {
        if (VIDEO_RATIOS.has(ratio)) input.aspect_ratio = ratio;
        const duration = Number(request.duration);
        if (Number.isFinite(duration)) input.duration = Math.min(12, Math.max(2, Math.round(duration)));
        input.resolution = "720p";
      } else if (IMAGE_SIZES[ratio]) {
        input.size = IMAGE_SIZES[ratio];
      }

      let generation = await requestJson(apiKey, `${ATLASCLOUD_API_BASE}/model/${isVideo ? "generateVideo" : "generateImage"}`, {
        method: "POST",
        body: input,
        signal,
      });
      if (!generation?.id) {
        throw atlasCloudError("atlascloud_request_failed", "Atlas Cloud did not return a generation id.");
      }

      const waitToRetry = (attempt) => sleep(pollIntervalMs * attempt, signal);
      const deadline = Date.now() + maxPollMs;
      const checkDeadline = (waitMs = 0) => {
        if (Date.now() + waitMs >= deadline) {
          throw atlasCloudError(
            "atlascloud_generation_timeout",
            `Atlas Cloud generation ${generation.id} did not finish in time.`,
          );
        }
      };
      while (!DONE_STATUSES.has(generation.status) && !FAILED_STATUSES.has(generation.status)) {
        checkDeadline();
        onState?.("running");
        await sleep(pollIntervalMs, signal);
        const statusUrl = `${ATLASCLOUD_API_BASE}/model/prediction/${encodeURIComponent(String(generation.id))}`;
        const update = await retryRead(() => requestJson(apiKey, statusUrl, { signal }), (attempt) => {
          checkDeadline(pollIntervalMs * attempt);
          return waitToRetry(attempt);
        });
        // An answer cut off on the way has no id: keep the one from the submit.
        generation = { ...update, id: generation.id };
      }
      if (FAILED_STATUSES.has(generation.status)) {
        const detail = typeof generation.error === "string" ? generation.error : generation.error?.message;
        throw atlasCloudError(
          "atlascloud_generation_failed",
          detail || `Atlas Cloud generation ${generation.id} failed.`,
          { detail },
        );
      }

      const kind = isVideo ? "video" : "image";
      const urls = outputUrls(generation);
      if (!urls.length) {
        throw atlasCloudError(
          "atlascloud_no_result",
          "Atlas Cloud completed without a downloadable result URL.",
        );
      }

      const outputs = [];
      for (const [index, url] of urls.entries()) {
        let blob;
        try {
          blob = await retryRead(async () => {
            const response = await fetchImpl(url, { signal });
            if (!response.ok) {
              throw atlasCloudError(
                "atlascloud_download_failed",
                `Could not download the generated ${kind} (${response.status}).`,
                { status: response.status },
              );
            }
            const file = await response.blob();
            if (!file.size) {
              throw atlasCloudError("atlascloud_download_failed", `Atlas Cloud returned an empty ${kind}.`);
            }
            return file;
          }, waitToRetry);
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
          throw atlasCloudError(
            "atlascloud_download_failed",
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
          fileName: `${prompt.slice(0, 34) || "Atlas Cloud generation"}${urls.length > 1 ? `-${index + 1}` : ""}.${extension}`,
          ...(isVideo ? { durationSeconds: Number(request.duration) || 0 } : {}),
          prompt,
          providerLabel: `Atlas Cloud · ${model}`,
          provenance: {
            provider: "Atlas Cloud",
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
