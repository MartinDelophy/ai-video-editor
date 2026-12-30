import test from "node:test";
import assert from "node:assert/strict";
import { compositionFeatures } from "./editorAnalyticsEvents.js";
import { createEditorAnalytics } from "./editorAnalytics.js";

const ORIGIN = "https://video-editor.ai-creator.top";
const CHOICE = "timeline-studio-analytics-v1";
const DAY = "timeline-studio-first-export-day-v1";
const ID = "G-TEST42";

function browser({ delayed = false, id = ID, origin = ORIGIN, embedded = false, privacy = {}, choice, referrer = "https://github.com/org/private?token=secret" } = {}) {
  const scripts = [];
  const saved = new Map();
  const handlers = new Map();
  if (choice) saved.set(CHOICE, choice);
  const win = {
    location: { origin, href: origin + "/?token=secret" },
    navigator: privacy,
    localStorage: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
      removeItem: (key) => saved.delete(key),
    },
    document: {
      cookie: "", referrer, title: "Private project",
      createElement: () => ({}),
      head: { appendChild: (script) => { scripts.push(script); if (!delayed) script.onload(); } },
    },
    addEventListener: (key, cb) => handlers.set(key, cb),
    removeEventListener: (key) => handlers.delete(key),
  };
  win.top = embedded ? {} : win;
  const tracker = createEditorAnalytics(win, id);
  const subscribe = () => tracker.subscribe(() => {});
  const events = () => (win.dataLayer || []).filter((row) => row[0] === "event").map((row) => [row[1], row[2]]);
  return { win, saved, handlers, tracker, scripts, subscribe, events };
}

test("no tag on development, preview, fork, nested or privacy-protected pages", () => {
  for (const options of [
    { id: "" }, { id: "G-123&x" }, { embedded: true }, { origin: "http://localhost:5173" },
    { origin: ORIGIN + ".example.org" }, { origin: "https://preview.netlify.app" },
    { privacy: { globalPrivacyControl: true } }, { privacy: { doNotTrack: "1" } },
  ]) {
    const { tracker, scripts, subscribe, events } = browser({ ...options, choice: "granted" });
    subscribe();
    tracker.choose(true);
    tracker.track("video_export_success");
    assert.equal(tracker.getSnapshot(), "off");
    assert.equal(scripts.length, 0);
    assert.deepEqual(events(), []);
  }
});

test("no requests, identifiers or backfill for undecided and declined visitors", () => {
  const { tracker, saved, events, scripts, subscribe } = browser();
  subscribe();
  assert.equal(tracker.getSnapshot(), "pending");
  tracker.track("media_imported");
  assert.equal(saved.size, 0);
  tracker.choose(false);
  tracker.track("video_export_success");
  assert.deepEqual([...saved], [[CHOICE, "denied"]]);
  assert.equal(scripts.length, 0);
  assert.deepEqual(events(), []);
  tracker.choose(true);
  assert.deepEqual(events(), [["page_view", { send_to: ID }]]);
});

test("guard privacy defaults before tag initialization and send one page view across remounts", () => {
  const { tracker, scripts, win, subscribe, events } = browser({ choice: "granted" });
  subscribe()();
  subscribe();
  tracker.choose(true);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=" + ID);
  assert.equal(scripts[0].referrerPolicy, "no-referrer");
  assert.equal(scripts[0].crossOrigin, "anonymous");
  assert.deepEqual(win.dataLayer.map((cmd) => cmd[0]), ["set", "consent", "js", "config", "event"]);
  const defaults = win.dataLayer[0][1];
  assert.equal(defaults.send_page_view, false);
  assert.equal(defaults.page_referrer, "https://github.com/");
  assert.equal(defaults.page_location, ORIGIN + "/");
  assert.equal(defaults.allow_google_signals, false);
  assert.equal(win.dataLayer[1][2].ad_storage, "denied");
  assert.equal(win.dataLayer[1][2].ad_user_data, "denied");
  assert.equal(win.dataLayer[1][2].ad_personalization, "denied");
  assert.deepEqual(events(), [["page_view", { send_to: ID }]]);
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|private/i);
});

