import assert from "node:assert/strict";
import test from "node:test";
import { createAtlasCloudAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed, no live Atlas Cloud call is made.

const SUBMIT_IMAGE = "https://api.atlascloud.ai/api/v1/model/generateImage";
const SUBMIT_VIDEO = "https://api.atlascloud.ai/api/v1/model/generateVideo";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob(["x"], { type: "image/png" }),
  };
}

function envelope(data) {
  return { code: 200, message: "success", data };
}

test("connect requires a key and validates it against the authenticated models endpoint", async () => {
  const calls = [];
  const adapter = createAtlasCloudAdapter({
    fetchImpl: async (url, options) => {
      calls.push([url, options]);
      return jsonResponse({ object: "list", data: [] });
    },
  });
  await assert.rejects(() => adapter.connect({ config: {} }), /API key/);
  const connection = await adapter.connect({ config: { apiKey: " test-key " } });
  assert.equal(connection.state, "connected");
  assert.equal(connection.apiKey, "test-key");
  assert.equal(calls[0][0], "https://api.atlascloud.ai/v1/models");
  assert.equal(calls[0][1].headers.Authorization, "Bearer test-key");
});

test("text-to-image submits flux-schnell, polls the prediction, and downloads the result", async () => {
  const calls = [];
  let polls = 0;
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url === SUBMIT_IMAGE) {
        return jsonResponse(envelope({ id: "pred-1", status: "processing", outputs: null, error: "" }));
      }
      if (url.endsWith("/model/prediction/pred-1")) {
        polls += 1;
        return jsonResponse(envelope(polls < 2
          ? { id: "pred-1", status: "processing", outputs: null }
          : { id: "pred-1", status: "completed", outputs: ["https://cdn.example/out.png"], error: "" }));
      }
      if (url === "https://cdn.example/out.png") return jsonResponse({}, 200);
      throw new Error(`Unexpected Atlas Cloud request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", prompt: "a lighthouse", ratio: "16:9" },
    connection: { apiKey: "test-key" },
  });
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].type, "image");
  assert.equal(outputs[0].providerLabel, "Atlas Cloud · black-forest-labs/flux-schnell");
  assert.equal(outputs[0].provenance.generationId, "pred-1");
  assert.deepEqual(JSON.parse(calls[0][1].body), {
    model: "black-forest-labs/flux-schnell",
    prompt: "a lighthouse",
    size: "1344*768",
  });
  assert.equal(calls[0][1].headers.Authorization, "Bearer test-key");
});

test("text-to-video clamps duration and sends only catalog inputs", async () => {
  let submit;
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      if (url === SUBMIT_VIDEO) {
        submit = JSON.parse(options.body);
        return jsonResponse(envelope({ id: "pred-2", status: "completed", outputs: ["https://cdn.example/out.mp4"] }));
      }
      if (url === "https://cdn.example/out.mp4") {
        return {
          ok: true,
          status: 200,
          json: async () => ({}),
          blob: async () => new Blob(["x"], { type: "video/mp4" }),
        };
      }
      throw new Error(`Unexpected Atlas Cloud request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-video", prompt: "waves", ratio: "9:16", duration: 90 },
    connection: { apiKey: "test-key" },
  });
  assert.equal(outputs[0].type, "video");
  assert.deepEqual(submit, {
    model: "bytedance/seedance-v1-pro-fast/text-to-video",
    prompt: "waves",
    aspect_ratio: "9:16",
    duration: 12,
    resolution: "720p",
  });
});

test("a failed generation surfaces the provider error", async () => {
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => (url === SUBMIT_IMAGE
      ? jsonResponse(envelope({ id: "pred-3", status: "processing" }))
      : jsonResponse(envelope({ id: "pred-3", status: "failed", error: "prompt rejected" }))),
  });
  await assert.rejects(
    () => adapter.generate({
      request: { mode: "text-to-image", prompt: "x", ratio: "1:1" },
      connection: { apiKey: "test-key" },
    }),
    /prompt rejected/,
  );
});

test("connect rejects an invalid key with a stable error code", async () => {
  const adapter = createAtlasCloudAdapter({
    fetchImpl: async () => jsonResponse({ error: { code: "invalid_api_key", message: "unauthorized" } }, 401),
  });
  await assert.rejects(
    () => adapter.connect({ config: { apiKey: "bad-key" } }),
    (error) => error.code === "atlascloud_unauthorized" && error.status === 401,
  );
});

