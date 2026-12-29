import assert from "node:assert/strict";
import test from "node:test";
import { createMartLLMAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed, no live MartLLM call is made.

const API = "https://api.martllm.com/v1";

function jsonResponse(body, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: async () => body,
    blob: async () => new Blob(["x"], { type: body?.__type || "image/png" }),
  };
}

test("connect requires a key and checks it against the balance endpoint", async () => {
  const calls = [];
  const adapter = createMartLLMAdapter({
    fetchImpl: async (url, options) => {
      calls.push([url, options]);
      return jsonResponse({ balance_usd: 5 });
    },
  });
  await assert.rejects(() => adapter.connect({ config: {} }), /API key/);
  const connection = await adapter.connect({ config: { apiKey: " mart_test " } });
  assert.equal(connection.state, "connected");
  assert.equal(connection.apiKey, "mart_test");
  assert.equal(calls[0][0], `${API}/balance`);
  assert.equal(calls[0][1].headers.Authorization, "Bearer mart_test");
});

test("connect maps a rejected key to martllm_unauthorized", async () => {
  const adapter = createMartLLMAdapter({
    fetchImpl: async () => jsonResponse({ error: { code: "invalid_api_key", message: "Invalid, revoked, or expired API key." } }, 401),
  });
  await assert.rejects(() => adapter.connect({ config: { apiKey: "bad" } }), (error) => error.code === "martllm_unauthorized" && error.status === 401);
});

