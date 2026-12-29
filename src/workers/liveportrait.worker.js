import { avatarDigest, openAvatarCheckpoints } from "../lib/avatarCheckpoints.js";
import { createAvatarPackets, readAvatarEndpoint } from "../lib/avatarPackets.js";
import { isAvatarDeviceLoss, watchAvatarDevice } from "../lib/avatarRecovery.js";
import {
  articulationGain,
  calibratedOpening,
  createMouthTracker,
} from "../lib/avatarArticulation.js";
import { fetchRifeModel } from "../lib/rifeModelSources.js";
import { correctLipOpening, getAvatarCrop } from "../lib/avatarPortrait.js";
import { createAvatarVideo } from "../lib/avatarVideo.js";
import {
  DEFAULT_AVATAR_FPS,
  PREVIEW_NEURAL_FPS,
  QUALITY_NEURAL_FPS,
  PREVIEW_SECONDS,
  MOTION_WIDTH,
  MOTION_FPS,
  selectAvatarFrames,
  stabilizeAvatarMotion,
  smoothAvatarPose,
} from "../lib/avatarMotion.js";
import * as ort from "onnxruntime-web/webgpu";
import ortWasmMjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import ortWasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

import { LIVE_PORTRAIT_WEB_MODEL, getLivePortraitModelUrl } from "../config/livePortrait.js";
import { optimizePortraitModel } from "../lib/livePortraitConvolution.js";
import { evaluateLivePortraitFrameQuality } from "../lib/livePortraitQuality.ts";
import { readAvatarModel } from "../lib/avatarModel.js";
import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { configureOrtWebGpu } from "../lib/webGpuPreference.js";

configureOrtWebGpu(ort);
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
ort.env.wasm.wasmPaths = { mjs: ortWasmMjsUrl, wasm: ortWasmUrl };

const tensor = (data, dims) => new ort.Tensor("float32", data, dims);
const sessionPromises = new Map();
let portraitCache = null;
let retainedPreview;
let motionTemplatePromise = null;

function postProgress(progress, phaseKey, phaseParams = {}, previewFrame, checkpoint) {
  self.postMessage({
    type: "progress",
    progress: Math.max(0, Math.min(100, Math.round(progress))),
    phaseKey,
    phaseParams,
    previewFrame,
    checkpoint,
  });
}

