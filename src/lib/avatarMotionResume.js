import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { MOTION_WIDTH } from "./avatarMotion.js";

const windowWidth = JOYVASA_WEB_MODEL.runtime.frames * MOTION_WIDTH;
const contextFrames = 10;
const valid = (array, length) =>
  array instanceof Float32Array && array.length === length && array.every(Number.isFinite);

function validWindow(window) {
  return valid(window?.motion, windowWidth) && valid(window.audio, contextFrames * 256);
}

function previewWindow(firstWindow) {
  const buffer = firstWindow?.motion;
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== windowWidth * 4) return;
  const record = { motion: new Float32Array(buffer), audio: firstWindow.audio };
  if (validWindow(record)) return record;
}

export async function collectAvatarMotion({
  count,
  firstWindow,
  store,
  predict,
  onResume,
  onCommit,
}) {
  const output = new Float32Array(count * windowWidth);
  const preview = count > 1 && previewWindow(firstWindow);
  let previous, firstAudio;
  let previousId = null;
  let resumedWindows = 0;

  function append(index, { motion, audio }) {
    output.set(motion, index * windowWidth);
    if (!index) firstAudio = audio;
    // The denoiser needs the original last 400 ms of both streams. Never use
    // smoothed keypoints or the initial conditioning after a restart.
    previous = { motion: motion.subarray(-contextFrames * MOTION_WIDTH), audio };
  }

  // Only a contiguous prefix is reusable. Rewriting a failed window creates a
  // new ID so a second interruption cannot splice an old suffix onto it.
  let cache = count > 1 ? store : null;
  while (cache && resumedWindows < count) {
    const saved = await cache.get("motion", resumedWindows);
    if (
      saved?.index !== resumedWindows ||
      saved.count !== count ||
      saved.previousId !== previousId ||
      typeof saved.id !== "string" ||
      !saved.id ||
      !validWindow(saved)
    )
      break;
    if (
      resumedWindows === 0 &&
      preview &&
      (!saved.motion.every((v, i) => v === preview.motion[i]) ||
        !saved.audio.every((v, i) => v === preview.audio[i]))
    )
      break;
    append(resumedWindows, saved);
    previousId = saved.id;
    resumedWindows++;
  }
  if (resumedWindows) onResume?.(resumedWindows);

  for (let index = resumedWindows; index < count; index++) {
    const current = index === 0 && preview ? preview : await predict(index, previous);
    if (!validWindow(current)) throw new Error("Invalid JoyVASA motion window");
    append(index, current);
    if (cache) {
      const id = crypto.randomUUID();
      const saved = await cache.put("motion", index, { index, count, previousId, id, ...current });
      if (saved) onCommit?.(index + 1);
      else cache = null;
      previousId = id;
    }
  }
  return { output, firstAudio, resumedWindows };
}
