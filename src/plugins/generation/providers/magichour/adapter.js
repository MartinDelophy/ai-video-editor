import { referenceInput, putSignedMedia, referenceError, videoExtension } from "../../referenceVideo.js";
import { extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

export const MAGIC_HOUR_API_BASE = "https://api.magichour.ai/v1";
// "default" lets Magic Hour pick a model the connected account can use.
export const MAGIC_HOUR_MODEL = "default";

const DONE_STATUSES = new Set(["complete"]);
const FAILED_STATUSES = new Set(["error", "canceled"]);
const RATIOS = new Set(["16:9", "9:16", "1:1"]);
const MAX_RETRIES = 3;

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
function magicHourError(code, message, { status, detail } = {}) {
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

function outputUrls(project) {
  if (!Array.isArray(project?.downloads)) return [];
  return project.downloads.map((item) => item?.url).filter((url) => typeof url === "string" && url.trim());
}

export function createMagicHourAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 3_000,
  maxPollMs = 600_000,
} = {}) {
  // Every request here is safe to repeat: reads have no side effects, and Magic
  // Hour returns the original project when a create repeats its Idempotency-Key.
  async function send(apiKey, url, { method = "GET", body, signal, idempotencyKey } = {}, deadline = Infinity) {
    for (let attempt = 0; ; attempt += 1) {
      let response;
      let failure;
      try {
        response = await fetchImpl(url, {
          method,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
            ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal,
        });
      } catch (error) {
        if (error?.name === "AbortError" || signal?.aborted) throw error;
        failure = magicHourError(
          "magichour_network_error",
          "Could not reach Magic Hour. Check your connection and try again.",
          { detail: error?.message },
        );
      }
      const retryable = failure || response.status === 429 || response.status >= 500;
      if (!retryable) return response;
      const wait = (response && retryAfterMs(response)) ?? pollIntervalMs * (attempt + 1);
      if (attempt >= MAX_RETRIES || Date.now() + wait >= deadline) {
        if (failure) throw failure;
        return response;
      }
      await sleep(wait, signal);
    }
  }

  async function requestJson(apiKey, url, options, deadline) {
    const response = await send(apiKey, url, options, deadline);
    const payload = await response.json().catch(() => null);
    if (response.ok) return payload ?? {};
    const detail = errorMessage(payload, "");
    if (response.status === 401 || response.status === 403) {
      throw magicHourError(
        "magichour_unauthorized",
        "Magic Hour rejected this API key. Check the key and try again.",
        { status: response.status, detail },
      );
    }
    if (response.status === 402) {
      throw magicHourError(
        "magichour_insufficient_credits",
        "This Magic Hour account does not have enough credits.",
        { status: response.status, detail },
      );
    }
    if (response.status === 429) {
      throw magicHourError(
        "magichour_rate_limited",
        "Magic Hour is rate limiting requests. Wait a moment and try again.",
        { status: response.status, detail },
      );
    }
    throw magicHourError(
      "magichour_request_failed",
      `Magic Hour request failed (${response.status}).`,
      { status: response.status, detail },
    );
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) {
        throw magicHourError("magichour_api_key_required", "Enter your Magic Hour API key to connect.");
      }
      await requestJson(apiKey, `${MAGIC_HOUR_API_BASE}/account`, { signal });
      return { state: "connected", endpoint: MAGIC_HOUR_API_BASE, apiKey };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) {
        throw magicHourError("magichour_api_key_required", "Connect Magic Hour with your API key first.");
      }
      const prompt = String(request.prompt || "").trim();
      if (!prompt) throw magicHourError("magichour_prompt_required", "Describe what to generate first.");
      const reference = referenceInput("magichour", request, connection);
      const isVideo = Boolean(reference) || request.mode === "text-to-video";
      const model = reference ? request.model : MAGIC_HOUR_MODEL;
      const ratio = String(request.ratio || "16:9");
      const input = {
        model,
        style: { prompt },
        ...(RATIOS.has(ratio) ? { aspect_ratio: ratio } : {}),
        ...(isVideo ? { end_seconds: Number(request.duration) || 5 } : { image_count: 1 }),
      };

      const deadline = Date.now() + maxPollMs;
      if (reference) {
        let path = reference;
        if (reference instanceof Blob) {
          const upload = await requestJson(apiKey, MAGIC_HOUR_API_BASE + "/files/upload-urls", {
            method: "POST", body: { items: [{ type: "video", extension: videoExtension(reference) }] }, signal,
          }, deadline);
          const item = upload.items?.[0];
          if (!item?.file_path) throw referenceError("uploadFailed");
          await putSignedMedia(fetchImpl, item.upload_url, reference, signal);
          path = item.file_path;
        }
        input.references = [{ name: "clip", file_path: path }];
        input.style.prompt = /(^|\s)@clip\b/.test(prompt) ? prompt : "@clip " + prompt;
        input.resolution = request.resolution;
        signal?.throwIfAborted();
      }
      const created = await requestJson(apiKey, `${MAGIC_HOUR_API_BASE}/${isVideo ? "text-to-video" : "ai-image-generator"}`, {
        method: "POST",
        body: input,
        signal,
        idempotencyKey: crypto.randomUUID(),
      }, deadline);
      if (!created?.id) {
        throw magicHourError("magichour_request_failed", "Magic Hour did not return a project id.");
      }

      const projectUrl = `${MAGIC_HOUR_API_BASE}/${isVideo ? "video" : "image"}-projects/${encodeURIComponent(created.id)}`;
      let generation = created;
      while (!DONE_STATUSES.has(generation.status) && !FAILED_STATUSES.has(generation.status)) {
        if (Date.now() >= deadline) {
          throw magicHourError(
            "magichour_generation_timeout",
            `Magic Hour generation ${created.id} did not finish in time.`,
          );
        }
        onState?.("running");
        await sleep(pollIntervalMs, signal);
        generation = await requestJson(apiKey, projectUrl, { signal }, deadline);
      }
      if (FAILED_STATUSES.has(generation.status)) {
        const detail = generation.error?.message;
        throw magicHourError(
          "magichour_generation_failed",
          detail || `Magic Hour generation ${created.id} failed.`,
          { detail },
        );
      }

      const kind = isVideo ? "video" : "image";
      const urls = outputUrls(generation);
      if (!urls.length) {
        throw magicHourError(
          "magichour_no_result",
          "Magic Hour completed without a downloadable result URL.",
        );
      }

      const outputs = [];
      for (const [index, url] of urls.entries()) {
        let blob;
        try {
          blob = await retryRead(async () => {
            const response = await fetchImpl(url, { signal });
            if (!response.ok) {
              throw magicHourError(
                "magichour_download_failed",
                `Could not download the generated ${kind} (${response.status}).`,
                { status: response.status },
              );
            }
            const file = await response.blob();
            if (!file.size) {
              throw magicHourError("magichour_download_failed", `Magic Hour returned an empty ${kind}.`);
            }
            return file;
          }, (attempt) => sleep(pollIntervalMs * attempt, signal));
        } catch (error) {
          if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
          throw magicHourError(
            "magichour_download_failed",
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
          fileName: `${prompt.slice(0, 34) || "Magic Hour generation"}${urls.length > 1 ? `-${index + 1}` : ""}.${extension}`,
          ...(isVideo ? { durationSeconds: Number(request.duration) || 0 } : {}),
          prompt,
          providerLabel: "Magic Hour",
          provenance: {
            provider: "Magic Hour",
            model,
            generationId: created.id,
            generatedAt: new Date().toISOString(),
          },
        });
      }
      return { outputs };
    },
  };
}
