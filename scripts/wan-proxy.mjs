// Same-origin relay for Alibaba Cloud Model Studio (Wan video generation).
// DashScope does not document browser CORS, and the editor runs with
// Cross-Origin-Embedder-Policy: require-corp, so the browser calls
//   /api/wan/<region>/<workspaceId or ->/api/v1/...   (API calls)
//   /api/wan-result with the X-Wan-Result header   (result video download)
// and this relay forwards them. It only ever talks to Alibaba Cloud hosts, keeps
// no state, and never stores or logs the API key (it is forwarded per request).

import { API_PREFIX, RESULT_PATH, FORWARDED_REQUEST_HEADERS, MAX_BODY, resolveWanTarget, fetchResult } from "./wan-target.mjs";
export { parseResultUrl, resolveWanHost, resolveWanTarget, WAN_REGIONS } from "./wan-target.mjs";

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

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

// Node http handler. Returns false when the request is not for the relay.
export async function handleWanProxy(req, res, { fetchImpl = fetch } = {}) {
  const pathname = (req.url || "").split("?")[0];
  if (!pathname.startsWith(API_PREFIX) && pathname !== RESULT_PATH) return false;
  const target = resolveWanTarget(req.url || "", req.headers["x-wan-result"]);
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
