import { referenceInput, mediaDataUrl } from "../../referenceVideo.js";
import { retryRead } from "../shared/retry.js";

export const HARYAI_API_BASE = "https://api.haryai.com";

const TASKS_PATH = "/api/v3/contents/generations/tasks";
const MAX_WAIT_MS = 2 * 60 * 60_000;
const DOWNLOAD_FAILED = "Could not download the finished clip.";

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timeoutId);
      reject(signal.reason || new DOMException("Aborted", "AbortError"));
    };
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// Stable codes let the UI show a localized message. `unclear` marks a request
// whose outcome is not known.
function haryaiError(code, message, { status, unclear = false } = {}) {
  const error = new Error(message);
  error.code = code;
  error.unclear = unclear;
  if (status) error.status = status;
  return error;
}

const DASH_SUBMIT = "/api/v1/services/aigc/video-generation/video-synthesis";
const DASH_TASKS = "/api/v1/tasks";

// Keep the existing ModelArk text and first-frame selectors separate from
// the two DashScope reference models available to this particular key.
function videoModels(list) {
  const values = (options) => (Array.isArray(options) ? options.map((option) => String(option.value)) : []);
  return (Array.isArray(list?.data) ? list.data : [])
    .filter((model) => model.kind === "video" && model.api === "ark")
    .map((model) => ({
      id: model.id,
      label: model.display_name || model.id,
      resolutions: values(model.options?.resolution),
      durations: values(model.options?.duration_seconds),
    }))
    .filter((model) => model.resolutions.length && model.durations.length)
    .sort((a, b) => a.label.localeCompare(b.label));
}

async function toDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return `data:${blob.type || "image/png"};base64,${btoa(binary)}`;
}