test("text-to-image sends the aspect ratio and downloads the artifact with the key", async () => {
  const calls = [];
  const artifact = `${API}/media/artifacts/job-img-1/0`;
  const adapter = createMartLLMAdapter({
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url === `${API}/images/generations`) {
        return jsonResponse({ created: 1, model: "minimax/image-01-text-to-image", data: [{ url: artifact }] });
      }
      if (url === artifact) return jsonResponse({});
      throw new Error(`Unexpected MartLLM request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-image", prompt: "a lighthouse", ratio: "16:9" },
    connection: { apiKey: "mart_test" },
  });
  assert.deepEqual(JSON.parse(calls[0][1].body), { model: "best-price:image", prompt: "a lighthouse", aspect_ratio: "16:9", n: 1 });
  assert.equal(calls[1][1].headers.Authorization, "Bearer mart_test");
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].type, "image");
  assert.equal(outputs[0].providerLabel, "MartLLM · minimax/image-01-text-to-image");
  assert.equal(outputs[0].provenance.generationId, "job-img-1");
});

test("text-to-video polls the job through 202s and a 429, then downloads the result", async () => {
  const calls = [];
  let polls = 0;
  let limitedAt = 0;
  let retriedAfterMs = 0;
  const artifact = `${API}/media/artifacts/job-v1/0`;
  const states = [];
  const adapter = createMartLLMAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url, options = {}) => {
      calls.push([url, options]);
      if (url === `${API}/video/generations`) return jsonResponse({ id: "job-v1", status: "queued", model: "pixverse/pixverse-v6" }, 202);
      if (url === `${API}/video/generations/job-v1`) {
        polls += 1;
        if (polls === 1) {
          limitedAt = Date.now();
          return jsonResponse({ error: { code: "rate_limited" } }, 429, { "retry-after": "0.08" });
        }
        if (polls === 2) {
          retriedAfterMs = Date.now() - limitedAt;
          return jsonResponse({ id: "job-v1", status: "running" }, 202);
        }
        return jsonResponse({ id: "job-v1", status: "succeeded", model: "pixverse/pixverse-v6", results: [{ url: artifact, content_type: "video/mp4" }] });
      }
      if (url === artifact) return jsonResponse({ __type: "video/mp4" });
      throw new Error(`Unexpected MartLLM request: ${url}`);
    },
  });
  const { outputs } = await adapter.generate({
    request: { mode: "text-to-video", prompt: "waves", ratio: "9:16", duration: 5 },
    connection: { apiKey: "mart_test" },
    onState: (state) => states.push(state),
  });
  assert.deepEqual(JSON.parse(calls[0][1].body), { model: "best-price:text-to-video", prompt: "waves", aspect_ratio: "9:16", duration_seconds: 5 });
  assert.equal(outputs[0].type, "video");
  assert.equal(outputs[0].fileName, "waves.mp4");
  assert.equal(outputs[0].durationSeconds, 5);
  assert.equal(outputs[0].provenance.model, "pixverse/pixverse-v6");
  assert.ok(states.includes("running"));
  // Retry-After (80 ms) is waited out, not the 1 ms poll interval.
  assert.ok(retriedAfterMs >= 70, `retried after ${retriedAfterMs} ms`);
});

test("a failed job surfaces the API's reason; a 402 maps to insufficient credits", async () => {
  const failing = createMartLLMAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url === `${API}/video/generations`) return jsonResponse({ id: "job-f", status: "queued" }, 202);
      return jsonResponse({ id: "job-f", status: "failed", error: { message: "The prompt was refused." } });
    },
  });
  await assert.rejects(
    () => failing.generate({ request: { mode: "text-to-video", prompt: "x" }, connection: { apiKey: "k" } }),
    (error) => error.code === "martllm_generation_failed" && error.detail === "The prompt was refused.",
  );
  const broke = createMartLLMAdapter({
    fetchImpl: async () => jsonResponse({ error: { code: "insufficient_credits", message: "Your credit balance is too low." } }, 402),
  });
  await assert.rejects(
    () => broke.generate({ request: { mode: "text-to-image", prompt: "x" }, connection: { apiKey: "k" } }),
    (error) => error.code === "martllm_insufficient_credits",
  );
});

test("a submit is never retried, and an aborted job is asked to stop", async () => {
  let submits = 0;
  const submitOnly = createMartLLMAdapter({
    fetchImpl: async () => { submits += 1; return jsonResponse({ error: { code: "rate_limited" } }, 429); },
  });
  await assert.rejects(
    () => submitOnly.generate({ request: { mode: "text-to-video", prompt: "x" }, connection: { apiKey: "k" } }),
    (error) => error.code === "martllm_rate_limited",
  );
  assert.equal(submits, 1);

  const deletes = [];
  const controller = new AbortController();
  const adapter = createMartLLMAdapter({
    pollIntervalMs: 50,
    fetchImpl: async (url, options = {}) => {
      if (options.method === "DELETE") { deletes.push(url); return jsonResponse({}); }
      if (url === `${API}/video/generations`) return jsonResponse({ id: "job-a", status: "queued" }, 202);
      return jsonResponse({ id: "job-a", status: "running" }, 202);
    },
  });
  const run = adapter.generate({ request: { mode: "text-to-video", prompt: "x" }, connection: { apiKey: "k" }, signal: controller.signal });
  setTimeout(() => controller.abort(), 10);
  await assert.rejects(() => run, (error) => error.name === "AbortError");
  assert.deepEqual(deletes, [`${API}/video/generations/job-a`]);
});

test("the key is never sent to a result link on another host", async () => {
  const seen = [];
  const adapter = createMartLLMAdapter({
    fetchImpl: async (url, options = {}) => {
      seen.push([url, options]);
      if (url === `${API}/images/generations`) return jsonResponse({ data: [{ url: "https://cdn.example/out.png" }] });
      return jsonResponse({});
    },
  });
  await adapter.generate({ request: { mode: "text-to-image", prompt: "x" }, connection: { apiKey: "secret" } });
  assert.equal(seen[1][0], "https://cdn.example/out.png");
  assert.equal(seen[1][1].headers, undefined);
});

test("a status request that stalls past the poll limit times out and stops the job", async () => {
  const deletes = [];
  const adapter = createMartLLMAdapter({
    pollIntervalMs: 1,
    maxPollMs: 30,
    fetchImpl: (url, options = {}) => {
      if (options.method === "DELETE") { deletes.push(url); return Promise.resolve(jsonResponse({})); }
      if (url === `${API}/video/generations`) return Promise.resolve(jsonResponse({ id: "job-s", status: "queued" }, 202));
      // The status request never answers until its signal aborts.
      return new Promise((_, reject) => options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true }));
    },
  });
  await assert.rejects(
    () => adapter.generate({ request: { mode: "text-to-video", prompt: "x" }, connection: { apiKey: "k" } }),
    (error) => error.code === "martllm_generation_timeout",
  );
  assert.deepEqual(deletes, [`${API}/video/generations/job-s`]);
});

test("a download whose body cannot be read gets the stable download code", async () => {
  const adapter = createMartLLMAdapter({
    pollIntervalMs: 1,
    fetchImpl: async (url) => {
      if (url === `${API}/images/generations`) return jsonResponse({ data: [{ url: `${API}/media/artifacts/j/0` }] });
      return { ok: true, status: 200, blob: async () => { throw new TypeError("network error"); } };
    },
  });
  await assert.rejects(
    () => adapter.generate({ request: { mode: "text-to-image", prompt: "x" }, connection: { apiKey: "k" } }),
    (error) => error.code === "martllm_download_failed",
  );
});

for (const stage of ["status check", "download"]) {
  test(`a running job is not lost to a failed ${stage}`, async () => {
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
    const artifact = `${API}/media/artifacts/job-r/0`;
    const calls = [];
    const adapter = createMartLLMAdapter({
      pollIntervalMs: 1,
      fetchImpl: async (url, { method = "GET" } = {}) => {
        const step = {
          [`${API}/video/generations`]: "submit",
          [`${API}/video/generations/job-r`]: "status check",
          [artifact]: "download",
        }[url];
        if (!step) throw new Error(`Unexpected request: ${url}`);
        calls.push(`${method} ${step}`);
        if (step === stage && faults.length) return faults.shift()();
        if (step === "submit") return jsonResponse({ id: "job-r", status: "queued" }, 202);
        if (step === "download") return jsonResponse({ __type: "video/mp4" });
        return jsonResponse({ id: "job-r", status: "succeeded", results: [{ url: artifact }] });
      },
    });
    const { outputs } = await adapter.generate({
      request: { mode: "text-to-video", prompt: "waves", ratio: "16:9", duration: 5 },
      connection: { apiKey: "mart_test" },
    });
    assert.equal(outputs[0].provenance.generationId, "job-r");
    assert.equal(calls.filter((call) => call === "POST submit").length, 1);
    assert.equal(calls.filter((call) => call === `GET ${stage}`).length, expectedCalls);
    assert.equal(calls.filter((call) => call.startsWith("DELETE")).length, 0);
  });
}
