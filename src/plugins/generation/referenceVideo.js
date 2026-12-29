// Keep model-specific reference constraints separate from first-frame and text modes.
// A catalog's generic "reference" mode may support images only.
export const REFERENCE_MODE = "reference-to-video";
export const EDIT_MODE = "video-to-video";
const ratios = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const hd = ["480p", "720p", "1080p"];
const hdUpper = ["480P", "720P", "1080P"];
const mp4Mov = ["mp4", "mov"];
const mime = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
};

function spec(id, label, minDuration, maxDuration, maxSeconds, options = {}) {
  return {
    id,
    label,
    ratios,
    resolutions: hd,
    minDuration,
    maxDuration,
    minSeconds: 2,
    maxSeconds,
    maxMB: 50,
    formats: mp4Mov,
    ...options,
  };
}

const magicModels = [
  ["happywan", "HappyWan", 2, 45, 45],
  ["minimax-h3", "MiniMax H3", 1, 30, 15],
  ["seedance-2.0", "Seedance 2.0", 4, 15, 15],
  ["seedance-2.0-fast", "Seedance 2.0 Fast", 4, 15, 15, hd.slice(0, 2)],
  ["seedance-2.0-mini", "Seedance 2.0 Mini", 4, 15, 15, hd.slice(0, 2)],
  ["seedance-2.5", "Seedance 2.5", 4, 30, 30],
  ["wan-3.0", "Wan 3.0", 2, 28, 15],
  ["kling-3.0", "Kling 3.0", 3, 15, 10, hd.slice(1)],
  ["kling-4.0", "Kling 4.0", 3, 30, 30, hd.slice(1)],
  ["gemini-omni-1.2", "Gemini Omni 1.2", 3, 15, 10, hd.slice(1)],
].map(([id, label, min, max, limit, resolutions = hd]) =>
  spec(id, label, min, max, limit, {
    ratios: ratios.slice(0, id === "gemini-omni-1.2" ? 2 : 3),
    resolutions,
    urlExtension: true,
    maxCombined: id === "wan-3.0" ? 30 : undefined,
  }),
);

