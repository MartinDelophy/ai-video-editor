const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function ramp(t, a, b) {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}

// Compare sparse green-channel samples in the current frame to the two
// original anchors. Pixel offsets are relative to the current frame.
function measure(current, left, right, t, indices, size) {
  let sum = 0,
    sum2 = 0;
  for (const p of indices) {
    const v = current[p];
    sum += v;
    sum2 += v * v;
  }
  const n = indices.length;
  const contrast = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2));
  if (!(contrast > 0.024)) return [0, 0];
  function match(reference) {
    function cost(x, y) {
      const offset = y * size + x;
      let error = 0;
      for (let i = 0; i < n; i++) {
        const p = indices[i];
        error += Math.abs(current[p] - reference[p + offset]);
      }
      return error / n;
    }
    let x = 0,
      y = 0,
      best = cost(0, 0);
    for (let step = size >= 512 ? 8 : 4; step; step >>= 1) {
      const a = x,
        b = y;
      for (let j = b - step; j <= b + step; j += step) {
        for (let i = a - step; i <= a + step; i += step) {
          if (i === a && j === b) continue;
          const c = cost(i, j);
          if (c < best) {
            best = c;
            x = i;
            y = j;
          }
        }
      }
    }
    if (
      !(best < Math.min(0.07, 0.48 * contrast)) ||
      Math.max(Math.abs(x), Math.abs(y)) > 0.027 * size
    )
      return null;
    function subpixel(a, b) {
      if (a < best || b < best || a + b - 2 * best < 0.0004) return 0;
      return (a - b) / (2 * (a + b - 2 * best));
    }
    return [
      x + subpixel(cost(x - 1, y), cost(x + 1, y)),
      y + subpixel(cost(x, y - 1), cost(x, y + 1)),
    ];
  }
  const a = match(left),
    b = match(right);
  if (!a || !b) return [0, 0];
  // Correct only the deviation from uniform travel, up to four HD pixels.
  // Reject implausible matches instead of shifting a feature onto a neighbor.
  const max = size / 128;
  const residual = a.map((v, i) => v + (b[i] - v) * t);
  if (!(Math.hypot(...residual) < max * 2)) return [0, 0];
  return residual.map((v) => 0.85 * clamp(v, -max, max));
}

