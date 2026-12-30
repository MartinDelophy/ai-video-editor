import assert from "node:assert/strict";
import test from "node:test";

import { STICKERS, STICKER_CATEGORIES } from "../config/editor.js";
import { APP_LANGUAGES, createTranslator, translateOptionName } from "../i18n.js";
import { getStickerLabel } from "../i18nStickerPicker.js";
import { LITELLM_COPY } from "../plugins/generation/providers/litellm/copy.js";

test("source-language options retain their Chinese name before the English fallback", () => {
  assert.equal(translateOptionName("zh", "无转场"), "无转场");
  assert.equal(translateOptionName("en", "无转场"), "None");
  assert.equal(translateOptionName("ja", "无转场"), "なし");
});

test("the canvas inspector resolves its ratio heading in all editor languages", () => {
  for (const { id } of APP_LANGUAGES) {
    const label = createTranslator(id)("canvasRatio");
    assert.ok(label && label !== "canvasRatio", id);
    if (id !== "en") assert.notEqual(label, "Canvas ratio", id);
  }
});

test("the optical flow badge uses the editor language", () => {
  for (const { id } of APP_LANGUAGES) {
    const label = createTranslator(id)("effectFlowExperimental");
    assert.ok(label?.trim() && label !== "effectFlowExperimental", id);
    // Spanish and Portuguese use the same spelling as English.
    if (!["en", "es", "pt"].includes(id)) assert.notEqual(label, "Experimental", id);
  }
});

test("sticker labels cover the catalogue in every editor language without relying on sort order", () => {
  const none = STICKERS.find(({ id }) => id === "none");
  assert.equal(getStickerLabel("zh", none), "无贴纸");
  assert.equal(getStickerLabel("en", none), "No sticker");
  for (const { id: language } of APP_LANGUAGES) {
    for (const item of [...STICKER_CATEGORIES, ...STICKERS]) {
      // Detect missing IDs even when the actual translation matches the English title.
      const option = language === "en" ? item : { ...item, nameEn: "__missing__" };
      const label = getStickerLabel(language, option);
      assert.ok(label?.trim() && label !== "__missing__", `${language} / ${item.id}`);
      if (item === none && language !== "en") assert.notEqual(label, "No sticker");
    }
  }
});

test("LiteLLM connection help and error messages cover every editor language", () => {
  for (const { id } of APP_LANGUAGES) {
    const copy = LITELLM_COPY[id];
    assert.ok(copy, id);
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(LITELLM_COPY.en).sort(), id);
    for (const [key, text] of Object.entries(copy)) assert.ok(text.trim(), `${id} / ${key}`);
    for (const mode of ["image_generation", "video_generation"]) {
      assert.ok(copy.litellmNoModels.includes(mode), id);
    }
  }
});
