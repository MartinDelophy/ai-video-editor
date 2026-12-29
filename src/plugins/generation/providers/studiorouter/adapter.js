import { REFERENCE_MODE, referenceInput, publicVideoUrl, referenceError } from "../../referenceVideo.js";
import { extensionForImageMime } from "../../host.js";
import { retryRead } from "../shared/retry.js";

export const STUDIO_ROUTER_API_BASE = "https://api.studiorouter.com/v1";

const API_MODES = { "text-to-image": "text_to_image", "text-to-video": "text", "image-to-video": "first_frame", [REFERENCE_MODE]: "reference" };
const PENDING_STATUSES = new Set(["queued", "running"]);
const MAX_TRIES = 3;
const MAX_RETRY_AFTER_MS = 60_000;
const DOWNLOAD_FAILED = "Could not download the finished file.";

const abortError = () => new DOMException("Aborted", "AbortError");

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timeoutId);
      reject(abortError());
    };
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// Tells two pictures apart even when their name, size and date match.
async function contentHash(file) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Stable codes let the UI show a localized message. `retry` marks an answer
// that settles nothing, so the same request may be sent again.
function studioRouterError(code, message, { status, retry = false, retryAfterMs = 0 } = {}) {
  const error = new Error(message);
  error.code = code;
  error.retry = retry;
  error.retryAfterMs = retryAfterMs;
  if (status) error.status = status;
  return error;
}

// Keeps the models that can do at least one of the editor's modes, with the
// settings each mode takes.
function usableModels(list) {
  return (Array.isArray(list?.data) ? list.data : []).map((model) => ({
    id: model.id,
    label: model.name || model.id,
    defaultResolution: model.defaults?.resolution,
    modes: Object.fromEntries(Object.entries(API_MODES).flatMap(([mode, apiMode]) => {
      const found = model.modes?.find((item) => item.mode === apiMode);
      if (mode === REFERENCE_MODE && !(found?.controls?.max_reference_videos > 0)) return [];
      return found ? [[mode, {
        ...(mode === REFERENCE_MODE ? { minSeconds: found.controls.min_input_video_seconds, maxSeconds: found.controls.max_input_video_seconds } : {}),
        resolutions: found.resolutions || [],
        ratios: found.aspect_ratios || [],
        minDuration: found.duration?.min,
        maxDuration: found.duration?.max,
      }]] : [];
    })),
  })).filter((model) => Object.keys(model.modes).length);
}