function modelBaseUrls(value) {
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

function resolveModelUrls(file, modelBaseUrl) {
  const bases = modelBaseUrls(modelBaseUrl);
  return bases.length
    ? bases.map((baseUrl) => new URL(file, new URL(baseUrl, self.location.origin)).href)
    : [getLivePortraitModelUrl(file)];
}

async function loadSession(key, modelBaseUrl, downloadState, executionProvider = "wasm") {
  const cacheKey = `${executionProvider}:${JSON.stringify(modelBaseUrls(modelBaseUrl)) || "project"}:${key}`;
  if (sessionPromises.has(cacheKey)) return sessionPromises.get(cacheKey);
  const promise = createSession(key, modelBaseUrl, downloadState, executionProvider).catch(
    (error) => {
      sessionPromises.delete(cacheKey);
      throw error;
    },
  );
  sessionPromises.set(cacheKey, promise);
  return promise;
}

async function createSession(key, modelBaseUrl, downloadState, executionProvider) {
  const file = LIVE_PORTRAIT_WEB_MODEL.files[key];
  const bytes = LIVE_PORTRAIT_WEB_MODEL.knownArtifacts[key]?.bytes ?? 0;
  let model = await readAvatarModel(
    file,
    LIVE_PORTRAIT_WEB_MODEL.knownArtifacts[key],
    (part) => resolveModelUrls(part, modelBaseUrl),
    (loaded) =>
      postProgress(
        5 + (55 * (downloadState.completed + loaded)) / downloadState.total,
        "avatarProgressDownloadModel",
        { model: key },
      ),
  );
  const blocks = { appearanceFeatureExtractorWebGpu: 12, generatorQualityFp16: 13 }[key];
  if (blocks && executionProvider === "webgpu") model = optimizePortraitModel(model, blocks);
  downloadState.completed += bytes;
  postProgress(
    5 + (downloadState.completed / downloadState.total) * 55,
    "avatarProgressInitModel",
    { model: key },
  );
  if (executionProvider === "webgpu" && !self.navigator?.gpu) {
    throw new Error("当前浏览器没有可用的 WebGPU，无法运行全 GPU LivePortrait");
  }
  const provider =
    executionProvider === "webgpu" && key.startsWith("generator")
      ? { name: "webgpu", preferredLayout: "NHWC" }
      : executionProvider;
  const options = { executionProviders: [provider], graphOptimizationLevel: "all" };
  if (executionProvider === "webgpu" && key === "appearanceFeatureExtractorWebGpu") {
    options.preferredOutputLocation = { output: "gpu-buffer" };
  }
  return ort.InferenceSession.create(model, options);
}

function getMotionTemplate(baseUrl) {
  if (!motionTemplatePromise) {
    motionTemplatePromise = readAvatarModel(
      JOYVASA_WEB_MODEL.files.template,
      JOYVASA_WEB_MODEL.knownArtifacts.template,
      (part) => resolveModelUrls(part, baseUrl),
    )
      .then((bytes) => JSON.parse(new TextDecoder().decode(bytes)))
      .catch((error) => {
        motionTemplatePromise = null;
        throw error;
      });
  }
  return motionTemplatePromise;
}

function preprocessPortrait(blob, crop) {
  return createImageBitmap(blob).then((bitmap) => {
    const { x: sx, y: sy, size } = crop ?? getAvatarCrop([], bitmap.width, bitmap.height);
    const canvas = new OffscreenCanvas(256, 256);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, sx, sy, size, size, 0, 0, 256, 256);
    bitmap.close();
    const rgba = context.getImageData(0, 0, 256, 256).data;
    const plane = 256 * 256;
    const chw = new Float32Array(plane * 3);
    for (let i = 0; i < plane; i += 1) {
      const alpha = rgba[i * 4 + 3] / 255;
      chw[i] = (rgba[i * 4] / 255) * alpha;
      chw[plane + i] = (rgba[i * 4 + 1] / 255) * alpha;
      chw[plane * 2 + i] = (rgba[i * 4 + 2] / 255) * alpha;
    }
    return tensor(chw, [1, 3, 256, 256]);
  });
}

function headposeDegree(logits) {
  let max = -Infinity;
  for (const value of logits) max = Math.max(max, value);
  let sum = 0;
  let weighted = 0;
  for (let i = 0; i < logits.length; i += 1) {
    const value = Math.exp(logits[i] - max);
    sum += value;
    weighted += value * i;
  }
  return (weighted / sum) * 3 - 97.5;
}

function multiply3x3(a, b) {
  const out = new Float32Array(9);
  for (let row = 0; row < 3; row += 1)
    for (let col = 0; col < 3; col += 1) {
      out[row * 3 + col] =
        a[row * 3] * b[col] + a[row * 3 + 1] * b[3 + col] + a[row * 3 + 2] * b[6 + col];
    }
  return out;
}

function transpose3x3(value) {
  return new Float32Array([
    value[0],
    value[3],
    value[6],
    value[1],
    value[4],
    value[7],
    value[2],
    value[5],
    value[8],
  ]);
}

function rotationMatrix(pitchDegree, yawDegree, rollDegree) {
  const x = (pitchDegree * Math.PI) / 180;
  const y = (yawDegree * Math.PI) / 180;
  const z = (rollDegree * Math.PI) / 180;
  const rx = new Float32Array([1, 0, 0, 0, Math.cos(x), -Math.sin(x), 0, Math.sin(x), Math.cos(x)]);
  const ry = new Float32Array([Math.cos(y), 0, Math.sin(y), 0, 1, 0, -Math.sin(y), 0, Math.cos(y)]);
  const rz = new Float32Array([Math.cos(z), -Math.sin(z), 0, Math.sin(z), Math.cos(z), 0, 0, 0, 1]);
  const value = multiply3x3(rz, multiply3x3(ry, rx));
  return new Float32Array([
    value[0],
    value[3],
    value[6],
    value[1],
    value[4],
    value[7],
    value[2],
    value[5],
    value[8],
  ]);
}