test("transport failures surface a stable network error code, not raw fetch text", async () => {
  const adapter = createAtlasCloudAdapter({
    fetchImpl: async () => { throw new TypeError("Failed to fetch"); },
  });
  await assert.rejects(
    () => adapter.connect({ config: { apiKey: "test-key" } }),
    (error) => error.code === "atlascloud_network_error" && !/Failed to fetch/.test(error.message),
  );
});

test("a 429 while polling waits out Retry-After and keeps polling", async () => {
  let polls = 0;
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url === SUBMIT_IMAGE) return jsonResponse(envelope({ id: "pred-4", status: "processing" }));
      if (url.endsWith("/model/prediction/pred-4")) {
        polls += 1;
        if (polls === 1) {
          return {
            ok: false,
            status: 429,
            headers: { get: (name) => (name === "retry-after" ? "0" : null) },
            json: async () => ({ msg: "slow down" }),
            blob: async () => new Blob(["x"]),
          };
        }
        return jsonResponse(envelope({ id: "pred-4", status: "completed", outputs: ["https://cdn.example/out.png"] }));
      }
      if (url === "https://cdn.example/out.png") return jsonResponse({}, 200);
      throw new Error(`Unexpected Atlas Cloud request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", prompt: "x", ratio: "1:1" },
    connection: { apiKey: "test-key" },
  });
  assert.equal(polls, 2);
  assert.equal(outputs.length, 1);
});

test("a failed result download surfaces a stable download error code", async () => {
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url === SUBMIT_IMAGE) {
        return jsonResponse(envelope({ id: "pred-5", status: "completed", outputs: ["https://cdn.example/gone.png"] }));
      }
      if (url === "https://cdn.example/gone.png") return jsonResponse({}, 404);
      throw new Error(`Unexpected Atlas Cloud request: ${url}`);
    },
  });
  await assert.rejects(
    () => adapter.generate({
      request: { mode: "text-to-image", prompt: "x", ratio: "1:1" },
      connection: { apiKey: "test-key" },
    }),
    (error) => error.code === "atlascloud_download_failed" && error.status === 404,
  );
});

for (const stage of ["status check", "download"]) {
  test(`a running generation is not lost to a failed ${stage}`, async () => {
    const faults = [
      () => { throw new TypeError("Failed to fetch"); },
      () => jsonResponse({}, 503),
    ];
    if (stage === "status check") {
      faults.push(
        () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected end of JSON input"); } }),
        () => jsonResponse({ data: { id: null, status: "processing" } }),
      );
    } else {
      faults.push(() => ({ ok: true, status: 200, blob: async () => new Blob([]) }));
    }
    const expectedCalls = faults.length + 1;
    const calls = [];
    const adapter = createAtlasCloudAdapter({
      pollIntervalMs: 1,
      fetchImpl: async (url, { method = "GET" } = {}) => {
        const step = {
          "https://api.atlascloud.ai/api/v1/model/generateVideo": "submit",
          "https://api.atlascloud.ai/api/v1/model/prediction/gen-6": "status check",
          "https://cdn.example/out.mp4": "download",
        }[url];
        if (!step) throw new Error(`Unexpected request: ${url}`);
        calls.push(`${method} ${step}`);
        if (step === stage && faults.length) return faults.shift()();
        if (step === "submit") return jsonResponse({ data: { id: "gen-6", status: "processing" } });
        return jsonResponse({ data: { id: "gen-6", status: "completed", outputs: ["https://cdn.example/out.mp4"] } });
      },
    });
    const { outputs } = await adapter.generate({
      request: { mode: "text-to-video", prompt: "waves", ratio: "16:9", duration: 5 },
      connection: { apiKey: "test-key" },
    });
    assert.equal(outputs[0].provenance.generationId, "gen-6");
    assert.equal(calls.filter((call) => call === "POST submit").length, 1);
    assert.equal(calls.filter((call) => call === `GET ${stage}`).length, expectedCalls);
  });
}

test("retries of a failed status check stay inside the poll limit", async () => {
  let statusChecks = 0;
  const adapter = createAtlasCloudAdapter({
    pollIntervalMs: 20,
    maxPollMs: 30,
    fetchImpl: async (url) => {
      if (url === "https://api.atlascloud.ai/api/v1/model/generateVideo") return jsonResponse({ data: { id: "gen-7", status: "processing" } });
      statusChecks += 1;
      throw new TypeError("Failed to fetch");
    },
  });
  await assert.rejects(
    adapter.generate({
      request: { mode: "text-to-video", prompt: "waves", ratio: "16:9", duration: 5 },
      connection: { apiKey: "test-key" },
    }),
    (error) => error.code === "atlascloud_generation_timeout",
  );
  assert.equal(statusChecks, 1);
});
