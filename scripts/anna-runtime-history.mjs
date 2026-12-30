import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";

const historyFile = "anna-runtime-history.json";
const runtimeName = /^[\w.-]+-[\w-]{8}\.(?:js|css|wasm)$/;
const maxPreviousGenerations = 4;
const assertMatch = (expected, actual, name) => {
  if (!expected.equals(actual)) throw new Error("Different runtime files share a hashed name: " + name);
};
async function currentGeneration(root) {
  const names = (await readdir(resolve(root, "assets"))).filter((name) => runtimeName.test(name)).sort();
  return { id: createHash("sha256").update(names.join("\n")).digest("hex"), files: names };
}

/** Keep hashed runtime dependencies for tabs open across mutable draft updates. */
export async function captureAnnaRuntimeHistory(root, compatibilityRoots = [], { explicitOnly = false } = {}) {
  const generations = [];
  const bytes = new Map();
  // A release can use independent published/draft histories. Never truncate
  // explicitly requested generations to fit the local, rolling build history.
  const pinned = new Set();
  if (explicitOnly && !compatibilityRoots.length) throw new Error("Provide at least one Anna compatibility bundle");
  for (const source of explicitOnly ? compatibilityRoots : [...compatibilityRoots, root]) {
    const explicit = compatibilityRoots.includes(source);
    const inspected = new Set();
    let current;
    try { current = await currentGeneration(source); } catch (error) { if (!explicit && error.code === "ENOENT") continue; throw error; }
    let previous = [];
    try {
      const saved = JSON.parse(await readFile(resolve(source, historyFile), "utf8"));
      previous = Array.isArray(saved.generations) ? saved.generations.filter((item) => typeof item.id === "string" && Array.isArray(item.files) && item.files.every((name) => runtimeName.test(name))) : [];
      // Exclude retained files when identifying the previous build's own graph.
      if (previous.length) current = previous.at(-1);
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    for (const generation of [...previous, current]) {
      const duplicate = generations.find(item => item.id === generation.id);
      if (duplicate && JSON.stringify(duplicate.files) !== JSON.stringify(generation.files)) throw new Error("Inconsistent Anna runtime generation");
      if (!duplicate) generations.push(generation);
      if (explicit) pinned.add(generation.id);
      for (const name of generation.files) {
        if (inspected.has(name)) continue;
        inspected.add(name);
        const data = await readFile(resolve(source, "assets", name));
        if (bytes.has(name)) assertMatch(bytes.get(name), data, name);
        else bytes.set(name, data);
      }
    }
  }
  const recent = generations.filter(item => !pinned.has(item.id)).slice(-maxPreviousGenerations);
  const retained = generations.filter(item => pinned.has(item.id) || recent.includes(item));
  const names = new Set(retained.flatMap((item) => item.files));
  return { generations: retained, bytes: new Map([...bytes].filter(([name]) => names.has(name))) };
}

export async function restoreAnnaRuntimeHistory(root, history) {
  const current = await currentGeneration(root);
  for (const [name, buffer] of history.bytes) {
    const path = resolve(root, "assets", name);
    try {
      assertMatch(buffer, await readFile(path), name);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await writeFile(path, buffer, { flag: "wx" });
    }
  }
  const generations = [...history.generations.filter((item) => item.id !== current.id), current];
  await writeFile(resolve(root, historyFile), JSON.stringify({ version: 1, generations }));
}
