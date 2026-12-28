import assert from "node:assert/strict";
import test from "node:test";
import { createStudioRouterAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed with the answers described in
// https://api.studiorouter.com/openapi.json.

const API = "https://api.studiorouter.com/v1";
const SUBMIT = `POST ${API}/generations`;
const STATUS = `GET ${API}/jobs/job_1?wait=50`;
const CANCEL = `POST ${API}/jobs/job_1/cancel`;
const UPLOAD = `POST ${API}/files`;
const FILE_URL = "https://api.studiorouter.com/files/result";
const FILE = `GET ${FILE_URL}`;
const connection = { apiKey: "test-key" };
const video = { mode: "text-to-video", model: "wan-3.0", prompt: "waves", resolution: "720p", ratio: "9:16", duration: "5" };
const picture = { mode: "text-to-image", model: "muse-image-2", prompt: "a kite", resolution: "2k", ratio: "1:1" };
const animate = { ...video, mode: "image-to-video", image: new File(["png"], "kite.png", { type: "image/png", lastModified: 1 }) };

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const queued = () => json({ id: "job_1", status: "queued" }, 202);
const running = () => json({ id: "job_1", status: "running" });
const canceled = () => json({ id: "job_1", status: "canceled" });
const succeeded = () => json({ id: "job_1", status: "succeeded", output: [{ url: FILE_URL }] });
const failed = () => json({ id: "job_1", status: "failed", error: { code: "failed", message: "Try another prompt." } });
const refusal = (status, code, headers) => () => json({ error: { code, message: "Not possible." } }, status, headers);
const dropped = () => { throw new TypeError("Failed to fetch"); };
const gatewayPage = () => new Response("<html>502 Bad Gateway</html>", { status: 502 });
const file = () => new Response("bytes", { headers: { "Content-Type": "video/mp4" } });

// Answers each request from its own list; the last answer of a list repeats.
function fakeFetch(answers, options = {}) {
  const calls = [];
  const fetchImpl = async (url, { method = "GET", headers = {}, body, signal } = {}) => {
    const route = `${method} ${url}`;
    const list = answers[route];
    if (!list) throw new Error(`Unexpected request: ${route}`);
    calls.push({ route, headers, body });
    const answer = await (list.length > 1 ? list.shift() : list[0])();
    signal?.throwIfAborted();
    return answer;
  };
  const count = (route) => calls.filter((call) => call.route === route).length;
  const keys = () => calls.filter((call) => call.route === SUBMIT).map((call) => call.headers["Idempotency-Key"]);
  return { calls, count, keys, adapter: createStudioRouterAdapter({ fetchImpl, pollIntervalMs: 1, ...options }) };
}

const finishing = () => ({ [SUBMIT]: [queued], [STATUS]: [succeeded], [FILE]: [file] });

test("connect checks the key and reads what each model takes", async () => {
  const mode = (name, extra) => ({ mode: name, resolutions: ["480p", "720p"], aspect_ratios: ["16:9"], duration: { min: 4, max: 15 }, ...extra });
  const { adapter, calls } = fakeFetch({
    [`GET ${API}/balance`]: [() => json({ balance_usd: 0 }), refusal(401, "unauthorized"), dropped],
    [`GET ${API}/models`]: [() => json({ data: [
      { id: "clip", name: "Clip", defaults: { resolution: "720p" }, modes: [mode("text"), mode("first_frame", { aspect_ratios: undefined }), mode("extend")] },
      { id: "still", name: "Still", defaults: { resolution: "1k" }, modes: [{ mode: "text_to_image", resolutions: ["1k"], aspect_ratios: ["1:1"] }] },
      { id: "upscaler", name: "Upscaler", modes: [mode("upscale")] },
      { id: "speech", name: "Speech", modes: [mode("text_to_audio")] },
    ] })],
  });
  const { apiKey, models } = await adapter.connect({ config: { apiKey: " test-key " } });
  assert.equal(apiKey, "test-key");
  assert.equal(calls[0].headers.Authorization, "Bearer test-key");
  assert.deepEqual(models.map((item) => [item.id, Object.keys(item.modes)]), [["clip", ["text-to-video", "image-to-video"]], ["still", ["text-to-image"]]]);
  assert.deepEqual(models[0].modes["text-to-video"], { resolutions: ["480p", "720p"], ratios: ["16:9"], minDuration: 4, maxDuration: 15 });
  assert.deepEqual(models[0].modes["image-to-video"].ratios, []);
  await assert.rejects(adapter.connect({ config: {} }), { code: "studiorouter_api_key_required" });
  await assert.rejects(adapter.connect({ config: { apiKey: "bad" } }), { code: "studiorouter_unauthorized" });
  await assert.rejects(adapter.connect({ config: { apiKey: "test-key" } }), { code: "studiorouter_network_error" });
});

test("text to video submits once, waits, and downloads without the key", async () => {
  const { adapter, calls } = fakeFetch({ ...finishing(), [STATUS]: [running, succeeded] });
  const states = [];
  const { outputs } = await adapter.generate({ request: video, connection, onState: (state) => states.push(state) });
  assert.deepEqual(calls.map((call) => call.route), [SUBMIT, STATUS, STATUS, FILE]);
  assert.deepEqual(JSON.parse(calls[0].body), {
    model: "wan-3.0", mode: "text", prompt: "waves", options: { resolution: "720p", duration: 5, aspect_ratio: "9:16" },
  });
  assert.deepEqual(calls[3].headers, {});
  assert.deepEqual(states, ["queued", "running"]);
  assert.equal(outputs[0].type, "video");
  assert.equal(outputs[0].fileName, "waves.mp4");
  assert.equal(outputs[0].provenance.generationId, "job_1");
});

test("text to image sends no duration and names the file by its type", async () => {
  const { adapter, calls } = fakeFetch({ ...finishing(), [FILE]: [() => new Response("bytes", { headers: { "Content-Type": "image/webp" } })] });
  const { outputs } = await adapter.generate({ request: picture, connection });
  assert.deepEqual(JSON.parse(calls[0].body), {
    model: "muse-image-2", mode: "text_to_image", prompt: "a kite", options: { resolution: "2k", aspect_ratio: "1:1" },
  });
  assert.equal(outputs[0].type, "image");
  assert.equal(outputs[0].fileName, "a kite.webp");
});

test("image to video uploads the picture first and leaves the ratio to it", async () => {
  const { adapter, calls } = fakeFetch({ ...finishing(), [UPLOAD]: [() => json({ url: "https://files.example/kite.png" }, 201)] });
  await adapter.generate({ request: animate, connection });
  assert.equal(calls[0].route, UPLOAD);
  assert.equal(calls[0].headers["Content-Type"], "image/png");
  assert.equal(calls[0].body, animate.image);
  assert.deepEqual(JSON.parse(calls[1].body), {
    model: "wan-3.0", mode: "first_frame", prompt: "waves", options: { resolution: "720p", duration: 5 }, inputs: { image: "https://files.example/kite.png" },
  });
});

test("nothing is ordered when the picture does not arrive", async () => {
  const { adapter, count } = fakeFetch({ ...finishing(), [UPLOAD]: [() => json({}, 201), dropped, refusal(402, "not_funded")] });
  await assert.rejects(adapter.generate({ request: animate, connection }), { code: "studiorouter_network_error" });
  await assert.rejects(adapter.generate({ request: animate, connection }), { code: "studiorouter_network_error" });
  await assert.rejects(adapter.generate({ request: animate, connection }), { code: "studiorouter_insufficient_credits" });
  assert.equal(count(SUBMIT), 0);
});

test("a submit without a clear answer is repeated with the same key", async () => {
  const { adapter, keys } = fakeFetch({ ...finishing(), [SUBMIT]: [dropped, gatewayPage, queued] });
  await adapter.generate({ request: video, connection });
  assert.equal(keys().length, 3);
  assert.equal(new Set(keys()).size, 1);
});

test("an unconfirmed submit is picked up by the same request, with one upload", async () => {
  const { adapter, count, keys } = fakeFetch({
    ...finishing(),
    [UPLOAD]: [() => json({ url: "https://files.example/kite.png" }, 201)],
    [SUBMIT]: [dropped, dropped, dropped, queued],
  });
  await assert.rejects(adapter.generate({ request: animate, connection }), { code: "studiorouter_unresolved" });
  await adapter.generate({ request: animate, connection });
  assert.equal(new Set(keys()).size, 1);
  assert.equal(count(UPLOAD), 1);
  await adapter.generate({ request: animate, connection });
  assert.equal(new Set(keys()).size, 2);
});

test("another picture with the same name, size and date is a new request", async () => {
  const other = { ...animate, image: new File(["gif"], "kite.png", { type: "image/png", lastModified: 1 }) };
  const { adapter, count, keys } = fakeFetch({
    ...finishing(),
    [UPLOAD]: [() => json({ url: "https://files.example/kite.png" }, 201)],
    [SUBMIT]: [dropped, dropped, dropped, queued],
  });
  await assert.rejects(adapter.generate({ request: animate, connection }), { code: "studiorouter_unresolved" });
  await adapter.generate({ request: other, connection });
  assert.equal(count(UPLOAD), 2);
  assert.equal(new Set(keys()).size, 2);
});

test("a video model that lists no lengths gets its default one", async () => {
  const { adapter, calls } = fakeFetch(finishing());
  const { outputs } = await adapter.generate({ request: { ...video, duration: undefined }, connection });
  assert.deepEqual(JSON.parse(calls[0].body).options, { resolution: "720p", aspect_ratio: "9:16" });
  assert.equal("durationSeconds" in outputs[0], false);
});

test("refusals end at once with their own code", async () => {
  const cases = [[401, "unauthorized", "unauthorized"], [402, "insufficient_credits", "insufficient_credits"], [422, "invalid", "refused"], [429, "too_many_jobs", "refused"]];
  await Promise.all(cases.map(async ([status, code, expected]) => {
    const { adapter, keys } = fakeFetch({ [SUBMIT]: [refusal(status, code)] });
    await assert.rejects(adapter.generate({ request: video, connection }), { code: `studiorouter_${expected}` });
    assert.equal(keys().length, 1);
  }));
});

test("rate limits wait for Retry-After on submits and status checks", async () => {
  const limited = refusal(429, "rate_limited", { "Retry-After": "0.05" });
  const { adapter, count } = fakeFetch({ ...finishing(), [SUBMIT]: [limited, queued], [STATUS]: [limited, succeeded] });
  const startedAt = performance.now();
  await adapter.generate({ request: video, connection });
  assert.ok(performance.now() - startedAt >= 95);
  assert.equal(count(SUBMIT), 2);
  const always = fakeFetch({ [SUBMIT]: [refusal(429, "rate_limited")] });
  await assert.rejects(always.adapter.generate({ request: video, connection }), { code: "studiorouter_rate_limited" });
});

test("a failed job shows its reason, and the next try is new", async () => {
  const { adapter, keys } = fakeFetch({ ...finishing(), [STATUS]: [failed, succeeded] });
  await assert.rejects(adapter.generate({ request: video, connection }), { code: "studiorouter_generation_failed", message: "Try another prompt." });
  await adapter.generate({ request: video, connection });
  assert.equal(new Set(keys()).size, 2);
});

test("status checks go on after errors, until the time limit", async () => {
  const { adapter, count } = fakeFetch({ ...finishing(), [STATUS]: [dropped, gatewayPage, refusal(500, "internal_error"), running, succeeded] });
  await adapter.generate({ request: video, connection });
  assert.equal(count(STATUS), 5);
  const slow = fakeFetch({ ...finishing(), [STATUS]: [running] }, { maxWaitMs: 20 });
  await assert.rejects(slow.adapter.generate({ request: video, connection }), { code: "studiorouter_unresolved" });
});

test("a failed download is repeated, then picked up without a new job", async () => {
  const empty = () => new Response("");
  const { adapter, count } = fakeFetch({ ...finishing(), [FILE]: [dropped, gatewayPage, empty, dropped, file] });
  await assert.rejects(adapter.generate({ request: video, connection }), { code: "studiorouter_download_failed" });
  const { outputs } = await adapter.generate({ request: video, connection });
  assert.equal(await outputs[0].blob.text(), "bytes");
  assert.equal(count(SUBMIT), 1);
});

// Starts a generation and resolves once its first status check is waiting.
async function startWaiting(answers) {
  let answerStatus;
  let checked;
  const checking = new Promise((resolve) => { checked = resolve; });
  const held = () => new Promise((resolve) => { answerStatus = (response) => resolve(response()); checked(); });
  const fake = fakeFetch({ ...finishing(), [STATUS]: [held, succeeded], ...answers });
  const controller = new AbortController();
  const result = fake.adapter.generate({ request: video, connection, signal: controller.signal });
  result.catch(() => {});
  await checking;
  return { ...fake, controller, result, answerStatus };
}

test("cancel stops a job that has not started, and the next try is new", async () => {
  const run = await startWaiting({ [CANCEL]: [dropped, canceled] });
  assert.equal(await run.adapter.cancel({ connection }), true);
  run.controller.abort();
  run.answerStatus(canceled);
  await assert.rejects(run.result, { name: "AbortError" });
  assert.equal(run.count(CANCEL), 2);
  await run.adapter.generate({ request: video, connection });
  assert.equal(new Set(run.keys()).size, 2);
});

test("a rate limited cancel waits for Retry-After and is repeated", async () => {
  const run = await startWaiting({ [CANCEL]: [refusal(429, "rate_limited", { "Retry-After": "0.05" }), canceled] });
  const startedAt = performance.now();
  assert.equal(await run.adapter.cancel({ connection }), true);
  assert.ok(performance.now() - startedAt >= 45);
  assert.equal(run.count(CANCEL), 2);
  const always = await startWaiting({ [CANCEL]: [refusal(429, "rate_limited")] });
  await assert.rejects(always.adapter.cancel({ connection }), { code: "studiorouter_rate_limited" });
  assert.equal(always.count(CANCEL), 3);
  always.answerStatus(succeeded);
  assert.equal((await always.result).outputs.length, 1);
});

test("a job that has started cannot be canceled and is still delivered", async () => {
  const run = await startWaiting({ [CANCEL]: [refusal(409, "already_started")] });
  assert.equal(await run.adapter.cancel({ connection }), false);
  run.answerStatus(succeeded);
  assert.equal((await run.result).outputs[0].type, "video");
});

test("a result that arrives while the cancel is being asked is kept", async () => {
  let answerCancel;
  const run = await startWaiting({ [CANCEL]: [() => new Promise((resolve) => { answerCancel = () => resolve(refusal(409, "already_started")()); })] });
  const cancel = run.adapter.cancel({ connection });
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  run.answerStatus(succeeded);
  assert.equal((await run.result).outputs[0].type, "video");
  answerCancel();
  assert.equal(await cancel, false);
});

test("an unanswered cancel reports an error and keeps waiting", async () => {
  const run = await startWaiting({ [CANCEL]: [dropped] });
  await assert.rejects(run.adapter.cancel({ connection }), { code: "studiorouter_network_error" });
  run.answerStatus(succeeded);
  assert.equal((await run.result).outputs.length, 1);
});

test("canceling during the upload orders nothing", async () => {
  let answerUpload;
  let uploadStarted;
  const uploading = new Promise((resolve) => { uploadStarted = resolve; });
  const { adapter, count } = fakeFetch({ ...finishing(), [UPLOAD]: [() => new Promise((resolve) => { answerUpload = () => resolve(json({ url: "https://files.example/kite.png" }, 201)); uploadStarted(); })] });
  const result = adapter.generate({ request: animate, connection });
  await uploading;
  assert.equal(await adapter.cancel({ connection }), true);
  answerUpload();
  await assert.rejects(result, { name: "AbortError" });
  assert.equal(count(SUBMIT), 0);
});

test("disconnecting asks to stop the job and forgets it", async () => {
  const run = await startWaiting({ [CANCEL]: [canceled] });
  run.controller.abort();
  await run.adapter.disconnect();
  run.answerStatus(running);
  await assert.rejects(run.result, { name: "AbortError" });
  assert.equal(run.count(CANCEL), 1);
  await run.adapter.generate({ request: video, connection });
  assert.equal(new Set(run.keys()).size, 2);
});
