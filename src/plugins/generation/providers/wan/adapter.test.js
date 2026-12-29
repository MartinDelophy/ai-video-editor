import assert from "node:assert/strict";
import test from "node:test";
import { buildWanTask, createWanAdapter, normalizeWanConfig, wanApiBase } from "./adapter.js";

// Mocked contract tests: fetch is stubbed, no live Model Studio call is made.

const BASE = "/api/wan/ap-southeast-1/-/api/v1";

function jsonResponse(body, status = 200, headers = {}) {
  const all = { "content-type": "application/json", ...headers };
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => all[name.toLowerCase()] ?? null },
    json: async () => body,
    blob: async () => new Blob(["mp4"], { type: "video/mp4" }),
  };
}

test("config needs a key, and a workspace ID in regions without a legacy host", () => {
  assert.throws(() => normalizeWanConfig({}), (error) => error.code === "wan_api_key_required");
  assert.throws(() => normalizeWanConfig({ apiKey: "sk", region: "us-east-1" }), (error) => error.code === "wan_workspace_required");
  assert.throws(() => normalizeWanConfig({ apiKey: "sk", workspaceId: "../evil" }), (error) => error.code === "wan_workspace_invalid");
  assert.deepEqual(normalizeWanConfig({ apiKey: " sk-1 ", region: "nowhere" }), { apiKey: "sk-1", region: "ap-southeast-1", workspaceId: "" });
  assert.equal(wanApiBase({ region: "us-east-1", workspaceId: "ws-abc" }), "/api/wan/us-east-1/ws-abc/api/v1");
});

const PROBE_ID = "00000000-0000-0000-0000-000000000000";

test("connect treats an unknown-task answer as a valid key and InvalidApiKey as rejected", async () => {
  const calls = [];
  const good = createWanAdapter({ fetchImpl: async (url, options) => {
    calls.push([url, options]);
    return jsonResponse({ request_id: "r", output: { task_id: PROBE_ID, task_status: "UNKNOWN" } });
  } });
  const connection = await good.connect({ config: { apiKey: "sk-good" } });
  assert.equal(connection.state, "connected");
  assert.equal(connection.region, "ap-southeast-1");
  assert.equal(calls[0][0], `${BASE}/tasks/${PROBE_ID}`);
  assert.equal(calls[0][1].method, "GET");
  assert.equal(calls[0][1].headers.Authorization, "Bearer sk-good");

  const bad = createWanAdapter({ fetchImpl: async () => jsonResponse({ code: "InvalidApiKey", message: "Invalid API-key provided." }, 401) });
  await assert.rejects(() => bad.connect({ config: { apiKey: "sk-bad" } }), (error) => error.code === "wan_unauthorized");
});

test("connect never accepts a missing workspace, route or resource as a valid key", async () => {
  const config = { apiKey: "sk", region: "us-east-1", workspaceId: "ws-check" };
  for (const body of [
    { code: "WorkSpaceNotFound", message: "WorkSpace can not be found." },
    { code: "NotFound", message: "Request path not found." },
    { code: "NotFound", message: "Not found" },
    null,
  ]) {
    const calls = [];
    const adapter = createWanAdapter({ fetchImpl: async (url) => {
      calls.push(url);
      return jsonResponse(body, 404);
    } });
    await assert.rejects(() => adapter.connect({ config }), { code: "wan_connect_unverified", status: 404 });
    assert.deepEqual(calls, [`/api/wan/us-east-1/ws-check/api/v1/tasks/${PROBE_ID}`]);
  }
});

