import { watchAvatarDevice } from "../lib/avatarRecovery.js";
import * as ort from "onnxruntime-web/webgpu";
import ortWasmMjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import ortWasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { openAvatarCheckpoints } from "../lib/avatarCheckpoints.js";
import { collectAvatarMotion } from "../lib/avatarMotionResume.js";
import { readAvatarModel } from "../lib/avatarModel.js";
import { MOTION_WIDTH } from "../lib/avatarMotion.js";
import { configureOrtWebGpu } from "../lib/webGpuPreference.js";

configureOrtWebGpu(ort);
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
ort.env.wasm.wasmPaths = { mjs: ortWasmMjsUrl, wasm: ortWasmUrl };

const tensor = (data, dims) => new ort.Tensor("float32", data, dims);
const runtimePromises = new Map();
const { frames, fps, windowSamples, diffusionSteps } = JOYVASA_WEB_MODEL.runtime;

function progress(value, phaseKey, phaseParams = {}, checkpoint) {
  self.postMessage({
    type: "progress",
    progress: Math.round(value),
    phaseKey,
    phaseParams,
    checkpoint,
  });
}

function modelUrl(file, baseUrl) {
  if (!baseUrl) throw new Error("JoyVASA 浏览器模型包尚未配置托管地址");
  return new URL(file, new URL(baseUrl, self.location.origin)).href;
}