export function createHaryAIAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 5_000,
} = {}) {
  // Tasks whose clip was not saved yet, by their request. The same request
  // picks that clip up instead of starting, and paying for, another.
  const unsaved = new Map();

  async function requestJson(apiKey, path, { method = "GET", body, signal } = {}) {
    let response;
    let payload;
    try {
      response = await fetchImpl(`${HARYAI_API_BASE}${path}`, {
        method,
        headers: { Authorization: `Bearer ${apiKey}`, ...(body ? { "Content-Type": "application/json" } : {}),
          ...(path === DASH_SUBMIT ? { "X-DashScope-Async": "enable" } : {}) },
        ...(body ? { body } : {}),
        signal,
      });
      payload = await response.json();
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
    }
    if (response?.ok && payload) return payload;
    const status = response?.status;
    // Kling models answer an empty balance with a bare { code, message }.
    const refusal = payload?.error?.message || payload?.message;
    if (!refusal || status >= 500) {
      throw haryaiError("haryai_network_error", "Could not reach HaryAI. Try again.", { status, unclear: true });
    }
    if (status === 401) throw haryaiError("haryai_unauthorized", "HaryAI rejected this API key.", { status });
    throw haryaiError("haryai_refused", String(refusal).slice(0, 300), { status });
  }

  // Sent once: the API has no idempotency key, so a repeat could be a second paid clip.
  // It takes no signal: a cancelled submit may still have started a clip, so its task ID
  // is waited for and kept, and the same request picks that clip up.
  async function submit(apiKey, body, dash) {
    let id;
    try {
      const response = await requestJson(apiKey, dash ? DASH_SUBMIT : TASKS_PATH, { method: "POST", body });
      id = dash ? response.output?.task_id : response.id;
    } catch (error) {
      if (!error.unclear) throw error;
    }
    if (!id) throw haryaiError("haryai_submit_unclear", "HaryAI did not confirm whether this clip was started.");
    return id;
  }

  async function waitForEnd(apiKey, taskId, { signal, onState, dash }) {
    const startedAt = Date.now();
    for (;;) {
      try {
        const task = await requestJson(apiKey, (dash ? DASH_TASKS : TASKS_PATH) + "/" + encodeURIComponent(taskId), { signal });
        if (dash) {
          const output = task.output;
          if (output?.task_status === "SUCCEEDED") return { status: "succeeded", content: output };
          if (["CANCELED", "FAILED", "UNKNOWN"].includes(output?.task_status)) return { status: "failed", error: output };
          task.status = output?.task_status === "PENDING" ? "queued" : "running";
        }
        if (task.status === "succeeded" || task.status === "failed") return task;
        onState?.(task.status === "queued" ? "queued" : "running");
      } catch (error) {
        // The clip goes on rendering while one status check fails.
        if (!error.unclear && error.status !== 429) throw error;
      }
      if (Date.now() - startedAt > MAX_WAIT_MS) {
        throw haryaiError("haryai_unresolved", `HaryAI did not report the end of ${taskId} in time.`);
      }
      await sleep(pollIntervalMs, signal);
    }
  }

  // The link needs no API key, so none is sent.
  async function download(url, signal) {
    try {
      return await retryRead(async () => {
        const response = await fetchImpl(url, { signal });
        if (!response.ok) throw haryaiError("haryai_download_failed", DOWNLOAD_FAILED, { status: response.status });
        const blob = await response.blob();
        if (!blob.size) throw haryaiError("haryai_download_failed", DOWNLOAD_FAILED);
        return blob;
      }, (attempt) => sleep(pollIntervalMs * attempt, signal));
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw haryaiError("haryai_download_failed", DOWNLOAD_FAILED);
    }
  }

  return {
    async connect({ config, signal }) {
      const apiKey = String(config?.apiKey || "").trim();
      if (!apiKey) throw haryaiError("haryai_api_key_required", "Enter your HaryAI API key to connect.");
      // Needs a valid key, and lists what this key may use.
      const catalog = await requestJson(apiKey, "/v1/models", { signal });
      const models = videoModels(catalog);
      const dashModels = (Array.isArray(catalog.data) ? catalog.data : [])
        .filter(item => item.kind === "video" && ["happywan", "wan3.0-video"].includes(item.id))
        .map(item => item.id);
      return { state: "connected", endpoint: HARYAI_API_BASE, apiKey, models, dashModels };
    },

    async disconnect() {
      unsaved.clear();
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw haryaiError("haryai_api_key_required", "Connect HaryAI with your API key first.");
      const prompt = String(request.prompt || "").trim();
      const content = [{ type: "text", text: prompt }];
      const fromImage = request.mode === "image-to-video";
      const video = referenceInput("haryai", request, connection);
      const dash = Boolean(video && connection.dashModels?.includes(request.model));
      const source = video && await mediaDataUrl(video, signal);
      if (video && !dash) {
        content.push({ type: "video_url", video_url: { url: source }, role: "reference_video" });
      } else if (fromImage) {
        content.push({ type: "image_url", image_url: { url: await toDataUrl(request.image) }, role: "first_frame" });
      }
      const body = JSON.stringify(dash ? {
        model: request.model,
        input: { prompt, media: [{ type: "reference_video", url: source }] },
        parameters: {
          ratio: request.ratio, resolution: request.resolution, duration: Number(request.duration),
          ...(request.model === "happywan" ? { reference_task_type: "reference" } : {}),
        },
      } : {
        model: request.model,
        content,
        resolution: request.resolution,
        // A clip made from a picture keeps the picture's proportions.
        ratio: fromImage ? "adaptive" : request.ratio,
        duration: Number(request.duration),
      });

      signal?.throwIfAborted();
      // The key is part of the job, so another account never picks up this clip.
      const job = `${apiKey} ${body}`;
      const taskId = unsaved.get(job) || await submit(apiKey, body, dash);
      unsaved.set(job, taskId);
      signal?.throwIfAborted();
      const task = await waitForEnd(apiKey, taskId, { signal, onState, dash });
      if (task.status === "failed") {
        unsaved.delete(job);
        throw haryaiError("haryai_generation_failed", String(task.error?.message || task.status).slice(0, 300));
      }
      if (!task.content?.video_url) throw haryaiError("haryai_download_failed", DOWNLOAD_FAILED);
      const blob = await download(task.content.video_url, signal);
      unsaved.delete(job);

      return {
        outputs: [{
          type: "video",
          blob,
          mimeType: blob.type || "video/mp4",
          fileName: `${prompt.slice(0, 34) || "HaryAI generation"}.mp4`,
          durationSeconds: Number(request.duration),
          prompt,
          providerLabel: `HaryAI · ${request.model}`,
          provenance: {
            provider: "haryai",
            model: request.model,
            generationId: taskId,
            generatedAt: new Date().toISOString(),
          },
        }],
      };
    },
  };
}
