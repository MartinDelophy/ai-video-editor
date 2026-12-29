import assert from "node:assert/strict";
import test from "node:test";
import wan, { config } from "../netlify/edge-functions/wan.js";
import { MAX_BODY, resolveWanTarget } from "./wan-target.mjs";

const site = "https://editor.example";
const tasks = "/api/wan/ap-southeast-1/-/api/v1/tasks/demo";
const generate = "/api/wan/cn-beijing/-/api/v1/services/aigc/video-generation/video-synthesis";
const video =
  "https://dashscope-result-sgp.oss-ap-southeast-1.aliyuncs.com/file.mp4?Expires=1&Signature=abcd%2B";
const resultPath = "/api/wan-result";
const request = (path, headers = {}, options = {}) =>
  new Request(site + path, { headers, ...options });
const result = (url = video) =>
  request(resultPath, {
    "X-Wan-Result": encodeURIComponent(url),
    Authorization: "Bearer test",
    Cookie: "ignored",
  });

test("edge routes are restricted to same-origin Wan calls with the correct verb and content type", async (t) => {
  assert.deepEqual(config.path, ["/api/wan/*", resultPath]);
  const upstream = t.mock.method(globalThis, "fetch", async () =>
    assert.fail("unexpected upstream"),
  );
  const auth = { Authorization: "Bearer test" };
  for (const [req, code] of [
    [request(tasks), 401],
    [request(tasks, { ...auth, Origin: "https://somewhere.example" }), 403],
    [request(tasks, { ...auth, "Sec-Fetch-Site": "cross-site" }), 403],
    [request(tasks, auth, { method: "POST" }), 405],
    [request(generate, auth), 405],
    [request(generate, auth, { method: "POST", body: "x" }), 415],
    [
      request(
        generate,
        { ...auth, "Content-Type": "application/json", "Content-Length": String(MAX_BODY + 1) },
        { method: "POST" },
      ),
      413,
    ],
    [request(tasks.replace("ap-southeast-1", "not-a-region"), auth), 400],
    [request(resultPath + "?url=" + encodeURIComponent(video)), 403],
    [request(resultPath, { "X-Wan-Result": "%" }), 400],
    [result(video.split("?")[0]), 403],
    [result(video.replace("dashscope-result-sgp", "arbitrary-bucket")), 403],
    [result(video.replace(".com/", ".com:9443/")), 400],
    [result(video.replace("https://", "https://user@")), 400],
  ]) {
    const response = await wan(req);
    assert.equal(response.status, code, req.url);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
  assert.equal(upstream.mock.calls.length, 0);
  assert.equal(resolveWanTarget(tasks.replace("ap-southeast-1/-", "constructor/workspace")), null);
});

test("edge forwards only the API headers and preserves async task and rate-limit responses", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { code: "Throttling" },
      { status: 429, headers: { "Retry-After": "12", "Set-Cookie": "secret" } },
    ),
  );
  const body = JSON.stringify({ model: "happywan" });
  const req = request(
    generate,
    {
      origin: site,
      "Sec-Fetch-Site": "same-origin",
      Authorization: "Bearer test",
      Cookie: "ignored",
      "X-DashScope-Async": "enable",
      "Content-Type": "application/json",
    },
    { method: "POST", body },
  );
  const response = await wan(req);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "12");
  assert.equal(response.headers.has("Set-Cookie"), false);
  const [href, init] = upstream.mock.calls[0].arguments;
  assert.equal(
    href,
    "https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis",
  );
  assert.equal(init.redirect, "error");
  assert.deepEqual(
    [...init.headers.keys()],
    ["authorization", "content-type", "x-dashscope-async"],
  );
  assert.equal(await new Response(init.body).text(), body);
});

test("edge follows only validated video redirects and never forwards credentials or signatures as headers", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (href) => {
    if (href === video)
      return Response.redirect("https://other-bucket.oss-cn-beijing.aliyuncs.com/final.mp4", 307);
    return new Response("video-bytes", { headers: { "content-type": "video/mp4" } });
  });
  const response = await wan(result());
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "video-bytes");
  assert.equal(upstream.mock.calls.length, 2);
  for (const call of upstream.mock.calls) {
    const init = call.arguments[1];
    assert.equal(init.redirect, "manual");
    assert.equal(new Headers(init.headers).keys().next().done, true);
  }
});

test("edge blocks an untrusted second redirect and rejects a non-video response", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (href) =>
    Response.redirect(href === video ? new URL("/step", href) : "https://other.example/test", 302),
  );
  const response = await wan(result());
  assert.equal(response.status, 502);
  assert.equal((await response.json()).code, "RelayRejected");
  assert.equal(upstream.mock.calls.length, 2);
  upstream.mock.mockImplementation(
    async () => new Response("<html>oops</html>", { headers: { "content-type": "text/html" } }),
  );
  assert.equal((await wan(result())).status, 502);
  assert.equal((await wan(request(tasks, { Authorization: "Bearer test" }))).status, 502);
});
