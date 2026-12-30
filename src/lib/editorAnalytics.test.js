import test from "node:test";
import assert from "node:assert/strict";
import { createEditorAnalytics } from "./editorAnalytics.js";

const ORIGIN = "https://video-editor.ai-creator.top";
const CHOICE = "timeline-studio-analytics-v1";
const DAY = "timeline-studio-first-export-day-v1";
const ID = "G-TEST42";

function browser({ id = ID, origin = ORIGIN, embedded = false, privacy = {}, choice, referrer = "https://github.com/org/private?token=secret" } = {}) {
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
      head: { appendChild: (script) => scripts.push(script) },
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
  const b = browser({ choice: "granted" });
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