function transformKeypoints(motion) {
  const rotation = rotationMatrix(
    headposeDegree(motion.pitch.data),
    headposeDegree(motion.yaw.data),
    headposeDegree(motion.roll.data),
  );
  const out = new Float32Array(63);
  for (let point = 0; point < 21; point += 1) {
    const offset = point * 3;
    for (let axis = 0; axis < 3; axis += 1) {
      out[offset + axis] =
        motion.scale.data[0] *
        (motion.kp.data[offset] * rotation[axis] +
          motion.kp.data[offset + 1] * rotation[3 + axis] +
          motion.kp.data[offset + 2] * rotation[6 + axis] +
          motion.exp.data[offset + axis]);
    }
    out[offset] += motion.t.data[0];
    out[offset + 1] += motion.t.data[1];
  }
  return out;
}

async function retargetAndStitch(lipSession, stitchingSession, source, targetRatio) {
  const lipInput = new Float32Array(65);
  lipInput.set(source);
  lipInput[63] = 0.05;
  lipInput[64] = targetRatio;
  const lipResult = await lipSession.run({ input: tensor(lipInput, [1, 65]) });
  const driving = new Float32Array(63);
  for (let i = 0; i < 63; i += 1) driving[i] = source[i] + lipResult.output.data[i];
  const stitchInput = new Float32Array(126);
  stitchInput.set(source);
  stitchInput.set(driving, 63);
  const stitchResult = await stitchingSession.run({ input: tensor(stitchInput, [1, 126]) });
  for (let i = 0; i < 63; i += 1) driving[i] += stitchResult.output.data[i];
  for (let point = 0; point < 21; point += 1) {
    driving[point * 3] += stitchResult.output.data[63];
    driving[point * 3 + 1] += stitchResult.output.data[64];
  }
  return driving;
}

async function frameDataToBlob(data, dims) {
  const [, , height, width] = dims;
  const plane = width * height;
  const rgba = new Uint8ClampedArray(plane * 4);
  for (let i = 0; i < plane; i += 1) {
    rgba[i * 4] = Math.round(Math.max(0, Math.min(1, data[i])) * 255);
    rgba[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, data[plane + i])) * 255);
    rgba[i * 4 + 2] = Math.round(Math.max(0, Math.min(1, data[plane * 2 + i])) * 255);
    rgba[i * 4 + 3] = 255;
  }
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d").putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}

function outputToBlob(output) {
  return frameDataToBlob(output.data, output.dims);
}

function sampledFrameDistance(data, dims, reference, referenceDims) {
  const [, channels, height, width] = dims;
  const [, referenceChannels, referenceHeight, referenceWidth] = referenceDims;
  const sampleSize = 32;
  let difference = 0;
  let samples = 0;
  for (let channel = 0; channel < Math.min(3, channels, referenceChannels); channel += 1) {
    const planeOffset = channel * width * height;
    const referenceOffset = channel * referenceWidth * referenceHeight;
    for (let row = 0; row < sampleSize; row += 1) {
      const y = Math.min(height - 1, Math.round((row / (sampleSize - 1)) * (height - 1)));
      const referenceY = Math.min(
        referenceHeight - 1,
        Math.round((row / (sampleSize - 1)) * (referenceHeight - 1)),
      );
      for (let column = 0; column < sampleSize; column += 1) {
        const x = Math.min(width - 1, Math.round((column / (sampleSize - 1)) * (width - 1)));
        const referenceX = Math.min(
          referenceWidth - 1,
          Math.round((column / (sampleSize - 1)) * (referenceWidth - 1)),
        );
        const value = data[planeOffset + y * width + x];
        const referenceValue =
          reference[referenceOffset + referenceY * referenceWidth + referenceX];
        if (!Number.isFinite(value) || !Number.isFinite(referenceValue))
          return Number.POSITIVE_INFINITY;
        difference += Math.abs(value - referenceValue);
        samples += 1;
      }
    }
  }
  return samples ? difference / samples : Number.POSITIVE_INFINITY;
}

function disposeOutputs(result) {
  Object.values(result || {}).forEach((value) => value?.dispose?.());
}

function templateValue(template, key, index = 0) {
  return Array.isArray(template[key]) ? template[key][index] : template[key];
}

