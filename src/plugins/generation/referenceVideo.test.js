import assert from "node:assert/strict";
import test from "node:test";
import {
  EDIT_MODE,
  REFERENCE_MODE,
  referenceModels,
  referenceInput,
  referenceDurations,
  referenceProblem,
  publicVideoUrl,
  putSignedMedia,
  mediaDataUrl,
} from "./referenceVideo.js";
import { REFERENCE_COPY, WAN_COPY } from "./referenceCopy.js";
import { createImagineArtAdapter } from "./providers/imagineart/adapter.js";
import { createAtlasCloudAdapter } from "./providers/atlascloud/adapter.js";
import { createMagicHourAdapter } from "./providers/magichour/adapter.js";
import { createMartLLMAdapter } from "./providers/martllm/adapter.js";
import { createLooplingAdapter } from "./providers/loopling/adapter.js";
import { createStudioRouterAdapter } from "./providers/studiorouter/adapter.js";
import { createHaryAIAdapter } from "./providers/haryai/adapter.js";
import { buildWanTask, createWanAdapter } from "./providers/wan/adapter.js";
import { createComfyUIAdapter, workflowTakesVideo } from "./providers/comfyui/adapter.js";

const clip = new File(["abc"], "personal-name.mp4", { type: "video/mp4" });
const url = "https://media.example.org/clip.mp4?key=temporary";
const signed = "https://storage.example.org/upload?key=temp";
const output = "https://media.example.org/generated.mp4";
const apiKey = "mock-key";
const meta = { duration: 5, width: 1280, height: 720 };
const json = (payload, status = 200) => Response.json(payload, { status });
const movie = () => new Response("result", { headers: { "Content-Type": "video/mp4" } });
const request = (model, overrides = {}) => ({
  mode: REFERENCE_MODE,
  model,
  prompt: "follow the movement",
  duration: "5",
  ratio: "16:9",
  resolution: "720p",
  referenceVideo: clip,
  referenceInfo: meta,
  ...overrides,
});

// Exercise real adapter code with ordered, local fixtures. No account or provider traffic.
function fixture(create, responses = []) {
  const calls = [];
  const fetchImpl = async (href, init = {}) => {
    const call = {
      href,
      method: init.method || "GET",
      body: init.body,
      headers: new Headers(init.headers),
      signal: init.signal,
    };
    calls.push(call);
    const next = responses.shift();
    if (!next) throw new Error("Unexpected request " + href);
    return typeof next === "function" ? next(call) : json(next);
  };
  const adapter = create({ fetchImpl, pollIntervalMs: 0, maxPollMs: 1000 });
  const generate = (input, connection = { apiKey }, signal) =>
    adapter.generate({ request: input, connection, signal });
  return { calls, adapter, generate, body: (i) => JSON.parse(calls[i].body) };
}

test("the editor languages cover every reference label, error, placeholder and Wan region", () => {
  for (const lang of "zh en ja ko es fr de pt th vi ru it id".split(" ")) {
    for (const table of [REFERENCE_COPY, WAN_COPY]) {
      assert.deepEqual(Object.keys(table[lang]), Object.keys(table.en));
      assert.ok(Object.values(table[lang]).every((v) => v.length > 0));
    }
    assert.equal(WAN_COPY[lang].wanRegions.length, 6);
    assert.match(REFERENCE_COPY[lang].workflowHint, /\{\{video\}\}/);
    assert.match(REFERENCE_COPY[lang].mention, /@clip/);
  }
});