const wan = { resolutions: hdUpper, urlOnly: true, minSeconds: 1, maxMB: 100 };
const staticModels = {
  wan: [
    spec("wan3.0-video", "Wan 3.0", 2, 28, 15, { ...wan, maxCombined: 30 }),
    spec("wan3.0-video-prime", "Wan 3.0 Prime", 2, 28, 15, { ...wan, maxCombined: 30 }),
    spec("wan2.7-r2v", "Wan 2.7 R2V", 2, 10, 30, {
      ...wan,
      resolutions: hdUpper.slice(1),
      ratios: ratios.slice(0, 5),
    }),
    ...["wan2.6-r2v", "wan2.6-r2v-flash"].map((id) =>
      spec(id, id.endsWith("flash") ? "Wan 2.6 Flash" : "Wan 2.6", 2, 10, 30, {
        ...wan,
        resolutions: hdUpper.slice(1),
        ratios: ratios.slice(0, 5),
        character: true,
        promptLimit: 1489,
      }),
    ),
    spec("happywan", "HappyWan", 2, 45, 45, { ...wan, minSeconds: 2, maxMB: 200 }),
    spec("happywan-prime", "HappyWan Prime", 2, 45, 45, { ...wan, minSeconds: 2, maxMB: 200 }),
  ],
  imagineart: [
    spec("happy-wan-references", "Happy Wan", 2, 45, 45, { resolutions: hdUpper, maxMB: 100 }),
    spec("magi-2.0-references", "MAGI 2.0", 4, 30, 30, { resolutions: [], durationString: true }),
    spec("muse-video-2-references", "Muse Video 2", 4, 30, 30, {
      resolutions: ["720p"],
      minSeconds: 4,
    }),
    spec("seedance-2.0-references", "Seedance 2.0", 4, 15, 15, {
      resolutions: hdUpper,
      needsImage: true,
    }),
    spec("seedance-2.0-fast-references", "Seedance 2.0 Fast", 4, 15, 15, {
      resolutions: hdUpper.slice(0, 2),
      needsImage: true,
    }),
    spec("seedance-2.0-mini-references", "Seedance 2.0 Mini", 4, 15, 15, {
      resolutions: hdUpper.slice(0, 2),
      needsImage: true,
    }),
    spec("seedance-2.5-references", "Seedance 2.5", 4, 30, 30, { resolutions: hdUpper }),
    spec("seedance-2.5-flash-references", "Seedance 2.5 Flash", 4, 30, 15, {
      resolutions: hdUpper.slice(0, 2),
    }),
    spec("seedance-2.6-references", "Seedance 2.6", 4, 30, 15, {
      resolutions: ["720p", "1080p", "4k"],
      needsImage: true,
    }),
  ],
  atlascloud: [
    spec("bytedance/seedance-2.0/reference-to-video", "Seedance 2.0", 4, 15, 15, {
      maxPixels: 2086876,
    }),
    spec("bytedance/seedance-2.0-fast/reference-to-video", "Seedance 2.0 Fast", 4, 15, 15, {
      resolutions: hd.slice(0, 2),
      maxPixels: 2086876,
    }),
    spec("bytedance/seedance-2.0-mini/reference-to-video", "Seedance 2.0 Mini", 4, 15, 15, {
      resolutions: hd.slice(0, 2),
      maxPixels: 2086876,
    }),
    spec("bytedance/seedance-2.5/reference-to-video", "Seedance 2.5", 4, 30, 30, {
      maxPixels: 8295044,
      maxMB: 200,
    }),
    spec("alibaba/wan-2.7/reference-to-video", "Wan 2.7", 2, 10, 30, {
      resolutions: hdUpper.slice(1),
      ratios: ratios.slice(0, 5),
      minSeconds: 1,
      maxMB: 100,
    }),
    ...["wan-3.0", "wan-3.0-prime"].map((id) =>
      spec(
        "alibaba/" + id + "/reference-to-video",
        id.endsWith("prime") ? "Wan 3.0 Prime" : "Wan 3.0",
        2,
        28,
        15,
        { ratios: ratios.slice(0, 5), minSeconds: 1, maxCombined: 30 },
      ),
    ),
    spec("minimax/h3/reference-to-video", "MiniMax H3", 4, 15, 15, {
      resolutions: ["480P", "768P", "2K"],
    }),
    ...["2.6", "3.0"].flatMap((version) =>
      ["pro", "std"].map((tier) =>
        spec(
          "kwaivgi/kling-v" + version + "-" + tier + "/motion-control",
          "Kling " + version + " " + tier.toUpperCase(),
          null,
          null,
          30,
          {
            minSeconds: 3,
            maxMB: 100,
            minSide: 340,
            maxSide: 3850,
            needsImage: true,
            motion: true,
            resolutions: [],
            ratios: [],
          },
        ),
      ),
    ),
    ...["pro", "std"].map((tier) =>
      spec(
        "kwaivgi/kling-video-o3-" + tier + "/reference-to-video",
        "Kling O3 " + tier.toUpperCase(),
        3,
        15,
        10,
        { ratios: ratios.slice(0, 3), resolutions: [], minSeconds: 3 },
      ),
    ),
  ],
  // Public /v1/models?type=video + /v1/models/{id} schemas. Only the models
  // with reference_video_urls are native references. Avoid 28 lookups per session.
  martllm: [
    spec("bytedance/seedance-2-0-reference-to-video", "Seedance 2.0", 4, 15, 15, {
      resolutions: ["480p", "720p", "1080p"],
    }),
    spec("alibaba/happy-wan-prime/reference-to-video", "HappyWan Prime", 2, 45, 45, {
      resolutions: ["720p", "480p", "1080p"],
    }),
    spec("alibaba/happy-wan/reference-to-video", "HappyWan", 2, 45, 45, {
      resolutions: ["720p", "480p", "1080p"],
    }),
    spec("bytedance/seedance-2-0-fast-reference-to-video", "Seedance 2.0 Fast", 4, 15, 15, {
      resolutions: ["480p", "720p"],
    }),
    spec(
      "bytedance/seedance-2-0-fast-reference-to-video-turbo",
      "Seedance 2.0 Fast Turbo",
      4,
      15,
      15,
      { resolutions: ["720p", "1080p"] },
    ),
    spec("bytedance/seedance-2-0-mini-reference-to-video", "Seedance 2.0 Mini", 4, 15, 15, {
      resolutions: ["480p", "720p"],
    }),
    spec(
      "bytedance/seedance-2-0-mini-reference-to-video-turbo",
      "Seedance 2.0 Mini Turbo",
      4,
      15,
      15,
      { resolutions: ["720p", "1080p"] },
    ),
    spec("bytedance/seedance-2-0-reference-to-video-turbo", "Seedance 2.0 Turbo", 4, 15, 15, {
      resolutions: ["720p", "1080p"],
    }),
    spec(
      "bytedance/seedance-2-5-flash-reference-to-video-basic",
      "Seedance 2.5 Flash Basic",
      4,
      30,
      30,
      { resolutions: ["720p", "480p"] },
    ),
    spec(
      "bytedance/seedance-2-5-flash-reference-to-video-turbo",
      "Seedance 2.5 Flash Turbo",
      4,
      30,
      30,
      { resolutions: ["720p", "1080p"] },
    ),
    spec("bytedance/seedance-2-5-reference-to-video-basic", "Seedance 2.5 Basic", 4, 30, 30, {
      resolutions: ["1080p", "720p", "480p", "4k"],
    }),
    spec("bytedance/seedance-2-5-reference-to-video-turbo", "Seedance 2.5 Turbo", 4, 30, 30, {
      resolutions: ["720p", "1080p"],
    }),
    spec(
      "bytedance/seedance-2-6-flash-reference-to-video-basic",
      "Seedance 2.6 Flash Basic",
      4,
      30,
      30,
      { resolutions: ["720p", "1080p"] },
    ),
    spec("bytedance/seedance-2-6-reference-to-video-basic", "Seedance 2.6 Basic", 4, 30, 30, {
      resolutions: ["4k", "1080p", "720p"],
    }),
    spec("kling/kling-4-0-reference-to-video", "Kling 4.0", 3, 30, 30, {
      resolutions: ["720p", "1080p"],
      ratios: ["16:9", "9:16", "1:1", "21:9"],
      minSeconds: 3,
    }),
    spec("kling/kling-o1-reference-to-video", "Kling O1", 3, 10, 10, {
      resolutions: ["720p", "1080p"],
      ratios: ["16:9", "9:16", "1:1"],
      minSeconds: 3,
      minSide: 700,
      maxSide: 2160,
    }),
    spec("kling/kling-v4-flash-reference-to-video", "Kling 4.0 Flash", 3, 20, 20, {
      resolutions: ["720p"],
      ratios: ["16:9", "9:16", "1:1", "21:9"],
      minSeconds: 3,
      minSide: 700,
      maxSide: 4553,
    }),
    spec("minimax/minimax-h3-lite-reference-to-video", "MiniMax H3 Lite", 4, 15, 15, {
      resolutions: ["768p", "480p"],
      minSide: 256,
      maxSide: 5760,
    }),
    spec("minimax/minimax-h3-max-reference-to-video", "MiniMax H3 Max", 5, 15, 15, {
      resolutions: ["480P", "768P", "1080P"],
      ratios: ["16:9", "21:9", "4:3", "1:1", "3:4", "9:16", "3:2", "2:3"],
      minSide: 256,
      maxSide: 5760,
    }),
    spec("minimax/minimax-h3-reference-to-video", "MiniMax H3", 3, 15, 15, {
      resolutions: ["2k", "768p"],
      minSide: 256,
      maxSide: 5760,
    }),
    spec("pixverse/pixverse-v7-reference-to-video", "PixVerse V7 Fusion", 3, 60, 30, {
      resolutions: ["480p", "720p", "1080p", "2k"],
      ratios: ["16:9", "4:3", "1:1", "3:4", "9:16", "3:2", "2:3", "21:9"],
      minSeconds: 3,
      maxSide: 3839,
    }),
    spec("sand-ai/magi-2-reference-to-video", "MAGI-2", 4, 30, 30, { resolutions: ["1080p"] }),
    spec("wan/wan-2-6-flash-reference-to-video", "Wan 2.6 Flash", 5, 10, 30, {
      resolutions: ["720p", "1080p"],
      ratios: ["16:9", "9:16"],
      minSeconds: 1,
      maxMB: 10,
      durations: ["5", "10"],
    }),
    spec("wan/wan-2-6-reference-to-video", "Wan 2.6", 5, 10, 30, {
      resolutions: ["720p", "1080p"],
      ratios: ["16:9", "9:16"],
      minSeconds: 1,
      maxMB: 10,
      durations: ["5", "10"],
    }),
    spec("wan/wan-3-0-prime-pro-reference-to-video", "Wan 3.0 Prime Pro", 2, 30, 15, {
      resolutions: ["1080p", "2k", "4k"],
      ratios: ["16:9", "9:16", "1:1", "4:3", "3:4"],
      minSeconds: 1,
      maxCombined: 30,
      durations: ["2", "5", "10", "15", "20", "25", "30"],
    }),
    spec("wan/wan-3-0-prime-reference-to-video", "Wan 3.0 Prime", 2, 30, 15, {
      resolutions: ["1080p", "720p", "480p"],
      minSeconds: 1,
      maxCombined: 30,
      minSide: 240,
      maxSide: 4096,
    }),
    spec("wan/wan-3-0-pro-reference-to-video", "Wan 3.0 Pro", 2, 30, 15, {
      resolutions: ["1080p", "2k", "4k"],
      ratios: ["16:9", "9:16", "1:1", "4:3", "3:4"],
      minSeconds: 1,
      maxCombined: 30,
      durations: ["2", "5", "10", "15", "20", "25", "30"],
    }),
    spec("wan/wan-3-0-reference-to-video", "Wan 3.0", 2, 30, 15, {
      resolutions: ["1080p", "720p", "480p"],
      minSeconds: 1,
      maxCombined: 30,
      minSide: 240,
      maxSide: 4096,
    }),
  ].map((model) => ({ ...model, maxMB: Math.min(20, model.maxMB) })),
  magichour: magicModels,
  puter: [
    ...["gemini-omni-1.2-flash", "gemini-omni-1.1-flash"].map((id) =>
      spec(id, id, null, null, 10, {
        minSeconds: 0,
        formats: [...mp4Mov, "webm"],
        maxMB: 32,
        resolutions: [],
        ratios: [],
      }),
    ),
    spec("black-forest-labs/flux-3", "FLUX 3", 5, 20, null, {
      minSeconds: 0,
      formats: [...mp4Mov, "webm", "mkv"],
      maxMB: 32,
      resolutions: [],
      ratios: [],
    }),
  ],
  comfyui: [
    spec("LoadVideo", "LoadVideo", null, null, null, {
      localOnly: true,
      minSeconds: 0,
      formats: [...mp4Mov, "webm", "mkv"],
      maxMB: 100,
      resolutions: [],
      ratios: [],
    }),
  ],
};

