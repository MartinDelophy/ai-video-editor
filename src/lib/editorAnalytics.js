// Optional measurement for the official web editor only. Never forward a
// payload, URL, error, project object or provider configuration to the tag.
const ORIGIN = "https://video-editor.ai-creator.top";
const CHOICE = "timeline-studio-analytics-v1";
const FIRST_DAY = "timeline-studio-first-export-day-v1";
const PROVIDERS = new Set([
  "atlascloud", "comfyui", "haryai", "imagineart", "litellm", "loopling",
  "magichour", "martllm", "puter", "studiorouter", "wan", "webui",
]);
const PROVIDER_EVENTS = new Set(["provider_selected", "provider_key_click", "provider_connected", "generation_completed"]);
const EXPORT_EVENTS = new Set(["video_export_start", "video_export_success", "video_export_failed", "video_export_cancelled"]);
const PROJECT_EVENTS = new Set(["media_imported", "project_imported", "project_saved"]);

function parameters(name, fields) {
  if (PROJECT_EVENTS.has(name)) return {};
  if (PROVIDER_EVENTS.has(name)) return PROVIDERS.has(fields.provider) ? { provider: fields.provider } : null;
  if (!EXPORT_EVENTS.has(name)) return null;
  const safe = {};
  if (["720", "1080", "1440", "2160"].includes(fields.size)) safe.export_size = fields.size + "p";
  if (name === "video_export_success" && ["mp4", "mov", "webm"].includes(fields.format)) safe.export_format = fields.format;
  return safe;
}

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
  let active = false;
  let installed = false;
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
    active = false;
    win[disabled] = true;
    try {
      win.localStorage.removeItem(FIRST_DAY);
      for (const cookie of win.document.cookie.split(";")) {
        const key = cookie.trim().split("=")[0];
        if (key === "ts4_ga" || key === "ts4_ga_" + id.slice(2)) {
          win.document.cookie = key + "=; Path=/; Max-Age=0; SameSite=Lax; Secure";
        }
      }
    } catch { /* Some privacy modes deny cookie or storage access. */ }
  }

  function start() {
    if (active) return;
    try {
      win[disabled] = false;
      if (!installed) {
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
        const script = win.document.createElement("script");
        script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
        script.async = true;
        script.crossOrigin = "anonymous";
        script.referrerPolicy = "no-referrer";
        script.onerror = () => { active = false; };
        win.document.head.appendChild(script);
        installed = true;
        tag("event", "page_view", { send_to: id });
      }
      active = true;
    } catch { active = false; }
  }

  function sync() {
    const next = readChoice();
    if (next === status) return;
    status = next;
    if (next === "granted") start();
    else if (installed || next === "denied") stop();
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
    track(name, fields = {}) {
      if (!active) return;
      try {
        if (readChoice() !== "granted") { sync(); return; }
        const safe = parameters(name, fields);
        if (!safe) return;
        tag("event", name, { ...safe, send_to: id });
        if (name === "video_export_success") reportReturn();
      } catch { /* Analytics must never block editing or change the export result. */ }
    },
  };
}

export const editorAnalytics = createEditorAnalytics(
  typeof window === "undefined" ? null : window,
  import.meta.env?.PROD ? import.meta.env.VITE_GA4_MEASUREMENT_ID : "",
);
