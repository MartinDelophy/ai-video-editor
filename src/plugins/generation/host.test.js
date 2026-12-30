import test from "node:test";
import assert from "node:assert/strict";
import { commitGenerationOutputs } from "./host.js";

const video = { type: "video", blob: new Blob(["test"]), width: 42, height: 12 };

test("cancelling during image decode does not publish any part of a generation", async () => {
  const controller = new AbortController();
  const imageUrlRefs = { current: new Set() };
  const old = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => {
    controller.abort();
    return { width: 8, height: 4, close() {} };
  };
  try {
    const image = { type: "image", blob: new Blob(["test"], { type: "image/png" }) };
    await assert.rejects(commitGenerationOutputs([video, image], {
      signal: controller.signal, imageUrlRefs, onSaved: assert.fail, setUserAssets: assert.fail, setSelectedLibraryAssetId: assert.fail,
    }), { name: "AbortError" });
    assert.equal(imageUrlRefs.current.size, 0);
  } finally {
    if (old) globalThis.createImageBitmap = old;
    else delete globalThis.createImageBitmap;
  }
});

test("a completed output preserves the preview URL and selection", async () => {
  const imageUrlRefs = { current: new Set() };
  let selected, assets;
  const result = await commitGenerationOutputs([video], {
    imageUrlRefs, setSelectedLibraryAssetId(id) { selected = id; }, setUserAssets(update) { assets = update([]); },
  });
  try {
    assert.equal(selected, result.selectedAssetId);
    assert.deepEqual(result.assetIds, [assets[0].id]);
    assert.equal(assets[0].src, assets[0].previewSrc);
    assert.equal(imageUrlRefs.current.has(assets[0].src), true);
  } finally {
    for (const src of imageUrlRefs.current) URL.revokeObjectURL(src);
  }
});