test("connect refuses any answer that is not the documented unknown-task lookup", async () => {
  const answers = [
    ["a server error", jsonResponse({ code: "InternalError", message: "boom" }, 500)],
    ["a bad request", jsonResponse({ code: "InvalidParameter", message: "workspace" }, 400)],
    ["another task status", jsonResponse({ request_id: "r", output: { task_id: PROBE_ID, task_status: "SUCCEEDED" } })],
    ["another task id", jsonResponse({ request_id: "r", output: { task_id: "x", task_status: "UNKNOWN" } })],
    ["no task id", jsonResponse({ request_id: "r", output: { task_status: "UNKNOWN" } })],
    ["no output", jsonResponse({ request_id: "r" })],
    ["an empty body", jsonResponse(null)],
  ];
  for (const [label, response] of answers) {
    const adapter = createWanAdapter({ fetchImpl: async () => response });
    await assert.rejects(() => adapter.connect({ config: { apiKey: "sk" } }), (error) => error.code === "wan_connect_unverified", label);
  }
});

test("connect reports a missing relay when the host answers with HTML", async () => {
  const adapter = createWanAdapter({ fetchImpl: async () => jsonResponse(null, 200, { "content-type": "text/html" }) });
  await assert.rejects(() => adapter.connect({ config: { apiKey: "sk" } }), (error) => error.code === "wan_relay_missing");
});

test("text-to-video body follows the Wan 3.0 contract", async () => {
  const task = await buildWanTask({ prompt: "a fox in snow", ratio: "9:16", duration: 99, resolution: "1080p" });
  assert.deepEqual(task, {
    model: "wan3.0-video",
    input: { prompt: "a fox in snow" },
    parameters: { resolution: "1080P", duration: 30, prompt_extend: true, watermark: false, ratio: "9:16", audio: true },
  });
  const legacy = await buildWanTask({ model: "wan2.7-t2v", prompt: "x", ratio: "21:9", duration: 20, negativePrompt: "blur" });
  assert.equal(legacy.parameters.duration, 15);
  assert.equal(legacy.parameters.ratio, "16:9");
  assert.equal(legacy.parameters.audio, undefined);
  assert.equal(legacy.input.negative_prompt, "blur");
});

test("image-to-video sends the first frame as a data URI and keeps the image shape", async () => {
  const task = await buildWanTask(
    { prompt: "slow push in", firstFrame: new Blob(["png"], { type: "image/png" }) },
    { blobToDataUrlImpl: async () => "data:image/png;base64,cG5n" },
  );
  assert.deepEqual(task.input.media, [{ type: "first_frame", url: "data:image/png;base64,cG5n" }]);
  assert.equal(task.parameters.ratio, undefined);
  await assert.rejects(
    () => buildWanTask({ model: "wan2.7-t2v", prompt: "x", firstFrame: new Blob(["png"], { type: "image/png" }) }),
    (error) => error.code === "wan_image_unsupported",
  );
});

test("generate submits asynchronously, polls, and downloads through the result relay", async () => {
  const calls = [];
  let polls = 0;
  const adapter = createWanAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url === `${BASE}/services/aigc/video-generation/video-synthesis`) {
        return jsonResponse({ request_id: "r1", output: { task_id: "task-1", task_status: "PENDING" } });
      }
      if (url === `${BASE}/tasks/task-1`) {
        polls += 1;
        return polls < 2
          ? jsonResponse({ output: { task_id: "task-1", task_status: "RUNNING" } })
          : jsonResponse({ output: { task_id: "task-1", task_status: "SUCCEEDED", video_url: "https://dashscope-result-sgp.oss-ap-southeast-1.aliyuncs.com/v.mp4?Expires=1" }, usage: { served_model: "wan3.0-video", output_video_duration: 5 } });
      }
      if (url === "/api/wan-result") return jsonResponse({});
      throw new Error(`Unexpected request: ${url}`);
    },
  });
  const states = [];
  const { outputs } = await adapter.generate({
    request: { prompt: "a lighthouse at dusk", ratio: "16:9", duration: 5 },
    connection: { apiKey: "sk-1", region: "ap-southeast-1" },
    onState: (state) => states.push(state),
  });
  assert.equal(calls[0][1].method, "POST");
  assert.equal(calls[0][1].headers["X-DashScope-Async"], "enable");
  assert.equal(JSON.parse(calls[0][1].body).model, "wan3.0-video");
  assert.equal(polls, 2);
  assert.equal(calls.at(-1)[0], "/api/wan-result");
  assert.deepEqual(calls.at(-1)[1].headers, { "X-Wan-Result": encodeURIComponent("https://dashscope-result-sgp.oss-ap-southeast-1.aliyuncs.com/v.mp4?Expires=1") });
  assert.equal(calls.at(-1)[1].headers.Authorization, undefined, "the key is never sent with the result download");
  assert.equal(outputs[0].type, "video");
  assert.equal(outputs[0].durationSeconds, 5);
  assert.equal(outputs[0].provenance.generationId, "task-1");
  assert.ok(states.includes("running"));
});

