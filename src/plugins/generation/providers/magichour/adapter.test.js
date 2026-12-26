import assert from "node:assert/strict";
import test from "node:test";
import { createMagicHourAdapter } from "./adapter.js";

// Mocked contract test: fetch is stubbed, no live Magic Hour call is made.

test("the result download is tried again without a second create", async () => {
  const calls = [];
  const downloads = [
    () => { throw new TypeError("Failed to fetch"); },
    () => ({ ok: false, status: 503 }),
    () => ({ ok: true, status: 200, blob: async () => new Blob([]) }),
    () => ({ ok: true, status: 200, blob: async () => new Blob(["x"], { type: "video/mp4" }) }),
  ];
  const adapter = createMagicHourAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      calls.push(`${options.method || "GET"} ${url}`);
      if (url === "https://api.magichour.ai/v1/text-to-video") {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: "gen-1", status: "complete", downloads: [{ url: "https://cdn.example/out.mp4" }] }),
        };
      }
      if (url === "https://cdn.example/out.mp4") return downloads.shift()();
      throw new Error(`Unexpected request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-video", prompt: "waves", ratio: "16:9", duration: 5 },
    connection: { apiKey: "test-key" },
  });
  assert.equal(outputs.length, 1);
  assert.deepEqual(calls, ["POST https://api.magichour.ai/v1/text-to-video", ...Array(4).fill("GET https://cdn.example/out.mp4")]);
});