test("only fixed event names, presets, formats and known provider IDs are accepted", () => {
  const { tracker, subscribe, events, win } = browser({ choice: "granted", referrer: "https://private.example.org/page" });
  subscribe();
  const fields = { provider: "martllm", apiKey: "secret", fileName: "private.jpg", prompt: "private", format: "webm", size: "720" };
  tracker.track("project_saved", fields);
  tracker.track("provider_key_click", fields);
  tracker.track("generation_completed", { provider: "private" });
  tracker.track("video_export_failed", { size: "private", error: "secret", format: "mov" });
  tracker.track("video_export_success", fields);
  tracker.track("private", fields);
  tracker.track("first_video_export");
  assert.deepEqual(events().slice(1), [
    ["project_saved", { send_to: ID }],
    ["provider_key_click", { provider: "martllm", send_to: ID }],
    ["video_export_failed", { send_to: ID }],
    ["video_export_success", { export_size: "720p", export_format: "webm", send_to: ID }],
    ["first_video_export", { send_to: ID }],
  ]);
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|private/i);
});

test("count returns once on Shanghai days 1–7, never for batches or day 8", (t) => {
  const first = Date.UTC(2026, 11, 30, 15, 59);
  const clock = t.mock.method(Date, "now", () => first);
  for (const day of [0, 1, 7, 8]) {
    clock.mock.mockImplementation(() => first);
    const { tracker, subscribe, events } = browser({ choice: "granted" });
    subscribe();
    tracker.track("video_export_success");
    tracker.track("video_export_success");
    clock.mock.mockImplementation(() => day === 0 ? first : first + 60000 + (day - 1) * 86400000);
    tracker.track("video_export_success");
    tracker.track("video_export_success");
    assert.equal(events().filter(([name]) => name === "first_video_export").length, 1);
    assert.equal(events().filter(([name]) => name === "repeat_export_7d").length, day === 1 || day === 7 ? 1 : 0);
  }
});

test("revocation, including in another tab, stops tracking and only deletes our cookies", () => {
  const { tracker, saved, win, handlers, subscribe, events } = browser({ choice: "granted" });
  const unsubscribe = subscribe();
  tracker.track("video_export_success");
  const deleted = [];
  Object.defineProperty(win.document, "cookie", {
    get: () => "ts4_ga=1; ts4_ga_TEST42=2; other=3; _ga=elsewhere",
    set: (s) => { deleted.push(s.split("=")[0]); },
  });
  saved.set(CHOICE, "denied");
  handlers.get("storage")();
  assert.equal(win["ga-disable-" + ID], true);
  assert.equal(saved.has(DAY), false);
  assert.deepEqual(deleted, ["ts4_ga", "ts4_ga_TEST42"]);
  tracker.track("video_export_start");
  assert.equal(events().length, 3);
  unsubscribe();
  assert.equal(handlers.size, 0);
});

test("unavailable storage and a blocked tag do not break the editor", () => {
  const a = browser();
  a.win.localStorage.getItem = () => { throw Error("blocked"); };
  a.subscribe();
  assert.equal(a.tracker.getSnapshot(), "off");
  const b = browser({ choice: "granted", delayed: true });
  b.subscribe();
  b.scripts[0].onerror();
  b.tracker.track("video_export_success");
  assert.equal(b.saved.has(DAY), false);
  const c = browser();
  c.win.localStorage.setItem = () => { throw Error("quota"); };
  c.subscribe();
  c.tracker.choose(true);
  assert.equal(c.scripts.length, 0);
});

test("a failed tag can be retried on explicit re-grant without replay or duplicate page views", () => {
  const { tracker, scripts, subscribe, events, saved } = browser({ delayed: true, choice: "granted" });
  subscribe();
  tracker.track("video_export_success");
  scripts[0].onerror();
  assert.deepEqual(events(), []);
  assert.equal(saved.has(DAY), false);
  tracker.choose(false);
  tracker.choose(true);
  assert.equal(scripts.length, 2);
  tracker.track("tool_opened", { feature: "smart" });
  scripts[1].onload();
  assert.deepEqual(events().map(([name]) => name), ["page_view", "tool_opened"]);
  tracker.choose(false);
  tracker.choose(true);
  assert.equal(events().length, 2);
});

