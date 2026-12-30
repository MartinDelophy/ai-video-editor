import assert from "node:assert/strict";
import test from "node:test";
import { createLiteLLMAdapter } from "./adapter.js";

const PROXY = "http://localhost:4000";
const CONNECTION = { endpoint: PROXY, apiKey: "sk-test" };
const MODEL_INFO = {
  data: [
    { model_name: "gpt-image-1", model_info: { mode: "image_generation" } },
    { model_name: "gpt-image-1", model_info: { mode: "image_generation" } },
    { model_name: "veo-3", model_info: { mode: "video_generation" } },
    { model_name: "gpt-4o-mini", model_info: { mode: "chat" } },
  ],
};

function jsonResponse(body, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
    blob: async () => new Blob(["x"], { type: body?.__type || "image/png" }),
  };
}

function recordingAdapter(routes, options = {}) {
  const calls = [];
  const adapter = createLiteLLMAdapter({
    pollIntervalMs: 0,
    ...options,
    fetchImpl: async (url, init = {}) => {
      calls.push({ url, method: init.method || "GET", headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : undefined });
      const route = routes[`${init.method || "GET"} ${url}`];
      if (!route) throw new Error(`Unexpected request: ${init.method || "GET"} ${url}`);
      return typeof route === "function" ? route(calls.length) : route;
    },
  });
  return { adapter, calls };
}

test("connect lists the key's image and video models from /v1/model/info", async () => {
  const { adapter, calls } = recordingAdapter({ [`GET ${PROXY}/v1/model/info`]: jsonResponse(MODEL_INFO) });
  const connection = await adapter.connect({ config: { endpoint: " localhost:4000/v1/ ", apiKey: " sk-test " } });
  assert.deepEqual(connection, { state: "connected", endpoint: PROXY, apiKey: "sk-test", imageModels: ["gpt-image-1"], videoModels: ["veo-3"] });
  assert.equal(calls[0].headers.Authorization, "Bearer sk-test");
});

test("connect without a key sends no Authorization header", async () => {
  const { adapter, calls } = recordingAdapter({ [`GET ${PROXY}/v1/model/info`]: jsonResponse(MODEL_INFO) });
  await adapter.connect({ config: { endpoint: PROXY } });
  assert.equal(calls[0].headers.Authorization, undefined);
});

test("connect maps a rejected key, a proxy without media models and a bad address", async () => {
  const rejected = recordingAdapter({ [`GET ${PROXY}/v1/model/info`]: jsonResponse({ error: { message: "Invalid proxy server token passed." } }, 401) });
  await assert.rejects(() => rejected.adapter.connect({ config: { endpoint: PROXY, apiKey: "bad" } }), (error) => error.code === "litellm_unauthorized" && error.status === 401);

  const chatOnly = recordingAdapter({ [`GET ${PROXY}/v1/model/info`]: jsonResponse({ data: [MODEL_INFO.data[3]] }) });
  await assert.rejects(() => chatOnly.adapter.connect({ config: { endpoint: PROXY } }), (error) => error.code === "litellm_no_models");

  const { adapter, calls } = recordingAdapter({});
  await assert.rejects(() => adapter.connect({ config: { endpoint: "ftp://proxy" } }), (error) => error.code === "litellm_invalid_endpoint");
  assert.equal(calls.length, 0);
});

test("text-to-image sends the size for the ratio and decodes b64_json", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const { adapter, calls } = recordingAdapter({
    [`POST ${PROXY}/v1/images/generations`]: jsonResponse({ created: 1700000000, data: [{ b64_json: png.toString("base64") }] }),
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", model: "gpt-image-1", prompt: "a lighthouse", ratio: "9:16" },
    connection: CONNECTION,
  });
  assert.deepEqual(calls[0].body, { model: "gpt-image-1", prompt: "a lighthouse", n: 1, size: "1024x1792" });
  assert.equal(calls[0].headers.Authorization, "Bearer sk-test");
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].type, "image");
  assert.deepEqual(Buffer.from(await outputs[0].blob.arrayBuffer()), png);
  assert.equal(outputs[0].providerLabel, "LiteLLM - gpt-image-1");
  assert.deepEqual({ ...outputs[0].provenance, generatedAt: undefined }, { provider: "LiteLLM", model: "gpt-image-1", generationId: "1700000000", generatedAt: undefined });
});