function decodeJoyVasaFrame(coefficients, frame, template) {
  const offset = frame * 73;
  const exp = new Float32Array(63);
  for (let i = 0; i < 63; i += 1)
    exp[i] = coefficients[offset + i] * template.std_exp[i] + template.mean_exp[i];
  const interpolate = (key, value, index = 0) =>
    value *
      (templateValue(template, `max_${key}`, index) -
        templateValue(template, `min_${key}`, index)) +
    templateValue(template, `min_${key}`, index);
  const scale = interpolate("scale", coefficients[offset + 63]);
  const translation = new Float32Array(3);
  for (let i = 0; i < 3; i += 1)
    translation[i] = interpolate("t", coefficients[offset + 64 + i], i);
  const pitch = interpolate("pitch", coefficients[offset + 67]);
  const yaw = interpolate("yaw", coefficients[offset + 68]);
  const roll = interpolate("roll", coefficients[offset + 69]);
  return { exp, scale, translation, rotation: rotationMatrix(pitch, yaw, roll) };
}

function buildDrivingKeypoints(motion, driving, initialDriving) {
  const sourceRotation = rotationMatrix(
    headposeDegree(motion.pitch.data),
    headposeDegree(motion.yaw.data),
    headposeDegree(motion.roll.data),
  );
  const relativeRotation = multiply3x3(
    multiply3x3(driving.rotation, transpose3x3(initialDriving.rotation)),
    sourceRotation,
  );
  const lipPoints = new Set([6, 17, 19, 20]);
  const output = new Float32Array(63);
  for (let point = 0; point < 21; point += 1) {
    const base = point * 3;
    for (let axis = 0; axis < 3; axis += 1) {
      const relativeExpression =
        motion.exp.data[base + axis] + driving.exp[base + axis] - initialDriving.exp[base + axis];
      const expression = lipPoints.has(point) ? driving.exp[base + axis] : relativeExpression;
      const canonical =
        motion.kp.data[base] * relativeRotation[axis] +
        motion.kp.data[base + 1] * relativeRotation[3 + axis] +
        motion.kp.data[base + 2] * relativeRotation[6 + axis];
      output[base + axis] =
        motion.scale.data[0] * (driving.scale / initialDriving.scale) * (canonical + expression);
    }
    output[base] += motion.t.data[0] + driving.translation[0] - initialDriving.translation[0];
    output[base + 1] += motion.t.data[1] + driving.translation[1] - initialDriving.translation[1];
  }
  return output;
}

const portraitModels = [
  "appearanceFeatureExtractorWebGpu",
  "motionExtractorWebGpu",
  "stitchingWebGpu",
  "generatorQualityFp16",
];
let interpolationSession;

async function getPortraitSessions(base) {
  const state = {
    completed: 0,
    total: portraitModels.reduce(
      (sum, key) => sum + LIVE_PORTRAIT_WEB_MODEL.knownArtifacts[key].bytes,
      0,
    ),
  };
  const sessions = {};
  for (const key of portraitModels) sessions[key] = await loadSession(key, base, state, "webgpu");
  return sessions;
}

function clearPortrait() {
  portraitCache?.feature.dispose();
  disposeOutputs(portraitCache?.sourceMotion);
  portraitCache = null;
}

async function getPortrait(sessions, blob, key, crop) {
  if (key && key === portraitCache?.key) {
    postProgress(66, "avatarProgressReuseGpuFeature");
    return portraitCache;
  }
  clearPortrait();
  postProgress(63, "avatarProgressExtract3d");
  const image = await preprocessPortrait(blob, crop);
  let feature;
  try {
    const portraitPixels = new Float32Array(image.data);
    feature = (await sessions.appearanceFeatureExtractorWebGpu.run({ img: image })).output;
    const sourceMotion = await sessions.motionExtractorWebGpu.run({ img: image });
    const frames = key && retainedPreview?.key === key ? retainedPreview.frames : [];
    retainedPreview = null;
    portraitCache = { key, feature, sourceMotion, portraitPixels, frames };
    return portraitCache;
  } catch (error) {
    feature?.dispose();
    throw error;
  } finally {
    image.dispose();
  }
}

async function stitchKeypoints(session, input, driving) {
  input.data.set(driving, 63);
  const result = await session.run({ input });
  try {
    const residual = result.output.data;
    for (let i = 0; i < 63; i++) driving[i] += residual[i];
    for (let point = 0; point < 21; point++) {
      driving[point * 3] += residual[63];
      driving[point * 3 + 1] += residual[64];
    }
    return driving;
  } finally {
    disposeOutputs(result);
  }
}

async function generateVideo(request) {
  const store = await openAvatarCheckpoints(request.checkpointKey);
  try {
    await renderTake(request, store);
  } finally {
    store.close();
  }
}