test("a failed task surfaces the Model Studio message", async () => {
  const adapter = createWanAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => (url.endsWith("video-synthesis")
      ? jsonResponse({ output: { task_id: "t2", task_status: "PENDING" } })
      : jsonResponse({ output: { task_id: "t2", task_status: "FAILED", code: "DataInspectionFailed", message: "Input data may contain inappropriate content." } })),
  });
  await assert.rejects(
    () => adapter.generate({ request: { prompt: "x" }, connection: { apiKey: "sk" } }),
    (error) => error.code === "wan_generation_failed" && /inappropriate/.test(error.message),
  );
});

// This adapter only agrees to stop before submission.
function stoppableAdapter() {
  const calls = [];
  let releaseFrame;
  const frameReady = new Promise((resolve) => { releaseFrame = resolve; });
  let submitted;
  const submittedNow = new Promise((resolve) => { submitted = resolve; });
  const adapter = createWanAdapter({
    pollIntervalMs: 1,
    blobToDataUrlImpl: async () => { await frameReady; return "data:image/png;base64,AA=="; },
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url.endsWith("video-synthesis")) { submitted(); return jsonResponse({ output: { task_id: "t9", task_status: "PENDING" } }); }
      if (url.endsWith("/tasks/t9")) return jsonResponse({ output: { task_id: "t9", task_status: "SUCCEEDED", video_url: "https://x.aliyuncs.com/v.mp4" } });
      if (url === "/api/wan-result") return jsonResponse({});
      throw new Error(`Unexpected request: ${url}`);
    },
  });
  const request = { prompt: "x", firstFrame: new Blob(["png"], { type: "image/png" }) };
  return { adapter, calls, releaseFrame, submittedNow, request };
}

test("cancel before the submit stops the job and nothing is ever submitted", async () => {
  const { adapter, calls, releaseFrame, request } = stoppableAdapter();
  const controller = new AbortController();
  const running = adapter.generate({ request, connection: { apiKey: "sk" }, signal: controller.signal });
  assert.equal(await adapter.cancel(), true, "nothing submitted yet, so the job may be dropped");
  releaseFrame();
  await assert.rejects(running, (error) => error.name === "AbortError");
  assert.equal(calls.length, 0, "no request reached Model Studio");
});

test("cancel after the submit answers too late, and the paid video still arrives", async () => {
  const { adapter, calls, releaseFrame, submittedNow, request } = stoppableAdapter();
  const running = adapter.generate({ request, connection: { apiKey: "sk" } });
  releaseFrame();
  await submittedNow;
  assert.equal(await adapter.cancel(), false, "a submitted Wan task cannot be stopped");
  const { outputs } = await running;
  assert.equal(outputs[0].type, "video");
  assert.equal(calls.filter(([url]) => url.endsWith("video-synthesis")).length, 1);
  assert.equal(await adapter.cancel(), true, "with no job running there is nothing to keep");
});

test("a submit is never retried on 429", async () => {
  let submits = 0;
  const adapter = createWanAdapter({ fetchImpl: async () => { submits += 1; return jsonResponse({ code: "Throttling.RateQuota", message: "Too many" }, 429); } });
  await assert.rejects(() => adapter.generate({ request: { prompt: "x" }, connection: { apiKey: "sk" } }), (error) => error.code === "wan_rate_limited");
  assert.equal(submits, 1);
});
