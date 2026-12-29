// ORT can report a lost WebGPU device through the adapter promise or
// through a failed readback. Do not treat cancellation or bad inputs as loss.
export function isAvatarDeviceLoss(error) {
  return /device.{0,28}(?:lost|destroyed|removed|reset)|GPU(?:Device|Buffer|Queue).*invalid|mapAsync.*(?:failed|abort)|(?:out of|insufficient) (?:GPU |device )?memory|WebGPU.*(?:context lost|device error)|Avatar GPU produced invalid frames/i.test(
    String(error?.message ?? error),
  );
}

export function watchAvatarDevice(ort) {
  // Read only after creating a WebGPU session. The getter can otherwise
  // create a second device. Worker termination removes the one-shot watch.
  if (watchAvatarDevice.attached) return;
  watchAvatarDevice.attached = true;
  Promise.resolve()
    .then(() => ort.env.webgpu.device)
    .then((device) =>
      device?.lost?.then(() => {
        self.postMessage({ type: "error", message: "WebGPU device lost" });
      }),
    )
    .catch(() => {});
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

// Limit failures without forward progress, not total restarts on a long take.
export async function runWithAvatarRecovery(task, reset, progress, signal, wait = pause) {
  let failures = 0,
    furthest = 0,
    retries = 0,
    rotations = 0,
    rotationsCursor = 0;
  const total = 3;
  const advance = (value) => {
    if (value > furthest) {
      furthest = value;
      failures = 0;
    }
  };
  while (true) {
    signal.throwIfAborted();
    try {
      const result = await task(advance);
      signal.throwIfAborted();
      if (!result?.rotate) {
        if (result?.diagnostics) Object.assign(result.diagnostics, { retries, rotations });
        return result;
      }
      if (result.rotate <= rotationsCursor) throw new Error("Avatar checkpoint did not advance");
      rotationsCursor = result.rotate;
      rotations++;
      reset();
      await wait(200, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (!isAvatarDeviceLoss(error) || failures >= total) throw error;
      reset();
      retries++;
      failures++;
      progress({ phaseKey: "avatarProgressRecovering", phaseParams: { current: failures, total } });
      await wait(600 * 2 ** (failures - 1), signal);
    }
  }
}