async function renderTake(
  {
    checkpointKey,
    tracker,
    portraitBlob,
    crop,
    motionBuffer,
    pauses,
    joyVasaModelBaseUrl,
    webGpuModelBaseUrl,
    rifeUrls,
    quality = "preview",
    renderFps,
    neuralFps,
    duration = PREVIEW_SECONDS,
    portraitKey = "",
  },
  store,
) {
  postProgress(2, "avatarProgressPreparePortraitMotion");
  const high = quality === "quality";
  const size = high ? 512 : 256;
  const raw = new Float32Array(motionBuffer);
  const seconds = Math.min(raw.length / MOTION_WIDTH / MOTION_FPS, Number(duration));
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error("Invalid avatar duration");
  const fps = Math.max(1, Math.min(30, Number(renderFps) || DEFAULT_AVATAR_FPS));
  const keyframeFps = Math.max(
    1,
    Math.min(fps, Number(neuralFps) || (high ? QUALITY_NEURAL_FPS : PREVIEW_NEURAL_FPS)),
  );
  const coefficients = stabilizeAvatarMotion(raw, seconds, pauses);
  const motionFrames = selectAvatarFrames(coefficients, keyframeFps, pauses);
  const total = motionFrames.length;
  const signature = store.available ? await avatarDigest(coefficients) : null;
  const resume = store.available
    ? await readAvatarEndpoint(store, signature, motionFrames, fps, Math.ceil(seconds * fps - 1e-7))
    : null;
  const resumed = resume ? resume.index + 1 : 0;
  if (resumed)
    postProgress(68 + (30 * resumed) / total, "avatarProgressResuming", {
      current: resumed,
      total,
    });
  function deliver(blob, keyframeTimes, stats, reused, tracked, gain) {
    self.postMessage({
      type: "videoFrames",
      blob,
      width: size,
      height: size,
      fps,
      keyframeFps,
      keyframeTimes,
      duration: seconds,
      quality,
      precision: "mixed-fp16",
      diagnostics: {
        ...stats,
        resumed,
        reused,
        tracked,
        gain,
        dropped: total - keyframeTimes.length,
      },
    });
  }
  // A loss after the last interval needs only the WebM muxer. Do not
  // recreate the neural sessions or use GPU memory for this path.
  if (resume && resumed === total && resume.stats.frames === Math.ceil(seconds * fps - 1e-7)) {
    postProgress(99, "avatarProgressEncodeVideo");
    const packets = createAvatarPackets({ size, fps, duration: seconds, store, signature, resume });
    const blob = await packets.finish(resume.stats.frames);
    deliver(
      blob,
      motionFrames.map((frame) => frame / MOTION_FPS),
      resume.stats,
      0,
      resume.tracked,
      resume.gain,
    );
    return;
  }
  const needsInterpolation = seconds * fps > total;
  // Download in parallel, but create all ORT sessions serially on this device.
  const interpolationBytes =
    needsInterpolation && !interpolationSession
      ? fetchRifeModel(rifeUrls).catch((error) => {
          console.warn(error);
          return null;
        })
      : null;
  const [sessions, template] = await Promise.all([
    getPortraitSessions(webGpuModelBaseUrl),
    getMotionTemplate(joyVasaModelBaseUrl),
  ]);
  watchAvatarDevice(ort);
  const { feature, sourceMotion, portraitPixels, frames } = await getPortrait(
    sessions,
    portraitBlob,
    portraitKey,
    crop,
  );
  if (interpolationBytes) {
    const bytes = await interpolationBytes;
    if (bytes)
      interpolationSession = await ort.InferenceSession.create(bytes, {
        executionProviders: [{ name: "webgpu", preferredLayout: "NHWC" }],
        graphOptimizationLevel: "all",
      }).catch((error) => {
        if (isAvatarDeviceLoss(error)) throw error;
        console.warn(error);
        return null;
      });
  }
  if (resume?.stats.interpolated && !interpolationSession)
    throw new Error("RIFE unavailable during avatar recovery");
  const measure = createMouthTracker(tracker, crop);
  const writer = await createAvatarVideo({
    measure: tracker ? measure : null,
    template,
    size,
    duration: seconds,
    fps,
    crop,
    motion: coefficients,
    interpolator: interpolationSession,
    store,
    signature,
    resume,
  });
  const source = transformKeypoints(sourceMotion);
  const sourceTensor = tensor(source, [1, 21, 3]);
  const stitchTensor = tensor(new Float32Array(126), [1, 126]);
  stitchTensor.data.set(source);
  const drivingTensor = tensor(new Float32Array(63), [1, 21, 3]);
  const drivingMotion = smoothAvatarPose(coefficients);
  const initialDriving = decodeJoyVasaFrame(drivingMotion, 0, template);
  const sizeHD = [1, 3, 512, 512];
  let previous = resume?.pixels;
  const keyframeTimes = motionFrames.slice(0, resumed).map((frame) => frame / MOTION_FPS);
  // Learn the response at a shared anchor so an HD upgrade regenerates
  // exactly the same driving points at all cached preview timestamps.
  const previewFrames = PREVIEW_SECONDS * MOTION_FPS;
  const shared =
    tracker && high
      ? selectAvatarFrames(
          coefficients.subarray(0, previewFrames * MOTION_WIDTH),
          Math.min(fps, Number(neuralFps) || PREVIEW_NEURAL_FPS),
          pauses,
        )
      : motionFrames;
  let gain = resume?.gain ?? null;
  let tracked = resume?.tracked ?? 0;
  const started = performance.now();
  let warned = false;
  let reused = 0;
  try {
    for (let index = resumed; index < total; index++) {
      const frame = motionFrames[index];
      const current = index + 1;
      postProgress(68 + (index / total) * 30, "avatarProgressKeyframe", { current, total });
      const driving = decodeJoyVasaFrame(drivingMotion, frame, template);
      const points = buildDrivingKeypoints(sourceMotion, driving, initialDriving);
      const targetLip =
        coefficients[frame * MOTION_WIDTH + 70] * template.std_lip[0] + template.mean_lip[0];
      correctLipOpening(
        points,
        sourceMotion,
        driving,
        initialDriving,
        crop?.lipRatio,
        calibratedOpening(targetLip, gain ?? 1),
      );
      const cached = frames.find(
        (entry) => entry.frame === frame && entry.points.every((v, i) => v === points[i]),
      );
      let pixels = cached?.pixels;
      if (cached) reused++;
      else {
        const stitched = await stitchKeypoints(
          sessions.stitchingWebGpu,
          stitchTensor,
          points.slice(),
        );
        drivingTensor.data.set(stitched);
        for (let attempt = 0; attempt < 2; attempt++) {
          const generated = await sessions.generatorQualityFp16.run({
            feature_3d: feature,
            kp_source: sourceTensor,
            kp_driving: drivingTensor,
          });
          try {
            const output = generated.out;
            if (!sizeHD.every((n, i) => output.dims[i] === n))
              throw new Error("Unexpected portrait size");
            const distance = sampledFrameDistance(
              output.data,
              output.dims,
              previous || portraitPixels,
              previous ? sizeHD : [1, 3, 256, 256],
            );
            const check = evaluateLivePortraitFrameQuality(
              output.data,
              distance,
              Boolean(previous),
            );
            if (check.accepted) {
              pixels = new Float32Array(output.data);
              break;
            }
            console.warn("LivePortrait generated frame rejected", check);
          } finally {
            disposeOutputs(generated);
          }
          if (attempt === 0)
            postProgress(68 + (index / total) * 30, "avatarProgressRetryCorruptFrame", {
              current,
              total,
              attempt: 1,
            });
        }
      }
      if (!pixels) {
        // Never commit an interval with a missing endpoint. A GPU returning
        // repeated invalid frames may be about to report device loss.
        if (checkpointKey) throw new Error("Avatar GPU produced invalid frames");
        if (!previous) throw new Error("WebGPU generated an invalid portrait frame");
        postProgress(68 + (current / total) * 30, "avatarProgressDroppedCorruptFrame", {
          current,
          total,
        });
        continue;
      }
      const mouth = cached ? cached.mouth : await measure(pixels);
      if (mouth) {
        tracked++;
        // After a silent intro the first useful vowel may be outside the preview.
        if (gain === null && (frame >= previewFrames || shared.includes(frame)))
          gain = articulationGain(targetLip, mouth.gap);
      }
      if (!high && !cached && frames.length < 12) frames.push({ frame, points, pixels, mouth });
      const saved = await writer.push(
        pixels,
        frame,
        mouth,
        checkpointKey ? { gain, tracked } : null,
      );
      if (checkpointKey && !saved && !warned) {
        warned = true;
        postProgress(68 + (current / total) * 30, "avatarStorageUnavailable");
      }
      postProgress(
        68 + (current / total) * 30,
        "avatarProgressKeyframe",
        { current, total },
        writer.previewFrame(),
        saved ? current : undefined,
      );
      previous = pixels;
      keyframeTimes.push(frame / MOTION_FPS);
      // Recycle the ORT heap and device between committed intervals on
      // long runs. Never discard work if the browser ran out of space.
      const muxOnly =
        current === total &&
        seconds >= 60 &&
        writer.stats.frames === Math.ceil(seconds * fps - 1e-7);
      if (saved && (muxOnly || (total - current > 3 && performance.now() - started >= 120_000))) {
        self.postMessage({ type: "videoFrames", rotate: current });
        return;
      }
    }
    postProgress(99, "avatarProgressEncodeVideo");
    const blob = await writer.finish();
    deliver(blob, keyframeTimes, writer.stats, reused, tracked, gain);
  } finally {
    sourceTensor.dispose();
    stitchTensor.dispose();
    drivingTensor.dispose();
    await writer.close();
  }
}

