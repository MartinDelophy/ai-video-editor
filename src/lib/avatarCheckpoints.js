import { JOYVASA_WEB_MODEL } from "../config/joyVasa.js";
import { LIVE_PORTRAIT_WEB_MODEL } from "../config/livePortrait.js";
import { RIFE_MODEL_SHA256 } from "./rifeModelSources.js";

// Bump when changing the renderer, motion conventions or checkpoint layout.
const revision = 1;
const day = 24 * 60 * 60 * 1000;

export async function avatarDigest(data) {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("");
}

// A File's URL and project asset ID both change after a reload. Hash the
// actual bytes in bounded pieces, even for a long, uncompressed voice track.
async function identify(blob, signal) {
  const chunk = 4 * 1024 * 1024;
  const parts = [];
  for (let at = 0; at < blob.size; at += chunk) {
    signal.throwIfAborted();
    parts.push(await avatarDigest(await blob.slice(at, at + chunk).arrayBuffer()));
  }
  return parts;
}

export async function avatarCheckpointKey(photo, audio, options, signal) {
  const key = JSON.stringify([
    revision,
    JOYVASA_WEB_MODEL.knownArtifacts,
    LIVE_PORTRAIT_WEB_MODEL.knownArtifacts,
    RIFE_MODEL_SHA256,
    options,
    await identify(photo, signal),
    await identify(audio, signal),
  ]);
  signal.throwIfAborted();
  return avatarDigest(new TextEncoder().encode(key));
}

function connect() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("timeline-avatar-checkpoints", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("entries");
      req.result.createObjectStore("jobs");
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Avatar storage blocked"));
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
  });
}

function transact(db, mode, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["entries", "jobs"], mode);
    tx.onabort = () => reject(tx.error);
    let result;
    tx.oncomplete = () => resolve(result?.result);
    try {
      result = action(tx.objectStore("entries"), tx.objectStore("jobs"));
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

function remove(entries, jobs, key) {
  entries.delete(IDBKeyRange.bound([key], [key, []]));
  jobs.delete(key);
}

export async function openAvatarCheckpoints(key) {
  let db = null;
  if (key) {
    try {
      db = await connect();
    } catch {
      /* Private mode can disable IndexedDB. */
    }
  }
  let writable = Boolean(db);
  async function write(action) {
    if (!writable) return false;
    try {
      await transact(db, "readwrite", action);
      return true;
    } catch {
      // Quota failure: the existing prefix remains readable and atomic.
      writable = false;
      return false;
    }
  }
  async function get(scope, index) {
    if (db)
      return transact(db, "readonly", (entries) => entries.get([key, scope, index])).catch(() => {
        writable = false;
      });
  }
  return {
    get available() {
      return writable;
    },
    get,
    async prepare() {
      return write((entries, jobs) => {
        const cursor = jobs.openCursor();
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (!row) return;
          if (Date.now() - row.value > day) remove(entries, jobs, row.key);
          row.continue();
        };
      });
    },
    put(scope, index, value) {
      return write((entries, jobs) => {
        entries.put(value, [key, scope, index]);
        jobs.put(Date.now(), key);
      });
    },
    commit(state, group) {
      // Advance the cursor only if every VP8 packet up to this anchor and
      // the full-precision endpoint were durably written together.
      return write((entries, jobs) => {
        entries.put(group, [key, "packets", state.index]);
        entries.put(state, [key, "state", 0]);
        jobs.put(Date.now(), key);
      });
    },
    async hasProgress() {
      if (!db) return false;
      try {
        return Boolean(await transact(db, "readonly", (_, jobs) => jobs.get(key)));
      } catch {
        return false;
      }
    },
    async clear() {
      if (db)
        await transact(db, "readwrite", (entries, jobs) => remove(entries, jobs, key)).catch(
          () => {},
        );
    },
    close() {
      db?.close();
      db = null;
      writable = false;
    },
  };
}
