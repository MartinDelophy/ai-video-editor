import {
  FORWARDED_REQUEST_HEADERS,
  MAX_BODY,
  fetchResult,
  RESULT_PATH,
  resolveWanTarget,
} from "../../scripts/wan-target.mjs";

export const config = { path: ["/api/wan/*", RESULT_PATH] };

const noStore = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
function failure(status, code = "RelayRejected") {
  return Response.json({ code }, { status, headers: noStore });
}

// Same routing policy as the local server. Only the API receives the session
// key. The result request streams a signed DashScope OSS video without cookies.
export default async function wan(request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if ((origin && origin !== url.origin) || (site && site !== "same-origin") || url.search)
    return failure(403);
  const target = resolveWanTarget(url.href, request.headers.get("x-wan-result"));
  if (!target) return failure(400);
  const post = target.kind === "api" && url.pathname.endsWith("/video-synthesis");
  if (request.method !== (post ? "POST" : "GET")) return failure(405);
  const headers = new Headers();
  if (target.kind === "api") {
    if (!/^Bearer \S+$/i.test(request.headers.get("authorization") || ""))
      return failure(401, "InvalidApiKey");
    if (post && !request.headers.get("content-type")?.startsWith("application/json"))
      return failure(415);
    if (post && Number(request.headers.get("content-length")) > MAX_BODY) return failure(413);
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
  } else {
    const result = new URL(target.href);
    if (
      !result.hostname.startsWith("dashscope") ||
      (!result.searchParams.get("Signature") && !result.searchParams.get("x-oss-signature"))
    )
      return failure(403);
  }
  try {
    const upstream =
      target.kind === "result"
        ? await fetchResult(fetch, target.href, request.signal)
        : await fetch(target.href, {
            method: request.method,
            headers,
            body: post ? request.body : undefined,
            redirect: "error",
            signal: request.signal,
          });
    const type = upstream.headers.get("content-type") || "";
    if (
      target.kind === "result" &&
      (!upstream.ok || !/^(video\/|application\/octet-stream)/i.test(type))
    )
      return failure(502, "RelayFailed");
    if (target.kind === "api" && !type.includes("json")) return failure(502, "RelayFailed");
    const outgoing = new Headers(noStore);
    outgoing.set("Content-Type", type);
    const retry = upstream.headers.get("retry-after");
    if (retry) outgoing.set("Retry-After", retry);
    return new Response(upstream.body, { status: upstream.status, headers: outgoing });
  } catch (error) {
    return failure(502, error?.code === "RelayRejected" ? "RelayRejected" : "RelayFailed");
  }
}
