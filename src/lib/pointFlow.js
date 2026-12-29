// Share the production forward/backward PyrLK worker; per-analysis sessions
// isolate concurrent clips without loading another OpenCV runtime for each one.
let worker,
  ready,
  sequence = 0;
const pending = new Map();
function getWorker() {
  if (worker) return { worker, ready };
  worker = new Worker(new URL("../workers/face-flow.worker.js", import.meta.url));
  ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("FACE_FLOW_TIMEOUT")), 45000);
    worker.onmessage = ({ data }) => {
      if (data.type === "ready") {
        clearTimeout(timer);
        worker.flowReady = true;
        resolve();
        return;
      }
      if (data.type === "fatal") {
        clearTimeout(timer);
        reject(new Error(data.message));
        return;
      }
      const request = pending.get(data.requestId);
      if (!request) return;
      pending.delete(data.requestId);
      request.cleanup();
      if (data.type === "error") request.reject(new Error(data.message));
      else request.resolve(data);
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      reject(new Error(event.message));
      for (const request of pending.values()) {
        request.cleanup();
        request.reject(new Error("FACE_FLOW_FAILED"));
      }
      pending.clear();
      worker?.terminate();
      worker = null;
      ready = null;
    };
  });
  return { worker, ready };
}
export async function requestPointFlow(sessionId, type, payload, signal) {
  if (type === "dispose" && !worker) return;
  signal?.throwIfAborted();
  const runtime = getWorker();
  if (!signal || runtime.worker.flowReady) await runtime.ready;
  else {
    // A canceled cold start must not block the editor while WASM initializes.
    let cancel;
    const aborted = new Promise((_, reject) => {
      cancel = () => reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", cancel, { once: true });
    });
    try {
      await Promise.race([runtime.ready, aborted]);
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  return new Promise((resolve, reject) => {
    const requestId = ++sequence;
    const cancel = () => {
      pending.delete(requestId);
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      pending.delete(requestId);
      cleanup();
      reject(new Error("FACE_FLOW_TIMEOUT"));
    }, 15000);
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    };
    pending.set(requestId, { resolve, reject, cleanup });
    signal?.addEventListener("abort", cancel, { once: true });
    const transfer = Object.values(payload).filter((value) => value instanceof ArrayBuffer);
    runtime.worker.postMessage({ sessionId, requestId, type, ...payload }, transfer);
  });
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    worker?.terminate();
    worker = null;
    for (const item of pending.values()) {
      item.cleanup();
      item.reject(new Error("FACE_FLOW_DISPOSED"));
    }
    pending.clear();
  });
