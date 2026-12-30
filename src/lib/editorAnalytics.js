import { eventParameters, issueGroup } from "./editorAnalyticsEvents.js";

// Optional measurement for the official web editor only. Never forward a
// payload, URL, error, project object or provider configuration to the tag.
const ORIGIN = "https://video-editor.ai-creator.top";
const CHOICE = "timeline-studio-analytics-v1";
const FIRST_DAY = "timeline-studio-first-export-day-v1";
function publicReferrer(referrer) {
  try {
    const { hostname } = new URL(referrer);
    for (const site of ["github.com", "youtube.com", "google.com", "bing.com", "search.brave.com", "anna.partners", "ai-creator.top"]) {
      if (hostname === site || hostname === "www." + site) return "https://" + site + "/";
    }
  } catch { /* Direct or unrecognized referral. */ }
  return "";
}

export function createEditorAnalytics(win, id) {
  const listeners = new Set();
  const disabled = "ga-disable-" + id;
  let status = "off";
  let loading = false;
  let loaded = false;
  let viewed = false;
  const pending = [];
  const seen = new Set();
  let context = {};
  let revision = 0;
  let layer;
  function tag() { layer.push(arguments); }

  function readChoice() {
    try {
      if (!win || !/^G-[A-Z0-9]+$/.test(id) || win.top !== win || win.location.origin !== ORIGIN ||
          win.navigator.globalPrivacyControl || win.navigator.doNotTrack === "1" || win.doNotTrack === "1") return "off";
      const choice = win.localStorage.getItem(CHOICE);
      return choice === "granted" || choice === "denied" ? choice : "pending";
    } catch { return "off"; }
  }

  function stop() {
    pending.length = 0;
    seen.clear();
    context = {};
    win[disabled] = true;
    try { win.localStorage.removeItem(FIRST_DAY); } catch { /* Storage and cookies can fail independently. */ }
    try {
      for (const cookie of win.document.cookie.split(";")) {
        const key = cookie.trim().split("=")[0];
        if (key === "ts4_ga" || key === "ts4_ga_" + id.slice(2)) {
          win.document.cookie = key + "=; Path=/; Max-Age=0; SameSite=Lax; Secure";
        }
      }
    } catch { /* Some privacy modes deny cookie access. */ }
  }

  function deliver(name, safe) {
    tag("event", name, { ...safe, send_to: id });
    if (name === "video_export_success") reportReturn();
  }

  function flush() {
    if (status !== "granted" || readChoice() !== "granted") return;
    try {
      if (!viewed) {
        tag("event", "page_view", { send_to: id });
        viewed = true;
      }
      for (const [name, safe] of pending.splice(0)) deliver(name, safe);
    } catch { /* Do not interrupt the editor if storage or the tag becomes unavailable. */ }
  }

  function start() {
    try {
      win[disabled] = false;
      if (loaded) return flush();
      if (loading) return;
      if (!layer) {
        layer = win.dataLayer ||= [];
        // The Google tag can auto-configure its destination on the "js"
        // command. Install privacy defaults before that first trigger.
        const referrer = publicReferrer(win.document.referrer);
        const config = {
          send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
          page_title: "Timeline Studio", page_location: ORIGIN + "/", page_referrer: referrer,
          ignore_referrer: !referrer, cookie_domain: "none", cookie_prefix: "ts4",
          cookie_expires: 90 * 86400, cookie_update: false, cookie_flags: "SameSite=Lax;Secure",
        };
        tag("set", config);
        tag("consent", "default", {
          analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
        });
        tag("js", new Date());
        tag("config", id, config);
      }
      const script = win.document.createElement("script");
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.referrerPolicy = "no-referrer";
      script.onerror = () => { loading = false; pending.length = 0; seen.clear(); };
      script.onload = () => { loading = false; loaded = true; flush(); };
      loading = true;
      win.document.head.appendChild(script);
    } catch { loading = false; }
  }

  function sync() {
    const next = readChoice();
    if (next === status) return;
    status = next;
    revision += 1;
    if (next === "granted") start();
    else if (layer || next === "denied") stop();
    listeners.forEach((listener) => listener());
  }

  function reportReturn() {
    // Use the property's Shanghai calendar days. Same-day batch exports
    // never count as retention. Only a day number is stored, never an ID.
    const today = Math.floor((Date.now() + 8 * 3600000) / 86400000);
    const first = win.localStorage.getItem(FIRST_DAY);
    if (first === null) {
      win.localStorage.setItem(FIRST_DAY, String(today));
      tag("event", "first_video_export", { send_to: id });
    } else if (today > Number(first) && today <= Number(first) + 7) {
      win.localStorage.setItem(FIRST_DAY, "returned");
      tag("event", "repeat_export_7d", { send_to: id });
    }
  }

  function track(name, fields = {}, once = false) {
    if (status !== "granted" || (!loaded && !loading)) return;
    try {
      if (readChoice() !== "granted") { sync(); return; }
      const safe = eventParameters(name, fields);
      if (!safe) return;
      if (once) {
        if (seen.has(name)) return;
        seen.add(name);
      }
      if (name === "editor_ready" || name === "language_changed") {
        if (safe.ui_language) context.ui_language = safe.ui_language;
        if (safe.runtime_support) context.runtime_support = safe.runtime_support;
      }
      const payload = { ...context, ...safe };
      if (loaded) deliver(name, payload);
      else if (pending.length < 100) pending.push([name, payload]);
    } catch { /* Analytics must never block editing or change the export result. */ }
  }

  // One event per batch, even if several files finish decoding at once.
  // A mixed outcome is also flagged, without sending any file identifiers.
  function startImport(kind, count) {
    const started = revision;
    const at = Date.now();
    let successes = 0;
    let remaining = count;
    track("media_import_started", { kind });
    return (ok) => {
      if (remaining <= 0 || started !== revision) return;
      remaining -= 1;
      if (ok && ++successes === 1) track("media_imported", { kind, ms: Date.now() - at });
      if (!remaining && successes < count) {
        track(successes ? "media_import_partial" : "media_import_failed", { kind, ms: Date.now() - at, issue: "decode" });
      }
    };
  }

  // One bounded result per explicit job. An abort can also reject an adapter
  // promise, so whichever terminal signal arrives first wins.
  function startTask(feature, signal, provider) {
    const group = provider ? feature : "ai_task";
    const fields = provider ? { provider } : { feature };
    const at = Date.now();
    const started = revision;
    let done = false;
    const cancel = () => finish("cancelled");
    function finish(outcome, issue) {
      if (done) return;
      done = true;
      signal?.removeEventListener("abort", cancel);
      if (revision !== started) return;
      const name = group === "provider_connect" && outcome === "completed" ? "provider_connected" : group + "_" + outcome;
      track(name, { ...fields, ms: Date.now() - at, issue });
    }
    track(group + "_started", fields);
    if (signal?.aborted) cancel();
    else signal?.addEventListener("abort", cancel, { once: true });
    return {
      complete: () => finish("completed"),
      fail: (error, reason) => {
        if (signal?.aborted || error?.name === "AbortError" || error?.code === "auth_cancelled") cancel();
        else finish("failed", reason || issueGroup(error));
      },
      cancel,
    };
  }

  return {
    getSnapshot: () => status,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && win) {
        sync();
        win.addEventListener("storage", sync);
        win.addEventListener("pageshow", sync);
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size && win) {
          win.removeEventListener("storage", sync);
          win.removeEventListener("pageshow", sync);
        }
      };
    },
    choose(granted) {
      if (status === "off") return;
      try {
        win.localStorage.setItem(CHOICE, granted === true ? "granted" : "denied");
        sync();
      } catch {
        stop();
        status = "off";
        listeners.forEach((listener) => listener());
      }
    },
    track,
    once: (name, fields) => track(name, fields, true),
    startTask,
    startImport,
  };
}

export const editorAnalytics = createEditorAnalytics(
  typeof window === "undefined" ? null : window,
  import.meta.env?.PROD ? import.meta.env.VITE_GA4_MEASUREMENT_ID : "",
);