test("an image url is fetched with the key only when it is on the proxy", async () => {
  const storage = "https://storage.example.com/out.png";
  const { adapter, calls } = recordingAdapter({
    [`POST ${PROXY}/v1/images/generations`]: jsonResponse({ data: [{ url: storage }, { url: "/files/out.png" }] }),
    [`GET ${storage}`]: jsonResponse({}),
    [`GET ${PROXY}/files/out.png`]: jsonResponse({}),
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", model: "gpt-image-1", prompt: "a lighthouse", ratio: "1:1" },
    connection: CONNECTION,
  });
  assert.equal(outputs.length, 2);
  assert.equal(calls[1].headers.Authorization, undefined);
  assert.equal(calls[2].headers.Authorization, "Bearer sk-test");
});

test("text-to-video polls each running status, then downloads the content with the key", async () => {
  const statuses = ["in_progress", "processing", "completed"];
  const { adapter, calls } = recordingAdapter({
    [`POST ${PROXY}/v1/videos`]: jsonResponse({ id: "video_abc", status: "queued" }),
    [`GET ${PROXY}/v1/videos/video_abc`]: () => jsonResponse({ id: "video_abc", status: statuses.shift() }),
    [`GET ${PROXY}/v1/videos/video_abc/content`]: jsonResponse({ __type: "video/mp4" }),
  });
  const states = [];
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-video", model: "veo-3", prompt: "waves at dusk", ratio: "9:16", duration: 8 },
    connection: CONNECTION,
    onState: (state) => states.push(state),
  });
  assert.deepEqual(calls[0].body, { model: "veo-3", prompt: "waves at dusk", size: "720x1280", seconds: "8" });
  assert.deepEqual(calls.map((call) => call.url.replace(PROXY, "")), ["/v1/videos", "/v1/videos/video_abc", "/v1/videos/video_abc", "/v1/videos/video_abc", "/v1/videos/video_abc/content"]);
  assert.equal(calls[4].headers.Authorization, "Bearer sk-test");
  assert.deepEqual(states, ["running", "running", "running"]);
  assert.equal(outputs[0].type, "video");
  assert.equal(outputs[0].mimeType, "video/mp4");
  assert.equal(outputs[0].durationSeconds, 8);
  assert.equal(outputs[0].provenance.generationId, "video_abc");
});

test("a failed video keeps the provider's reason", async () => {
  const { adapter } = recordingAdapter({
    [`POST ${PROXY}/v1/videos`]: jsonResponse({ id: "video_abc", status: "failed", error: { message: "Prompt was blocked." } }),
  });
  await assert.rejects(
    () => adapter.generate({ request: { mode: "text-to-video", model: "veo-3", prompt: "x" }, connection: CONNECTION }),
    (error) => error.code === "litellm_generation_failed" && error.detail === "Prompt was blocked.",
  );
});

test("a 429 while polling waits and asks again, a 429 on submit fails at once", async () => {
  const replies = [jsonResponse({}, 429, { "retry-after": "0" }), jsonResponse({ id: "video_abc", status: "completed" })];
  const polling = recordingAdapter({
    [`POST ${PROXY}/v1/videos`]: jsonResponse({ id: "video_abc", status: "queued" }),
    [`GET ${PROXY}/v1/videos/video_abc`]: () => replies.shift(),
    [`GET ${PROXY}/v1/videos/video_abc/content`]: jsonResponse({ __type: "video/mp4" }),
  });
  await polling.adapter.generate({ request: { mode: "text-to-video", model: "veo-3", prompt: "x" }, connection: CONNECTION });
  assert.equal(polling.calls.filter((call) => call.url.endsWith("/video_abc")).length, 2);

  const submit = recordingAdapter({ [`POST ${PROXY}/v1/images/generations`]: jsonResponse({}, 429, { "retry-after": "0" }) });
  await assert.rejects(
    () => submit.adapter.generate({ request: { mode: "text-to-image", model: "gpt-image-1", prompt: "x" }, connection: CONNECTION }),
    (error) => error.code === "litellm_rate_limited",
  );
  assert.equal(submit.calls.length, 1);
});

