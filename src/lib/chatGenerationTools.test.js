import assert from "node:assert/strict";
import test from "node:test";
import { createGenerationTools } from "./chatGenerationTools.js";

const wan = { id: "wan", displayName: "Wan (Alibaba)", capabilities: ["text-to-video", "image-to-video"] };
const martllm = { id: "martllm", displayName: "MartLLM", capabilities: ["text-to-image", "text-to-video"] };

function studio({ connected = true, generateResult = { ok: true, assetIds: ["a1"] }, assets = [] } = {}) {
  const calls = [];
  const plugins = {
    connections: { wan: { state: connected ? "connected" : "disconnected" }, martllm: { state: "disconnected" } },
    job: { state: "idle" },
    generateProvider: async (providerId, request) => { calls.push([providerId, request]); return generateResult; },
    cancelGeneration: async () => {},
  };
  return { calls, get: () => ({ providers: [wan, martllm], plugins, assets }) };
}

test("status lists plugins, connection state and Wan model options", async () => {
  const { get } = studio();
  const [status] = createGenerationTools(get);
  const result = await status.execute({});
  assert.equal(result.ok, true);
  assert.deepEqual(result.plugins.map((item) => [item.providerId, item.connected]), [["wan", true], ["martllm", false]]);
  assert.ok(result.plugins[0].models.some((model) => model.model === "wan3.0-video"));
});

test("generation waits for approval and is not run when the user declines", async () => {
  const { calls, get } = studio();
  const [, generate] = createGenerationTools(get);
  let shown;
  const result = await generate.execute(
    { providerId: "wan", prompt: "drone shot over rice terraces at sunrise", ratio: "9:16", durationSeconds: 5, purpose: "Opening shot" },
    { requestApproval: async (request) => { shown = request; return false; } },
  );
  assert.equal(result.error.code, "USER_DECLINED");
  assert.equal(calls.length, 0);
  assert.equal(shown.purpose, "Opening shot");
  assert.match(shown.details, /9:16/);
});

test("without an approval hook nothing is generated and the error says why", async () => {
  const { calls, get } = studio();
  const [, generate] = createGenerationTools(get);
  const result = await generate.execute({ providerId: "wan", prompt: "x", purpose: "y" });
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "APPROVAL_UNAVAILABLE");
  assert.equal(calls.length, 0);
});

test("an approved shot runs the plugin and returns the new asset ids", async () => {
  const { calls, get } = studio();
  const [, generate] = createGenerationTools(get);
  const result = await generate.execute(
    { providerId: "wan", prompt: "a cat", model: "wan3.0-video", durationSeconds: 8, purpose: "b-roll" },
    { requestApproval: async () => true },
  );
  assert.deepEqual(result.assetIds, ["a1"]);
  assert.equal(calls[0][0], "wan");
  assert.equal(calls[0][1].duration, 8);
});

test("Stop in the chat aborts the running generation job through its signal", async () => {
  let received;
  const plugins = {
    connections: { wan: { state: "connected" } }, job: { state: "idle" },
    // Stands in for a long provider job: it ends only when its signal aborts.
    generateProvider: (providerId, request, { signal } = {}) => {
      received = signal;
      return new Promise((resolve) => {
        signal?.addEventListener("abort", () => resolve({ ok: false, code: "CANCELLED", message: "The generation was cancelled." }), { once: true });
      });
    },
  };
  const [, generate] = createGenerationTools(() => ({ providers: [wan], plugins, assets: [] }));
  const chat = new AbortController();
  const running = generate.execute({ providerId: "wan", prompt: "a cat", purpose: "b-roll" }, { requestApproval: async () => true, signal: chat.signal });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(received, chat.signal);
  chat.abort();
  const result = await running;
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "CANCELLED");
});

test("local Forge gets a txt2img request sized for SD 1.5", async () => {
  const calls = [];
  const webui = { id: "webui", displayName: "Stable Diffusion WebUI", capabilities: ["text-to-image", "image-to-image"] };
  const plugins = {
    connections: { webui: { state: "connected" } }, job: { state: "idle" },
    generateProvider: async (providerId, request) => { calls.push(request); return { ok: true, assetIds: ["img1"] }; },
  };
  const [, generate] = createGenerationTools(() => ({ providers: [webui], plugins, assets: [] }));
  const result = await generate.execute({ providerId: "webui", mode: "text-to-image", prompt: "coffee shop", ratio: "9:16", purpose: "scene 1" }, { requestApproval: async () => true });
  assert.deepEqual(result.assetIds, ["img1"]);
  assert.equal(calls[0].mode, "txt2img");
  assert.deepEqual([calls[0].width, calls[0].height], [512, 896]);
});

test("disconnected plugins, unsupported modes and missing first frames are refused before approval", async () => {
  let asked = 0;
  const requestApproval = async () => { asked += 1; return true; };
  const [, offline] = createGenerationTools(studio({ connected: false }).get);
  assert.equal((await offline.execute({ providerId: "wan", prompt: "x", purpose: "y" }, { requestApproval })).error.code, "NOT_CONNECTED");
  const [, generate] = createGenerationTools(studio().get);
  assert.equal((await generate.execute({ providerId: "wan", mode: "reference-to-video", prompt: "x", purpose: "y" }, { requestApproval })).error.code, "UNSUPPORTED_MODE");
  assert.equal((await generate.execute({ providerId: "wan", mode: "text-to-image", prompt: "x", purpose: "y" }, { requestApproval })).error.code, "UNSUPPORTED_MODE");
  assert.equal((await generate.execute({ providerId: "wan", mode: "image-to-video", firstFrameAssetId: "nope", prompt: "x", purpose: "y" }, { requestApproval })).error.code, "ASSET_NOT_FOUND");
  assert.equal(asked, 0);
});
