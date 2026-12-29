import { referenceInput } from "../../referenceVideo.js";
// Alibaba Cloud Model Studio: Wan and HappyWan video generation.
// API: POST /api/v1/services/aigc/video-generation/video-synthesis (async task),
// then GET /api/v1/tasks/{task_id} until SUCCEEDED. Calls go through the
// same-origin relay in scripts/wan-proxy.mjs, because the editor is
// cross-origin isolated and DashScope does not document browser CORS.

export const WAN_DEFAULT_REGION = "ap-southeast-1";
export const WAN_REGION_IDS = Object.freeze(["ap-southeast-1", "us-east-1", "cn-beijing", "cn-hongkong", "ap-northeast-1", "eu-central-1"]);
// Regions without a legacy dashscope host need the workspace ID from the console.
const WORKSPACE_REQUIRED = new Set(["us-east-1", "cn-hongkong", "ap-northeast-1", "eu-central-1"]);
const WORKSPACE_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;

export const WAN_MODELS = Object.freeze({
  "wan3.0-video": {
    label: "Wan 3.0",
    ratios: ["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"],
    resolutions: ["480P", "720P", "1080P"],
    minDuration: 2,
    maxDuration: 30,
    imageToVideo: true,
  },
  "wan3.0-video-prime": {
    label: "Wan 3.0 Prime",
    ratios: ["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"],
    resolutions: ["480P", "720P", "1080P"],
    minDuration: 2,
    maxDuration: 30,
    imageToVideo: true,
  },
  "wan2.7-t2v": {
    label: "Wan 2.7",
    ratios: ["16:9", "9:16", "1:1", "4:3", "3:4"],
    resolutions: ["720P", "1080P"],
    minDuration: 2,
    maxDuration: 15,
    imageToVideo: false,
  },
});
export const WAN_DEFAULT_MODEL = "wan3.0-video";

const RUNNING_STATUSES = new Set(["PENDING", "RUNNING"]);
const PROBE_TASK_ID = "00000000-0000-0000-0000-000000000000";
const MAX_PROMPT = 5000;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/bmp", "image/webp"]);

function wanError(code, message, { status, detail } = {}) {
  const error = new Error(message);
  error.code = code;
  if (status) error.status = status;
  if (detail) error.detail = detail;
  return error;
}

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

