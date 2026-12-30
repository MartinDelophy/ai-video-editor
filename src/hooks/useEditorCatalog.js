import { useEffect, useMemo, useState } from "react";
import { VOICES } from "../config/editor.js";
import { getRemoteAssetBlob } from "../lib/remoteAssetCache.js";
import { VECTOR_ASSETS } from "../lib/vectorAssets.js";
import { getSoundEffectAssets } from "../lib/soundEffects.js";

const DEFAULT_QUERY = { image: "nature", video: "nature", audio: "ambient", vector: "", sound: "" };
const SEARCH_TIMEOUT_MS = 25_000;
const ANNA_EDITION = import.meta.env.VITE_ANNA_EDITION === "true";

async function fetchCatalogJson(url, { signal, headers } = {}) {
  const response = await fetch(url, { signal, headers, mode: "cors", credentials: "omit" });
  if (!response.ok) throw new Error(`catalog_http_${response.status}`);
  const data = await response.json();
  // MediaWiki can report an API error in an otherwise successful HTTP response.
  // It must not be presented as a successful search with no matches.
  if (data.error || data.errors) throw new Error("catalog_api_error");
  return data;
}

const formatDuration = (seconds = 0) => {
  const value = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(value / 60);
  return `${String(minutes).padStart(2, "0")}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
};

function mapPexelsPhoto(photo) {
  return {
    id: `pexels-image-${photo.id}`, type: "image", src: photo.src?.large2x || photo.src?.large,
    thumbnail: photo.src?.medium, name: photo.alt || `Pexels photo ${photo.id}`,
    meta: `${photo.width} × ${photo.height} · Pexels`, width: photo.width, height: photo.height,
    provider: "Pexels", creator: photo.photographer, creatorUrl: photo.photographer_url,
    sourceUrl: photo.url, license: "Pexels License", licenseUrl: "https://www.pexels.com/license/",
  };
}

function mapPexelsVideo(video) {
  const files = [...(video.video_files || [])].filter((file) => file.link).sort((a, b) => (b.width || 0) - (a.width || 0));
  const source = files.find((file) => (file.width || 0) <= 1920) || files[0];
  return {
    id: `pexels-video-${video.id}`, type: "video", src: source?.link, thumbnail: video.image,
    name: `Pexels video ${video.id}`, meta: `${source?.width || video.width} × ${source?.height || video.height} · ${formatDuration(video.duration)}`,
    width: source?.width || video.width, height: source?.height || video.height, duration: video.duration,
    trackFrames: [], provider: "Pexels", creator: video.user?.name, creatorUrl: video.user?.url,
    sourceUrl: video.url, license: "Pexels License", licenseUrl: "https://www.pexels.com/license/",
  };
}

function stripHtml(value = "") {
  const element = document.createElement("div"); element.innerHTML = value; return element.textContent || "";
}

function mapCommonsPage(page, type) {
  const info = page.imageinfo?.[0] || page.videoinfo?.[0] || {};
  const metadata = info.extmetadata || {};
  const duration = Number.parseFloat(info.duration ?? metadata.Duration?.value) || 0;
  const license = metadata.LicenseShortName?.value || "Free license";
  const videoDerivatives = type === "video"
    ? [...(info.derivatives || [])].filter((item) => item.src && item.type?.startsWith("video/") && item.width <= 1280)
    : [];
  const transferBoundedVideoDerivatives = duration > 0
    ? videoDerivatives.filter((item) => !item.bandwidth || item.bandwidth * duration / 8 <= 12 * 1024 * 1024)
    : [];
  const audioDerivatives = type === "audio"
    ? (info.derivatives || []).filter((item) => item.src && item.type?.startsWith("audio/"))
    : [];
  const derivative = type === "video"
    ? transferBoundedVideoDerivatives.length
      ? [...transferBoundedVideoDerivatives].sort((a, b) => (b.width || 0) - (a.width || 0))[0]
      : [...videoDerivatives].sort((a, b) => (a.width || 0) - (b.width || 0))[0]
    : type === "audio"
      // Use Commons' real MP3 derivative when available for native browser
      // preview/decoding without requiring Anna's restricted WASM runtime.
      ? audioDerivatives.find((item) => item.type === "audio/mpeg") || audioDerivatives[0]
      : null;
  const editorSrc = type === "image" ? info.thumburl || info.url : derivative?.src || info.url;
  // Wikimedia only serves a fixed allowlist of thumbnail widths. Keep the
  // API-provided URL intact instead of rewriting it to an unsupported size.
  const thumbnail = type === "image" ? editorSrc : type === "video" ? info.thumburl : "";
  return {
    id: `commons-${type}-${page.pageid}`, type, kind: type === "audio" ? "music" : undefined,
    src: editorSrc, originalSrc: info.url, thumbnail,
    name: page.title?.replace(/^File:/, "") || `Commons ${type}`,
    meta: type === "audio"
      ? `${formatDuration(duration)} · ${license}`
      : `${derivative?.width || info.width || "—"} × ${derivative?.height || info.height || "—"} · ${license}`,
    width: derivative?.width || info.width, height: derivative?.height || info.height,
    originalWidth: info.width, originalHeight: info.height,
    duration: duration || undefined, trackFrames: type === "video" ? [] : undefined,
    provider: "Wikimedia Commons", creator: stripHtml(metadata.Artist?.value || ""),
    sourceUrl: info.descriptionurl, license,
    licenseUrl: metadata.LicenseUrl?.value || info.descriptionurl,
  };
}

export function mapOpenverseAudio(item) {
  const source = item.url || item.alt_files?.find((file) => file.url)?.url;
  const duration = Math.max(0, (Number(item.duration) || 0) / 1000);
  return {
    id: `openverse-audio-${item.id}`, type: "audio", kind: "music", src: source, previewSrc: source,
    thumbnail: item.thumbnail || "", name: item.title || `Openverse music ${item.id}`, duration,
    meta: `${formatDuration(duration)} · ${String(item.license || "CC").toUpperCase()}`,
    provider: "Openverse", creator: item.creator, creatorUrl: item.creator_url,
    sourceUrl: item.foreign_landing_url, license: String(item.license || "").toUpperCase(),
    licenseUrl: item.license_url, attribution: item.attribution,
  };
}

async function searchCommons(type, query, signal) {
  const filetype = type === "image" ? "bitmap" : type;
  const timedMedia = type === "video" || type === "audio";
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: `${query}${type === "audio" ? " music" : ""} filetype:${filetype}`,
    gsrnamespace: "6", gsrlimit: "24", prop: timedMedia ? "videoinfo" : "imageinfo",
    [timedMedia ? "viprop" : "iiprop"]: timedMedia ? "url|size|mime|extmetadata|derivatives" : "url|size|mime|extmetadata",
    [timedMedia ? "viurlwidth" : "iiurlwidth"]: "1280", format: "json", origin: "*",
  });
  const data = await fetchCatalogJson(`https://commons.wikimedia.org/w/api.php?${params}`, { signal });
  return Object.values(data.query?.pages || {})
    .sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity))
    .map((page) => mapCommonsPage(page, type))
    .filter((asset) => asset.src && (type !== "audio" || (asset.duration >= 15 && asset.duration <= 600)));
}