test("reject invalid links and clips before uploading, preserve signed URLs", () => {
  for (const invalid of [
    "",
    "/video.mp4",
    "file:///f",
    "http://example.org/video",
    "data:video/mp4,abc",
    "https://user:pass@files.example.org/v",
    "https://localhost/a",
    "https://[::1]/a",
    "https://127.1/a",
    "https://media.local/a",
  ]) {
    assert.equal(publicVideoUrl(invalid), false, invalid);
  }
  assert.equal(publicVideoUrl(url), true);
  const atlas = referenceModels("atlascloud")[0];
  assert.equal(referenceProblem(atlas, clip, meta, 5), "");
  assert.equal(referenceProblem(atlas, clip, {}, 5), "invalidVideo");
  assert.equal(referenceProblem(atlas, new Blob([], { type: "video/mp4" })), "invalidVideo");
  assert.equal(
    referenceProblem(atlas, new File(["x"], "x.mp4", { type: "image/png" })),
    "invalidVideo",
  );
  assert.equal(referenceProblem({ ...atlas, maxMB: 0 }, clip), "tooLarge");
  assert.equal(referenceProblem(atlas, clip, { ...meta, duration: 16 }), "badDuration");
  assert.equal(referenceProblem(atlas, clip, { ...meta, width: 50 }), "badDimensions");
  assert.equal(referenceProblem({ ...atlas, maxCombined: 9 }, clip, meta, "5"), "badCombined");
  assert.equal(referenceProblem(referenceModels("wan")[0], clip), "invalidVideo");
  assert.equal(referenceProblem(referenceModels("comfyui")[0], url), "invalidUrl");
  assert.equal(
    referenceProblem(referenceModels("magichour")[0], "https://videos.example/view"),
    "invalidUrl",
  );
  assert.deepEqual(referenceModels("webui"), []);
});

test("never fall back to a paid generation when a video, mode, model or option is invalid", async () => {
  for (const create of [
    createImagineArtAdapter,
    createAtlasCloudAdapter,
    createMagicHourAdapter,
    createMartLLMAdapter,
    createLooplingAdapter,
    createStudioRouterAdapter,
    createHaryAIAdapter,
    createWanAdapter,
  ]) {
    const f = fixture(create);
    for (const patch of [{}, { mode: "text-to-video" }, { mode: EDIT_MODE }]) {
      await assert.rejects(f.generate(request("wrong-model", patch)), {
        code: "reference_unsupported",
      });
    }
    assert.equal(f.calls.length, 0);
  }
  const f = fixture(createAtlasCloudAdapter);
  const model = referenceModels("atlascloud")[0].id;
  for (const patch of [
    { referenceVideo: null },
    { referenceVideo: "" },
    { duration: "1" },
    { resolution: "4k" },
    { ratio: "3:2" },
    { image: clip },
    { firstFrame: clip },
  ]) {
    await assert.rejects(f.generate(request(model, patch)), (e) => e.code.startsWith("reference_"));
  }
  assert.equal(f.calls.length, 0);
});

test("ImagineArt waits for processing before submitting a Happy Wan reference", async () => {
  const f = fixture(createImagineArtAdapter, [
    { data: { id: "media-1", upload_url: signed } },
    () => new Response(null, { status: 204 }),
    { data: { status: "processing" } },
    { data: { status: "finished" } },
    { data: { id: "gen-1", status: "completed", videos: [output] } },
    movie,
  ]);
  const result = await f.generate(request("happy-wan-references", { resolution: "720P" }));
  assert.equal(result.outputs[0].type, "video");
  assert.deepEqual(f.body(0), { content_type: "video/mp4", content_length: 3 });
  assert.equal(f.calls[1].href, signed);
  assert.equal(f.calls[1].method, "PUT");
  assert.equal(f.calls[1].headers.has("Authorization"), false);
  assert.equal(f.calls[1].body.name, "reference.mp4");
  assert.match(f.calls[2].href, /\/assets\/files\/media-1\/status$/);
  assert.equal(f.calls[3].href, f.calls[2].href);
  assert.deepEqual(f.body(4).input.reference_video_urls, [
    "https://asset.imagine.art/processed/media-1",
  ]);
  assert.equal(f.body(4).input.resolution, "720P");
  assert.equal(f.calls[5].headers.has("Authorization"), false);
});

