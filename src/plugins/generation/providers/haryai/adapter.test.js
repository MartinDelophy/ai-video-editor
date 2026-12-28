import assert from "node:assert/strict";
import test from "node:test";
import { createHaryAIAdapter } from "./adapter.js";

// Mocked contract tests: fetch is stubbed with the answers from
// https://haryai.com/en/docs/video. No live HaryAI call is made.

const API = "https://api.haryai.com";
const SUBMIT = `POST ${API}/api/v3/contents/generations/tasks`;
const STATUS = `GET ${API}/api/v3/contents/generations/tasks/task_1`;
const CLIP_URL = "https://api.haryai.com/files/clip.mp4";
const CLIP = `GET ${CLIP_URL}`;
const connection = { apiKey: "test-key" };
const request = { mode: "text-to-video", model: "doubao-seedance-2-6-flash-261215", prompt: "waves", resolution: "480p", ratio: "9:16", duration: "5" };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const running = () => json({ id: "task_1", status: "running" });
const succeeded = () => json({ id: "task_1", status: "succeeded", content: { video_url: CLIP_URL } });
const refusal = (status, message = "Your balance has run out.") => () => json({ error: { code: "some_code", message } }, status);
const dropped = () => { throw new TypeError("Failed to fetch"); };
const gatewayPage = () => new Response("<html>502 Bad Gateway</html>", { status: 502 });

// Answers each request from its own list; the last answer of a list repeats.
function fakeFetch(answers) {
  const calls = [];
  const lists = { [SUBMIT]: [() => json({ id: "task_1" })], [STATUS]: [succeeded], [CLIP]: [() => new Response("clip")], ...answers };
  const fetchImpl = async (url, options = {}) => {
    const route = `${options.method || "GET"} ${url}`;
    const list = lists[route];
    if (!list) throw new Error(`Unexpected request: ${route}`);
    calls.push({ route, headers: options.headers || {}, body: options.body });
    return (list.length > 1 ? list.shift() : list[0])();
  };
  const count = (route) => calls.filter((call) => call.route === route).length;
  return { calls, count, adapter: createHaryAIAdapter({ fetchImpl, pollIntervalMs: 1 }) };
}

test("connect checks the key and lists the video models it can send", async () => {
  const model = {
    id: "a", kind: "video", api: "ark", display_name: "A",
    options: { resolution: [{ value: "480p" }], duration_seconds: [{ value: "4" }, { value: "5" }] },
  };
  const { adapter, calls } = fakeFetch({
    [`GET ${API}/v1/models`]: [
      () => json({ data: [model, { ...model, id: "other-format", api: "dashscope" }, { id: "chat", kind: "chat" }, { ...model, id: "no-options", options: undefined }] }),
      refusal(401), dropped,
    ],
  });
  const result = await adapter.connect({ config: { apiKey: " test-key " } });
  assert.equal(calls[0].headers.Authorization, "Bearer test-key");
  assert.deepEqual(result.models, [{ id: "a", label: "A", resolutions: ["480p"], durations: ["4", "5"] }]);
  await assert.rejects(adapter.connect({ config: {} }), { code: "haryai_api_key_required" });
  await assert.rejects(adapter.connect({ config: { apiKey: "bad" } }), { code: "haryai_unauthorized" });
  await assert.rejects(adapter.connect({ config: { apiKey: "test-key" } }), { code: "haryai_network_error" });
});

test("text to video submits once, polls, and downloads without the key", async () => {
  const { adapter, calls } = fakeFetch({ [STATUS]: [running, succeeded] });
  const { outputs } = await adapter.generate({ request, connection });
  assert.deepEqual(calls.map((call) => call.route), [SUBMIT, STATUS, STATUS, CLIP]);
  assert.deepEqual(JSON.parse(calls[0].body), {
    model: request.model, content: [{ type: "text", text: "waves" }], resolution: "480p", ratio: "9:16", duration: 5,
  });
  assert.deepEqual(calls[3].headers, {});
  assert.equal(await outputs[0].blob.text(), "clip");
  assert.equal(outputs[0].provenance.generationId, "task_1");
});

