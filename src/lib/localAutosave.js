// Browser autosave: keeps the complete editor state (timeline + My assets) in
// IndexedDB so a reload restores the project. Uses the same snapshot format as
// the host-backed complete project; media bytes live in a local object store.
import { serializeProjectSnapshot } from "./projectSnapshot.js";

export const LOCAL_PROJECT_ID = "browser-local";
const DB_NAME = "timeline-studio-autosave";
const SNAPSHOT_KEY = "current";
const rootMedia = {
  imageRef: ["imageBlob", "imageSrc"], audioRef: ["audioBlob", "audioUrl"],
  musicRef: ["musicBlob", "musicUrl"], sourceAudioRef: ["sourceAudioBlob", "sourceAudioUrl"],
};
const volatileFields = ["currentTime", "selectedTrack", "selectedSegmentId", "selectedVisualSegmentId", "selectedVisualOverlayId",
  "selectedStickerSegmentId", "selectedAudioSegmentId"];

const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

function openDb() {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore("media");
    req.result.createObjectStore("meta");
  };
  return request(req);
}

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
});

export function createLocalProjectStore() {
  let dbPromise = null;
  const db = () => (dbPromise ??= openDb());
  // Media already stored, by identity, so unchanged assets are never written twice.
  const blobIds = new WeakMap();
  const urlIds = new Map();
  const identities = new WeakMap();
  let nextIdentity = 0;
  let sequence = 0;
  const ref = (id) => ({ kind: "media", entityId: id, blobId: id });

  return {
    signature(captured) {
      const content = { ...captured };
      for (const key of volatileFields) delete content[key];
      return JSON.stringify(content, (_key, value) => {
        if (!(value instanceof Blob)) return value;
        if (!identities.has(value)) identities.set(value, ++nextIdentity);
        return { blob: identities.get(value) };
      });
    },

    async load() {
      const store = (await db()).transaction("meta").objectStore("meta");
      return (await request(store.get(SNAPSHOT_KEY))) || null;
    },

    async save(captured) {
      const fresh = [];
      const learnedBlobs = [];
      const learnedUrls = [];
      const snapshot = await serializeProjectSnapshot(captured, {
        editorSnapshotId: crypto.randomUUID(), editorSequence: ++sequence,
        registerMedia: async (value) => {
          if (value instanceof Blob) {
            if (blobIds.has(value)) return ref(blobIds.get(value));
            const id = crypto.randomUUID();
            fresh.push([id, value]);
            learnedBlobs.push([value, id]);
            return ref(id);
          }
          if (urlIds.has(value)) return ref(urlIds.get(value));
          const response = await fetch(value);
          if (!response.ok) throw new Error(`media ${response.status}`);
          const id = crypto.randomUUID();
          fresh.push([id, await response.blob()]);
          learnedUrls.push([value, id]);
          return ref(id);
        },
      });
      snapshot.projectId = LOCAL_PROJECT_ID;
      snapshot.savedAt = new Date().toISOString();
      const database = await db();
      const tx = database.transaction(["media", "meta"], "readwrite");
      const media = tx.objectStore("media");
      for (const [id, blob] of fresh) media.put(blob, id);
      tx.objectStore("meta").put(snapshot, SNAPSHOT_KEY);
      // Drop media the project no longer references.
      const keep = new Set(snapshot.refs.map((item) => item.entityId));
      const keys = await request(media.getAllKeys());
      for (const key of keys) if (!keep.has(key)) media.delete(key);
      await done(tx);
      for (const [blob, id] of learnedBlobs) blobIds.set(blob, id);
      for (const [url, id] of learnedUrls) urlIds.set(url, id);
    },

    // Turns a stored snapshot back into editor state with Blobs and object URLs.
    async resolve(saved, { signal } = {}) {
      if (saved?.format !== "timeline-studio-editor-snapshot" || !saved.payload || !Array.isArray(saved.refs)) throw new Error("invalid autosave");
      const media = (await db()).transaction("media").objectStore("media");
      const blobs = new Map();
      for (const item of saved.refs) {
        signal?.throwIfAborted();
        const blob = await request(media.get(item.entityId));
        if (!(blob instanceof Blob)) throw new Error("autosave media missing");
        blobs.set(item.entityId, blob);
        blobIds.set(blob, item.entityId);
      }
      signal?.throwIfAborted();
      const urls = new Map();
      // Only discard URLs allocated by this restore, never current editor media.
      signal?.addEventListener("abort", () => {
        for (const url of urls.values()) {
          URL.revokeObjectURL(url);
          urlIds.delete(url);
        }
        urls.clear();
      }, { once: true });
      const urlFor = (id) => {
        if (!urls.has(id)) {
          const url = URL.createObjectURL(blobs.get(id));
          urls.set(id, url);
          urlIds.set(url, id);
        }
        return urls.get(id);
      };
      const walk = (value) => {
        if (!value || typeof value !== "object") return value;
        if (Array.isArray(value)) return value.map(walk);
        const result = {};
        for (const [key, item] of Object.entries(value)) if (key !== "mediaBindings") result[key] = walk(item);
        for (const [field, item] of Object.entries(value.mediaBindings || {})) {
          if (!blobs.has(item?.entityId)) throw new Error("autosave media missing");
          result[field] = field === "blob" || field.endsWith("Blob") ? blobs.get(item.entityId) : urlFor(item.entityId);
        }
        const primary = value.mediaBindings?.blob?.entityId;
        if (primary && !result.src && !result.url) result[result.type === "audio" ? "url" : "src"] = urlFor(primary);
        return result;
      };
      const restored = walk(saved.payload);
      for (const [key, [blobKey, urlKey]] of Object.entries(rootMedia)) {
        const id = saved.payload[key]?.entityId;
        restored[blobKey] = id ? blobs.get(id) : null;
        restored[urlKey] = id ? urlFor(id) : "";
        delete restored[key];
      }
      restored.projectMedia = { projectId: LOCAL_PROJECT_ID, bindings: {} };
      return restored;
    },

    async clear() {
      const tx = (await db()).transaction(["media", "meta"], "readwrite");
      tx.objectStore("media").clear();
      tx.objectStore("meta").clear();
      await done(tx);
    },
  };
}