test("ImagineArt requires a companion still only where specified and honors enum duration", async () => {
  for (const model of referenceModels("imagineart")) {
    const f = fixture(createImagineArtAdapter, [
      ...(model.needsImage
        ? [
            { data: { id: "img", upload_url: signed } },
            () => new Response(null, { status: 204 }),
            { data: { status: "finished" } },
          ]
        : []),
      { data: { id: "task", status: "completed", videos: [output] } },
      movie,
    ]);
    const input = request(model.id, { referenceVideo: url, resolution: model.resolutions[0] });
    if (model.needsImage) {
      await assert.rejects(f.generate(input), { code: "reference_imageRequired" });
      await assert.rejects(f.generate({ ...input, referenceImage: clip }), {
        code: "reference_imageRequired",
      });
      assert.equal(f.calls.length, 0);
      input.referenceImage = new File(["x"], "photo.png", { type: "image/png" });
    }
    await f.generate(input);
    const body = f.body(f.calls.length - 2).input;
    if (model.needsImage)
      assert.deepEqual(body.reference_image_urls, ["https://asset.imagine.art/processed/img"]);
    assert.deepEqual(body.reference_video_urls, [url]);
    assert.equal(body.duration, model.durationString ? "5" : 5);
    assert.equal(body.resolution, input.resolution);
  }
});

test("Atlas uses uploadMedia and the Seedance ratio and reference_videos fields", async () => {
  for (const model of referenceModels("atlascloud")) {
    const f = fixture(createAtlasCloudAdapter, [
      { code: 200, data: { url } },
      { code: 200, data: { id: "pred", status: "completed", outputs: [output] } },
      movie,
    ]);
    const resolution = model.resolutions[0];
    const input = request(model.id, { resolution });
    if (model.motion) {
      await assert.rejects(f.generate(input), { code: "reference_imageRequired" });
      assert.equal(f.calls.length, 0);
      Object.assign(input, {
        referenceImage: new File(["img"], "face.png", { type: "image/png" }),
        duration: undefined,
        ratio: undefined,
      });
    }
    const result = await f.generate(input);
    assert.equal(result.outputs[0].type, "video");
    assert.match(f.calls[0].href, /\/model\/uploadMedia$/);
    assert.equal(f.calls[0].body.get("file").name, "reference.mp4");
    assert.equal(f.calls[0].headers.has("Content-Type"), false);
    const submitted = f.body(1);
    const common = { model: model.id, prompt: "follow the movement", duration: 5 };
    if (model.motion) {
      assert.deepEqual(submitted, {
        model: model.id,
        prompt: "follow the movement",
        image: "data:image/png;base64,aW1n",
        video: url,
        character_orientation: "video",
      });
    } else if (model.id.startsWith("kwaivgi/")) {
      assert.deepEqual(submitted, { ...common, video: url, aspect_ratio: "16:9" });
    } else {
      const source = model.id.startsWith("bytedance/")
        ? { reference_videos: [url] }
        : model.id.includes("wan-2.7/")
          ? { videos: [url] }
          : { refers: [{ url, type: "video" }] };
      if (model.id.includes("seedance-2.5/")) source.omni_reference_task_type = "reference";
      assert.deepEqual(submitted, { ...common, ...source, resolution, ratio: "16:9" });
    }
  }
});

test("Magic Hour uploads to signed storage without credentials and mentions the named reference exactly once", async () => {
  for (const remote of [false, true]) {
    const f = fixture(createMagicHourAdapter, [
      ...(remote
        ? []
        : [
            { items: [{ file_path: "my/video.mp4", upload_url: signed }] },
            () => new Response(null, { status: 204 }),
          ]),
      { id: "gen", status: "complete", downloads: [{ url: output }] },
      movie,
    ]);
    const result = await f.generate(
      request(
        "seedance-2.5",
        remote ? { referenceVideo: url, prompt: "@clip follow the movement" } : {},
      ),
    );
    assert.equal(result.outputs[0].type, "video");
    if (!remote) {
      assert.deepEqual(f.body(0), { items: [{ type: "video", extension: "mp4" }] });
      assert.equal(f.calls[1].headers.has("Authorization"), false);
    }
    const body = f.body(remote ? 0 : 2);
    assert.equal(body.style.prompt, "@clip follow the movement");
    assert.deepEqual(body.references, [{ name: "clip", file_path: remote ? url : "my/video.mp4" }]);
    assert.equal(body.end_seconds, 5);
    assert.equal(body.model, "seedance-2.5");
  }
});

