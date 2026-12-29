import assert from "node:assert/strict";
import test from "node:test";
import { resolveWanTarget } from "./wan-proxy.mjs";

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
