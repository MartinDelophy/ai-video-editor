import { AVATAR_PART_SHA256 } from "../config/avatarModelParts.js";
import {
  avatarModelRetryUrl,
  fetchFirstAvailableModel,
  orderModelUrlsForNetwork,
} from "./modelSources.js";

// Pinned project artifacts are split at decimal 50 MB, apart from the
// shorter final file. Retry only a stalled or invalid part on the mirror.
const PART_BYTES = 50_000_000;
const STALL_MS = 30_000;

async function verify(bytes, expected, file) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const digest = Array.from(hash, (n) => n.toString(16).padStart(2, "0")).join("");
  if (digest !== expected) throw new Error("Model integrity mismatch: " + file);
}

async function readPart(file, urls, destination, signal, expected, onChunk) {
  let reload = false;
  let failure;
  for (const url of await orderModelUrlsForNetwork(urls)) {
    signal.throwIfAborted();
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener("abort", abort, { once: true });
    let timer = setTimeout(abort, STALL_MS);
    let offset = 0;
    function append(chunk) {
      if (offset + chunk.byteLength > destination.byteLength)
        throw new Error("Oversize model file: " + file);
      destination.set(chunk, offset);
      offset += chunk.byteLength;
      onChunk(offset);
      clearTimeout(timer);
      timer = setTimeout(abort, STALL_MS);
    }
    try {
      const source = reload ? avatarModelRetryUrl(url) : url;
      const { response } = await fetchFirstAvailableModel([source], {
        signal: controller.signal,
        cache: reload ? "reload" : "default",
      });
      // The two mirrors share a service worker cache key. A failed response
      // body must not be returned from the same cache on the next attempt.
      reload = true;
      const reader = response.body?.getReader();
      if (!reader) append(new Uint8Array(await response.arrayBuffer()));
      else {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            append(value);
          }
        } finally {
          reader.releaseLock();
        }
      }
      if (offset !== destination.byteLength) throw new Error("Incomplete model file: " + file);
      if (expected) await verify(destination, expected, file);
      return;
    } catch (error) {
      failure = error;
      controller.abort();
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  }
  throw failure ?? new Error("Missing model URL: " + file);
}

export async function readAvatarModel(files, artifact, urls, onProgress) {
  const parts = Array.isArray(files) ? files : [files];
  const { bytes, sha256 } = artifact;
  const result = new Uint8Array(bytes);
  const controller = new AbortController();
  const counts = new Array(parts.length).fill(0);
  let loaded = 0,
    lastUpdate = 0;
  const pins = parts.length === 1 ? [sha256] : AVATAR_PART_SHA256[sha256];
  if (pins && pins.length !== parts.length) throw new Error("Unexpected model shard count");
  // Bound both concurrent requests and the temporary buffers used by Web Crypto.
  // Leave three network slots for the small denoiser, schedule and conditioning.
  let cursor = 0;
  async function loadNext() {
    while (cursor < parts.length) {
      const index = cursor++;
      const file = parts[index];
      const start = index * PART_BYTES;
      const end = index === parts.length - 1 ? bytes : start + PART_BYTES;
      await readPart(
        file,
        urls(file),
        result.subarray(start, end),
        controller.signal,
        pins?.[index],
        (offset) => {
          // Count each byte only once, including interrupted downloads.
          if (offset <= counts[index]) return;
          loaded += offset - counts[index];
          counts[index] = offset;
          const now = performance.now();
          if (loaded === bytes || now - lastUpdate > 120) {
            onProgress?.(loaded, bytes, file);
            lastUpdate = now;
          }
        },
      );
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(parts.length, 3) }, loadNext));
    if (!pins) await verify(result, sha256, parts[0]);
    return result.buffer;
  } catch (error) {
    controller.abort();
    throw error;
  }
}
