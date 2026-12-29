import { FACE_EFFECT_COLORS } from "./faceEffectKinds.js";
import { glint, halo, ramp } from "./faceEffectPaint.js";

const radians = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// As in crownMount, positive yaw puts the positive-X side farther away.
// Smooth both ends of the fade so landmark noise near frontal stays invisible.
function visibility(side, yaw, minimum) {
  const t = clamp((side * Math.sin(yaw) - 0.12) / 0.68, 0, 1);
  return 1 - (1 - minimum) * t * t * (3 - 2 * t);
}

export function rabbitEarMounts(yaw = 0) {
  return [-1, 1].map((side) => ({
    side,
    x: side * 0.48,
    y: -0.5,
    opacity: visibility(side, yaw, 0.52),
  }));
}

export function heartBlushMounts(yaw = 0) {
  return [-1, 1].map((side) => ({
    side,
    x: side * 0.59,
    y: -0.12,
    opacity: visibility(side, yaw, 0.18),
  }));
}

// Work in eye spans. The roots stay attached when the size is keyframed.
// Project the crown behind the forehead and the cheeks behind the nose tip.
function withFaceFrame(ctx, pose, kind, options, draw) {
  const onHead = kind !== "heart-blush";
  const anchor = onHead ? pose?.forehead : pose?.nose;
  if (!anchor) return;
  const { opacity = 1, scale = 1, color, yaw = 0, pitch = 0, rotation = 0, time = 0 } = options;
  const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : FACE_EFFECT_COLORS[kind];
  const turn = clamp(pose.yawRadians + yaw * radians, -1.1, 1.1);
  const tilt = clamp((pose.pitchRadians - 0.24) * 0.65 + pitch * radians, -0.65, 0.65);
  const depth = onHead ? 0.68 : 0.32;
  ctx.save();
  ctx.globalAlpha *= clamp(opacity, 0, 1);
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(pose.angle + rotation * radians);
  ctx.scale(pose.scale, pose.scale);
  ctx.transform(
    Math.cos(turn),
    Math.sin(turn) * Math.sin(tilt),
    0,
    Math.cos(tilt),
    -depth * Math.sin(turn),
    depth * Math.cos(turn) * Math.sin(tilt),
  );
  draw(ctx, tint, turn, scale, time);
  ctx.restore();
}

function ear(ctx, tint) {
  // Rounded ivory rim, inset velvet and a soft tuft over the attachment point.
  ctx.beginPath();
  ctx.moveTo(-0.19, 0);
  ctx.bezierCurveTo(-0.29, -0.43, -0.19, -1.07, 0.015, -1.07);
  ctx.bezierCurveTo(0.21, -1.07, 0.29, -0.42, 0.19, 0);
  ctx.quadraticCurveTo(0, 0.12, -0.19, 0);
  ctx.fillStyle = ramp(ctx, -0.24, -0.62, 0.24, -0.48, [tint, "#fff6f4", "#fffdf8", tint]);
  ctx.fill();
  ctx.lineWidth = 0.018;
  ctx.strokeStyle = "#fff8f7d9";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.105, -0.09);
  ctx.bezierCurveTo(-0.18, -0.54, -0.08, -0.93, 0.018, -0.93);
  ctx.bezierCurveTo(0.135, -0.92, 0.17, -0.4, 0.09, -0.09);
  ctx.quadraticCurveTo(0, 0.01, -0.105, -0.09);
  ctx.fillStyle = ramp(ctx, 0, -0.93, 0, -0.02, ["#bc638c", tint, tint, "#ffecee"]);
  ctx.fill();
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 0.055, -0.015 + 0.017 * Math.cos(i * 2), 0.067, 0.07, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? "#fff7f4ed" : "#ffede9ed";
    ctx.fill();
  }
}

export function drawRabbitEars(context, pose, options = {}) {
  withFaceFrame(context, pose, "rabbit-ears", options, (ctx, color, yaw, scale, time) => {
    const twitch = 0.075 * Math.sin(time * 6) * Math.max(0, Math.cos(time * 2)) ** 6;
    for (const mount of rabbitEarMounts(yaw)) {
      ctx.save();
      ctx.globalAlpha *= mount.opacity;
      ctx.translate(mount.x, mount.y);
      ctx.rotate(mount.side * (0.24 + twitch));
      ctx.scale(mount.side * scale, scale);
      ear(ctx, color);
      ctx.restore();
    }
  });
}

export function drawAngelHalo(context, pose, options = {}) {
  withFaceFrame(context, pose, "angel-halo", options, (ctx, color, yaw, scale, time) => {
    ctx.translate(0, -1.15 + 0.035 * Math.sin(time * 2));
    ctx.scale(scale, scale);
    ctx.save();
    ctx.scale(1, 0.36);
    halo(ctx, 0, 0, 1.1, color + "80");
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.78, 0.15, 0, 0, Math.PI * 2);
    // Layer strokes in face space so the glow scales with export resolution.
    for (const [width, stroke] of [
      [0.2, color + "24"],
      [0.11, color + "55"],
      [0.063, color],
      [0.025, "#fffdf1"],
    ]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    const sparkle = 0.025 * Math.sin(time * 3 + yaw);
    glint(ctx, -0.69, -0.07, 0.105 + sparkle);
    glint(ctx, 0.51, 0.12, 0.09 - sparkle);
    glint(ctx, 0.88, -0.1, 0.05);
  });
}

function drawHeart(ctx, color) {
  ctx.beginPath();
  ctx.moveTo(0, 0.095);
  ctx.bezierCurveTo(-0.24, -0.06, -0.065, -0.17, 0, -0.075);
  ctx.bezierCurveTo(0.065, -0.17, 0.24, -0.06, 0, 0.095);
  ctx.fillStyle = ramp(ctx, 0, -0.12, 0, 0.1, ["#ffcadc", color, color]);
  ctx.fill();
  ctx.lineWidth = 0.008;
  ctx.strokeStyle = "#fff7f9b0";
  ctx.stroke();
}

export function drawHeartBlush(context, pose, options = {}) {
  withFaceFrame(context, pose, "heart-blush", options, (ctx, color, yaw, scale, time) => {
    for (const mount of heartBlushMounts(yaw)) {
      ctx.save();
      ctx.globalAlpha *= mount.opacity;
      ctx.translate(mount.x, mount.y);
      ctx.scale(scale, scale);
      ctx.save();
      ctx.scale(1, 0.64);
      halo(ctx, 0, 0, 0.38, color + "9c");
      ctx.restore();
      ctx.rotate(mount.side * 0.15);
      const pulse = 1 + 0.07 * Math.sin(time * 4);
      ctx.scale(pulse, pulse);
      drawHeart(ctx, color);
      glint(ctx, 0.15 * mount.side, -0.07, 0.045);
      ctx.restore();
    }
  });
}