test("withdrawal while loading drops pending events even if local marker removal throws", () => {
  const { tracker, scripts, subscribe, events, win } = browser({ delayed: true, choice: "granted" });
  subscribe();
  win.localStorage.removeItem = () => { throw Error("blocked"); };
  win.document.cookie = "ts4_ga=old";
  tracker.track("project_saved");
  tracker.choose(false);
  scripts[0].onload();
  assert.match(win.document.cookie, /Max-Age=0/);
  assert.deepEqual(events(), []);
});

test("feature completion, failure and cancellation are mutually exclusive and use time buckets", (t) => {
  const { tracker, subscribe, events, win } = browser({ choice: "granted" });
  subscribe();
  const clock = t.mock.method(Date, "now", () => 10);
  const first = tracker.startTask("smart-frame");
  clock.mock.mockImplementation(() => 7012);
  first.complete();
  first.fail(Error("secret"));
  const next = tracker.startTask("auto-captions");
  next.fail(new Error("Failed to fetch https://private.example.org?token=secret"));
  const controller = new AbortController();
  const third = tracker.startTask("video-repair", controller.signal);
  controller.abort();
  third.fail(new Error("failed"));
  third.complete();
  const results = events().filter(([n]) => n.startsWith("ai_task") && n !== "ai_task_started");
  assert.deepEqual(results.map(([n]) => n), ["ai_task_completed", "ai_task_failed", "ai_task_cancelled"]);
  assert.equal(results[0][1].elapsed_band, "5_to_15s");
  assert.equal(results[1][1].issue_group, "network");
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|private|7012/i);
});

test("unknown plugins, panels, templates, agent commands and typed text cannot become dimensions", () => {
  const { tracker, subscribe, events, win } = browser({ choice: "granted" });
  subscribe();
  for (const name of ["timeline_action", "agent_action_completed", "tool_opened", "template_applied", "panel_opened", "export_feature_used", "ai_task_started", "constructor", "__proto__"]) {
    tracker.track(name, { feature: "private" });
  }
  tracker.startTask("provider_connect", undefined, "private").complete();
  tracker.startTask("provider_connect", undefined, "haryai").complete();
  tracker.startTask("generation", undefined, "haryai").fail({ code: "INVALID_KEY", message: "secret" });
  tracker.track("agent_action_completed", { feature: "timeline_edit_apply", input: "secret" });
  tracker.track("timeline_action", { feature: "split-visual", text: "secret" });
  tracker.track("template_applied", { feature: "beat-montage", script: "private" });
  tracker.track("export_feature_used", { feature: "overlay" });
  assert.deepEqual(events().map(([name]) => name), [
    "page_view", "provider_connect_started", "provider_connected", "generation_started",
    "generation_failed", "agent_action_completed", "timeline_action", "template_applied", "export_feature_used",
  ]);
  assert.equal(events()[4][1].issue_group, "auth");
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|private/i);
});

test("measure import batches once, distinguishing partial from complete failure", () => {
  const { tracker, subscribe, events } = browser({ choice: "granted" });
  subscribe();
  const batch = tracker.startImport("mixed", 3);
  batch(true); batch(true); batch(false); batch(false);
  const bad = tracker.startImport("video", 2);
  bad(false); bad(false);
  assert.deepEqual(events().slice(1).map(([n, fields]) => [n, fields.media_kind]), [
    ["media_import_started", "mixed"], ["media_imported", "mixed"], ["media_import_partial", "mixed"],
    ["media_import_started", "video"], ["media_import_failed", "video"],
  ]);
});