export function referenceModels(provider, connection = {}) {
  if (Object.hasOwn(staticModels, provider)) return staticModels[provider];
  const extra =
    provider === "haryai"
      ? staticModels.wan
          .filter(
            (model) =>
              connection.dashModels?.includes(model.id) &&
              ["happywan", "wan3.0-video"].includes(model.id),
          )
          .map((model) => ({ ...model, urlOnly: false, maxMB: 40 }))
      : [];
  return (connection.models || [])
    .flatMap((model) => {
      const { id, label } = model;
      if (provider === "studiorouter") {
        const options = model.modes?.[REFERENCE_MODE];
        if (!options) return [];
        return [
          spec(id, label, options.minDuration, options.maxDuration, options.maxSeconds, {
            ...options,
            minSeconds: options.minSeconds ?? (id.startsWith("wan-3.0") ? 1 : 0),
            maxCombined: id.startsWith("wan-3.0") ? 30 : undefined,
          }),
        ];
      }
      if (provider === "loopling" && model.referenceVideo) {
        const { min, max } = model.referenceVideo;
        return [
          spec(id, label, model.minDuration, model.maxDuration, max, {
            minSeconds: min,
            maxMB: 200,
            ratios: model.ratios,
            resolutions: model.resolutions,
            durationMultiplier: model.referenceVideo.perOutputSecond,
          }),
        ];
      }
      if (
        provider === "haryai" &&
        /^(doubao|dreamina)-seedance-2-(0|5|6)(-(fast|flash|mini))?-\d{6}$/.test(id)
      ) {
        const max = id.includes("-2-0-") ? 15 : 30;
        const durations = model.durations.filter((d) => Number(d) >= 4 && Number(d) <= max);
        if (!durations.length) return [];
        return [
          spec(id, label, 4, max, max, {
            maxMB: 40,
            resolutions: model.resolutions,
            durations,
          }),
        ];
      }
      return [];
    })
    .concat(extra);
}