function retryAfterMs(response) {
  const value = response.headers?.get?.("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  return Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : null;
}

export function normalizeWanConfig(config = {}) {
  const apiKey = String(config.apiKey || "").trim();
  const region = WAN_REGION_IDS.includes(config.region) ? config.region : WAN_DEFAULT_REGION;
  const workspaceId = String(config.workspaceId || "").trim();
  if (!apiKey) throw wanError("wan_api_key_required", "Enter your Alibaba Cloud Model Studio API key to connect.");
  if (workspaceId && !WORKSPACE_PATTERN.test(workspaceId)) {
    throw wanError("wan_workspace_invalid", "The workspace ID should look like ws-xxxx (letters, numbers and dashes).");
  }
  if (!workspaceId && WORKSPACE_REQUIRED.has(region)) {
    throw wanError("wan_workspace_required", "This region needs the workspace ID from the Model Studio console.");
  }
  return { apiKey, region, workspaceId };
}

export function wanApiBase({ region, workspaceId }, relayBase = "/api/wan") {
  return `${relayBase}/${region}/${workspaceId || "-"}/api/v1`;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function clampDuration(value, spec) {
  const duration = Math.round(Number(value));
  if (!Number.isFinite(duration)) return 5;
  return Math.min(spec.maxDuration, Math.max(spec.minDuration, duration));
}

// Builds the documented request body. Exported for tests.
export async function buildWanTask(request, { blobToDataUrlImpl = blobToDataUrl } = {}) {
  const url = referenceInput("wan", request);
  if (url) {
    if (request.model.startsWith("wan2.6-")) {
      const sizes = request.resolution === "1080P"
        ? { "16:9": "1920*1080", "9:16": "1080*1920", "1:1": "1440*1440", "4:3": "1632*1248", "3:4": "1248*1632" }
        : { "16:9": "1280*720", "9:16": "720*1280", "1:1": "960*960", "4:3": "1088*832", "3:4": "832*1088" };
      const prompt = request.prompt.trim();
      return {
        model: request.model,
        input: { prompt: /character1\b/i.test(prompt) ? prompt : "character1 " + prompt, reference_urls: [url] },
        parameters: {
          size: sizes[request.ratio], duration: Number(request.duration), watermark: false,
          ...(request.model.endsWith("-flash") ? { audio: request.audio !== false } : {}),
        },
      };
    }
    const parameters = {
      resolution: request.resolution,
      ratio: request.ratio,
      duration: Number(request.duration),
      watermark: false,
    };
    if (request.model !== "wan2.7-r2v") parameters.audio = request.audio !== false;
    if (request.model.startsWith("happywan")) parameters.reference_task_type = "reference";
    return {
      model: request.model,
      input: { prompt: request.prompt.trim().slice(0, MAX_PROMPT), media: [{ type: "reference_video", url }] },
      parameters,
    };
  }
  const model = WAN_MODELS[request.model] ? request.model : WAN_DEFAULT_MODEL;
  const spec = WAN_MODELS[model];
  const prompt = String(request.prompt || "").trim().slice(0, MAX_PROMPT);
  const firstFrame = request.firstFrame instanceof Blob ? request.firstFrame : null;
  if (!prompt && !firstFrame) throw wanError("wan_prompt_required", "Describe what to generate first.");
  const input = {};
  if (prompt) input.prompt = prompt;
  const negativePrompt = String(request.negativePrompt || "").trim();
  if (negativePrompt && model === "wan2.7-t2v") input.negative_prompt = negativePrompt.slice(0, 500);
  if (firstFrame) {
    if (!spec.imageToVideo) throw wanError("wan_image_unsupported", `${spec.label} only makes video from text. Choose Wan 3.0 to animate an image.`);
    if (!IMAGE_TYPES.has(firstFrame.type)) throw wanError("wan_image_unsupported", "The first frame must be a JPEG, PNG, BMP or WebP image.");
    if (firstFrame.size > MAX_IMAGE_BYTES) throw wanError("wan_image_unsupported", "The first frame image must be 20 MB or smaller.");
    input.media = [{ type: "first_frame", url: await blobToDataUrlImpl(firstFrame) }];
  }
  const ratio = String(request.ratio || "");
  const resolution = String(request.resolution || "").toUpperCase();
  const parameters = {
    resolution: spec.resolutions.includes(resolution) ? resolution : "720P",
    duration: clampDuration(request.duration ?? 5, spec),
    prompt_extend: request.promptExtend !== false,
    watermark: false,
  };
  // An image's own shape wins unless a ratio was chosen; text needs a ratio.
  if (spec.ratios.includes(ratio)) parameters.ratio = ratio;
  else if (!firstFrame) parameters.ratio = spec.ratios.includes("16:9") ? "16:9" : spec.ratios[0];
  if (spec.ratios.includes("adaptive") && parameters.ratio === "adaptive" && !firstFrame) parameters.ratio = "16:9";
  if (model !== "wan2.7-t2v") parameters.audio = request.audio !== false;
  const seed = Number(request.seed);
  if (Number.isInteger(seed) && seed >= 0 && seed <= 2147483647) parameters.seed = seed;
  return { model, input, parameters };
}

export function createWanAdapter({
  fetchImpl = (...args) => fetch(...args),
  pollIntervalMs = 15_000,
  maxPollMs = 1_200_000,
  relayBase = "/api/wan",
  resultRelay = "/api/wan-result",
  blobToDataUrlImpl = blobToDataUrl,
} = {}) {
  async function requestJson(apiKey, url, { method = "GET", body, signal, async = false } = {}, rateLimitRetries = 3) {
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(async ? { "X-DashScope-Async": "enable" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal,
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) throw error;
      throw wanError("wan_network_error", "Could not reach Alibaba Cloud Model Studio. Check that the editor runs with npm run dev, npm run preview or npm run chat:serve.", { detail: error?.message });
    }
    // Polls wait out a rate limit; a submit is never retried (it could bill twice).
    if (response.status === 429 && method === "GET" && rateLimitRetries > 0) {
      await sleep(retryAfterMs(response) ?? pollIntervalMs, signal);
      return requestJson(apiKey, url, { method, body, signal, async }, rateLimitRetries - 1);
    }
    const isJson = String(response.headers?.get?.("content-type") || "application/json").includes("json");
    const payload = isJson ? await response.json().catch(() => null) : null;
    // A static host answers unknown /api routes with index.html.
    if (response.ok && !isJson) {
      throw wanError("wan_relay_missing", "The Wan relay is not running. Start the editor with npm run dev, npm run preview or npm run chat:serve.", { status: response.status });
    }
    if (!response.ok) {
      const code = String(payload?.code || "");
      const detail = String(payload?.message || "");
      if (code === "RelayRejected" || (!isJson && response.status === 404)) {
        throw wanError("wan_relay_missing", "The Wan relay is not running. Start the editor with npm run dev, npm run preview or npm run chat:serve.", { status: response.status });
      }
      if (response.status === 401 || response.status === 403 || /InvalidApiKey|AccessDenied/i.test(code)) {
        throw wanError("wan_unauthorized", "Model Studio rejected this API key, or the key belongs to another region.", { status: response.status, detail });
      }
      if (response.status === 429 || /Throttling/i.test(code)) {
        throw wanError("wan_rate_limited", "Model Studio is rate limiting requests. Wait a moment and try again.", { status: response.status, detail });
      }
      if (/Arrearage|Quota|Balance/i.test(code)) {
        throw wanError("wan_insufficient_credits", "This Alibaba Cloud account has no balance or free quota left for this model.", { status: response.status, detail });
      }
      throw wanError("wan_request_failed", detail || `Model Studio request failed (${response.status}).`, { status: response.status, detail });
    }
    return payload ?? {};
  }

  async function download(url, signal) {
    try {
      // Keep the signed result out of access logs and never forward the API key.
      const response = await fetchImpl(resultRelay, { signal, headers: { "X-Wan-Result": encodeURIComponent(url) }, cache: "no-store" });
      if (!response.ok || response.headers?.get?.("content-type")?.includes("text/html")) throw wanError("wan_download_failed", `Could not download the generated video (${response.status}).`, { status: response.status });
      const blob = await response.blob();
      if (!blob.size) throw wanError("wan_download_failed", "Model Studio returned an empty video.");
      return blob.type ? blob : new Blob([blob], { type: "video/mp4" });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted || error?.code) throw error;
      throw wanError("wan_download_failed", "Could not download the generated video.", { detail: error?.message });
    }
  }

  async function runTask({ apiKey, base, request, signal, onState, run }) {
    const task = await buildWanTask(request, { blobToDataUrlImpl });
    // Checked in the same tick as the submit, so a Stop that was told
    // "nothing submitted" can never be followed by a billed task.
    if (run.stopped || signal?.aborted) throw signal?.reason || new DOMException("Aborted", "AbortError");
    run.submitted = true;
    const created = await requestJson(apiKey, `${base}/services/aigc/video-generation/video-synthesis`, { method: "POST", body: task, signal, async: true });
    const taskId = String(created?.output?.task_id || "");
    if (!taskId) throw wanError("wan_request_failed", "Model Studio did not return a task id.");
    onState?.("queued");

    const taskUrl = `${base}/tasks/${encodeURIComponent(taskId)}`;
    const pollController = new AbortController();
    const pollSignal = pollController.signal;
    const onAbort = () => pollController.abort(signal.reason);
    if (signal?.aborted) onAbort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => pollController.abort(
      wanError("wan_generation_timeout", `Wan task ${taskId} did not finish in time. It may still finish in the Model Studio console.`),
    ), maxPollMs);
    let answer = created;
    try {
      let status = String(answer?.output?.task_status || "PENDING");
      while (RUNNING_STATUSES.has(status)) {
        onState?.("running");
        await sleep(pollIntervalMs, pollSignal);
        answer = await requestJson(apiKey, taskUrl, { signal: pollSignal });
        status = String(answer?.output?.task_status || "");
      }
      if (status === "FAILED") {
        const detail = String(answer.output.message || "");
        throw wanError("wan_generation_failed", detail || `Wan task ${taskId} failed.`, { detail: answer.output.code ? `${answer.output.code}: ${detail}` : detail });
      }
      if (status === "CANCELED") throw wanError("wan_generation_failed", `Wan task ${taskId} was cancelled.`);
      if (status === "UNKNOWN") throw wanError("wan_generation_failed", `Wan task ${taskId} expired or is unknown.`);
      if (status !== "SUCCEEDED") throw wanError("wan_request_failed", `Wan task ${taskId} answered an unknown status (${status}).`);
    } catch (error) {
      if (pollSignal.aborted && !signal?.aborted) throw pollSignal.reason;
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }

    const videoUrl = answer.output.video_url;
    if (typeof videoUrl !== "string" || !videoUrl) throw wanError("wan_no_result", "Wan finished without a downloadable video.");
    const blob = await download(videoUrl, signal);
    const model = answer.usage?.served_model || task.model;
    const durationSeconds = Number(answer.usage?.output_video_duration ?? answer.usage?.duration) || task.parameters.duration;
    const prompt = task.input.prompt || "";
    return {
      outputs: [{
        type: "video",
        blob,
        mimeType: blob.type || "video/mp4",
        fileName: `${prompt.slice(0, 34) || "Wan generation"}.mp4`,
        durationSeconds,
        prompt,
        providerLabel: `Wan · ${WAN_MODELS[model]?.label || model}`,
        provenance: {
          provider: "Alibaba Cloud Model Studio",
          model,
          generationId: taskId,
          generatedAt: new Date().toISOString(),
          parameters: task.parameters,
        },
      }],
    };
  }

  // The job that is generating now. Model Studio has no way to stop a video
  // task once it is submitted, and a submitted task is billed, so a Stop can
  // only be honoured before the submit.
  let activeRun = null;

  return {
    // false: too late, the task is submitted, so keep the job (and its paid
    // result). true: nothing was submitted yet and nothing will be.
    async cancel() {
      if (!activeRun) return true;
      if (activeRun.submitted) return false;
      activeRun.stopped = true;
      return true;
    },

    async connect({ config, signal }) {
      const { apiKey, region, workspaceId } = normalizeWanConfig(config);
      const base = wanApiBase({ region, workspaceId }, relayBase);
      // There is no documented free key check. Looking up a task id that does
      // not exist costs nothing: a bad key gets InvalidApiKey, a good one the
      // documented answer for that id (task_status UNKNOWN) or a not-found.
      // Any other answer (another error status, another shape, a different
      // task id) does not prove that this key, region and workspace can
      // generate, so it is refused rather than shown as connected.
      let answer;
      try {
        answer = await requestJson(apiKey, `${base}/tasks/${PROBE_TASK_ID}`, { signal });
      } catch (error) {
        if (error?.code !== "wan_request_failed") throw error;
        // A not-found answer for the made-up id also shows the key works.
        if (error.status === 404) return { state: "connected", endpoint: base, apiKey, region, workspaceId };
        throw wanError("wan_connect_unverified", "Model Studio did not confirm this key for the chosen region and workspace.", { status: error.status, detail: error.detail || error.message });
      }
      const output = answer?.output;
      if (output?.task_status !== "UNKNOWN" || output?.task_id !== PROBE_TASK_ID) {
        throw wanError("wan_connect_unverified", "Model Studio did not confirm this key for the chosen region and workspace.", { detail: JSON.stringify(answer ?? null).slice(0, 300) });
      }
      return { state: "connected", endpoint: base, apiKey, region, workspaceId };
    },

    async generate({ request, connection, signal, onState }) {
      const apiKey = String(connection?.apiKey || "").trim();
      if (!apiKey) throw wanError("wan_api_key_required", "Connect Wan with your Model Studio API key first.");
      const base = wanApiBase({ region: connection.region || WAN_DEFAULT_REGION, workspaceId: connection.workspaceId }, relayBase);
      const run = { submitted: false, stopped: false };
      activeRun = run;
      try {
        return await runTask({ apiKey, base, request, signal, onState, run });
      } finally {
        if (activeRun === run) activeRun = null;
      }
    },
  };
}
