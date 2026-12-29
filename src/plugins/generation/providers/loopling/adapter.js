import { referenceInput, referenceError } from "../../referenceVideo.js";
import { retryRead } from "../shared/retry.js";

export const LOOPLING_API_BASE = "https://loopling.ai/v1";

const MAX_TRIES = 3;
const DEADLINE_GRACE_MS = 60_000;
const FALLBACK_WAIT_MS = 2 * 60 * 60_000;
const DOWNLOAD_FAILED = "Could not download the finished clip.";
const ENDED_STATUSES = new Set(["succeeded", "failed", "cancelled"]);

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

// Stable codes let the UI show a localized message. `unclear` marks a request
// whose outcome is not known.
function looplingError(code, message, { status, unclear = false, retryAfterMs = 0 } = {}) {
  const error = new Error(message);
  error.code = code;
  error.unclear = unclear;
  error.retryAfterMs = retryAfterMs;
  if (status) error.status = status;
  return error;
}

function modelsOnSale(list) {
  return (Array.isArray(list?.data) ? list.data : [])
    .filter((model) => model.type === "video" && model.available && Array.isArray(model.constraints?.resolutions) && model.constraints.duration_seconds)
    .map(({ id, label, availability, constraints }) => ({
      id,
      label: label || id,
      resolutions: constraints.resolutions.filter((item) => availability?.resolutions?.[item] !== false),
      ratios: (constraints.aspect_ratios || []).filter((item) => item !== "adaptive"),
      minDuration: constraints.duration_seconds.min,
      maxDuration: constraints.duration_seconds.max,
      firstFrame: constraints.frames !== false,
      ...(constraints.references?.videos > 0 ? {
        referenceVideo: {
          min: constraints.reference_seconds?.video?.min ?? 2,
          perOutputSecond: constraints.reference_video_seconds?.per_output_second,
          max: constraints.reference_seconds?.video?.max ?? constraints.reference_video_seconds?.max_total ?? (id.startsWith("seedance-2.0") ? 15 : 30),
        },
      } : {}),
    }))
    .filter((model) => model.resolutions.length);
}

