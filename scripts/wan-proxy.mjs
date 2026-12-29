// Same-origin relay for Alibaba Cloud Model Studio (Wan video generation).
// DashScope does not document browser CORS, and the editor runs with
// Cross-Origin-Embedder-Policy: require-corp, so the browser calls
//   /api/wan/<region>/<workspaceId or ->/api/v1/...   (API calls)
//   /api/wan-result?url=<https://...aliyuncs.com/...>   (result video download)
// and this relay forwards them. It only ever talks to Alibaba Cloud hosts, keeps
// no state, and never stores or logs the API key (it is forwarded per request).

export const WAN_REGIONS = Object.freeze({
  "ap-southeast-1": { label: "Singapore", legacyHost: "dashscope-intl.aliyuncs.com" },
  "us-east-1": { label: "US (Virginia)", legacyHost: "" },
  "cn-beijing": { label: "Beijing", legacyHost: "dashscope.aliyuncs.com" },
  "cn-hongkong": { label: "Hong Kong", legacyHost: "" },
  "ap-northeast-1": { label: "Japan", legacyHost: "" },
  "eu-central-1": { label: "Germany", legacyHost: "" },
});

const API_PREFIX = "/api/wan/";
const RESULT_PATH = "/api/wan-result";
const WORKSPACE_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const API_PATH_PATTERN = /^\/api\/v1\/(?:services\/aigc\/video-generation\/video-synthesis|tasks\/[A-Za-z0-9-]{1,80})$/;
const FORWARDED_REQUEST_HEADERS = ["authorization", "content-type", "x-dashscope-async"];
const MAX_BODY = 32 * 1024 * 1024; // a first-frame image may be sent as a base64 data URI
const MAX_RESULT_REDIRECTS = 5;

// Result files are signed OSS links on Alibaba Cloud storage hosts. Returns the
// parsed URL when it is one, otherwise null.
export function parseResultUrl(value) {
  let target;
  try {
    target = new URL(value);
  } catch {
    return null;
  }
  if (target.protocol !== "https:" || !/(^|\.)aliyuncs\.com$/i.test(target.hostname)) return null;
  return target;
}

export function resolveWanHost(region, workspaceId) {
  const entry = WAN_REGIONS[region];
  if (!entry) return null;
  if (workspaceId && workspaceId !== "-") {
    return WORKSPACE_PATTERN.test(workspaceId) ? `${workspaceId.toLowerCase()}.${region}.maas.aliyuncs.com` : null;
  }
  return entry.legacyHost || null;
}

// Returns the upstream URL for a relay request, or null if it is not allowed.
export function resolveWanTarget(rawUrl) {
  const url = new URL(rawUrl, "http://relay.local");
  if (url.pathname === RESULT_PATH) {
    const target = parseResultUrl(url.searchParams.get("url") || "");
    return target ? { kind: "result", href: target.href } : null;
  }
  if (!url.pathname.startsWith(API_PREFIX)) return null;
  const [region, workspaceId, ...rest] = url.pathname.slice(API_PREFIX.length).split("/");
  const host = resolveWanHost(region, workspaceId);
  const path = `/${rest.join("/")}`;
  if (!host || !API_PATH_PATTERN.test(path)) return null;
  return { kind: "api", href: `https://${host}${path}` };
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request body too large."), { status: 413 });
    chunks.push(chunk);
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

// Downloads a result file, following redirects one hop at a time so every
// destination is checked against the same Alibaba Cloud allowlist: the relay
// must never fetch a host it would refuse if the caller had asked for it.
async function fetchResult(fetchImpl, href) {
  let current = href;
  for (let hop = 0; ; hop += 1) {
    const response = await fetchImpl(current, { method: "GET", headers: {}, redirect: "manual" });
    if (response.status < 300 || response.status >= 400 || response.status === 304) return response;
    try { await response.body?.cancel(); } catch { /* the redirect body is not needed */ }
    const location = response.headers.get("location");
    let next;
    try {
      next = location ? parseResultUrl(new URL(location, current).href) : null;
    } catch {
      next = null;
    }
    if (!next || hop >= MAX_RESULT_REDIRECTS) {
      throw Object.assign(new Error("Result redirect rejected."), { status: 502, code: "RelayRejected" });
    }
    current = next.href;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

// Node http handler. Returns false when the request is not for the relay.
export async function handleWanProxy(req, res, { fetchImpl = fetch } = {}) {
  const pathname = (req.url || "").split("?")[0];
  if (!pathname.startsWith(API_PREFIX) && pathname !== RESULT_PATH) return false;
  const target = resolveWanTarget(req.url || "");
  if (!target) {
    sendJson(res, 400, { code: "RelayRejected", message: "This Wan relay only forwards Alibaba Cloud Model Studio requests." });
    return true;
  }
  const method = target.kind === "result" ? "GET" : req.method;
  if (!["GET", "POST"].includes(method)) {
    sendJson(res, 405, { code: "MethodNotAllowed", message: "Only GET and POST are relayed." });
    return true;
  }
  try {
    const headers = {};
    if (target.kind === "api") {
      for (const name of FORWARDED_REQUEST_HEADERS) {
        if (req.headers[name]) headers[name] = String(req.headers[name]);
      }
    }
    const body = method === "POST" ? await readBody(req) : undefined;
    const upstream = target.kind === "result"
      ? await fetchResult(fetchImpl, target.href)
      : await fetchImpl(target.href, { method, headers, body, redirect: "manual" });
    const responseHeaders = { "Cache-Control": "no-store" };
    const type = upstream.headers.get("content-type");
    if (type) responseHeaders["Content-Type"] = type;
    const length = upstream.headers.get("content-length");
    if (length) responseHeaders["Content-Length"] = length;
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) responseHeaders["Retry-After"] = retryAfter;
    res.writeHead(upstream.status, responseHeaders);
    if (upstream.body) {
      for await (const chunk of upstream.body) res.write(chunk);
    }
    res.end();
  } catch (error) {
    if (res.headersSent) res.end();
    else if (error?.code === "RelayRejected") sendJson(res, 502, { code: "RelayRejected", message: "The result download redirected outside Alibaba Cloud, so the relay stopped." });
    else sendJson(res, error?.status || 502, { code: "RelayFailed", message: "Could not reach Alibaba Cloud Model Studio." });
  }
  return true;
}

// Vite plugin: the relay in `npm run dev` and `npm run preview`.
export function wanProxyPlugin() {
  const middleware = (req, res, next) => {
    handleWanProxy(req, res).then((handled) => { if (!handled) next(); }, next);
  };
  return {
    name: "timeline-studio-wan-proxy",
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
