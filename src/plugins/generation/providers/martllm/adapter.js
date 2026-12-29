import { referenceInput, mediaDataUrl } from "../../referenceVideo.js";
import { extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

export const MARTLLM_API_BASE = "https://api.martllm.com/v1";
const MARTLLM_ORIGIN = new URL(MARTLLM_API_BASE).origin;
// best-price:* names resolve to the lowest-priced model that can take the
// request right now; the reply names the model that was used.
export const MARTLLM_IMAGE_MODEL = "best-price:image";
export const MARTLLM_VIDEO_MODEL = "best-price:text-to-video";

const RUNNING_STATUSES = new Set(["queued", "submitting", "running"]);
const FAILED_STATUSES = new Set(["failed", "canceled", "expired"]);
const RATIOS = new Set(["16:9", "9:16", "1:1", "4:3", "3:4"]);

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
  const detail = payload?.error?.message || payload?.error || payload?.message;
  return typeof detail === "string" && detail.trim() ? detail : fallback;
}

// Stable codes let the UI show a localized message; the API's own message
// (which says what to change) is kept on `detail`.
function martLLMError(code, message, { status, detail } = {}) {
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

// Result links live on api.martllm.com and need the same key. The key is only
// ever sent to that origin, never to another host.
function resolveResultUrl(url) {
  const resolved = new URL(url, MARTLLM_ORIGIN);
  return { href: resolved.href, sameOrigin: resolved.origin === MARTLLM_ORIGIN };
}

export function createMartLLMAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 5_000,
  maxPollMs = 1_200_000,
} = {}) {
  async function requestJson(apiKey, url, { method = "GET", body, signal } = {}, rateLimitRetries = 3) {
    let response;
    try {
      response = await fetchImpl(url, {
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
      throw martLLMError(
        "martllm_network_error",
        "Could not reach MartLLM. Check your connection and try again.",
        { detail: error?.message },
      );
    }
    // A 429 while polling or checking the key is not a failed generation:
    // wait out Retry-After and ask again. Submits are never retried.
    if (response.status === 429 && method === "GET" && rateLimitRetries > 0) {
      await sleep(retryAfterMs(response) ?? pollIntervalMs, signal);
      return requestJson(apiKey, url, { method, body, signal }, rateLimitRetries - 1);
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = errorMessage(payload, "");
      if (response.status === 401 || response.status === 403) {
        throw martLLMError("martllm_unauthorized", "MartLLM rejected this API key. Check the key and try again.", { status: response.status, detail });
      }
      if (response.status === 402) {
        throw martLLMError("martllm_insufficient_credits", "This MartLLM account does not have enough balance. Top up and try again.", { status: response.status, detail });
      }
      if (response.status === 429) {
        throw martLLMError("martllm_rate_limited", "MartLLM is rate limiting requests. Wait a moment and try again.", { status: response.status, detail });
      }
      throw martLLMError("martllm_request_failed", detail || `MartLLM request failed (${response.status}).`, { status: response.status, detail });
    }
    return payload ?? {};
  }

  async function download(apiKey, url, kind, signal) {
    try {
      const { href, sameOrigin } = resolveResultUrl(url);
      return await retryRead(async () => {
        const response = await fetchImpl(href, { signal, ...(sameOrigin ? { headers: { Authorization: `Bearer ${apiKey}` } } : {}) });
        if (!response.ok) {
          throw martLLMError("martllm_download_failed", `Could not download the generated ${kind} (${response.status}).`, { status: response.status });
        }
        const blob = await response.blob();
        if (!blob.size) throw martLLMError("martllm_download_failed", `MartLLM returned an empty ${kind}.`);
        return blob;
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw martLLMError("martllm_download_failed", `Could not download the generated ${kind}.`, { detail: error?.message });
    }
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) throw martLLMError("martllm_api_key_required", "Enter your MartLLM API key to connect.");
      // /v1/balance needs a valid key (a bad one gets a 401) and costs nothing.
      await requestJson(apiKey, `${MARTLLM_API_BASE}/balance`, { signal });
      return { state: "connected", endpoint: MARTLLM_API_BASE, apiKey };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw martLLMError("martllm_api_key_required", "Connect MartLLM with your API key first.");
      const prompt = String(request.prompt || "").trim();
      if (!prompt) throw martLLMError("martllm_prompt_required", "Describe what to generate first.");
      const reference = referenceInput("martllm", request, connection);
      const isVideo = Boolean(reference) || request.mode === "text-to-video";
      const kind = isVideo ? "video" : "image";
      const ratio = String(request.ratio || "16:9");
      const input = { model: isVideo ? MARTLLM_VIDEO_MODEL : MARTLLM_IMAGE_MODEL, prompt };
      if (reference) {
        input.model = request.model;
        input.reference_video_urls = [await mediaDataUrl(reference, signal)];
        input.resolution = request.resolution;
        input.aspect_ratio = ratio;
        signal?.throwIfAborted();
      } else if (RATIOS.has(ratio)) input.aspect_ratio = ratio;

      let generationId;
      let model;
      let urls;
      if (isVideo) {
        const duration = Number(request.duration);
        if (Number.isFinite(duration) && duration > 0) input.duration_seconds = Math.round(duration);
        let job = await requestJson(apiKey, `${MARTLLM_API_BASE}/video/generations`, { method: "POST", body: input, signal });
        if (!job?.id) throw martLLMError("martllm_request_failed", "MartLLM did not return a job id.");
        generationId = String(job.id);
        const jobUrl = `${MARTLLM_API_BASE}/video/generations/${encodeURIComponent(generationId)}`;
        // The poll limit also covers a stalled status request or Retry-After
        // wait: both run on a signal that aborts at the deadline.
        const pollController = new AbortController();
        const pollSignal = pollController.signal;
        const onAbort = () => pollController.abort(signal.reason);
        if (signal?.aborted) onAbort();
        signal?.addEventListener("abort", onAbort, { once: true });
        const timer = setTimeout(() => pollController.abort(
          martLLMError("martllm_generation_timeout", `MartLLM job ${generationId} did not finish in time.`),
        ), maxPollMs);
        try {
          while (job.status !== "succeeded" && !FAILED_STATUSES.has(job.status)) {
            if (!RUNNING_STATUSES.has(job.status)) {
              throw martLLMError("martllm_request_failed", `MartLLM job ${generationId} answered an unknown status (${job.status}).`);
            }
            onState?.("running");
            await sleep(pollIntervalMs, pollSignal);
            const update = await retryRead(
              () => requestJson(apiKey, jobUrl, { signal: pollSignal }),
              (attempt) => sleep(pollIntervalMs * attempt, pollSignal),
            );
            // An answer cut off on the way has no status: keep the last one.
            job = { ...job, ...update };
          }
        } catch (error) {
          // A cancelled or timed-out job is asked to stop; a job stopped
          // before it is made costs nothing.
          if (pollSignal.aborted) {
            fetchImpl(jobUrl, { method: "DELETE", headers: { Authorization: `Bearer ${apiKey}` } }).catch(() => {});
            if (!signal?.aborted) throw pollSignal.reason;
          }
          throw error;
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
        }
        if (FAILED_STATUSES.has(job.status)) {
          const detail = errorMessage(job, "");
          throw martLLMError("martllm_generation_failed", detail || `MartLLM job ${generationId} ${job.status}.`, { detail });
        }
        model = job.model || input.model;
        urls = (Array.isArray(job.results) ? job.results : []).map((item) => item?.url).filter((url) => typeof url === "string" && url);
      } else {
        input.n = 1;
        const answer = await requestJson(apiKey, `${MARTLLM_API_BASE}/images/generations`, { method: "POST", body: input, signal });
        model = answer.model || input.model;
        urls = (Array.isArray(answer.data) ? answer.data : []).map((item) => item?.url).filter((url) => typeof url === "string" && url);
        // A picture's link is /v1/media/artifacts/<job id>/<index>.
        generationId = urls[0]?.match(/\/media\/artifacts\/([^/]+)\//)?.[1] || String(answer.created || "");
      }
      if (!urls.length) throw martLLMError("martllm_no_result", `MartLLM finished without a downloadable ${kind}.`);

      const outputs = [];
      for (const [index, url] of urls.entries()) {
        const blob = await download(apiKey, url, kind, signal);
        const mimeType = blob.type || (isVideo ? "video/mp4" : "image/png");
        const extension = isVideo ? "mp4" : extensionForImageMime(mimeType);
        outputs.push({
          type: kind,
          blob,
          mimeType,
          fileName: `${prompt.slice(0, 34) || "MartLLM generation"}${urls.length > 1 ? `-${index + 1}` : ""}.${extension}`,
          ...(isVideo ? { durationSeconds: Number(request.duration) || 0 } : {}),
          prompt,
          providerLabel: `MartLLM · ${model}`,
          provenance: {
            provider: "MartLLM",
            model,
            generationId,
            generatedAt: new Date().toISOString(),
          },
        });
      }
      return { outputs };
    },
  };
}
