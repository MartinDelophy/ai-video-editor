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

test("connect requires a key and checks the model catalog with it", async () => {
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
  assert.equal(calls[0][0], "https://api.imagine.art/v1/models");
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
      return jsonResponse({}, 200);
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
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        blob: async () => new Blob(["x"], { type: "video/mp4" }),
      };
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