async function prepare({ webGpuModelBaseUrl, quality = "preview" }) {
  await getPortraitSessions(webGpuModelBaseUrl);
  self.postMessage({ type: "prepared", quality });
}

async function releaseGpuSessions({ retainKey }) {
  retainedPreview =
    retainKey && portraitCache?.key === retainKey
      ? { key: retainKey, frames: portraitCache.frames }
      : null;
  clearPortrait();
  const pending = [...sessionPromises.values()];
  sessionPromises.clear();
  await interpolationSession?.release();
  interpolationSession = null;
  for (const promise of pending) {
    const session = await promise.catch(() => null);
    await session?.release();
  }
  self.postMessage({ type: "gpuReleased" });
}

async function generate({ portraitBlob, modelBaseUrl }) {
  postProgress(2, "avatarPreparing");
  const image = await preprocessPortrait(portraitBlob);
  const keys = [
    "appearanceFeatureExtractor",
    "motionExtractor",
    "stitchingLip",
    "stitching",
    "warping",
    "spadeGenerator",
  ];
  const downloadState = {
    completed: 0,
    total: keys.reduce(
      (sum, key) => sum + (LIVE_PORTRAIT_WEB_MODEL.knownArtifacts[key]?.bytes ?? 0),
      0,
    ),
  };
  const sessions = {};
  for (const key of keys) sessions[key] = await loadSession(key, modelBaseUrl, downloadState);

  postProgress(63, "avatarProgressExtractFeature");
  const feature = (await sessions.appearanceFeatureExtractor.run({ img: image })).output;
  const motion = await sessions.motionExtractor.run({ img: image });
  const source = transformKeypoints(motion);
  const driving = await retargetAndStitch(sessions.stitchingLip, sessions.stitching, source, 0.35);

  postProgress(70, "avatarProgressWarp3d");
  const warped = await sessions.warping.run({
    feature_3d: feature,
    kp_source: tensor(source, [1, 21, 3]),
    kp_driving: tensor(driving, [1, 21, 3]),
  });
  postProgress(86, "avatarProgressRenderPortrait");
  const generated = await sessions.spadeGenerator.run({ input: warped["879"] });
  const blob = await outputToBlob(generated.output);
  postProgress(100, "avatarAcceptanceDone");
  self.postMessage({ type: "result", blob, width: 512, height: 512 });
}

async function probe({ modelBaseUrl }) {
  const bytes = LIVE_PORTRAIT_WEB_MODEL.knownArtifacts.stitching.bytes;
  await loadSession("stitching", modelBaseUrl, { completed: 0, total: bytes });
  self.postMessage({ type: "ready", backend: "wasm" });
}

self.onmessage = (event) => {
  const task =
    event.data?.type === "generateVideo"
      ? generateVideo
      : event.data?.type === "prepare"
        ? prepare
        : event.data?.type === "releaseGpuSessions"
          ? releaseGpuSessions
          : event.data?.type === "generate"
            ? generate
            : event.data?.type === "probe"
              ? probe
              : null;
  if (!task) return;
  task(event.data)
    .catch((error) => {
      self.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    })
    .finally(() => event.data.tracker?.close());
};