test("editor and preview events are once per page and only a fixed language and runtime are carried forward", () => {
  const { tracker, subscribe, events } = browser({ choice: "granted" });
  subscribe();
  tracker.once("editor_ready", { language: "zh", runtime: "webgpu", title: "secret" });
  tracker.once("editor_ready", { language: "en" });
  tracker.once("preview_started");
  tracker.once("preview_started");
  tracker.track("language_changed", { language: "ko" });
  tracker.track("video_export_success", { entry: "agent", engine: "deterministic", range: "full", format: "mp4", ms: 60200, ratio: "9:16" });
  assert.equal(events().length, 6);
  assert.equal(events()[2][1].ui_language, "zh");
  assert.deepEqual(events()[4][1], {
    send_to: ID, ui_language: "ko", runtime_support: "webgpu", export_format: "mp4", export_scope: "full",
    export_engine: "deterministic", export_entry: "agent", elapsed_band: "1_to_3m", canvas_ratio: "9:16",
  });
});

test("jobs and imports spanning a privacy choice do not resume reporting", () => {
  const { tracker, subscribe, events } = browser();
  subscribe();
  const unmeasured = tracker.startTask("voiceover");
  const ignored = tracker.startImport("image", 1);
  tracker.choose(true);
  unmeasured.complete();
  ignored(true);
  const pending = tracker.startTask("avatar");
  tracker.choose(false);
  tracker.choose(true);
  pending.fail(Error("ignored"));
  assert.deepEqual(events().map(([name]) => name), ["page_view", "ai_task_started"]);
});

test("all reference template actions preserve their bounded feature ID", () => {
  const { tracker, subscribe, events } = browser({ choice: "granted" });
  subscribe();
  const expected = [];
  for (const feature of [
    "3d-transform-beat", "memory-vortex-beat", "beat-montage", "card-rotation",
    "seven-slat-intro", "film-orbit-beat", "ripple-mask-beat", "staggered-mask-beat",
  ]) {
    for (const name of ["template_selected", "template_applied", "template_blocked"]) {
      tracker.track(name, { feature });
      expected.push([name, feature]);
    }
  }
  assert.deepEqual(events().slice(1).map(([name, fields]) => [name, fields.feature]), expected);
});

test("exported composition flags count filters once and exclude hidden or muted content", () => {
  const base = {
    visualSegments: [{ filterId: "none" }], visualOverlaySegments: [{ hidden: true, filterId: "warm" }],
    voiceAudioSegments: [
      { sourceKind: "embedded-source" }, { sourceKind: "video-source" }, { sourceKind: "overlay-video-audio" },
      { sourceKind: "ai-voice", muted: true }, { sourceKind: "cloned-voiceover", volume: 0 },
    ], filter: "none",
    musicBlob: null, musicSegments: [{}], captionsEnabled: false, captionSegments: [{}],
  };
  assert.deepEqual(compositionFeatures(base), []);
  assert.deepEqual(compositionFeatures({ ...base, filter: "sepia(1)" }), ["filter"]);
  const overlay = [{ filterId: "warm", playbackRate: 2, keyframes: [{}] }];
  assert.deepEqual(compositionFeatures({ ...base, visualOverlaySegments: overlay }), ["overlay", "keyframes", "filter", "speed-change"]);
  assert.deepEqual(compositionFeatures({ ...base, filter: "sepia(1)", visualSegments: [{ filterId: "warm" }] }), ["filter"]);
});

test("sound effects, uploaded audio and separated stems cannot inflate voiceover usage", () => {
  const base = {
    visualSegments: [], visualOverlaySegments: [], voiceAudioSegments: [], duration: 8,
    musicBlob: {}, musicVolume: 0, musicSegments: [{ muted: true, volume: 1 }, { volume: 0 }, { start: 8, volume: 1 }],
  };
  const other = ["embedded-overlay", "sound-effect", "upload", "separated"].map((sourceKind) => ({ sourceKind }));
  assert.deepEqual(compositionFeatures(base), []);
  assert.deepEqual(compositionFeatures({ ...base, voiceAudioSegments: other }), ["sound-effect", "audio-upload", "separated-audio"]);
  const voiceAudioSegments = ["ai-voiceover", "ai-voice", "cloned-voiceover"].map((sourceKind) => ({ sourceKind }));
  assert.deepEqual(compositionFeatures({ ...base, voiceAudioSegments, musicSegments: [{ volume: 1 }] }), ["music", "voice"]);
  assert.deepEqual(compositionFeatures({ ...base, musicVolume: 0.5, musicSegments: [] }), ["music"]);
});
