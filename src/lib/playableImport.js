// A muxer can write MP4 successfully even when this browser can only decode
// the audio stream. Check an actual frame before accepting a stream copy.
export function hasPlayableFrame(blob) {
  const url = URL.createObjectURL(blob);
  return new Promise(resolve => {
    const video = document.createElement("video");
    const timer = setTimeout(() => finish(false), 12000);
    function finish(ok) {
      clearTimeout(timer);
      video.onloadeddata = video.onerror = null;
      video.removeAttribute("src");
      video.load();
      resolve(ok);
    }
    video.muted = true;
    video.preload = "auto";
    video.onloadeddata = () => finish(video.videoWidth > 0 && video.videoHeight > 0);
    video.onerror = () => finish(false);
    video.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

export async function makePlayableVideo(ffmpeg, inputs, output, check = hasPlayableFrame) {
  const attempt = async video => {
    const code = await ffmpeg.exec([
      ...inputs, ...video, "-c:a", "aac", "-b:a", "192k", "-movflags", "faststart", output,
    ]);
    // @ffmpeg/ffmpeg reports many failures as an exit status, not a rejection.
    if (code !== 0) throw new Error("Video conversion failed");
    const data = await ffmpeg.readFile(output);
    if (!data.byteLength) throw new Error("Empty video conversion");
    const blob = new Blob([data], { type: "video/mp4" });
    if (!await check(blob)) throw new Error("Video has no playable frame");
    return blob;
  };
  try {
    return await attempt(["-c:v", "copy"]);
  } catch {
    await ffmpeg.deleteFile(output).catch(() => {});
    return attempt([
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
      "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2",
    ]);
  }
}

// Older Anna snapshots may have cached a valid waveform while still storing
// the undecodable AC3/MKA. Repair only matching audio, once per Blob. Retain
// timing, labels, clip IDs, and the original snapshot on any optional failure.
function legacyAudio(blob, name) {
  if (!(blob instanceof Blob) || /^audio\/(?:x-)?wav(?:e)?$/i.test(blob.type)) return false;
  return /\.(?:mka|ac3)$/i.test(blob.name || name || "") ||
    /^audio\/(?:x-)?(?:ac3|eac3|matroska)$/i.test(blob.type);
}

export async function repairSessionAudio(session, decode, isCurrent) {
  const inputs = new Set();
  const add = (blob, name) => { if (legacyAudio(blob, name)) inputs.add(blob); };
  for (const item of session.audioSegments || []) add(item.blob, item.name);
  for (const item of session.userAssets || []) if (item.type === "audio") add(item.blob, item.name);
  add(session.audio);
  add(session.music, session.project?.musicName);
  add(session.sourceAudio, session.project?.sourceAudioName);
  if (!inputs.size) return session;
  const converted = new Map();
  for (const blob of inputs) {
    if (!isCurrent()) return session;
    try {
      const { normalizedBlob } = await decode(blob);
      if (normalizedBlob?.size) converted.set(blob, normalizedBlob);
    } catch { /* A broken library item must not prevent opening the rest. */ }
  }
  if (!converted.size || !isCurrent()) return session;
  const replace = blob => converted.get(blob) || blob;
  const patch = items => items?.map(item => converted.has(item.blob)
    ? { ...item, blob: replace(item.blob), ...(item.mediaUnavailable ? { mediaUnavailable: false } : {}) } : item);
  return {
    ...session, audio: replace(session.audio), music: replace(session.music),
    sourceAudio: replace(session.sourceAudio), audioSegments: patch(session.audioSegments),
    userAssets: patch(session.userAssets),
  };
}
