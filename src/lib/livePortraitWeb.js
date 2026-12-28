// Probe the same capabilities used by the two local workers before fetching
// any model weights. Half precision is required by the pinned generator.
export async function probeLivePortraitWebEnvironment() {
  let adapter;
  try {
    adapter = await globalThis.navigator?.gpu?.requestAdapter({
      powerPreference: "high-performance",
    });
  } catch {
    // Some browser policies expose navigator.gpu but deny adapter access.
  }
  let encoder = false;
  try {
    encoder = Boolean(
      (
        await globalThis.VideoEncoder?.isConfigSupported({
          codec: "vp8",
          width: 512,
          height: 512,
          framerate: 25,
          bitrate: 4_000_000,
        })
      )?.supported,
    );
  } catch {
    // Unsupported codecs may reject the query.
  }
  const checks = [
    ["WebGPU", Boolean(adapter)],
    ["FP16", adapter?.features.has("shader-f16")],
    ["WebCodecs · VP8", encoder],
    ["OffscreenCanvas", typeof OffscreenCanvas !== "undefined"],
  ].map(([detail, ok]) => ({ detail, state: ok ? "passed" : "failed" }));
  return { ready: checks.every((check) => check.state === "passed"), checks };
}