export function referenceDurations(model) {
  if (model.durations)
    return model.durations
      .filter(
        (value) => !model.maxCombined || Number(value) + model.minSeconds <= model.maxCombined,
      )
      .map(String);
  if (!model.maxDuration || !model.minDuration || model.maxDuration > 600) return [];
  const last = Math.min(
    model.maxDuration,
    model.maxCombined ? Math.floor(model.maxCombined - model.minSeconds) : Infinity,
  );
  return Array.from({ length: last - model.minDuration + 1 }, (_, i) =>
    String(model.minDuration + i),
  );
}

export function videoExtension(file) {
  const ext = file?.name?.split(".").pop()?.toLowerCase();
  const type = file?.type?.split(";")[0].toLowerCase();
  if (!type || type === "application/octet-stream") return Object.hasOwn(mime, ext) ? ext : "";
  return Object.keys(mime).find((key) => mime[key] === type) || "";
}

export function publicVideoUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname;
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      host.includes(".") &&
      !/(^|\.)(localhost|local|internal)\.?$|^\d+\.\d+\.\d+\.\d+$/.test(host)
    );
  } catch {
    return false;
  }
}

export function referenceProblem(model, source, info, duration) {
  if (!model) return "unsupported";
  if (typeof source === "string") {
    if (model.localOnly || !publicVideoUrl(source)) return "invalidUrl";
    if (model.urlExtension && !/\.(mp4|mov)$/i.test(new URL(source).pathname)) return "invalidUrl";
    return "";
  }
  if (
    model.urlOnly ||
    !(source instanceof Blob) ||
    !source.size ||
    !model.formats.includes(videoExtension(source))
  )
    return "invalidVideo";
  if (source.size > model.maxMB * 1_000_000) return "tooLarge";
  if (!info) return "";
  const { duration: seconds, width, height } = info;
  if (!Number.isFinite(seconds) || seconds <= 0 || !(width > 0 && height > 0))
    return "invalidVideo";
  if (seconds < model.minSeconds || (model.maxSeconds && seconds > model.maxSeconds))
    return "badDuration";
  if (
    (model.maxCombined && seconds + Number(duration) > model.maxCombined) ||
    (model.durationMultiplier && seconds > model.durationMultiplier * Number(duration))
  )
    return "badCombined";
  if (Math.min(width, height) < model.minSide || Math.max(width, height) > model.maxSide)
    return "badDimensions";
  if (
    model.maxPixels &&
    (width * height < 409600 ||
      width * height > model.maxPixels ||
      width / height < 0.4 ||
      width / height > 2.5 ||
      Math.min(width, height) < 300 ||
      Math.max(width, height) > 6000)
  )
    return "badDimensions";
  return "";
}