export function createLooplingAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 5_000,
} = {}) {
  // Requests that may still have a clip at loopling, by their body. The same
  // request picks that clip up instead of starting, and paying for, another.
  const unresolved = new Map();

  async function requestJson(apiKey, path, { method = "GET", json, form, idempotencyKey, signal } = {}) {
    let response;
    let payload;
    try {
      response = await fetchImpl(`${LOOPLING_API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(json ? { "Content-Type": "application/json" } : {}),
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        ...(json || form ? { body: json || form } : {}),
        signal,
      });
      payload = await response.json();
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
    }
    if (response?.ok && payload) return payload;
    const status = response?.status;
    // In seconds. Cut to the grace time, so one answer cannot hold the job past its deadline.
    const retryAfterMs = Math.min((Number(response?.headers.get("Retry-After")) || 0) * 1000, DEADLINE_GRACE_MS);
    const refusal = payload?.error?.type && payload.error.message;
    // An error in loopling's own format is final and costs nothing, except 409
    // and 500. Those, a gateway page and no answer leave the outcome open.
    if (!refusal || status === 409 || status === 500) {
      throw looplingError("loopling_network_error", "Could not reach loopling. Try again.", { status, unclear: true, retryAfterMs });
    }
    if (status === 401) {
      throw looplingError("loopling_unauthorized", "loopling rejected this API key.", { status });
    }
    throw looplingError("loopling_refused", String(refusal).slice(0, 300), { status, retryAfterMs });
  }

  async function submit(apiKey, json, pending, signal) {
    for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
      if (attempt > 1) await sleep(pollIntervalMs * (attempt - 1), signal);
      try {
        const { id } = await requestJson(apiKey, "/video/generations", {
          method: "POST",
          json,
          idempotencyKey: pending.idempotencyKey,
          signal,
        });
        if (id) return id;
      } catch (error) {
        if (!error.unclear) throw error;
      }
      pending.unclear = true;
    }
    throw looplingError("loopling_unresolved", "loopling did not confirm whether this clip was started.");
  }

  async function waitForEnd(apiKey, submitted, { signal, onState, onProgress }) {
    const startedAt = Date.now();
    let generation = submitted;
    let maxWaitMs = FALLBACK_WAIT_MS;
    let retryAfterMs = 0;
    while (!ENDED_STATUSES.has(generation.status)) {
      // The API says how long a clip may take, and may move that later. The span
      // is used, not the time of day, so a wrong local clock does no harm.
      const span = Date.parse(generation.deadline_at) - Date.parse(generation.created_at);
      if (span > 0) maxWaitMs = span + DEADLINE_GRACE_MS;
      if (Date.now() - startedAt > maxWaitMs) {
        throw looplingError("loopling_unresolved", `loopling did not report the end of ${submitted.id} in time.`);
      }
      onState?.(generation.status === "queued" ? "queued" : "running");
      onProgress?.(generation.progress);
      await sleep(Math.max(pollIntervalMs, (generation.estimated_seconds || 0) * 100, retryAfterMs), signal);
      retryAfterMs = 0;
      try {
        generation = await requestJson(apiKey, `/video/generations/${encodeURIComponent(submitted.id)}`, { signal });
      } catch (error) {
        // The clip goes on rendering while one status check fails.
        if (!error.unclear && error.status !== 429 && !(error.status > 500)) throw error;
        retryAfterMs = error.retryAfterMs;
      }
    }
    return generation;
  }

  // The link is signed: the API key is not sent to the storage host.
  async function download(url, signal) {
    try {
      return await retryRead(async () => {
        const response = await fetchImpl(url, { signal });
        if (!response.ok) throw looplingError("loopling_download_failed", DOWNLOAD_FAILED, { status: response.status });
        const blob = await response.blob();
        if (!blob.size) throw looplingError("loopling_download_failed", DOWNLOAD_FAILED);
        return blob;
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw looplingError("loopling_download_failed", DOWNLOAD_FAILED);
    }
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) throw looplingError("loopling_api_key_required", "Enter your loopling API key to connect.");
      // The model list is public, so the key is checked on the account endpoint.
      await requestJson(apiKey, "/me", { signal });
      const models = modelsOnSale(await requestJson(apiKey, "/models", { signal }));
      return { state: "connected", endpoint: LOOPLING_API_BASE, apiKey, models };
    },

    async disconnect() {
      unresolved.clear();
    },

    async generate({ request, connection, signal, onState, onProgress }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw looplingError("loopling_api_key_required", "Connect loopling with your API key first.");
      const prompt = String(request.prompt || "").trim();
      const body = {
        model: request.model,
        prompt,
        resolution: request.resolution,
        aspect_ratio: request.ratio,
        duration: Number(request.duration),
        // Tells loopling which app sent the request. Nothing about the user.
        metadata: { client: "ai-video-editor" },
      };
      const video = referenceInput("loopling", request, connection);
      if (video) {
        let url = video;
        if (video instanceof Blob) {
          const form = new FormData();
          form.append("file", video);
          const file = await requestJson(apiKey, "/files", { method: "POST", form, signal });
          if (!file.id) throw referenceError("uploadFailed");
          url = file.id;
        }
        body.reference_video_urls = [url];
        signal?.throwIfAborted();
      } else if (request.mode === "image-to-video") {
        const form = new FormData();
        form.append("file", request.image);
        const file = await requestJson(apiKey, "/files", { method: "POST", form, signal });
        // Without its first frame the request would be a paid text-to-video clip.
        if (!file.id) throw looplingError("loopling_network_error", "loopling did not confirm the first frame. Try again.");
        // The same bytes get the same id, so a repeated request has the same body.
        body.first_frame_url = file.id;
      }

      const json = JSON.stringify(body);
      const pending = unresolved.get(json) || { idempotencyKey: crypto.randomUUID() };
      unresolved.set(json, pending);
      let generation;
      let blob;
      try {
        pending.id ??= await submit(apiKey, json, pending, signal);
        pending.unclear = false;
        generation = await waitForEnd(apiKey, { id: pending.id }, { signal, onState, onProgress });
        if (generation.status !== "succeeded") {
          const detail = String(generation.error?.message || generation.status).slice(0, 300);
          throw looplingError("loopling_generation_failed", detail);
        }
        if (!generation.video?.url) throw looplingError("loopling_refused", "The finished clip is no longer available.");
        blob = await download(generation.video.url, signal);
      } catch (error) {
        // Refused or failed: there is nothing to pick up, so the next try is new.
        // A refusal says nothing about an earlier try that got no answer.
        const final = error?.code === "loopling_refused" || error?.code === "loopling_generation_failed";
        if (final && !pending.unclear) unresolved.delete(json);
        throw error;
      }
      unresolved.delete(json);

      return {
        outputs: [{
          type: "video",
          blob,
          mimeType: blob.type || "video/mp4",
          fileName: `${prompt.slice(0, 34) || "loopling generation"}.mp4`,
          durationSeconds: body.duration,
          prompt,
          providerLabel: `loopling · ${body.model}`,
          provenance: {
            provider: "loopling",
            model: body.model,
            generationId: pending.id,
            generatedAt: new Date().toISOString(),
          },
        }],
      };
    },
  };
}
