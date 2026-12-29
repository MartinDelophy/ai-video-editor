import { FACE_EFFECT_COLORS } from "./faceEffectKinds.js";
import { dot, glint, halo, ramp, stroke } from "./faceEffectPaint.js";

const radians = Math.PI / 180;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

// Coordinates use hundredths of an outer-eye span. The nose projects
// forward from the eye plane while the sides sweep back to the temples.
export function visorProjection(pose, { yaw = 0, pitch = 0, scale = 1 } = {}) {
  const ry = clamp(pose.yawRadians + yaw * radians, -1.14, 1.14);
  const rx = clamp((pose.pitchRadians - 0.24) * 0.65 + pitch * radians, -0.61, 0.61);
  const turn = Math.sin(ry);
  const noseX =
    ((pose.nose.x - pose.x) * Math.cos(pose.angle) +
      (pose.nose.y - pose.y) * Math.sin(pose.angle)) /
    pose.scale;
  const bridge = clamp(noseX * 55 + 26 * (turn - Math.sin(pose.yawRadians)), -28, 28);
  const span = 74 * (0.85 + 0.15 * Math.cos(ry)) * scale;
  // Bound curvature so x remains monotonic even at the smallest size.
  const bend = clamp(bridge + 23 * turn * scale, -span * 0.45, span * 0.45);
  const point = (u, v) => [
    bridge + span * u - bend * u * u,
    scale * (v * Math.cos(rx) + (35 * u * u - 16) * Math.sin(rx)),
  ];
  return { point, turn };
}

function shield(p) {
  const path = new Path2D();
  path.moveTo(...p(-1, -17));
  path.quadraticCurveTo(...p(-1, -21), ...p(-0.94, -21));
  path.bezierCurveTo(...p(-0.45, -20), ...p(-0.24, -16), ...p(0, -16));
  path.bezierCurveTo(...p(0.24, -16), ...p(0.45, -20), ...p(0.94, -21));
  path.quadraticCurveTo(...p(1, -21), ...p(1, -17));
  path.lineTo(...p(0.94, 2));
  path.quadraticCurveTo(...p(0.92, 6), ...p(0.86, 9));
  path.lineTo(...p(0.64, 19));
  path.quadraticCurveTo(...p(0.54, 23), ...p(0.43, 22));
  path.lineTo(...p(0.25, 20));
  path.quadraticCurveTo(...p(0.2, 19), ...p(0.17, 15));
  path.lineTo(...p(0.08, 4));
  path.quadraticCurveTo(...p(0, -3), ...p(-0.08, 4));
  path.lineTo(...p(-0.17, 15));
  path.quadraticCurveTo(...p(-0.2, 19), ...p(-0.25, 20));
  path.lineTo(...p(-0.43, 22));
  path.quadraticCurveTo(...p(-0.54, 23), ...p(-0.64, 19));
  path.lineTo(...p(-0.86, 9));
  path.quadraticCurveTo(...p(-0.92, 6), ...p(-0.94, 2));
  path.closePath();
  return path;
}

function arm(ctx, p, side, turn, scale, tint) {
  const [x, y] = p(side * 0.95, -10);
  const width = scale * clamp(12 - side * turn * 52, 0, 32);
  if (width < 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, scale);
  const path = new Path2D();
  path.moveTo(0, -6);
  path.lineTo(width, -5);
  path.lineTo(width, 1);
  path.lineTo(0, 6);
  path.closePath();
  ctx.fillStyle = ramp(ctx, 0, -6, 0, 5, ["#c9e5f4", "#3d5360", "#081226", "#1c3249", "#050819"]);
  ctx.fill(path);
  stroke(ctx, path, "#0b0f1b", 1);
  const strip = new Path2D();
  strip.moveTo(0, -2);
  strip.lineTo(width * 0.89, -2);
  stroke(ctx, strip, tint, 1.8);
  ctx.restore();
}

// A moving softbox and two narrow reflected rails, clipped by the single
// curved lens. The angle of the face changes their apparent position.
function reflections(ctx, p, tint, phase, turn, scale) {
  const [cx, cy] = p(0, 0);
  const x = cx + (Math.sin(phase - 0.84) * 73 + turn * 20) * scale;
  ctx.save();
  ctx.translate(x, cy);
  ctx.transform(scale, 0, -0.34 * scale, scale, 0, 0);
  const beam = ctx.createLinearGradient(-21, 0, 18, 0);
  for (const [t, c] of [
    [0, "#ffffff00"],
    [0.24, tint + "39"],
    [0.38, "#efffffab"],
    [0.41, "#ffffff10"],
    [0.46, "#ffffffcc"],
    [0.7, tint + "45"],
    [1, tint + "00"],
  ])
    beam.addColorStop(t, c);
  ctx.fillStyle = beam;
  ctx.fillRect(-21, -64, 39, 128);
  ctx.restore();
  for (const side of [-1, 1]) {
    const shine = new Path2D();
    shine.moveTo(...p(0, -14));
    shine.bezierCurveTo(...p(0.28 * side, -11), ...p(0.74 * side, -5), ...p(side, -18));
    stroke(ctx, shine, "#b2eaff40", 2.6 * scale);
    stroke(ctx, shine, "#ffffffaf", 0.48 * scale);
    const lower = new Path2D();
    lower.moveTo(...p(0.11 * side, 14));
    lower.quadraticCurveTo(...p(0.49 * side, 24), ...p(0.98 * side, 2));
    stroke(ctx, lower, tint + "aa", 1.3 * scale);
  }
}

