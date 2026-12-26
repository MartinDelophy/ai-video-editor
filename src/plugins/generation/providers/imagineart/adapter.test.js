import assert from "node:assert/strict";
import test from "node:test";
import { createImagineArtAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed, no live ImagineArt call is made.

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob(["x"], { type: "image/png" }),
  };
}

test("connect requires a key and validates it against the balance endpoint", async () => {
  const calls = [];
  const adapter = createImagineArtAdapter({
    fetchImpl: async (url, options) => {
      calls.push([url, options]);
      return jsonResponse({ status: "success", data: [] });
    },
  });
  await assert.rejects(() => adapter.connect({ config: {} }), /API key/);
  const connection = await adapter.connect({ config: { apiKey: " test-key " } });
  assert.equal(connection.state, "connected");
  assert.equal(connection.apiKey, "test-key");
  assert.equal(calls[0][0], "https://api.imagine.art/v1/usage/balance");
  assert.equal(calls[0][1].headers.Authorization, "Bearer test-key");
});

test("text-to-image submits imagineart-2.0, polls, and downloads the result", async () => {
  const calls = [];
  let polls = 0;
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url.endsWith("/image/generate")) {
        return jsonResponse({ status: "success", data: { id: "gen-1", status: "pending" } }, 202);
      }
      if (url.includes("/generations/gen-1/status")) {
        polls += 1;
        return jsonResponse({
          status: "success",
          data: polls < 2
            ? { id: "gen-1", status: "processing" }
            : { id: "gen-1", status: "completed", images: [{ url: "https://cdn.example/out.png" }] },
        });
      }
      if (url === "https://cdn.example/out.png") return jsonResponse({}, 200);
      throw new Error(`Unexpected ImagineArt request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", prompt: "a lighthouse", ratio: "16:9" },
    connection: { apiKey: "test-key" },
  });
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].type, "image");
  assert.equal(outputs[0].providerLabel, "ImagineArt · imagineart-2.0");
  assert.equal(outputs[0].provenance.generationId, "gen-1");
  const submit = JSON.parse(calls[0][1].body);
  assert.deepEqual(submit, {
    model: "imagineart-2.0",
    input: { prompt: "a lighthouse", aspect_ratio: "16:9" },
  });
  assert.equal(calls[0][1].headers.Authorization, "Bearer test-key");
});

test("text-to-video clamps duration and sends only catalog inputs for happy-wan", async () => {
  let submit;
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      if (url.endsWith("/video/generate")) {
        submit = JSON.parse(options.body);
        return jsonResponse({ data: { id: "gen-2", status: "completed", videos: ["https://cdn.example/out.mp4"] } }, 202);
      }
      if (url === "https://cdn.example/out.mp4") {
        return {
          ok: true,
          status: 200,
          json: async () => ({}),
          blob: async () => new Blob(["x"], { type: "video/mp4" }),
        };
      }
      throw new Error(`Unexpected ImagineArt request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-video", prompt: "waves", ratio: "9:16", duration: 90 },
    connection: { apiKey: "test-key" },
  });
  assert.equal(outputs[0].type, "video");
  assert.deepEqual(submit, {
    model: "happy-wan",
    input: { prompt: "waves", aspect_ratio: "9:16", duration: 45, resolution: "720P" },
  });
});

test("a failed generation surfaces the provider error", async () => {
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => (url.endsWith("/image/generate")
      ? jsonResponse({ data: { id: "gen-3", status: "pending" } }, 202)
      : jsonResponse({ data: { id: "gen-3", status: "failed", error: "prompt rejected" } })),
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
  const adapter = createImagineArtAdapter({
    fetchImpl: async () => jsonResponse({ error: "The bearer token passed is invalid" }, 401),
  });
  await assert.rejects(
    () => adapter.connect({ config: { apiKey: "bad-key" } }),
    (error) => error.code === "imagineart_unauthorized" && error.status === 401,
  );
});

test("transport failures surface a stable network error code, not raw fetch text", async () => {
  const adapter = createImagineArtAdapter({
    fetchImpl: async () => { throw new TypeError("Failed to fetch"); },
  });
  await assert.rejects(
    () => adapter.connect({ config: { apiKey: "test-key" } }),
    (error) => error.code === "imagineart_network_error" && !/Failed to fetch/.test(error.message),
  );
});

test("a 429 while polling waits out Retry-After and keeps polling", async () => {
  let polls = 0;
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url.endsWith("/image/generate")) {
        return jsonResponse({ data: { id: "gen-4", status: "pending" } }, 202);
      }
      if (url.includes("/generations/gen-4/status")) {
        polls += 1;
        if (polls === 1) {
          return {
            ok: false,
            status: 429,
            headers: { get: (name) => (name === "retry-after" ? "0" : null) },
            json: async () => ({ error: "slow down" }),
            blob: async () => new Blob(["x"]),
          };
        }
        return jsonResponse({
          data: { id: "gen-4", status: "completed", images: [{ url: "https://cdn.example/out.png" }] },
        });
      }
      if (url === "https://cdn.example/out.png") return jsonResponse({}, 200);
      throw new Error(`Unexpected ImagineArt request: ${url}`);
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
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url.endsWith("/image/generate")) {
        return jsonResponse({
          data: { id: "gen-5", status: "completed", images: [{ url: "https://cdn.example/gone.png" }] },
        }, 202);
      }
      if (url === "https://cdn.example/gone.png") return jsonResponse({}, 404);
      throw new Error(`Unexpected ImagineArt request: ${url}`);
    },
  });
  await assert.rejects(
    () => adapter.generate({
      request: { mode: "text-to-image", prompt: "x", ratio: "1:1" },
      connection: { apiKey: "test-key" },
    }),
    (error) => error.code === "imagineart_download_failed" && error.status === 404,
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
    const adapter = createImagineArtAdapter({
      pollIntervalMs: 1,
      fetchImpl: async (url, { method = "GET" } = {}) => {
        const step = {
          "https://api.imagine.art/v1/video/generate": "submit",
          "https://api.imagine.art/v1/generations/gen-6/status": "status check",
          "https://cdn.example/out.mp4": "download",
        }[url];
        if (!step) throw new Error(`Unexpected request: ${url}`);
        calls.push(`${method} ${step}`);
        if (step === stage && faults.length) return faults.shift()();
        if (step === "submit") return jsonResponse({ data: { id: "gen-6", status: "processing" } });
        return jsonResponse({ data: { id: "gen-6", status: "completed", videos: ["https://cdn.example/out.mp4"] } });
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
  const adapter = createImagineArtAdapter({
    pollIntervalMs: 20,
    maxPollMs: 30,
    fetchImpl: async (url) => {
      if (url === "https://api.imagine.art/v1/video/generate") return jsonResponse({ data: { id: "gen-7", status: "processing" } });
      statusChecks += 1;
      throw new TypeError("Failed to fetch");
    },
  });
  await assert.rejects(
    adapter.generate({
      request: { mode: "text-to-video", prompt: "waves", ratio: "16:9", duration: 5 },
      connection: { apiKey: "test-key" },
    }),
    (error) => error.code === "imagineart_generation_timeout",
  );
  assert.equal(statusChecks, 1);
});