export function createStudioRouterAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 2_000,
  maxWaitMs = 2 * 60 * 60_000,
} = {}) {
  // Generations whose result has not arrived, by their settings. The same
  // request picks one up instead of starting, and paying for, another.
  const unresolved = new Map();
  let activeRun = null;

  async function requestJson(apiKey, path, { method = "GET", headers, body, signal } = {}) {
    let response;
    let payload;
    try {
      response = await fetchImpl(`${STUDIO_ROUTER_API_BASE}${path}`, {
        method,
        headers: { Authorization: `Bearer ${apiKey}`, ...headers },
        ...(body ? { body } : {}),
        signal,
      });
      payload = await response.json();
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
    }
    if (response?.ok && payload) return payload;
    const status = response?.status;
    const refusal = payload?.error;
    const retryAfterMs = Math.min((Number(response?.headers.get("Retry-After")) || 0) * 1000, MAX_RETRY_AFTER_MS);
    if (!refusal?.message || status >= 500) {
      throw studioRouterError("studiorouter_network_error", "Could not reach Studio Router. Try again.", { status, retry: true, retryAfterMs });
    }
    if (status === 401) {
      throw studioRouterError("studiorouter_unauthorized", "Studio Router rejected this API key.", { status });
    }
    if (refusal.code === "insufficient_credits" || refusal.code === "not_funded") {
      throw studioRouterError("studiorouter_insufficient_credits", "This Studio Router account does not have enough credit.", { status });
    }
    if (refusal.code === "rate_limited") {
      throw studioRouterError("studiorouter_rate_limited", "Studio Router is rate limiting requests.", { status, retry: true, retryAfterMs });
    }
    throw studioRouterError("studiorouter_refused", String(refusal.message).slice(0, 300), { status });
  }

  async function submit(apiKey, body, pending, signal) {
    let lastError;
    for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
      if (lastError) await sleep(Math.max(pollIntervalMs * (attempt - 1), lastError.retryAfterMs), signal);
      try {
        const job = await requestJson(apiKey, "/generations", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": pending.idempotencyKey },
          body: JSON.stringify(body),
          signal,
        });
        if (job.id) return job.id;
        lastError = studioRouterError("studiorouter_network_error", "Studio Router sent no job id.");
      } catch (error) {
        if (!error.retry) throw error;
        lastError = error;
      }
      if (lastError.code !== "studiorouter_rate_limited") pending.unclear = true;
    }
    if (!pending.unclear) throw lastError;
    throw studioRouterError("studiorouter_unresolved", "Studio Router did not confirm whether this generation was started.");
  }

  async function waitForEnd(apiKey, id, { signal, onState }) {
    const startedAt = Date.now();
    let job = { status: "queued" };
    while (PENDING_STATUSES.has(job.status)) {
      if (Date.now() - startedAt > maxWaitMs) {
        throw studioRouterError("studiorouter_unresolved", `Studio Router did not report the end of ${id} in time.`);
      }
      onState?.(job.status);
      let waitMs = pollIntervalMs;
      try {
        // The API holds the answer until the job ends, for up to 50 seconds.
        const answer = await requestJson(apiKey, `/jobs/${encodeURIComponent(id)}?wait=50`, { signal });
        if (answer.status) job = answer;
      } catch (error) {
        // The generation goes on while one status check fails.
        if (!error.retry) throw error;
        waitMs = Math.max(waitMs, error.retryAfterMs);
      }
      if (PENDING_STATUSES.has(job.status)) await sleep(waitMs, signal);
    }
    return job;
  }

  // The API key is not sent with a download.
  async function download(url, signal) {
    try {
      return await retryRead(async () => {
        const response = await fetchImpl(url, { signal });
        if (!response.ok) throw studioRouterError("studiorouter_download_failed", DOWNLOAD_FAILED, { status: response.status });
        const blob = await response.blob();
        if (!blob.size) throw studioRouterError("studiorouter_download_failed", DOWNLOAD_FAILED);
        return blob;
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw studioRouterError("studiorouter_download_failed", DOWNLOAD_FAILED);
    }
  }

  // Safe to repeat. A generation that has started answers 409.
  async function cancelJob(apiKey, id) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await requestJson(apiKey, `/jobs/${encodeURIComponent(id)}/cancel`, { method: "POST" });
      } catch (error) {
        if (!error.retry || attempt >= MAX_TRIES) throw error;
        await sleep(Math.max(pollIntervalMs * attempt, error.retryAfterMs));
      }
    }
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) throw studioRouterError("studiorouter_api_key_required", "Enter your Studio Router API key to connect.");
      // The model list is public, so the key is checked on the balance.
      await requestJson(apiKey, "/balance", { signal });
      const models = usableModels(await requestJson(apiKey, "/models", { signal }));
      return { state: "connected", endpoint: STUDIO_ROUTER_API_BASE, apiKey, models };
    },

    async disconnect() {
      unresolved.clear();
    },

    // Resolves to false when the generation has started: it then finishes and is charged.
    async cancel({ connection }) {
      const run = activeRun;
      if (!run) return true;
      run.cancelAsked = true;
      try {
        if (run.submission) await cancelJob(connection.apiKey, await run.submission);
        run.canceled = true;
      } catch (error) {
        // The status check may have reported the cancel first.
        if (run.canceled) return true;
        run.cancelAsked = false;
        if (error?.status === 409) return false;
        throw error;
      }
      return true;
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw studioRouterError("studiorouter_api_key_required", "Connect Studio Router with your API key first.");
      const prompt = String(request.prompt || "").trim();
      const isVideo = request.mode !== "text-to-image";
      const image = request.mode === "image-to-video" ? request.image : null;
      const reference = referenceInput("studiorouter", request, connection);
      const media = reference || image;
      const options = { resolution: request.resolution };
      // A model that lists no lengths gets its default one.
      if (isVideo && request.duration) options.duration = Number(request.duration);
      // Without a ratio, a clip made from a picture keeps the picture's shape.
      if (!image && request.ratio) options.aspect_ratio = request.ratio;
      const body = { model: request.model, mode: API_MODES[request.mode], prompt, options };

      const run = { cancelAsked: false, canceled: false, submission: null };
      activeRun = run;
      const settings = JSON.stringify([body, media instanceof Blob ? await contentHash(media) : media]);
      const pending = unresolved.get(settings) || { idempotencyKey: crypto.randomUUID() };
      unresolved.set(settings, pending);
      let job;
      let blob;
      try {
        if (media && !pending.id) {
          pending.mediaUrl ??= typeof media === "string" ? media : (await requestJson(apiKey, "/files", {
            method: "POST",
            headers: { "Content-Type": media.type },
            body: media,
            signal,
          })).url;
          if (reference && !publicVideoUrl(pending.mediaUrl)) {
            delete pending.mediaUrl;
            throw referenceError("uploadFailed");
          }
          if (!pending.mediaUrl) throw studioRouterError("studiorouter_network_error", "Studio Router did not confirm the picture. Try again.");
          body.inputs = reference ? { reference_videos: [pending.mediaUrl] } : { image: pending.mediaUrl };
        }
        if (run.canceled || signal?.aborted) throw abortError();
        run.submission = pending.id ? Promise.resolve(pending.id) : submit(apiKey, body, pending, signal);
        pending.id = await run.submission;
        pending.unclear = false;
        job = await waitForEnd(apiKey, pending.id, { signal, onState });
        if (job.status === "canceled" && run.cancelAsked) {
          run.canceled = true;
          throw abortError();
        }
        if (job.status !== "succeeded") {
          throw studioRouterError("studiorouter_generation_failed", String(job.error?.message || job.status).slice(0, 300));
        }
        const url = job.output?.[0]?.url;
        if (!url) throw studioRouterError("studiorouter_refused", "The finished file is no longer available.");
        blob = await download(url, signal);
      } catch (error) {
        // Nothing left to pick up, so the next try is new, unless an earlier
        // submit got no answer.
        const final = run.canceled || error?.code === "studiorouter_refused" || error?.code === "studiorouter_generation_failed";
        if (final && !pending.unclear) unresolved.delete(settings);
        // Disconnected while waiting: stop the job if it has not started yet.
        if (signal?.aborted && pending.id && !run.canceled) cancelJob(apiKey, pending.id).catch(() => {});
        throw error;
      } finally {
        if (activeRun === run) activeRun = null;
      }
      unresolved.delete(settings);

      const mimeType = blob.type || (isVideo ? "video/mp4" : "image/png");
      const extension = isVideo ? "mp4" : extensionForImageMime(mimeType);
      return {
        outputs: [{
          type: isVideo ? "video" : "image",
          blob,
          mimeType,
          fileName: `${prompt.slice(0, 34) || "Studio Router generation"}.${extension}`,
          ...(options.duration ? { durationSeconds: options.duration } : {}),
          prompt,
          providerLabel: `Studio Router · ${body.model}`,
          provenance: {
            provider: "Studio Router",
            model: body.model,
            generationId: pending.id,
            generatedAt: new Date().toISOString(),
          },
        }],
      };
    },
  };
}
