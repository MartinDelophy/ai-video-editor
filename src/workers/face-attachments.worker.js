import { FaceLandmarker } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url";
let runtime;
async function detector() {
  runtime ??= FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: {
        modelAssetPath: "/assets/effects/models/face-attachments/face_landmarker-v1.task",
        delegate: "CPU",
      },
      runningMode: "IMAGE",
      numFaces: 5,
      minFaceDetectionConfidence: 0.7,
      minFacePresenceConfidence: 0.7,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    },
  ).catch((error) => {
    runtime = null;
    throw error;
  });
  return runtime;
}
// One face is expected in the generated crop. Fall back to the original
// framing when a second face enters the crop or tracking loses confidence.
function measureMouth(model, image) {
  const { faceLandmarks } = model.detect(image);
  if (faceLandmarks.length !== 1) return null;
  const p = faceLandmarks[0];
  const distance = (a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
  const width = distance(61, 291);
  if (!(width > 0.05 && width < 0.4)) return null;
  return {
    x: (p[13].x + p[14].x) / 2,
    y: (p[13].y + p[14].y) / 2,
    noseY: p[1].y,
    width,
    gap: distance(13, 14) / width,
  };
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  const port = data.avatarPort;
  if (port) {
    port.onmessage = ({ data: image }) => {
      // detect() is synchronous. Keep model calls serialized with normal
      // attachment analysis and send only the measured ratios back.
      queue = queue.catch(() => {}).then(async () => {
        try {
          port.postMessage(measureMouth(await detector(), image));
        } catch {
          port.postMessage(null);
        }
      });
    };
    return;
  }
  queue = queue
    .catch(() => {})
    .then(async () => {
      try {
        const model = await detector();
        const result = model.detect(data.image);
        if (data.boxesOnly) {
          const faces = result.faceLandmarks.map((points) => {
            const xs = points.map((point) => point.x);
            const ys = points.map((point) => point.y);
            const x = Math.min(...xs), y = Math.min(...ys);
            return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
          });
          self.postMessage({ id: data.id, faces });
          return;
        }
        const distance = (a, b) => Math.hypot(
          (a.x - b.x) * data.image.width, (a.y - b.y) * data.image.height,
        );
        self.postMessage({
          id: data.id,
          faces: result.faceLandmarks.map((points) => ({
            score: 1,
            lipRatio: distance(points[13], points[14]) / Math.max(1, distance(points[61], points[291])),
            five: [points[33], points[263], points[1], points[61], points[291]].map(
              ({ x, y, z }) => ({
                x,
                y,
                z,
              }),
            ),
            support: [
              10, 67, 297, 109, 338, 168, 6, 4, 98, 327, 205, 425, 50, 280, 101, 330, 118, 347, 36,
              266,
            ].map((index) => ({ x: points[index].x, y: points[index].y })),
            forehead: { x: points[10].x, y: points[10].y, z: points[10].z },
          })),
        });
      } catch (error) {
        self.postMessage({ id: data.id, error: String(error?.message || error) });
      } finally {
        data.image?.close();
      }
    });
};
