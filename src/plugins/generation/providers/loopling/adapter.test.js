import assert from "node:assert/strict";
import test from "node:test";
import { createLooplingAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed with the answers from
// https://loopling.ai/developers/docs. No live loopling call is made.

const API = "https://loopling.ai/v1";
const SUBMIT = `POST ${API}/video/generations`;
const STATUS = `GET ${API}/video/generations/vgen_1`;
const CLIP_URL = "https://storage.example/clip.mp4?sig=abc";
const CLIP = `GET ${CLIP_URL}`;
const connection = { apiKey: "test-key" };
const request = { mode: "text-to-video", model: "seedance-2.0-mini", prompt: "waves", resolution: "480p", ratio: "9:16", duration: "5" };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const running = {
  id: "vgen_1", status: "running", progress: 40,
  created_at: "2026-10-04T08:12:44Z", deadline_at: "2026-10-04T08:42:44Z",
};
const succeeded = { id: "vgen_1", status: "succeeded", video: { url: CLIP_URL }, usd_payg_charged: 0.14 };
const failed = {
  id: "vgen_1", status: "failed",
  error: { code: "content_rejected", message: "The content check rejected the prompt." },
};
const refusal = (status, message = "Not enough balance.") => json({ error: { type: "some_error", code: "some_code", message } }, status);
const dropped = () => { throw new TypeError("Failed to fetch"); };
const gatewayPage = () => new Response("<html>502 Bad Gateway</html>", { status: 502 });

// Answers each request from its own list; the last answer of a list repeats.
function fakeFetch(answers) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const route = `${options.method || "GET"} ${url}`;
    const list = answers[route];
    if (!list) throw new Error(`Unexpected request: ${route}`);
    calls.push({ route, headers: options.headers || {}, body: options.body });
    return (list.length > 1 ? list.shift() : list[0])();
  };
  const routes = () => calls.map((call) => call.route);
  const submits = () => calls.filter((call) => call.route === SUBMIT);
  return { calls, routes, submits, adapter: createLooplingAdapter({ fetchImpl, pollIntervalMs: 1 }) };
}

const finishing = {
  [SUBMIT]: [() => json({ ...running, status: "queued" }, 202)],
  [STATUS]: [() => json(succeeded)],
  [CLIP]: [() => new Response("clip")],
};

test("connect checks the key and lists only what is on sale", async () => {
  const model = {
    id: "a", type: "video", label: "A", available: true,
    availability: { resolutions: { "480p": true, "720p": false } },
    constraints: { resolutions: ["480p", "720p"], aspect_ratios: ["16:9", "adaptive"], duration_seconds: { min: 4, max: 15 }, frames: true },
  };
  const { adapter, calls } = fakeFetch({
    [`GET ${API}/me`]: [() => json({ object: "account" }), () => refusal(401), dropped],
    [`GET ${API}/models`]: [() => json({ data: [
      model,
      { ...model, id: "no-frames", constraints: { ...model.constraints, frames: false } },
      { ...model, id: "paused", available: false },
      { ...model, id: "image", type: "image" },
      { ...model, id: "no-tier", availability: { resolutions: { "480p": false, "720p": false } } },
    ] })],
  });
  const result = await adapter.connect({ config: { apiKey: " test-key " } });
  assert.equal(result.apiKey, "test-key");
  assert.equal(calls[0].headers.Authorization, "Bearer test-key");
  assert.deepEqual(result.models.map((item) => [item.id, item.firstFrame]), [["a", true], ["no-frames", false]]);
  assert.deepEqual(result.models[0], {
    id: "a", label: "A", resolutions: ["480p"], ratios: ["16:9"], minDuration: 4, maxDuration: 15, firstFrame: true,
  });
  await assert.rejects(adapter.connect({ config: {} }), { code: "loopling_api_key_required" });
  await assert.rejects(adapter.connect({ config: { apiKey: "bad" } }), { code: "loopling_unauthorized" });
  await assert.rejects(adapter.connect({ config: { apiKey: "test-key" } }), { code: "loopling_network_error" });
});

test("text to video submits once, polls, and downloads without the key", async () => {
  const { adapter, calls, routes } = fakeFetch({ ...finishing, [STATUS]: [() => json(running), () => json(succeeded)] });
  const progress = [];
  const { outputs } = await adapter.generate({ request, connection, onProgress: (value) => progress.push(value) });
  assert.deepEqual(routes(), [SUBMIT, STATUS, STATUS, CLIP]);
  assert.deepEqual(JSON.parse(calls[0].body), {
    model: "seedance-2.0-mini", prompt: "waves", resolution: "480p", aspect_ratio: "9:16", duration: 5,
    metadata: { client: "ai-video-editor" },
  });
  assert.match(calls[0].headers["Idempotency-Key"], /^[\w.:-]{1,128}$/);
  assert.deepEqual(calls[3].headers, {});
  assert.ok(progress.includes(40));
  assert.equal(outputs.length, 1);
  assert.equal(await outputs[0].blob.text(), "clip");
  assert.equal(outputs[0].provenance.generationId, "vgen_1");
});

test("image to video uploads the picture and sends its file id", async () => {
  const { adapter, calls } = fakeFetch({ ...finishing, [`POST ${API}/files`]: [() => json({ id: "file_1" }, 201)] });
  const image = new File(["png"], "first.png", { type: "image/png" });
  await adapter.generate({ request: { ...request, mode: "image-to-video", image }, connection });
  assert.equal(calls[0].body.get("file").name, "first.png");
  assert.equal(calls[0].headers["Content-Type"], undefined);
  assert.equal(JSON.parse(calls[1].body).first_frame_url, "file_1");
});

