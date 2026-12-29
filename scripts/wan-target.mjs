export const WAN_REGIONS = Object.freeze({
  "ap-southeast-1": { label: "Singapore", legacyHost: "dashscope-intl.aliyuncs.com" },
  "us-east-1": { label: "US (Virginia)", legacyHost: "" },
  "cn-beijing": { label: "Beijing", legacyHost: "dashscope.aliyuncs.com" },
  "cn-hongkong": { label: "Hong Kong", legacyHost: "" },
  "ap-northeast-1": { label: "Japan", legacyHost: "" },
  "eu-central-1": { label: "Germany", legacyHost: "" },
});

export const API_PREFIX = "/api/wan/";
export const RESULT_PATH = "/api/wan-result";
const WORKSPACE_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const API_PATH_PATTERN =
  /^\/api\/v1\/(?:services\/aigc\/video-generation\/video-synthesis|tasks\/[A-Za-z0-9-]{1,80})$/;
export const FORWARDED_REQUEST_HEADERS = ["authorization", "content-type", "x-dashscope-async"];
export const MAX_BODY = 32 * 1024 * 1024; // a first-frame image may be sent as a base64 data URI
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
  if (
    target.protocol !== "https:" ||
    target.port ||
    target.username ||
    target.password ||
    !/^[a-z0-9-]+\.oss[-a-z0-9]*\.aliyuncs\.com$/i.test(target.hostname)
  )
    return null;
  return target;
}

export function resolveWanHost(region, workspaceId) {
  const entry = WAN_REGIONS[region];
  if (!Object.hasOwn(WAN_REGIONS, region)) return null;
  if (workspaceId && workspaceId !== "-") {
    return WORKSPACE_PATTERN.test(workspaceId)
      ? `${workspaceId.toLowerCase()}.${region}.maas.aliyuncs.com`
      : null;
  }
  return entry.legacyHost || null;
}

// Returns the upstream URL for a relay request, or null if it is not allowed.
export function resolveWanTarget(rawUrl, encodedResult) {
  const url = new URL(rawUrl, "http://relay.local");
  if (url.pathname === RESULT_PATH) {
    let value = url.searchParams.get("url") || "";
    if (encodedResult) {
      try {
        value = decodeURIComponent(encodedResult);
      } catch {
        return null;
      }
    }
    const target = parseResultUrl(value);
    return target ? { kind: "result", href: target.href } : null;
  }
  if (!url.pathname.startsWith(API_PREFIX)) return null;
  const [region, workspaceId, ...rest] = url.pathname.slice(API_PREFIX.length).split("/");
  const host = resolveWanHost(region, workspaceId);
  const path = `/${rest.join("/")}`;
  if (!host || !API_PATH_PATTERN.test(path)) return null;
  return { kind: "api", href: `https://${host}${path}` };
}

// Downloads a result file, following redirects one hop at a time so every
// destination is checked against the same Alibaba Cloud allowlist: the relay
// must never fetch a host it would refuse if the caller had asked for it.
export async function fetchResult(fetchImpl, href, signal) {
  let current = href;
  for (let hop = 0; ; hop += 1) {
    const response = await fetchImpl(current, {
      method: "GET",
      headers: {},
      redirect: "manual",
      signal,
    });
    if (response.status < 300 || response.status >= 400 || response.status === 304) return response;
    try {
      await response.body?.cancel();
    } catch {
      /* the redirect body is not needed */
    }
    const location = response.headers.get("location");
    let next;
    try {
      next = location ? parseResultUrl(new URL(location, current).href) : null;
    } catch {
      next = null;
    }
    if (!next || hop >= MAX_RESULT_REDIRECTS) {
      throw Object.assign(new Error("Result redirect rejected."), {
        status: 502,
        code: "RelayRejected",
      });
    }
    current = next.href;
  }
}