function modelBaseUrls(value) {
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

async function loadArtifacts(modelBaseUrl) {
  const keys = ["audio", "denoiser", "conditioning", "schedule"];
  const { files, knownArtifacts } = JOYVASA_WEB_MODEL;
  const total = keys.reduce((sum, key) => sum + knownArtifacts[key].bytes, 0);
  const counts = {};
  return Promise.all(
    keys.map((key) =>
      readAvatarModel(
        files[key],
        knownArtifacts[key],
        (file) => modelBaseUrls(modelBaseUrl).map((base) => modelUrl(file, base)),
        (loaded, _, file) => {
          counts[key] = loaded;
          const received = Object.values(counts).reduce((sum, n) => sum + n, 0);
          progress(2 + (60 * received) / total, "avatarProgressDownloadFile", { file });
        },
      ),
    ),
  );
}

async function createSession(key, bytes) {
  if (!self.navigator?.gpu) throw new Error(`当前浏览器没有可用的 WebGPU，无法运行 JoyVASA ${key}`);
  return ort.InferenceSession.create(bytes, {
    executionProviders: [{ name: "webgpu", preferredLayout: "NHWC" }],
    graphOptimizationLevel: "all",
  });
}

function getRuntime(modelBaseUrl) {
  const runtimeKey = JSON.stringify(modelBaseUrls(modelBaseUrl));
  if (runtimePromises.has(runtimeKey)) return runtimePromises.get(runtimeKey);
  const promise = (async () => {
    const [audioBytes, denoiserBytes, conditioningBytes, scheduleBytes] =
      await loadArtifacts(modelBaseUrl);
    progress(63, "avatarProgressInitHubert");
    const audioSession = await createSession("audio", audioBytes);
    progress(65, "avatarProgressInitMotion");
    const denoiserSession = await createSession("denoiser", denoiserBytes);
    return {
      audioSession,
      denoiserSession,
      conditioning: new Float32Array(conditioningBytes),
      schedule: new Float32Array(scheduleBytes),
    };
  })().catch((error) => {
    runtimePromises.delete(runtimeKey);
    throw error;
  });
  runtimePromises.set(runtimeKey, promise);
  return promise;
}

function reflectPadOnce(input, amount) {
  const output = new Float32Array(input.length + amount * 2);
  output.set(input, amount);
  for (let i = 0; i < amount; i += 1) {
    output[amount - 1 - i] = input[i + 1];
    output[amount + input.length + i] = input[input.length - 2 - i];
  }
  return output;
}

function prepareWindow(samples) {
  const source = new Float32Array(windowSamples);
  source.set(samples.subarray(0, Math.min(samples.length, source.length)));
  // Exact equivalent of JoyVASA pad_audio for a 64,000-sample window:
  // reflect-pad 20 samples twice, producing 64,080 samples.
  return reflectPadOnce(reflectPadOnce(source, 20), 20);
}

function makeGaussian(seed = 0x6a09e667) {
  let state = seed >>> 0;
  let spare = null;
  const uniform = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) + 1) / 4294967297;
  };
  return () => {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    const radius = Math.sqrt(-2 * Math.log(uniform()));
    const angle = Math.PI * 2 * uniform();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function randomNormal(length, gaussian) {
  const values = new Float32Array(length);
  for (let i = 0; i < length; i += 1) values[i] = gaussian();
  return values;
}

function repeatRows(values, rows, width) {
  const output = new Float32Array(rows * width);
  for (let row = 0; row < rows; row += 1) output.set(values, row * width);
  return output;
}

async function sampleMotion(runtime, audioFeatures, previous, windowIndex, windowCount) {
  const { denoiserSession, conditioning, schedule } = runtime;
  const startAudio = previous?.audio ?? conditioning.subarray(0, 2560);
  const startMotion = previous?.motion ?? conditioning.subarray(2560, 3290);
  const nullAudio = conditioning.subarray(3290, 3546);
  const audioBatch = new Float32Array(2 * frames * 256);
  audioBatch.set(repeatRows(nullAudio, frames, 256));
  audioBatch.set(audioFeatures, frames * 256);
  // Preserve the original deterministic first window. Do not repeat the
  // same head movement/noise sequence every four seconds on longer takes.
  const gaussian = makeGaussian(0x6a09e667 + windowIndex);
  const motion = randomNormal(frames * MOTION_WIDTH, gaussian);
  const motionBatch = new Float32Array(motion.length * 2);
  const stepData = new BigInt64Array(2);
  const inputs = {
    motion: tensor(motionBatch, [2, frames, MOTION_WIDTH]),
    audio: tensor(audioBatch, [2, frames, 256]),
    previous_motion: tensor(repeatRows(startMotion, 2, 10 * MOTION_WIDTH), [2, 10, MOTION_WIDTH]),
    previous_audio: tensor(repeatRows(startAudio, 2, 10 * 256), [2, 10, 256]),
    step: new ort.Tensor("int64", stepData, [2]),
  };
  try {
    for (let step = diffusionSteps; step >= 1; step--) {
      stepData.fill(BigInt(step));
      motionBatch.set(motion);
      motionBatch.set(motion, motion.length);
      const result = await denoiserSession.run(inputs);
      try {
        const prediction = result.motion_prediction.data;
        const alpha = schedule[step * 2];
        const alphaBar = schedule[step * 2 + 1];
        const alphaBarPrevious = schedule[(step - 1) * 2 + 1];
        const beta = 1 - alpha;
        const c0 = ((1 - alphaBarPrevious) * Math.sqrt(alpha)) / (1 - alphaBar);
        const c1 = (beta * Math.sqrt(alphaBarPrevious)) / (1 - alphaBar);
        const sigma = Math.sqrt(((1 - alphaBarPrevious) / (1 - alphaBar)) * beta);
        const unconditional = 10 * MOTION_WIDTH;
        const conditional = (frames + 20) * MOTION_WIDTH;
        for (let i = 0; i < motion.length; i++) {
          const base = prediction[unconditional + i];
          const target = Math.fround(base + 1.15 * (prediction[conditional + i] - base));
          const noise = step > 1 ? sigma * Math.fround(gaussian()) : 0;
          motion[i] = c0 * motion[i] + c1 * target + noise;
        }
      } finally {
        result.motion_prediction.dispose();
      }
      const current = (windowIndex + 1) * diffusionSteps - step + 1;
      const total = windowCount * diffusionSteps;
      progress(66 + (current / total) * 32, "avatarProgressMotionStep", { current, total });
    }
    return motion;
  } finally {
    for (const value of Object.values(inputs)) value.dispose();
  }
}

async function generate({ audioSamples, modelBaseUrl, firstWindow, checkpointKey }) {
  progress(1, "avatarProgressPrepareAudio");
  const samples = new Float32Array(audioSamples);
  if (!samples.length) throw new Error("Empty avatar audio");
  const count = Math.ceil(samples.length / windowSamples);
  const store = count > 1 && checkpointKey ? await openAvatarCheckpoints(checkpointKey) : null;
  let runtime;
  try {
    const { output, firstAudio, resumedWindows } = await collectAvatarMotion({
      count,
      firstWindow,
      store,
      onResume: (current) => progress(2, "avatarProgressResuming", { current, total: count }),
      onCommit: (current) =>
        progress(
          66 + (current / count) * 32,
          "avatarProgressMotionStep",
          {
            current: current * diffusionSteps,
            total: count * diffusionSteps,
          },
          current,
        ),
      async predict(index, previous) {
        // A fully cached take doesn't need to load either GPU session.
        runtime ??= await getRuntime(modelBaseUrl);
        watchAvatarDevice(ort);
        const window = prepareWindow(samples.subarray(index * windowSamples));
        const audio = tensor(window, [1, window.length]);
        let result;
        try {
          result = await runtime.audioSession.run({ audio_padded: audio });
          const features = result.audio_features.data;
          if (index === 0) progress(66, "avatarProgressAudioReady");
          const motion = await sampleMotion(runtime, features, previous, index, count);
          return { motion, audio: features.slice(-10 * 256) };
        } finally {
          result?.audio_features?.dispose();
          audio.dispose();
        }
      },
    });
    progress(100, "avatarProgressMotionReady");
    self.postMessage(
      {
        type: "motion",
        motion: output.buffer,
        firstAudio,
        frames: count * frames,
        fps,
        resumedWindows,
      },
      [output.buffer],
    );
  } finally {
    store?.close();
  }
}

async function prepare({ modelBaseUrl }) {
  await getRuntime(modelBaseUrl);
  self.postMessage({ type: "prepared" });
}

async function release({ modelBaseUrl }) {
  const runtimeKey = JSON.stringify(modelBaseUrls(modelBaseUrl));
  const promise = runtimePromises.get(runtimeKey);
  if (promise) {
    const runtime = await promise;
    await runtime.audioSession.release();
    await runtime.denoiserSession.release();
    runtimePromises.delete(runtimeKey);
  }
  self.postMessage({ type: "released" });
}

self.onmessage = (event) => {
  const task =
    event.data?.type === "generate"
      ? generate
      : event.data?.type === "prepare"
        ? prepare
        : event.data?.type === "release"
          ? release
          : null;
  if (!task) return;
  task(event.data).catch((error) => {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