test("an upload without an id stops before anything is ordered", async () => {
  const { adapter, submits } = fakeFetch({ ...finishing, [`POST ${API}/files`]: [() => json({ object: "file" }, 201)] });
  const picture = { ...request, mode: "image-to-video", image: new Blob(["png"], { type: "image/png" }) };
  await assert.rejects(adapter.generate({ request: picture, connection }), { code: "loopling_network_error" });
  assert.equal(submits().length, 0);
});

test("an unclear submit is repeated with the same key and body", async () => {
  for (const unclear of [dropped, gatewayPage, () => refusal(409), () => refusal(500)]) {
    const { adapter, submits } = fakeFetch({ ...finishing, [SUBMIT]: [unclear, unclear, () => json(running, 202)] });
    await adapter.generate({ request, connection });
    assert.equal(submits().length, 3);
    assert.equal(new Set(submits().map((call) => call.headers["Idempotency-Key"] + call.body)).size, 1);
  }
});

test("a submit that stays unclear keeps its key for the same request only", async () => {
  const { adapter, submits } = fakeFetch({
    ...finishing,
    [SUBMIT]: [dropped, dropped, dropped, () => refusal(402), () => json(running, 202)],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_unresolved" });
  // A refusal now does not settle what became of the first try.
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_refused" });
  await adapter.generate({ request: { ...request, prompt: "other" }, connection });
  await adapter.generate({ request, connection });
  const keys = submits().map((call) => call.headers["Idempotency-Key"]);
  assert.equal(new Set([...keys.slice(0, 4), keys[5]]).size, 1);
  assert.notEqual(keys[4], keys[0]);
});

test("a refusal and a failed clip show loopling's message, and the next try is new", async () => {
  const { adapter, submits } = fakeFetch({
    ...finishing,
    [SUBMIT]: [() => refusal(402, "x".repeat(900)), () => json(running, 202)],
    [STATUS]: [() => json(failed), () => json(succeeded)],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_refused", message: "x".repeat(300) });
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_generation_failed", message: failed.error.message });
  await adapter.generate({ request, connection });
  assert.equal(new Set(submits().map((call) => call.headers["Idempotency-Key"])).size, 3);
});

test("failed status checks do not end the job", async () => {
  const { adapter, submits } = fakeFetch({
    ...finishing,
    [STATUS]: [dropped, gatewayPage, () => refusal(429), () => refusal(500), () => refusal(503), () => json(succeeded)],
  });
  assert.equal((await adapter.generate({ request, connection })).outputs.length, 1);
  assert.equal(submits().length, 1);
});

test("a status check told to wait waits that long, a minute at most", async (t) => {
  const waits = [];
  t.mock.method(globalThis, "setTimeout", (done, ms) => { waits.push(ms); queueMicrotask(done); });
  const wait = (seconds, answer) => () => { const response = answer(); response.headers.set("Retry-After", seconds); return response; };
  const { adapter } = fakeFetch({
    ...finishing,
    [STATUS]: [wait("7", () => refusal(429)), wait("3600", gatewayPage), wait("9", () => json(running)), () => json(succeeded)],
  });
  await adapter.generate({ request, connection });
  // The first wait and the one after a good answer keep the usual pace.
  assert.deepEqual(waits, [1, 7_000, 60_000, 1]);
});

test("polling follows the deadline the API gives, also when it moves", async (t) => {
  let clock = 0;
  t.mock.method(Date, "now", () => clock);
  const later = { ...running, deadline_at: "2026-10-04T09:12:44Z" };
  const at = (minutes, body) => () => { clock = minutes * 60_000; return json(body); };
  const { adapter, routes, submits } = fakeFetch({
    ...finishing,
    // 30 minutes at first, 60 from the second answer on, and one minute of grace.
    [STATUS]: [at(29, running), at(30.9, later), at(60.9, later), at(61.1, later), () => json(succeeded)],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_unresolved" });
  assert.equal(routes().filter((route) => route === STATUS).length, 4);
  await adapter.generate({ request, connection });
  assert.equal(submits().length, 1);
});

test("a failed download is collected later without a second clip", async () => {
  const { adapter, submits, routes } = fakeFetch({
    ...finishing,
    [CLIP]: [dropped, () => new Response("", { status: 503 }), () => new Response(""), () => new Response("", { status: 403 }), () => new Response("clip")],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "loopling_download_failed" });
  assert.equal((await adapter.generate({ request, connection })).outputs.length, 1);
  assert.equal(submits().length, 1);
  assert.equal(routes().filter((route) => route === STATUS).length, 2);
  // Collected: the same request is a new clip again.
  await adapter.generate({ request, connection });
  assert.equal(submits().length, 2);
});

test("after a disconnect the same request is a new clip", async () => {
  const { adapter, submits } = fakeFetch({ ...finishing, [STATUS]: [() => json(running)] });
  const controller = new AbortController();
  const job = adapter.generate({ request, connection, signal: controller.signal, onProgress: (value) => value && controller.abort() });
  await assert.rejects(job, { name: "AbortError" });
  await adapter.disconnect();
  const next = new AbortController();
  await assert.rejects(adapter.generate({ request, connection, signal: next.signal, onProgress: (value) => value && next.abort() }), { name: "AbortError" });
  assert.notEqual(submits()[0].headers["Idempotency-Key"], submits()[1].headers["Idempotency-Key"]);
});