test("MartLLM sends inline video or the original signed URL to a reference model", async () => {
  for (const model of referenceModels("martllm")) {
    const source = model.id.includes("2-5") ? url : clip;
    const f = fixture(createMartLLMAdapter, [
      {
        id: "job",
        model: model.id,
        status: "succeeded",
        results: [{ url: output, content_type: "video/mp4" }],
      },
      movie,
    ]);
    const result = await f.generate(
      request(model.id, {
        referenceVideo: source,
        resolution: model.resolutions[0],
        referenceInfo: { ...meta, height: 720 },
      }),
    );
    assert.equal(result.outputs[0].type, "video");
    assert.deepEqual(f.body(0).reference_video_urls, [
      source === clip ? "data:video/mp4;base64,YWJj" : url,
    ]);
    assert.equal(f.body(0).model, model.id);
    assert.equal(f.body(0).duration_seconds, 5);
  }
});

test("loopling enables only available video references and submits the uploaded file id", async () => {
  const model = {
    type: "video",
    id: "seedance-2.0",
    available: true,
    constraints: {
      duration_seconds: { min: 4, max: 15 },
      resolutions: ["720p", "1080p"],
      aspect_ratios: ["adaptive", "16:9"],
      references: { videos: 3 },
      reference_seconds: { video: { min: 2, max: 15 } },
    },
    availability: { resolutions: { "1080p": false } },
  };
  const f = fixture(createLooplingAdapter, [
    {},
    {
      data: [
        model,
        {
          ...model,
          id: "image-only",
          constraints: { ...model.constraints, references: { images: 3 } },
        },
        { ...model, id: "off", available: false },
      ],
    },
    { id: "file_1" },
    { id: "job", status: "queued" },
    { id: "job", status: "succeeded", video: { url: output } },
    movie,
  ]);
  const connection = await f.adapter.connect({ config: { apiKey } });
  const models = referenceModels("loopling", connection);
  assert.deepEqual(
    models.map((m) => m.id),
    [model.id],
  );
  assert.deepEqual(models[0].resolutions, ["720p"]);
  assert.equal(models[0].maxSeconds, 15);
  const result = await f.generate(request(model.id), connection);
  assert.equal(result.outputs[0].type, "video");
  assert.equal(f.calls[2].body.get("file").name, "reference.mp4");
  assert.deepEqual(f.body(3).reference_video_urls, ["file_1"]);
  assert.equal(f.body(3).first_frame_url, undefined);
  assert.ok(f.calls[3].headers.has("Idempotency-Key"));
});

test("Studio Router checks per-mode controls, uploads bytes and sends reference inputs to the right job", async () => {
  const mode = {
    mode: "reference",
    controls: { max_reference_videos: 1, max_input_video_seconds: 10 },
    resolutions: ["720p"],
    aspect_ratios: ["16:9"],
    duration: { min: 2, max: 15 },
  };
  const model = { id: "wan-3.0", modes: [mode] };
  const f = fixture(createStudioRouterAdapter, [
    {},
    {
      data: [
        model,
        { id: "image-only", modes: [{ ...mode, controls: { max_reference_images: 3 } }] },
      ],
    },
    { url },
    { id: "job", status: "queued" },
    {
      id: "job",
      status: "succeeded",
      output: [{ url: "https://api.studiorouter.com/files/result" }],
    },
    movie,
  ]);
  const connection = await f.adapter.connect({ config: { apiKey } });
  assert.deepEqual(
    referenceModels("studiorouter", connection).map((m) => m.id),
    [model.id],
  );
  const result = await f.generate(request(model.id), connection);
  assert.equal(result.outputs[0].type, "video");
  assert.equal(f.calls[2].headers.get("Content-Type"), "video/mp4");
  assert.equal(await f.calls[2].body.text(), "abc");
  assert.equal(f.body(3).mode, "reference");
  assert.deepEqual(f.body(3).inputs, { reference_videos: [url] });
  assert.ok(f.calls[3].headers.has("Idempotency-Key"));
});

