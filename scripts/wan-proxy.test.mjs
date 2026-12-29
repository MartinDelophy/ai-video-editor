import assert from "node:assert/strict";
import test from "node:test";
import { handleWanProxy, resolveWanTarget } from "./wan-proxy.mjs";

const OSS = "https://dashscope-result-sgp.oss-ap-southeast-1.aliyuncs.com";
const resultRequest = (url) => ({ url: `/api/wan-result?url=${encodeURIComponent(url)}`, method: "GET", headers: {} });

// Fake upstream: answers each URL from `routes` and records what was fetched.
function upstream(routes) {
  const calls = [];
  const fetchImpl = async (href, init) => {
    calls.push({ href, redirect: init.redirect });
    const route = routes[href];
    if (!route) throw new Error(`unexpected fetch: ${href}`);
    return route.location
      ? new Response(null, { status: route.status || 302, headers: { location: route.location } })
      : new Response(route.body, { status: 200, headers: { "content-type": "video/mp4" } });
  };
  return { calls, fetchImpl };
}

function response() {
  const res = { status: 0, headers: {}, chunks: [], headersSent: false };
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers; res.headersSent = true; };
  res.write = (chunk) => { res.chunks.push(Buffer.from(chunk)); };
  res.end = (chunk) => { if (chunk) res.chunks.push(Buffer.from(chunk)); res.ended = true; };
  res.text = () => Buffer.concat(res.chunks).toString();
  return res;
}

test("API calls map to the regional Model Studio host", () => {
  assert.deepEqual(resolveWanTarget("/api/wan/ap-southeast-1/-/api/v1/services/aigc/video-generation/video-synthesis"), {
    kind: "api", href: "https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis",
  });
  assert.equal(resolveWanTarget("/api/wan/us-east-1/ws-Abc1/api/v1/tasks/abc-123").href, "https://ws-abc1.us-east-1.maas.aliyuncs.com/api/v1/tasks/abc-123");
});

test("the relay refuses anything that is not a Wan API call or an Alibaba result file", () => {
  assert.equal(resolveWanTarget("/api/wan/us-east-1/-/api/v1/tasks/x"), null, "US needs a workspace");
  assert.equal(resolveWanTarget("/api/wan/mars/-/api/v1/tasks/x"), null);
  assert.equal(resolveWanTarget("/api/wan/ap-southeast-1/evil.com%2F/api/v1/tasks/x"), null);
  assert.equal(resolveWanTarget("/api/wan/ap-southeast-1/-/api/v1/apps/x/completion"), null);
  assert.equal(resolveWanTarget("/api/wan/ap-southeast-1/-/api/v1/tasks/../../x"), null);
  assert.equal(resolveWanTarget("/api/wan-result?url=https%3A%2F%2Fevil.com%2Fv.mp4"), null);
  assert.equal(resolveWanTarget("/api/wan-result?url=https%3A%2F%2Faliyuncs.com.evil.com%2Fv.mp4"), null);
  assert.equal(resolveWanTarget("/api/wan-result?url=http%3A%2F%2Fx.aliyuncs.com%2Fv.mp4"), null);
  assert.equal(resolveWanTarget("/api/wan-result?url=https%3A%2F%2Fdashscope-result-sgp.oss-ap-southeast-1.aliyuncs.com%2Fv.mp4").kind, "result");
});

test("result downloads follow redirects that stay on Alibaba Cloud, checking each hop", async () => {
  const { calls, fetchImpl } = upstream({
    [`${OSS}/v.mp4`]: { location: "https://other-bucket.oss-cn-beijing.aliyuncs.com/v.mp4" },
    "https://other-bucket.oss-cn-beijing.aliyuncs.com/v.mp4": { location: "/final.mp4", status: 307 },
    "https://other-bucket.oss-cn-beijing.aliyuncs.com/final.mp4": { body: "video-bytes" },
  });
  const res = response();
  await handleWanProxy(resultRequest(`${OSS}/v.mp4`), res, { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(res.text(), "video-bytes");
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.redirect === "manual"), "the relay never lets fetch follow redirects by itself");
});

test("a result redirect off Alibaba Cloud is refused and never fetched", async () => {
  for (const location of ["https://evil.com/steal", "http://169.254.169.254/latest/meta-data/", "http://localhost:5173/", "https://aliyuncs.com.evil.com/x", "http://x.aliyuncs.com/v.mp4"]) {
    const { calls, fetchImpl } = upstream({ [`${OSS}/v.mp4`]: { location } });
    const res = response();
    await handleWanProxy(resultRequest(`${OSS}/v.mp4`), res, { fetchImpl });
    assert.equal(res.status, 502, location);
    assert.equal(JSON.parse(res.text()).code, "RelayRejected", location);
    assert.deepEqual(calls.map((call) => call.href), [`${OSS}/v.mp4`], `${location} was not fetched`);
  }
});

test("a redirect without a usable Location, or a redirect loop, is refused", async () => {
  const missing = upstream({ [`${OSS}/v.mp4`]: { location: "" } });
  missing.fetchImpl = async (href, init) => { missing.calls.push({ href, redirect: init.redirect }); return new Response(null, { status: 302 }); };
  const res = response();
  await handleWanProxy(resultRequest(`${OSS}/v.mp4`), res, { fetchImpl: missing.fetchImpl });
  assert.equal(res.status, 502);

  const loop = upstream({ [`${OSS}/a.mp4`]: { location: `${OSS}/b.mp4` }, [`${OSS}/b.mp4`]: { location: `${OSS}/a.mp4` } });
  const looped = response();
  await handleWanProxy(resultRequest(`${OSS}/a.mp4`), looped, { fetchImpl: loop.fetchImpl });
  assert.equal(looped.status, 502);
  assert.equal(JSON.parse(looped.text()).code, "RelayRejected");
  assert.equal(loop.calls.length, 6, "stops after the redirect limit");
});