export function referenceError(problem) {
  return Object.assign(new Error("Check the reference video and model settings."), {
    code: "reference_" + problem,
  });
}

export function validReferenceImage(source, model) {
  return (
    source instanceof Blob &&
    source.size > 0 &&
    source.size <= 10_000_000 &&
    (model?.motion
      ? ["image/jpeg", "image/png"]
      : ["image/jpeg", "image/png", "image/webp"]
    ).includes(source.type)
  );
}

// Validate again at the adapter boundary. Never silently submit a paid text-only request.
export function referenceInput(provider, request, connection) {
  const expected = provider === "puter" ? EDIT_MODE : REFERENCE_MODE;
  if (request.mode !== expected) {
    if (
      request.referenceVideo != null ||
      request.referenceImage != null ||
      [REFERENCE_MODE, EDIT_MODE].includes(request.mode)
    )
      throw referenceError("unsupported");
    return null;
  }
  const model = referenceModels(provider, connection).find((item) => item.id === request.model);
  const source = request.referenceVideo;
  const problem = referenceProblem(model, source, request.referenceInfo, request.duration);
  if (problem) throw referenceError(problem);
  if (model.needsImage && !validReferenceImage(request.referenceImage, model))
    throw referenceError("imageRequired");
  if (!model.needsImage && request.referenceImage != null) throw referenceError("unsupported");
  const durations = referenceDurations(model);
  if (
    !String(request.prompt || "").trim() ||
    String(request.prompt).length > (model.promptLimit || 2000) ||
    request.firstFrame ||
    request.image ||
    (durations.length && !durations.includes(String(request.duration))) ||
    (model.ratios.length && !model.ratios.includes(request.ratio)) ||
    (model.resolutions.length && !model.resolutions.includes(request.resolution))
  )
    throw referenceError("unsupported");
  if (typeof source === "string") return source;
  const ext = videoExtension(source);
  return new File([source], "reference." + ext, { type: mime[ext] });
}

export async function mediaDataUrl(file, signal) {
  if (typeof file === "string") return file;
  signal?.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  const parts = [];
  // Keep intermediate chunks small and aligned to base64 triples.
  for (let start = 0; start < bytes.length; start += 24576) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(start, start + 24576))));
  }
  return "data:" + file.type + ";base64," + parts.join("");
}

export async function putSignedMedia(fetchImpl, url, file, signal) {
  signal?.throwIfAborted();
  if (!publicVideoUrl(url)) throw referenceError("uploadFailed");
  try {
    const response = await fetchImpl(url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
      credentials: "omit",
      redirect: "error",
      signal,
    });
    if (!response.ok) throw referenceError("uploadFailed");
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") throw error;
    throw referenceError("uploadFailed");
  }
}