test("HaryAI uses the ModelArk video_url role with Seedance only", async () => {
  const model = {
    id: "doubao-seedance-2-6-flash-261215",
    kind: "video",
    api: "ark",
    options: {
      resolution: [{ value: "720p" }],
      duration_seconds: [{ value: 2 }, { value: 5 }, { value: 32 }],
    },
  };
  const f = fixture(createHaryAIAdapter, [
    {
      data: [
        model,
        { ...model, id: "kling-4.5" },
        { ...model, id: "seedance-clone", api: "other" },
      ],
    },
    { id: "task_1" },
    {
      id: "task_1",
      status: "succeeded",
      content: { video_url: "https://api.haryai.com/files/clip.mp4" },
    },
    movie,
  ]);
  const connection = await f.adapter.connect({ config: { apiKey } });
  const models = referenceModels("haryai", connection);
  assert.deepEqual(
    models.map((m) => m.id),
    [model.id],
  );
  assert.deepEqual(referenceDurations(models[0]), ["5"]);
  const result = await f.generate(request(model.id), connection);
  assert.equal(result.outputs[0].type, "video");
  assert.deepEqual(f.body(1).content[1], {
    type: "video_url",
    video_url: { url: "data:video/mp4;base64,YWJj" },
    role: "reference_video",
  });
  assert.equal(f.body(1).ratio, "16:9");
});

test("HaryAI sends HappyWan and Wan to DashScope only when listed for this account", async () => {
  for (const id of ["happywan", "wan3.0-video"]) {
    const f = fixture(createHaryAIAdapter, [
      { data: [{ id, kind: "video", api: "dashscope" }] },
      { output: { task_id: "task" } },
      { output: { task_status: "PENDING" } },
      { output: { task_status: "SUCCEEDED", video_url: output } },
      movie,
    ]);
    const connection = await f.adapter.connect({ config: { apiKey } });
    assert.equal(connection.models.length, 0);
    assert.deepEqual(
      referenceModels("haryai", connection).map((m) => m.id),
      [id],
    );
    const result = await f.generate(request(id, { resolution: "720P" }), connection);
    assert.equal(result.outputs[0].type, "video");
    assert.match(f.calls[1].href, /video-synthesis$/);
    assert.equal(f.calls[1].headers.get("X-DashScope-Async"), "enable");
    assert.deepEqual(f.body(1).input.media, [
      { type: "reference_video", url: "data:video/mp4;base64,YWJj" },
    ]);
    assert.equal(
      f.body(1).parameters.reference_task_type,
      id === "happywan" ? "reference" : undefined,
    );
    assert.match(f.calls[2].href, /api\/v1\/tasks\/task$/);
    assert.equal(f.calls.at(-1).headers.has("Authorization"), false);
  }
});

test("Wan sends a public URL as media, never as a first frame or inline payload", async () => {
  for (const model of referenceModels("wan")) {
    const input = request(model.id, { resolution: "720P", referenceVideo: url, audio: false });
    const task = await buildWanTask(input);
    assert.equal(task.model, model.id);
    if (model.character) {
      assert.deepEqual(task.input.reference_urls, [url]);
      assert.equal(task.input.prompt, "character1 follow the movement");
      assert.equal(task.parameters.size, "1280*720");
      const portrait = await buildWanTask({
        ...input,
        resolution: "1080P",
        ratio: "9:16",
        prompt: "character1 jumps",
      });
      assert.equal(portrait.parameters.size, "1080*1920");
      assert.equal(portrait.input.prompt, "character1 jumps");
    } else {
      assert.deepEqual(task.input.media, [{ type: "reference_video", url }]);
    }
    assert.equal(
      task.parameters.audio,
      ["wan2.7-r2v", "wan2.6-r2v"].includes(model.id) ? undefined : false,
    );
    assert.equal(
      task.parameters.reference_task_type,
      model.id.startsWith("happywan") ? "reference" : undefined,
    );
    await assert.rejects(buildWanTask({ ...input, referenceVideo: clip }), {
      code: "reference_invalidVideo",
    });
    await assert.rejects(buildWanTask({ ...input, firstFrame: clip }), {
      code: "reference_unsupported",
    });
  }
});

