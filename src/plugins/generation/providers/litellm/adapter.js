import { dataUrlToBlob, extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

export const LITELLM_DEFAULT_ENDPOINT = "http://localhost:4000";

// queued/in_progress come from OpenAI-style providers, processing from
// Google Veo; LiteLLM passes each provider's status through.
const RUNNING_STATUSES = new Set(["queued", "in_progress", "processing"]);
const FAILED_STATUSES = new Set(["failed", "cancelled", "expired"]);
// LiteLLM turns these sizes into each provider's own aspect ratio setting.
const IMAGE_SIZES = { "16:9": "1792x1024", "9:16": "1024x1792", "1:1": "1024x1024", "4:3": "1280x896", "3:4": "896x1280" };
const VIDEO_SIZES = { "16:9": "1280x720", "9:16": "720x1280" };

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
  const detail = payload?.error?.message || payload?.error || payload?.detail || payload?.message;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

function liteLLMError(code, message, { status, detail } = {}) {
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

export function normalizeLiteLLMEndpoint(value) {
  const raw = String(value || "").trim() || LITELLM_DEFAULT_ENDPOINT;
  let url;
  try {
    url = new URL(raw.includes("://") ? raw : `http://${raw}`);
  } catch {
    throw liteLLMError("litellm_invalid_endpoint", "Enter the address of your LiteLLM proxy, for example http://localhost:4000.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw liteLLMError("litellm_invalid_endpoint", "The LiteLLM proxy address must start with http:// or https://.");
  }
  // Accept the address with or without the /v1 suffix users copy from docs.
  url.pathname = url.pathname.replace(/\/+$/, "").replace(/\/v1$/, "");
  url.search = "";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

function uniqueModels(entries, mode) {
  return [...new Set(entries.filter((entry) => entry?.model_info?.mode === mode).map((entry) => entry.model_name).filter(Boolean))];
}

export function createLiteLLMAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 5_000,
  maxPollMs = 1_200_000,
} = {}) {
  function authHeaders(apiKey) {
    return apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  }

  async function request(connection, path, { method = "GET", body, signal } = {}, rateLimitRetries = 3) {
    let response;
    try {
      response = await fetchImpl(`${connection.endpoint}${path}`, {
        method,
        headers: {
          ...authHeaders(connection.apiKey),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal,
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
      throw liteLLMError(
        "litellm_network_error",
        "Could not reach the LiteLLM proxy. Check the address and that it allows this editor's origin (CORS).",
        { detail: error?.message },
      );
    }
    // A 429 while polling or listing models is not a failed generation:
    // wait out Retry-After and ask again. Submits are never retried.
    if (response.status === 429 && method === "GET" && rateLimitRetries > 0) {
      await sleep(retryAfterMs(response) ?? pollIntervalMs, signal);
      return request(connection, path, { method, body, signal }, rateLimitRetries - 1);
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      const detail = errorMessage(payload, "");
      if (response.status === 401 || response.status === 403) {
        throw liteLLMError("litellm_unauthorized", "The LiteLLM proxy rejected this API key. Check the key and try again.", { status: response.status, detail });
      }
      if (response.status === 429) {
        throw liteLLMError("litellm_rate_limited", "The LiteLLM proxy is rate limiting requests. Wait a moment and try again.", { status: response.status, detail });
      }
      throw liteLLMError("litellm_request_failed", detail || `LiteLLM request failed (${response.status}).`, { status: response.status, detail });
    }
    return response;
  }

  async function requestJson(connection, path, options) {
    const response = await request(connection, path, options);
    return (await response.json().catch(() => null)) ?? {};
  }

  async function downloadBlob(response, kind) {
    const blob = await response.blob();
    if (!blob.size) throw liteLLMError("litellm_download_failed", `LiteLLM returned an empty ${kind}.`);
    return blob;
  }

  async function imageBlob(connection, item, signal) {
    if (typeof item?.b64_json === "string" && item.b64_json) return dataUrlToBlob(item.b64_json);
    if (typeof item?.url !== "string" || !item.url) return null;
    const url = new URL(item.url, connection.endpoint);
    // The key goes only to the proxy, never to a provider's storage host.
    const sameOrigin = url.origin === new URL(connection.endpoint).origin;
    try {
      return await retryRead(async () => {
        const response = await fetchImpl(url.href, { signal, ...(sameOrigin ? { headers: authHeaders(connection.apiKey) } : {}) });
        if (!response.ok) throw liteLLMError("litellm_download_failed", `Could not download the generated image (${response.status}).`, { status: response.status });
        return await downloadBlob(response, "image");
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw liteLLMError("litellm_download_failed", "Could not download the generated image.", { detail: error?.message });
    }
  }

  async function generateImage(connection, { model, prompt, ratio }, signal) {
    const body = { model, prompt, n: 1 };
    if (IMAGE_SIZES[ratio]) body.size = IMAGE_SIZES[ratio];
    const answer = await requestJson(connection, "/v1/images/generations", { method: "POST", body, signal });
    const items = Array.isArray(answer.data) ? answer.data : [];
    const blobs = [];
    for (const item of items) {
      const blob = await imageBlob(connection, item, signal);
      if (blob) blobs.push(blob);
    }
    return { blobs, generationId: String(answer.created || "") };
  }

  async function generateVideo(connection, { model, prompt, ratio, duration }, signal, onState) {
    const body = { model, prompt };
    if (VIDEO_SIZES[ratio]) body.size = VIDEO_SIZES[ratio];
    if (Number.isFinite(duration) && duration > 0) body.seconds = String(Math.round(duration));
    let video = await requestJson(connection, "/v1/videos", { method: "POST", body, signal });
    if (!video?.id) throw liteLLMError("litellm_request_failed", "LiteLLM did not return a video id.");
    const videoId = String(video.id);
    const videoPath = `/v1/videos/${encodeURIComponent(videoId)}`;
    // The poll limit also covers a stalled status request or Retry-After
    // wait: both run on a signal that aborts at the deadline.
    const pollController = new AbortController();
    const pollSignal = pollController.signal;
    const onAbort = () => pollController.abort(signal.reason);
    if (signal?.aborted) onAbort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => pollController.abort(
      liteLLMError("litellm_generation_timeout", `LiteLLM video ${videoId} did not finish in time.`),
    ), maxPollMs);
    try {
      while (video.status !== "completed" && !FAILED_STATUSES.has(video.status)) {
        if (!RUNNING_STATUSES.has(video.status)) {
          throw liteLLMError("litellm_request_failed", `LiteLLM video ${videoId} answered an unknown status (${video.status}).`);
        }
        onState?.("running");
        await sleep(pollIntervalMs, pollSignal);
        const update = await retryRead(
          () => requestJson(connection, videoPath, { signal: pollSignal }),
          (attempt) => sleep(pollIntervalMs * attempt, pollSignal),
        );
        // An answer cut off on the way has no status: keep the last one.
        video = { ...video, ...update };
      }
    } catch (error) {
      if (pollSignal.aborted && !signal?.aborted) throw pollSignal.reason;
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    if (FAILED_STATUSES.has(video.status)) {
      const detail = errorMessage(video, "");
      throw liteLLMError("litellm_generation_failed", detail || `LiteLLM video ${videoId} ${video.status}.`, { detail });
    }
    try {
      const blob = await retryRead(async () => {
        const content = await request(connection, `${videoPath}/content`, { signal });
        return await downloadBlob(content, "video");
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
      return { blobs: [blob], generationId: videoId };
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code === "litellm_unauthorized" || error?.code === "litellm_download_failed") throw error;
      throw liteLLMError("litellm_download_failed", "The video was generated but could not be downloaded. Try again.", { status: error?.status, detail: error?.detail || error?.message });
    }
  }

  return {
    async connect({ config, signal }) {
      const connection = { endpoint: normalizeLiteLLMEndpoint(config?.endpoint), apiKey: String(config?.apiKey || "").trim() };
      // /v1/model/info lists only the models this key may use, with the mode
      // each one is configured for.
      const info = await requestJson(connection, "/v1/model/info", { signal });
      const entries = Array.isArray(info.data) ? info.data : [];
      const imageModels = uniqueModels(entries, "image_generation");
      const videoModels = uniqueModels(entries, "video_generation");
      if (!imageModels.length && !videoModels.length) {
        throw liteLLMError("litellm_no_models", "This LiteLLM proxy has no image or video generation models for this key.");
      }
      return { state: "connected", ...connection, imageModels, videoModels };
    },

    async generate({ request: job, connection, signal, onState }) {
      const prompt = String(job.prompt || "").trim();
      if (!prompt) throw liteLLMError("litellm_prompt_required", "Describe what to generate first.");
      const model = String(job.model || "").trim();
      if (!model) throw liteLLMError("litellm_model_required", "Choose a model first.");
      const isVideo = job.mode === "text-to-video";
      const kind = isVideo ? "video" : "image";
      const params = { model, prompt, ratio: String(job.ratio || "16:9"), duration: Number(job.duration) };
      const { blobs, generationId } = isVideo
        ? await generateVideo(connection, params, signal, onState)
        : await generateImage(connection, params, signal);
      if (!blobs.length) throw liteLLMError("litellm_no_result", `LiteLLM finished without a downloadable ${kind}.`);

      return {
        outputs: blobs.map((blob, index) => {
          const mimeType = blob.type || (isVideo ? "video/mp4" : "image/png");
          const extension = isVideo ? "mp4" : extensionForImageMime(mimeType);
          return {
            type: kind,
            blob,
            mimeType,
            fileName: `${prompt.slice(0, 34) || "LiteLLM generation"}${blobs.length > 1 ? `-${index + 1}` : ""}.${extension}`,
            ...(isVideo ? { durationSeconds: params.duration || 0 } : {}),
            prompt,
            providerLabel: `LiteLLM - ${model}`,
            provenance: {
              provider: "LiteLLM",
              model,
              generationId,
              generatedAt: new Date().toISOString(),
            },
          };
        }),
      };
    },
  };
}
