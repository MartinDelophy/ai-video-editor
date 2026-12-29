import { normalizeRegion } from "./motionTracks.js";

const median = (values) => {
  values.sort((a, b) => a - b);
  const i = values.length >>> 1;
  return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
};

// Refresh a regular interior grid on each step. PyrLK rejects low-texture
// points; the worker also checks that each point flows back to its origin.
export function regionPoints(region, width, height) {
  const points = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      points.push(
        (region.x + region.width * (0.11 + col * 0.13)) * width,
        (region.y + region.height * (0.11 + row * 0.13)) * height,
      );
    }
  }
  return new Float32Array(points);
}

export function estimateRegion(region, width, height, points, result) {
  const next = new Float32Array(result.points),
    valid = new Uint8Array(result.valid);
  const moves = [];
  for (let i = 0; i < valid.length; i++) {
    if (!valid[i]) continue;
    const x = points[2 * i],
      y = points[2 * i + 1];
    moves.push({ x, y, dx: next[2 * i] - x, dy: next[2 * i + 1] - y });
  }
  if (moves.length < 12 || result.meanError > 38) return null;
  const dx = median(moves.map((p) => p.dx)),
    dy = median(moves.map((p) => p.dy));
  const w = region.width * width,
    h = region.height * height;
  const tolerance = Math.max(2.5, Math.min(w, h) * 0.085);
  const inliers = moves.filter((p) => Math.hypot(p.dx - dx, p.dy - dy) < tolerance);
  if (inliers.length < Math.max(11, moves.length * 0.53)) return null;
  // Median pairwise distance change is insensitive to rotation and outliers.
  const scaleRatios = [];
  for (let i = 0; i < inliers.length; i++) {
    const a = inliers[i];
    for (let j = 0; j < i; j++) {
      const b = inliers[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > Math.max(4, Math.min(w, h) * 0.35))
        scaleRatios.push(Math.hypot(a.x - b.x + a.dx - b.dx, a.y - b.y + a.dy - b.dy) / d);
    }
  }
  if (!scaleRatios.length) return null;
  const scale = median(scaleRatios);
  if (scale < 0.85 || scale > 1.17) return null;
  const ratio = Math.abs(scale - 1) < 0.002 ? 1 : scale;
  const cx = (region.x + region.width / 2) * width,
    cy = (region.y + region.height / 2) * height;
  const mx = median(inliers.map((p) => p.dx - (p.x - cx) * (ratio - 1)));
  const my = median(inliers.map((p) => p.dy - (p.y - cy) * (ratio - 1)));
  const box = normalizeRegion({
    x: (cx + mx - (w * ratio) / 2) / width,
    y: (cy + my - (h * ratio) / 2) / height,
    width: (w * ratio) / width,
    height: (h * ratio) / height,
  });
  if (!box || box.width * box.height < region.width * region.height * 0.66) return null;
  const confidence = (inliers.length / valid.length) * (1 - Math.min(0.7, result.meanError / 65));
  return confidence >= 0.2 ? { ...box, confidence } : null;
}

// Average 3x3 probes in each tile. Comparing to the hand-set reference as well
// as the previous sample catches cuts and slow drift onto a static background.
export function regionSignature(pixels, width, height, region) {
  const values = new Float32Array(8 * 8 * 3);
  for (let y = 0; y < 24; y++) {
    const row = Math.min(
      height - 1,
      Math.floor((region.y + ((y + 0.5) / 24) * region.height) * height),
    );
    for (let x = 0; x < 24; x++) {
      const col = Math.min(
        width - 1,
        Math.floor((region.x + ((x + 0.5) / 24) * region.width) * width),
      );
      const index = (row * width + col) * 4;
      const tile = (Math.floor(y / 3) * 8 + Math.floor(x / 3)) * 3;
      for (let channel = 0; channel < 3; channel++)
        values[tile + channel] += pixels[index + channel] / 2295;
    }
  }
  return values;
}

export function signatureDelta(a, b) {
  let delta = 0;
  for (let i = 0; i < a.length; i++) delta += Math.abs(a[i] - b[i]);
  return delta / a.length;
}