test("Puter edit models reject other modes and enforce Omni input length", () => {
  const input = request("gemini-omni-1.2-flash", {
    mode: EDIT_MODE,
    duration: undefined,
    ratio: undefined,
    resolution: undefined,
  });
  assert.equal(referenceInput("puter", input).name, "reference.mp4");
  assert.throws(() => referenceInput("puter", { ...input, mode: REFERENCE_MODE }), {
    code: "reference_unsupported",
  });
  assert.throws(
    () => referenceInput("puter", { ...input, referenceInfo: { ...meta, duration: 10.2 } }),
    { code: "reference_badDuration" },
  );
});

test("upload failures and cancellation never create a paid job", async () => {
  const atlas = fixture(createAtlasCloudAdapter, [{ code: 200, data: {} }]);
  await assert.rejects(atlas.generate(request(referenceModels("atlascloud")[0].id)), {
    code: "reference_uploadFailed",
  });
  assert.equal(atlas.calls.length, 1);
  const magic = fixture(createMagicHourAdapter, [
    { items: [{ file_path: "a.mp4", upload_url: signed }] },
    () => new Response("", { status: 403 }),
  ]);
  await assert.rejects(magic.generate(request("seedance-2.5")), { code: "reference_uploadFailed" });
  assert.equal(magic.calls.length, 2);
  const imagine = fixture(createImagineArtAdapter, [
    { data: { id: "file", upload_url: signed } },
    () => new Response(null, { status: 204 }),
    { data: { status: "error" } },
  ]);
  await assert.rejects(imagine.generate(request("happy-wan-references", { resolution: "720P" })), {
    code: "reference_uploadFailed",
  });
  assert.equal(imagine.calls.length, 3);
  const controller = new AbortController();
  const stopped = fixture(createAtlasCloudAdapter, [
    () => {
      controller.abort();
      return json({ code: 200, data: { url } });
    },
  ]);
  await assert.rejects(
    stopped.generate(request(referenceModels("atlascloud")[0].id), { apiKey }, controller.signal),
    { name: "AbortError" },
  );
  assert.equal(stopped.calls.length, 1);
  await assert.rejects(mediaDataUrl(clip, controller.signal), { name: "AbortError" });
  await assert.rejects(
    putSignedMedia(() => assert.fail("bad upload URL"), "http://test.invalid", clip),
    { code: "reference_uploadFailed" },
  );
});

test("ComfyUI uploads once and replaces only LoadVideo and VHS_LoadVideo file bindings", async (t) => {
  const workflow = {
    1: { class_type: "LoadVideo", inputs: { file: "{{video}}" } },
    2: { class_type: "VHS_LoadVideo", inputs: { video: "{{video}}" } },
    3: { class_type: "CLIPTextEncode", inputs: { text: "{{prompt}}" } },
  };
  const workflowTemplate = JSON.stringify(workflow);
  const textOnly = JSON.stringify({
    3: { class_type: "CLIPTextEncode", inputs: { text: "{{video}}" } },
  });
  assert.equal(workflowTakesVideo(workflowTemplate), true);
  assert.equal(workflowTakesVideo(textOnly), false);
  assert.equal(workflowTakesVideo("bad json"), false);
  const adapter = createComfyUIAdapter();
  const connection = { endpoint: "http://127.0.0.1:8188" };
  const run = (patch = {}) =>
    adapter.generate({
      connection,
      request: { workflowTemplate, referenceVideo: clip, prompt: "literal {{video}}", ...patch },
    });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (href, init) => {
    calls.push({ href, body: init.body });
    return json(href.endsWith("/upload/image") ? { name: "ref.mp4", type: "input" } : {});
  });
  await assert.rejects(run({ workflowTemplate: textOnly }), { code: "reference_unsupported" });
  await assert.rejects(run({ referenceVideo: null }), { code: "reference_invalidVideo" });
  assert.equal(calls.length, 0);
  await assert.rejects(run(), /prompt_id/);
  assert.deepEqual(
    calls.map((c) => new URL(c.href).pathname),
    ["/upload/image", "/prompt"],
  );
  assert.equal(calls[0].body.get("image").type, "video/mp4");
  const submitted = JSON.parse(calls[1].body).prompt;
  assert.equal(submitted["1"].inputs.file, "ref.mp4");
  assert.equal(submitted["2"].inputs.video, "ref.mp4");
  assert.equal(submitted["3"].inputs.text, "literal {{video}}");
});