test("image to video sends the picture as the first frame", async () => {
  const { adapter, calls } = fakeFetch();
  const image = new File(["png"], "first.png", { type: "image/png" });
  await adapter.generate({ request: { ...request, mode: "image-to-video", image }, connection });
  const body = JSON.parse(calls[0].body);
  assert.deepEqual(body.content[1], { type: "image_url", image_url: { url: "data:image/png;base64,cG5n" }, role: "first_frame" });
  assert.equal(body.ratio, "adaptive");
});

test("an unclear submit is not repeated", async () => {
  for (const unclear of [dropped, gatewayPage, refusal(500)]) {
    const { adapter, calls } = fakeFetch({ [SUBMIT]: [unclear] });
    await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_submit_unclear" });
    assert.equal(calls.length, 1);
  }
});

test("cancelling during the submit keeps the clip for the same request", async () => {
  const controller = new AbortController();
  const { adapter, count } = fakeFetch({ [SUBMIT]: [() => { controller.abort(); return json({ id: "task_1" }); }] });
  await assert.rejects(adapter.generate({ request, connection, signal: controller.signal }), { name: "AbortError" });
  assert.equal((await adapter.generate({ request, connection })).outputs.length, 1);
  assert.equal(count(SUBMIT), 1);
});

test("another key never picks up a kept clip", async () => {
  const { adapter, count } = fakeFetch({ [CLIP]: [() => new Response("", { status: 403 }), () => new Response("clip")] });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_download_failed" });
  await adapter.generate({ request, connection: { apiKey: "other-key" } });
  assert.equal(count(SUBMIT), 2);
  await adapter.generate({ request, connection });
  assert.equal(count(SUBMIT), 2);
});

test("a refusal and a failed clip show HaryAI's message, and the next try is new", async () => {
  const { adapter, count } = fakeFetch({
    [SUBMIT]: [refusal(402, "x".repeat(900)), () => json({ id: "task_1" })],
    [STATUS]: [() => json({ id: "task_1", status: "failed", error: { code: "x", message: "The content check rejected the prompt." } }), succeeded],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_refused", message: "x".repeat(300) });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_generation_failed", message: "The content check rejected the prompt." });
  await adapter.generate({ request, connection });
  assert.equal(count(SUBMIT), 3);
});

test("a refusal in the bare format counts as one", async () => {
  const { adapter } = fakeFetch({ [SUBMIT]: [() => json({ code: 402, message: "Your balance has run out." }, 402)] });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_refused", message: "Your balance has run out." });
});

test("failed status checks do not end the job", async () => {
  const { adapter, count } = fakeFetch({ [STATUS]: [dropped, gatewayPage, refusal(429), refusal(503), succeeded] });
  assert.equal((await adapter.generate({ request, connection })).outputs.length, 1);
  assert.equal(count(SUBMIT), 1);
});

test("a clip that takes too long or fails to download is collected without a second one", async (t) => {
  let clock = 0;
  t.mock.method(Date, "now", () => clock);
  const { adapter, count } = fakeFetch({
    [STATUS]: [running, () => { clock = 3 * 60 * 60_000; return running(); }, succeeded],
    [CLIP]: [() => new Response("", { status: 403 }), () => new Response("clip")],
  });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_unresolved" });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_download_failed" });
  assert.equal((await adapter.generate({ request, connection })).outputs.length, 1);
  assert.equal(count(SUBMIT), 1);
  // Collected: the same request is a new clip again.
  await adapter.generate({ request, connection });
  assert.equal(count(SUBMIT), 2);
});

test("after a disconnect the same request is a new clip", async () => {
  const { adapter, count } = fakeFetch({ [CLIP]: [() => new Response("", { status: 403 }), () => new Response("clip")] });
  await assert.rejects(adapter.generate({ request, connection }), { code: "haryai_download_failed" });
  await adapter.disconnect();
  await adapter.generate({ request, connection });
  assert.equal(count(SUBMIT), 2);
});
