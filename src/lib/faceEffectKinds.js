export const FACE_EFFECT_IDS = Object.freeze([
  "cat-ears",
  "devil-horns",
  "cat-face",
  "glass-butterfly",
]);
export const isFaceEffect = (clip) => FACE_EFFECT_IDS.includes(clip?.effect);