export function drawCyberVisor(
  ctx,
  pose,
  {
    time = 0,
    scale = 1,
    color,
    rotation = 0,
    opacity = 1,
    yaw = 0,
    pitch = 0,
    darkLens = false,
  } = {},
) {
  const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : FACE_EFFECT_COLORS["cyber-visor"];
  const { point: p, turn } = visorProjection(pose, { yaw, pitch, scale });
  const unit = pose.scale / 100;
  const phase = (time * Math.PI) / 1.6;
  const glass = shield(p);
  const [x0] = p(-1, 0),
    [x1] = p(1, 0);
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle + rotation * radians);
  ctx.scale(unit, unit);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const side of [-1, 1]) {
    const [x, y] = p(side * 0.5, 13);
    halo(ctx, x, y, 26 * scale, tint + "35");
    arm(ctx, p, side, turn, scale, tint);
  }
  ctx.save();
  ctx.translate(0, 3 * scale);
  ctx.fillStyle = "#0708192e";
  ctx.fill(glass);
  stroke(ctx, glass, "#11082622", 5 * scale);
  ctx.restore();
  ctx.save();
  ctx.clip(glass);
  if (darkLens) {
    ctx.fillStyle = "#030615ed";
    ctx.fill(glass);
  }
  ctx.fillStyle = ramp(ctx, 0, -21 * scale, 0, 23 * scale, [
    "#020319f7",
    "#1b104ed3",
    "#08223d58",
    "#0a33808a",
    tint + "ce",
  ]);
  ctx.fill(glass);
  ctx.fillStyle = ramp(ctx, x0, 0, x1, 8 * scale, [
    tint + "99",
    "#5321c766",
    "#ff257747",
    "#23184e62",
    "#03114737",
    "#235cff70",
    tint + "b4",
  ]);
  ctx.fill(glass);
  reflections(ctx, p, tint, phase, turn, scale);
  for (const side of [-1, 1]) {
    // Graduated tick marks sit just inside the bevel.
    for (let i = 0; i < 11; i++) {
      const u = side * (0.2 + i * 0.047);
      const mark = new Path2D();
      mark.moveTo(...p(u, -16));
      mark.lineTo(...p(u, -16 + (i % 5 === 0 ? 3 : 1.4)));
      stroke(ctx, mark, "#dfffff99", 0.52 * scale);
    }
  }
  ctx.restore();
  const alloy = ramp(ctx, x0, -6, x1, 7, [
    "#8797c5",
    "#131c3e",
    "#b4d2ff",
    "#28304a",
    "#fff",
    "#241e42",
    "#9b92bf",
  ]);
  stroke(ctx, glass, "#02081a", 3 * scale);
  stroke(ctx, glass, alloy, 1.9 * scale);
  stroke(ctx, glass, tint, 0.92 * scale);
  const top = new Path2D();
  top.moveTo(...p(-0.96, -21));
  top.bezierCurveTo(...p(-0.44, -20), ...p(-0.18, -16), ...p(0, -16));
  top.bezierCurveTo(...p(0.18, -16), ...p(0.44, -20), ...p(0.96, -21));
  stroke(ctx, top, "#090c1b", 4.6 * scale);
  stroke(ctx, top, alloy, 2.7 * scale);
  stroke(ctx, top, tint, 1.24 * scale);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(...p(side * 0.95, -10));
    ctx.scale(side * scale * (1 - side * turn * 0.5), scale);
    const joint = new Path2D("M-7 -6 H4 L0 5 H-12 Z");
    ctx.fillStyle = "#101527";
    ctx.fill(joint);
    stroke(ctx, joint, "#a2cbff", 0.8);
    stroke(ctx, new Path2D("M-8 2 L-5 -3 M-4 2 L-1 -3"), tint, 1.5);
    dot(ctx, 0, 0, 1, "#fff");
    ctx.restore();
  }
  const [x, y] = p(0.89 * Math.sin(phase), -16 - 5 * Math.sin(phase) ** 2);
  halo(ctx, x, y, 16 * scale, tint + "a8");
  glint(ctx, x, y, scale * (5 + 3 * Math.sin(phase * 2) ** 2));
  ctx.restore();
}
