import { PoseLandmarker } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url";
import { poseSubject } from "../lib/poseSubjects.js";

let detector;
let previous;
const meter = new OffscreenCanvas(16, 9).getContext("2d", { willReadFrequently: true });
function sceneChange(image) {
  meter.drawImage(image, 0, 0, 16, 9);
  const current = meter.getImageData(0, 0, 16, 9).data;
  let delta = 0;
  if (previous) {
    for (let i = 0; i < current.length; i += 4) {
      delta +=
        Math.abs(current[i] - previous[i]) +
        Math.abs(current[i + 1] - previous[i + 1]) +
        Math.abs(current[i + 2] - previous[i + 2]);
    }
  }
  previous = current;
  return delta / (16 * 9 * 3) > 50;
}

self.onmessage = async ({ data: image }) => {
  try {
    detector ??= await PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: {
          modelAssetPath: "/assets/effects/models/smart-frame/pose_landmarker_lite-v1.task",
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        numPoses: 3,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        outputSegmentationMasks: false,
      },
    );
    const cut = sceneChange(image);
    const { landmarks } = detector.detect(image);
    const subjects = landmarks
      .map((points) => poseSubject(points, image.width / image.height))
      .filter(Boolean);
    self.postMessage({ subjects, cut });
  } catch (error) {
    self.postMessage({ error: error?.message || "POSE_FAILED" });
  } finally {
    image.close();
  }
};
