import { REFERENCE_FRAME_EFFECTS } from "./referenceTemplateEffects.js";
import { drawPreviewFrame } from "./media.js";
import {
  isFaceEffect,
  drawAttachmentSprite,
  drawFaceAttachment,
  resolveFaceAttachmentPose,
} from "./faceAttachments.js";
import { getFaceAttachmentAsset } from "./faceAttachmentAssets.js";
import { getVisualFitRect } from "./visualGeometry.js";

// Art-directed mounts on the immutable 640×480 built-in portrait sources.
// These match the paired cover photographs; they are never copied into clips
// or used in place of face analysis on the user's media.
const PORTRAIT_MOUNTS = {
  "cat-ears": [
    { root: { x: 266, y: 96 }, across: { x: 46, y: 7 }, up: { x: 4, y: -68 }, mirror: -1 },
    { root: { x: 393, y: 118 }, across: { x: 70, y: 7 }, up: { x: 3, y: -80 }, mirror: 1 },
  ],
  "devil-horns": [
    { root: { x: 232, y: 126 }, across: { x: 44, y: 2 }, up: { x: -9, y: -98 }, mirror: -1 },
    { root: { x: 370, y: 109 }, across: { x: 52, y: 3 }, up: { x: -9, y: -100 }, mirror: 1 },
  ],
};
// Calibrated once with the face model on the generated 640 × 480 library photo.
const CAT_FACE_COVER = {
  score: 1,
  five: [
    { x: 0.40866077, z: 0.01786962, y: 0.44908404 },
    { x: 0.58145756, z: 0.0017358, y: 0.43169558 },
    { x: 0.49723426, z: -0.06421307, y: 0.56164372 },
    { x: 0.45353124, z: 0.02418709, y: 0.61123765 },
    { x: 0.56653655, z: 0.01465608, y: 0.59768295 },
  ],
  forehead: { x: 0.48055065, z: -0.04197972, y: 0.30461717 },
};
const BUTTERFLY_COVER = {
  score: 1,
  five: [
    { x: 0.39431539, y: 0.40535706, z: 0.01609638 },
    { x: 0.60470212, y: 0.37346211, z: -0.00351720 },
    { x: 0.50486267, y: 0.54379851, z: -0.07778259 },
    { x: 0.44834942, y: 0.60143769, z: 0.03666810 },
    { x: 0.59044611, y: 0.58070225, z: 0.02436207 },
  ],
  forehead: { x: 0.47809318, y: 0.22330874, z: -0.06660084 },
};
const CROWN_COVER = {
  score: 1,
  five: [
    { x: 0.43685976, y: 0.47021133, z: 0.00089353 },
    { x: 0.58363140, y: 0.45628661, z: 0.00504346 },
    { x: 0.51952583, y: 0.56895250, z: -0.05241990 },
    { x: 0.47368738, y: 0.60680795, z: 0.01907560 },
    { x: 0.56293017, y: 0.60027957, z: 0.02143195 },
  ],
  forehead: { x: 0.50498891, y: 0.35125911, z: -0.05049074 },
};
const VISOR_COVER = {
  score: 1,
  five: [
    { x: 0.42704672, y: 0.33790791, z: 0.00727288 },
    { x: 0.63526672, y: 0.36384076, z: 0.06479598 },
    { x: 0.56132627, y: 0.44541997, z: -0.08026253 },
    { x: 0.47314197, y: 0.54356694, z: -0.02556989 },
    { x: 0.59454876, y: 0.55684853, z: 0.01007435 },
  ],
  forehead: { x: 0.55192149, y: 0.20089510, z: 0.01216427 },
};
const PORTRAIT_FACES = {
  "cat-face": CAT_FACE_COVER,
  "glass-butterfly": BUTTERFLY_COVER,
  "moon-crown": CROWN_COVER,
  "cyber-visor": VISOR_COVER,
};
// A reused portrait must also use that photograph's measured landmarks.
const PORTRAIT_ALIASES = {
  "rabbit-ears": "moon-crown",
  "angel-halo": "cat-face",
  "heart-blush": "glass-butterfly",
};
export const facePreviewPortrait = (kind) => PORTRAIT_ALIASES[kind] ?? kind;

export function drawEffectCardPreview(canvas, image, clip, { live = false, time = 0 } = {}) {
  const context = canvas.getContext("2d");
  if (clip.effect === "shape-flash") time = live ? time % 1.35 : clip.duration * 0.25;
  const referenceEffect = REFERENCE_FRAME_EFFECTS.includes(clip.effect);
  if (referenceEffect) time = live ? time % clip.duration : clip.duration * (clip.effect === "film-orbit" ? 0.58 : 0.64);
  const person = isFaceEffect(clip);
  const portraitFace = PORTRAIT_FACES[facePreviewPortrait(clip.effect)];
  const sprite = person && !portraitFace && live ? getFaceAttachmentAsset(clip.effect, clip.color) : null;
  if (person && !portraitFace && live && !sprite) return false;
  drawPreviewFrame(context, image, canvas, {
    fitMode: "cover",
    captionsEnabled: false,
    effectClips: !person && (live || clip.effect === "ink-print" || clip.effect === "shape-flash" || referenceEffect) ? [clip] : [],
    timelineTime: time,
  });
  if (portraitFace) {
    const fit = getVisualFitRect(
      { width: image.naturalWidth, height: image.naturalHeight },
      canvas,
      "cover",
    );
    context.save();
    context.translate(fit.x, fit.y);
    context.scale(fit.width / 640, fit.height / 480);
    const pose = resolveFaceAttachmentPose(portraitFace, 640, 480);
    const catOpacity = live ? 0.96 + 0.04 * Math.cos(time * 1.8) : 0.76;
    drawFaceAttachment(context, pose, clip.effect, {
      time: live ? time : 0,
      opacity: clip.effect === "cat-face" ? catOpacity : 1,
      color: clip.color,
    });
    context.restore();
  }
  if (sprite) {
    const fit = getVisualFitRect(
      { width: image.naturalWidth, height: image.naturalHeight },
      canvas,
      "cover",
    );
    context.save();
    context.translate(fit.x, fit.y);
    context.scale(fit.width / 640, fit.height / 480);
    // Material-only shimmer: roots stay fixed while the glass catches light.
    const opacity = 0.94 + 0.06 * Math.cos(time * 1.8);
    for (const mount of PORTRAIT_MOUNTS[clip.effect])
      drawAttachmentSprite(context, sprite, { ...mount, opacity });
    context.restore();
  }
  return true;
}
