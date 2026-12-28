import {
  StreamTarget,
  EncodedPacket,
  EncodedVideoPacketSource,
  Output,
  WebMOutputFormat,
} from "mediabunny";
import { avatarDigest } from "./avatarCheckpoints.js";
import { MOTION_FPS } from "./avatarMotion.js";

// Only the last original endpoint is needed to restart optical flow. Older
// intervals are already compressed. Never decode an old VP8 frame as a face.
export async function readAvatarEndpoint(store, signature, plan, fps, total) {
  const s = await store?.get("state", 0);
  if (
    !s ||
    s.signature !== signature ||
    !Number.isInteger(s.index) ||
    s.index < 0 ||
    s.index >= plan.length ||
    plan[s.index] !== s.frame ||
    typeof s.id !== "string" ||
    !(s.pixels instanceof Float32Array) ||
    s.pixels.length !== 3 * 512 * 512 ||
    !s.pixels.every(Number.isFinite) ||
    (s.gain !== null && !(s.gain >= 0.94 && s.gain <= 1.22)) ||
    (s.mouth &&
      ![s.mouth.x, s.mouth.y, s.mouth.noseY, s.mouth.width, s.mouth.gap].every(Number.isFinite)) ||
    s.stats?.frames !== Math.min(total, Math.floor((s.frame * fps) / MOTION_FPS + 1e-6) + 1) ||
    s.hash !== (await avatarDigest(s.pixels))
  )
    return null;
  return s;
}

// WebM updates its duration and seek table after writing the clusters.
// Keep output in browser-backed Blob parts so long takes never require a
// contiguous, repeatedly doubled JS buffer alongside the WebGPU heap.
function webmTarget() {
  let file = new Blob([], { type: "video/webm" });
  const stream = new WritableStream({
    write({ position, data }) {
      const gap = Math.max(0, position - file.size);
      file = new Blob(
        [file.slice(0, position), new Uint8Array(gap), data, file.slice(position + data.length)],
        { type: "video/webm" },
      );
    },
  });
  return {
    target: new StreamTarget(stream, { chunked: true, chunkSize: 2 * 1024 * 1024 }),
    file: () => file,
  };
}

async function packetDigest(packets) {
  return avatarDigest(await new Blob(packets.map((packet) => packet.data)).arrayBuffer());
}

export function createAvatarPackets({ size, fps, duration, store, signature, resume }) {
  const id = resume?.id ?? crypto.randomUUID();
  const config = {
    codec: "vp8",
    width: size,
    height: size,
    framerate: fps,
    bitrate: Math.max(1_500_000, Math.round(size * size * fps * 0.7)),
    latencyMode: "quality",
  };
  const tail = [];
  let groupIndex = (resume?.index ?? -1) + 1;
  let next = resume?.stats.frames ?? 0;
  let encoder, error;
  let packets = [];
  function close() {
    if (encoder && encoder.state !== "closed") encoder.close();
    encoder = null;
  }

  // Each optical-flow interval has its own independently decodable GOP.
  // A resumed run therefore gets exactly the same codec boundaries as an
  // uninterrupted run. flush() finishes the group before its transaction.
  function add(canvas, index) {
    if (!encoder) {
      encoder = new VideoEncoder({
        output(chunk) {
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          packets.push({ data, type: chunk.type, timestamp: chunk.timestamp });
        },
        error(e) {
          error = e;
        },
      });
      encoder.configure(config);
    }
    if (error) throw error;
    const timestamp = Math.round((index * 1e6) / fps);
    const end = Math.round(Math.min((index + 1) / fps, duration) * 1e6);
    const frame = new VideoFrame(canvas, { timestamp, duration: Math.max(1, end - timestamp) });
    try {
      encoder.encode(frame, { keyFrame: index === next });
    } finally {
      frame.close();
    }
  }

  async function commit(state, count) {
    if (encoder) {
      try {
        await encoder.flush();
      } finally {
        close();
      }
    }
    if (error) throw error;
    if (next + packets.length !== count) throw new Error("Missing VP8 avatar frames");
    const group = { id, start: next, packets };
    let saved = false;
    if (state && store?.available) {
      group.hash = await packetDigest(packets);
      saved = await store.commit(
        { ...state, signature, id, index: groupIndex, hash: await avatarDigest(state.pixels) },
        group,
      );
    }
    // If quota runs out we can still finish from the committed prefix
    // and an in-memory encoded suffix. Stop requesting worker rotation.
    if (!saved) tail.push(group);
    groupIndex++;
    next = count;
    packets = [];
    return saved;
  }

  async function finish(count) {
    if (count !== next) await commit(null, count);
    const { target, file } = webmTarget();
    const out = new Output({ format: new WebMOutputFormat(), target });
    const track = new EncodedVideoPacketSource("vp8");
    out.addVideoTrack(track, { frameRate: fps });
    const meta = { decoderConfig: { codec: "vp8", codedWidth: size, codedHeight: size } };
    let frame = 0;
    const saved = groupIndex - tail.length;
    await out.start();
    try {
      for (let i = 0; i < groupIndex; i++) {
        const group = i < saved ? await store.get("packets", i) : tail[i - saved];
        if (
          group?.id !== id ||
          group.start !== frame ||
          !Array.isArray(group.packets) ||
          group.packets.some(
            (packet) => !(packet?.data instanceof Uint8Array) || packet.data.length < 3,
          ) ||
          (i < saved && group.hash !== (await packetDigest(group.packets))) ||
          (group.packets.length && group.packets[0].type !== "key")
        )
          throw new Error("Invalid avatar checkpoint");
        for (const { data, type, timestamp } of group.packets) {
          if (
            timestamp !== Math.round((frame * 1e6) / fps) ||
            type !== (data[0] & 1 ? "delta" : "key")
          )
            throw new Error("Invalid avatar checkpoint");
          const time = frame / fps;
          await track.add(
            new EncodedPacket(data, type, time, Math.min(1 / fps, duration - time)),
            frame === 0 ? meta : undefined,
          );
          frame++;
        }
        if (i >= saved) tail[i - saved] = null;
      }
      if (frame !== count) throw new Error("Invalid avatar checkpoint");
      await out.finalize();
      if (!file().size) throw new Error("Empty avatar video");
      return file();
    } finally {
      if (out.state !== "finalized") await out.cancel().catch(() => {});
    }
  }
  return { add, commit, finish, close };
}