// Catmull-Rom preserves sharp brows better than repeated linear resampling.
function cubic(a, b, c, d, u) {
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
function row(data, p, u) {
  return cubic(data[p - 1], data[p], data[p + 1], data[p + 2], u);
}

// Limit the residual left by optical flow at a fast vowel transition.
// Track both lip borders. Move their surrounding texture with them, fade
// before the nose and cheeks, and never pry apart a closed mouth.
export function lipFlowCorrection(point, target) {
  if (!point || !Number.isFinite(target)) return 0;
  const { width, gap } = point;
  if (!(gap > 0.05 && gap < 0.6 && width > 0.065 && width < 0.34)) return 0;
  const delta = clamp(target, 0, 0.4) - gap;
  const weight = ramp(Math.abs(delta), 0.018, 0.07) * ramp(gap, 0.05, 0.12);
  return clamp(clamp(delta * 0.8, -0.34 * gap, 0.25 * gap) * width, -0.018, 0.018) * weight;
}

function alignLips(pixels, scratch, size, point, delta) {
  const plane = size * size;
  const centerX = point.x * size,
    centerY = point.y * size;
  const width = point.width * size;
  const radius = (point.gap * width) / 2;
  const x0 = Math.max(0, Math.floor(centerX - 0.68 * width));
  const x1 = Math.min(size, Math.ceil(centerX + 0.68 * width));
  const y0 = Math.max(2, Math.floor(centerY - radius - 0.27 * width));
  const y1 = Math.min(size - 2, Math.ceil(centerY + radius + 0.44 * width));
  const top = 0.35 * delta * size,
    bottom = 0.65 * delta * size;
  for (let c = 0; c < 3; c++) {
    const src = pixels.subarray(c * plane, (c + 1) * plane);
    scratch.set(src.subarray(y0 * size, y1 * size), y0 * size);
    for (let y = y0; y < y1; y++) {
      const dy = y - centerY;
      const shift =
        dy < 0
          ? -top * ramp(-dy, 0, radius + top) * (1 - ramp(-dy, radius + top, radius + 0.27 * width))
          : bottom *
            ramp(dy, 0, radius + bottom) *
            (1 - ramp(dy, radius + bottom, radius + 0.44 * width));
      for (let x = x0; x < x1; x++) {
        const distance = shift * (1 - ramp(Math.abs(x - centerX) / width, 0.19, 0.68));
        if (Math.abs(distance) < 0.025) continue;
        const sy = y - distance,
          j = Math.floor(sy);
        if (j - 1 < y0 || j + 2 >= y1) continue;
        const i = j * size + x;
        src[y * size + x] = clamp(
          cubic(scratch[i - size], scratch[i], scratch[i + size], scratch[i + 2 * size], sy - j),
          0,
          1,
        );
      }
    }
  }
}

// RIFE can hold the brow, bridge or chin still and jump to the next
// neural frame. Match those regions independently, then feather each
// correction to zero before the lips and outside the face. The incoming
// frame is the only mutable input. Never resample an earlier correction.
export function createFaceStabilizer(size, crop) {
  const [ex, ey] = crop?.eyes ?? [];
  const [mx, my] = crop?.mouth ?? [ex, ey + 0.204];
  if (
    ![256, 512].includes(size) ||
    ![ex, ey, mx, my].every(Number.isFinite) ||
    ex < 0.24 ||
    ex > 0.76 ||
    ey < 0.21 ||
    ey > 0.64 ||
    Math.abs(mx - ex) > 0.12 ||
    my - ey < 0.14 ||
    my - ey > 0.3 ||
    my > 0.91
  )
    return () => {};
  const plane = size * size;
  const nx = ex + 0.7 * (mx - ex);
  const bottom = my - 0.04;
  const scale = (my - ey) / 0.204;
  const sample = (x, w, y0, y1) => {
    const points = [];
    for (let j = Math.round(y0 * size); j < y1 * size; j += size / 128)
      for (let i = Math.round((x - w) * size); i < (x + w) * size; i += size / 128)
        points.push(plane + j * size + i);
    return new Uint32Array(points);
  };
  const brow = sample(ex, 0.184, ey - 0.1, ey + 0.018);
  const nose = sample(nx, 0.076, ey + 0.07 * scale, bottom);
  const jawTop = my + 0.115;
  const jawBase = Math.min(0.97, my + 0.3);
  const jaw =
    mx >= 0.16 && mx <= 0.84 && jawBase - jawTop >= 0.11
      ? sample(mx, 0.12, jawTop + 0.035, jawBase - 0.035)
      : null;
  const xJaw = Float32Array.from(
    { length: size },
    (_, i) => 1 - ramp(Math.abs(i / size - mx), 0.1, 0.2),
  );
  const xBrow = Float32Array.from(
    { length: size },
    (_, i) => 1 - ramp(Math.abs(i / size - ex), 0.16, 0.245),
  );
  const xNose = Float32Array.from(
    { length: size },
    (_, i) => 1 - ramp(Math.abs(i / size - nx), 0.063, 0.147),
  );
  // Reuse a single channel across all three planes and every frame.
  const scratch = new Float32Array(plane);
  return (pixels, left, right, linear, mouth, target) => {
    if (
      !(linear > 0 && linear < 1) ||
      ![pixels, left, right].every((a) => a?.length === plane * 3) ||
      pixels.buffer === left.buffer ||
      pixels.buffer === right.buffer
    )
      return;
    const delta = lipFlowCorrection(mouth, target);
    if (delta && Math.hypot(mouth.x - mx, mouth.y - my) < 0.12)
      alignLips(pixels, scratch, size, mouth, delta);
    const [bx, by] = measure(pixels, left, right, linear, brow, size);
    const [nxShift, nyShift] = measure(pixels, left, right, linear, nose, size);
    const [jx, jy] = jaw ? measure(pixels, left, right, linear, jaw, size) : [0, 0];
    if (Math.max(Math.hypot(bx, by), Math.hypot(nxShift, nyShift), Math.hypot(jx, jy)) < 0.06)
      return;
    for (let channel = 0; channel < 3; channel++) {
      const base = channel * plane;
      scratch.set(pixels.subarray(base, base + plane));
      for (let y = Math.ceil((ey - 0.18) * size); y < jawBase * size; y++) {
        if (y >= bottom * size && y <= jawTop * size) continue;
        const jawWeight =
          ramp(y / size, jawTop, jawTop + 0.07) * (1 - ramp(y / size, jawBase - 0.08, jawBase));
        const cross = ramp(y / size, ey + 0.02 * scale, ey + 0.106 * scale);
        const topWeight = (1 - cross) * ramp(y / size, ey - 0.18, ey - 0.08);
        const noseWeight = cross * (1 - ramp(y / size, ey + 0.108 * scale, bottom));
        for (let x = 8; x < size - 8; x++) {
          const a = xBrow[x] * topWeight,
            b = xNose[x] * noseWeight;
          const c = xJaw[x] * jawWeight;
          const dx = bx * a + nxShift * b + jx * c,
            dy = by * a + nyShift * b + jy * c;
          if (Math.abs(dx) + Math.abs(dy) < 0.035) continue;
          const sx = x - dx,
            sy = y - dy;
          const i = Math.floor(sx),
            j = Math.floor(sy),
            p = j * size + i,
            u = sx - i;
          const value = cubic(
            row(scratch, p - size, u),
            row(scratch, p, u),
            row(scratch, p + size, u),
            row(scratch, p + 2 * size, u),
            sy - j,
          );
          if (Number.isFinite(value)) pixels[base + y * size + x] = clamp(value, 0, 1);
        }
      }
    }
  };
}

// Compare global luminance with both true endpoints. Let the eyes and lips
// change locally; a sudden exposure excursion across the crop is a bad frame.
export function stableAvatarExposure(values, left, right) {
  const plane = values.length / 3;
  const size = Math.sqrt(plane);
  const mean = (pixels) => {
    let sum = 0;
    for (let y = size / 64; y < size; y += size / 32) {
      for (let x = size / 64; x < size; x += size / 32) {
        const i = y * size + x;
        sum += pixels[i] * 0.2126 + pixels[i + plane] * 0.7152 + pixels[i + 2 * plane] * 0.0722;
      }
    }
    return sum / 1024;
  };
  const a = mean(left),
    b = mean(right),
    v = mean(values);
  return v >= Math.min(a, b) - 0.035 && v <= Math.max(a, b) + 0.035;
}