async function searchPexels(type, query, key, signal) {
  const path = type === "video" ? "videos/search" : "search";
  const params = new URLSearchParams({ query, per_page: "24", orientation: "all" });
  const data = await fetchCatalogJson(`https://api.pexels.com/v1/${path}?${params}`, { headers: { Authorization: key }, signal });
  return type === "video" ? (data.videos || []).map(mapPexelsVideo) : (data.photos || []).map(mapPexelsPhoto);
}

async function searchOpenverseAudio(query, signal) {
  const params = new URLSearchParams({ q: query, page_size: "20", license: "cc0,by,pdm", categories: "music" });
  const data = await fetchCatalogJson(`https://api.openverse.org/v1/audio/?${params}`, { signal });
  return (data.results || []).map(mapOpenverseAudio)
    .filter((asset) => asset.src && asset.duration >= 15 && asset.duration <= 600)
    .slice(0, 24);
}

export function useEditorCatalog(voiceFilter, language) {
  const [libraryType, setLibraryType] = useState("image");
  const [libraryQuery, setLibraryQuery] = useState(DEFAULT_QUERY.image);
  const [builtInAssets, setBuiltInAssets] = useState([]);
  const [libraryStatus, setLibraryStatus] = useState("loading");
  const [libraryError, setLibraryError] = useState("");
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [assetDownloadStates, setAssetDownloadStates] = useState({});
  // Anna's manifest declares the Commons API and media CDNs. Keep its
  // provider deterministic; independent-site build keys must not change the
  // submitted app's permissions or send users to undeclared audio hosts.
  const pexelsKey = ANNA_EDITION ? "" : String(import.meta.env.VITE_PEXELS_API_KEY || "").trim();

  const filteredVoices = useMemo(() => VOICES.filter((voice) => voiceFilter === "all" || voice.language === voiceFilter), [voiceFilter]);
  const isSoundLibrary = libraryType === "sound";
  const soundAssets = useMemo(() => isSoundLibrary ? getSoundEffectAssets(language) : [], [isSoundLibrary, language]);
  const visibleSoundAssets = useMemo(() => {
    const words = libraryQuery.normalize("NFKC").toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return soundAssets;
    return soundAssets.filter((asset) => {
      const text = `${asset.name} ${asset.categoryLabel} ${asset.category} ${asset.keywords} ${asset.id.replaceAll("-", " ")}`
        .normalize("NFKC").toLocaleLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [soundAssets, libraryQuery]);

  useEffect(() => {
    if (libraryType === "sound") return;
    const controller = new AbortController();
    if (libraryType === "vector") {
      const query = libraryQuery.trim().toLocaleLowerCase();
      const assets = query
        ? VECTOR_ASSETS.filter((item) => `${item.name} ${item.tags.join(" ")}`.toLocaleLowerCase().includes(query))
        : VECTOR_ASSETS;
      setBuiltInAssets(assets);
      setLibraryStatus("ready");
      setLibraryError("");
      return () => controller.abort();
    }
    setLibraryStatus("loading"); setLibraryError("");
    let searchTimeout;
    let timedOut = false;
    let canceled = false;
    const timer = setTimeout(async () => {
      searchTimeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, SEARCH_TIMEOUT_MS);
      try {
        const query = libraryQuery.trim() || DEFAULT_QUERY[libraryType];
        const assets = libraryType === "audio" && !ANNA_EDITION
          ? await searchOpenverseAudio(query, controller.signal)
          : pexelsKey
            ? await searchPexels(libraryType, query, pexelsKey, controller.signal)
            : await searchCommons(libraryType, query, controller.signal);
        if (controller.signal.aborted) return;
        setBuiltInAssets(assets); setLibraryStatus("ready");
      } catch {
        if (canceled || (controller.signal.aborted && !timedOut)) return;
        setBuiltInAssets([]); setLibraryStatus("error");
        // Keep transport/CSP details out of the interface. The panel supplies
        // translated recovery guidance and preserves the query for Retry.
        setLibraryError("unavailable");
      } finally {
        clearTimeout(searchTimeout);
      }
    }, 320);
    return () => { canceled = true; clearTimeout(timer); clearTimeout(searchTimeout); controller.abort(); };
  }, [libraryQuery, libraryType, pexelsKey, searchAttempt]);

  const selectLibraryType = (type) => { setLibraryType(type); setLibraryQuery(DEFAULT_QUERY[type]); };
  const retryLibrary = () => setSearchAttempt((attempt) => attempt + 1);
  const prefetchLibraryAsset = async (asset) => {
    if (!asset?.src || !/^https?:/i.test(asset.src) || assetDownloadStates[asset.id]?.status === "ready") return;
    setAssetDownloadStates((states) => ({ ...states, [asset.id]: { status: "loading", progress: states[asset.id]?.progress || 0 } }));
    try {
      let lastProgressBucket = -1;
      await getRemoteAssetBlob(asset, (progress) => {
        const progressBucket = progress >= 1 ? 20 : Math.floor(progress * 20);
        if (progressBucket === lastProgressBucket) return;
        lastProgressBucket = progressBucket;
        setAssetDownloadStates((states) => ({ ...states, [asset.id]: { status: progress >= 1 ? "ready" : "loading", progress } }));
      });
    } catch {
      setAssetDownloadStates((states) => ({ ...states, [asset.id]: { status: "error", progress: 0 } }));
    }
  };
  return {
    builtInAssets: isSoundLibrary ? visibleSoundAssets : builtInAssets,
    filteredVoices, libraryType, libraryQuery, setLibraryQuery, selectLibraryType,
    libraryStatus: isSoundLibrary ? "ready" : libraryStatus,
    libraryError: isSoundLibrary ? "" : libraryError,
    retryLibrary, assetDownloadStates, prefetchLibraryAsset,
    libraryProvider: isSoundLibrary || libraryType === "vector" ? "Timeline Studio" : libraryType === "audio" && !ANNA_EDITION ? "Openverse Music" : pexelsKey ? "Pexels" : "Wikimedia Commons",
  };
}