test("a proxy error keeps the proxy's own message", async () => {
  const { adapter } = recordingAdapter({
    [`POST ${PROXY}/v1/images/generations`]: jsonResponse({ error: { message: "key not allowed to access model" } }, 400),
  });
  await assert.rejects(
    () => adapter.generate({ request: { mode: "text-to-image", model: "gpt-image-1", prompt: "x" }, connection: CONNECTION }),
    (error) => error.code === "litellm_request_failed" && error.status === 400 && error.detail === "key not allowed to access model",
  );
});

test("a video that never finishes stops at the poll limit", async () => {
  const { adapter } = recordingAdapter({
    [`POST ${PROXY}/v1/videos`]: jsonResponse({ id: "video_abc", status: "queued" }),
    [`GET ${PROXY}/v1/videos/video_abc`]: jsonResponse({ id: "video_abc", status: "in_progress" }),
  }, { pollIntervalMs: 5, maxPollMs: 20 });
  await assert.rejects(
    () => adapter.generate({ request: { mode: "text-to-video", model: "veo-3", prompt: "x" }, connection: CONNECTION }),
    (error) => error.code === "litellm_generation_timeout",
  );
});

test("generate needs a prompt and a model", async () => {
  const { adapter, calls } = recordingAdapter({});
  await assert.rejects(() => adapter.generate({ request: { mode: "text-to-image", model: "gpt-image-1", prompt: " " }, connection: CONNECTION }), (error) => error.code === "litellm_prompt_required");
  await assert.rejects(() => adapter.generate({ request: { mode: "text-to-image", prompt: "x" }, connection: CONNECTION }), (error) => error.code === "litellm_model_required");
  assert.equal(calls.length, 0);
});

for (const stage of ["status check", "download"]) {
  test(`a running video is not lost to a failed ${stage}`, async () => {
    const faults = [
      () => { throw new TypeError("Failed to fetch"); },
      () => jsonResponse({}, 503),
    ];
    if (stage === "status check") {
      faults.push(() => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected end of JSON input"); } }));
    } else {
      faults.push(() => ({ ok: true, status: 200, blob: async () => new Blob([]) }));
    }
    const expectedCalls = faults.length + 1;
    const calls = [];
    const adapter = createLiteLLMAdapter({
      pollIntervalMs: 1,
      fetchImpl: async (url, { method = "GET" } = {}) => {
        const step = {
          [`${PROXY}/v1/videos`]: "submit",
          [`${PROXY}/v1/videos/video-r`]: "status check",
          [`${PROXY}/v1/videos/video-r/content`]: "download",
        }[url];
        if (!step) throw new Error(`Unexpected request: ${url}`);
        calls.push(`${method} ${step}`);
        if (step === stage && faults.length) return faults.shift()();
        if (step === "submit") return jsonResponse({ id: "video-r", status: "queued" });
        if (step === "download") return jsonResponse({ __type: "video/mp4" });
        return jsonResponse({ id: "video-r", status: "completed" });
      },
    });
    const { outputs } = await adapter.generate({
      request: { mode: "text-to-video", model: "veo-3", prompt: "waves", ratio: "16:9", duration: 4 },
      connection: CONNECTION,
    });
    assert.equal(outputs[0].provenance.generationId, "video-r");
    assert.equal(calls.filter((call) => call === "POST submit").length, 1);
    assert.equal(calls.filter((call) => call === `GET ${stage}`).length, expectedCalls);
  });
}
