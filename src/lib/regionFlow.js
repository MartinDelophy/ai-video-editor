import { normalizeRegion } from "./motionTracks.js";

const median = (values) => {
  values.sort((a, b) => a - b);
  const i = values.length >>> 1;
  return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
};

// Track the target's own axes in pixel space. Only store its enclosing
// rectangle, so an angled label remains covered without inflating the next
// search window on every frame.
function axes(region, width, height) {
  const angle = region.angle || 0;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const w = region.width * width,
    h = region.height * height;
  return {
    cx: region.x * width + w / 2,
    cy: region.y * height + h / 2,
    xx: w * cos,
    xy: w * sin,
    yx: -h * sin,
    yy: h * cos,
  };
}

export function regionBounds(region, width, height) {
  const a = axes(region, width, height);
  const w = Math.abs(a.xx) + Math.abs(a.yx);
  const h = Math.abs(a.xy) + Math.abs(a.yy);
  return normalizeRegion({
    x: (a.cx - w / 2) / width,
    y: (a.cy - h / 2) / height,
    width: w / width,
    height: h / height,
  });
}

// Refresh a regular interior grid on each step. PyrLK rejects low-texture
// points; the worker also checks that each point flows back to its origin.
export function regionPoints(region, width, height) {
  const a = axes(region, width, height);
  const points = [];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const u = (col - 3) * 0.13,
        v = (row - 3) * 0.13;
      points.push(a.cx + u * a.xx + v * a.yx, a.cy + u * a.xy + v * a.yy);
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
  const w = region.width * width,
    h = region.height * height;
  const { cx, cy } = axes(region, width, height);
  // A pair cancels translation. Its dot and cross products give the two
  // components of a uniform scale and rotation. Fit before rejecting
  // outliers so points moving in opposite directions during a turn agree.
  const real = [],
    imaginary = [];
  const minDistance2 = Math.max(4, Math.min(w, h) * 0.35) ** 2;
  for (let i = 0; i < moves.length; i++) {
    const a = moves[i];
    for (let j = 0; j < i; j++) {
      const b = moves[j];
      const x = a.x - b.x,
        y = a.y - b.y,
        d2 = x * x + y * y;
      if (d2 < minDistance2) continue;
      const dx = a.dx - b.dx,
        dy = a.dy - b.dy;
      real.push(1 + (dx * x + dy * y) / d2);
      imaginary.push((dy * x - dx * y) / d2);
    }
  }
  if (!real.length) return null;
  const a = median(real),
    b = median(imaginary);
  const scale = Math.hypot(a, b),
    turn = Math.atan2(b, a);
  if (scale < 0.85 || scale > 1.17 || Math.abs(turn) > 0.6) return null;
  const ratio = Math.abs(scale - 1) < 0.002 ? 1 : scale;
  for (const p of moves) {
    p.dx -= (a - 1) * (p.x - cx) - b * (p.y - cy);
    p.dy -= b * (p.x - cx) + (a - 1) * (p.y - cy);
  }
  const mx = median(moves.map((p) => p.dx)),
    my = median(moves.map((p) => p.dy));
  const tolerance = Math.max(2.5, Math.min(w, h) * 0.085);
  const inliers = moves.filter((p) => Math.hypot(p.dx - mx, p.dy - my) < tolerance);
  if (inliers.length < Math.max(11, moves.length * 0.53)) return null;
  const box = {
    x: (cx + mx - (w * ratio) / 2) / width,
    y: (cy + my - (h * ratio) / 2) / height,
    width: (w * ratio) / width,
    height: (h * ratio) / height,
    angle: (region.angle || 0) + (Math.abs(turn) < 0.001 ? 0 : turn),
  };
  const visible = regionBounds(box, width, height);
  if (!visible || visible.width * visible.height < region.width * region.height * 0.66) return null;
  const confidence = (inliers.length / valid.length) * (1 - Math.min(0.7, result.meanError / 65));
  return confidence >= 0.2 ? { ...box, confidence } : null;
}

// Average 3x3 probes in each tile. Comparing to the hand-set reference as well
// as the previous sample catches cuts and slow drift onto a static background.
export function regionSignature(pixels, width, height, region) {
  const values = new Float32Array(8 * 8 * 3);
  const a = axes(region, width, height);
  for (let y = 0; y < 24; y++) {
    const v = (y - 11.5) / 24;
    for (let x = 0; x < 24; x++) {
      const u = (x - 11.5) / 24;
      const row = Math.min(height - 1, Math.max(0, Math.floor(a.cy + u * a.xy + v * a.yy)));
      const col = Math.min(width - 1, Math.max(0, Math.floor(a.cx + u * a.xx + v * a.yx)));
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
