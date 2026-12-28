export const FACE_EFFECT_COLORS = Object.freeze({
  "cat-ears": "#d4b3e7",
  "devil-horns": "#a51538",
  "cat-face": "#df8e9f",
  "glass-butterfly": "#44daff",
  "moon-crown": "#bc92ff",
  "cyber-visor": "#2cecff",
});
export const FACE_EFFECT_IDS = Object.freeze(Object.keys(FACE_EFFECT_COLORS));
export const isFaceEffect = (clip) => FACE_EFFECT_IDS.includes(clip?.effect);
