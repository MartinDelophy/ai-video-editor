import { test } from "node:test";
import assert from "node:assert/strict";
import { waitForAnnaVideoJob, generateAnnaVideo } from "./annaRuntime.js";

test("video polling tolerates a short disconnect without creating a new charged request", async () => {
  const jobs = [], delays = [];
  const result = await waitForAnnaVideoJob("existing", {
    getJob: async id => {
      jobs.push(id);
      if (jobs.length === 1) throw new TypeError("Failed to fetch");
      if (jobs.length === 2) throw Object.assign(new Error(), { code: "timeout" });
      return { jobId: id, state: jobs.length === 3 ? "running" : "succeeded" };
    },
    delay: async ms => delays.push(ms),
  });
  assert.equal(result.state, "succeeded");
  assert.deepEqual(jobs, Array(4).fill("existing"));
  assert.deepEqual(delays, [1500, 3000, 3000]);
});

test("video status retries are bounded, stoppable and limited to transient read failures", async () => {
  let attempts = 0;
  const getJob = async () => { attempts++; throw new TypeError("Failed to fetch"); };
  await assert.rejects(waitForAnnaVideoJob("live", { getJob, delay: async () => {} }), TypeError);
  assert.equal(attempts, 3);
  const controller = new AbortController();
  await assert.rejects(waitForAnnaVideoJob("live", {
    getJob, signal: controller.signal, delay: async () => controller.abort(),
  }), { code: "cancelled" });
  assert.equal(attempts, 4);
  await assert.rejects(waitForAnnaVideoJob("live", {
    getJob: async () => { throw Object.assign(new Error(), { code: "not_granted" }); },
    delay: () => assert.fail("permission errors must not poll again"),
  }), { code: "not_granted" });
});

test("terminal statuses release the job and results from other jobs are rejected", async () => {
  for (const state of ["failed", "cancelled", "expired"]) {
    await assert.rejects(waitForAnnaVideoJob("old", { getJob: async () => ({ state }) }), { code: "video_failed" });
  }
  await assert.rejects(waitForAnnaVideoJob("old", {
    getJob: async () => { throw Object.assign(new Error(), { code: -32125 }); },
  }), { code: "video_failed" });
  await assert.rejects(waitForAnnaVideoJob("old", {
    getJob: async () => ({ jobId: "other", state: "succeeded" }),
  }), { code: "invalid_result" });
});

test("an accidental whole-video reference is rejected before uploading or generating", async () => {
  await assert.rejects(generateAnnaVideo({
    prompt: "example", referenceBlob: new Blob(["fixture"], { type: "video/mp4" }),
  }), { code: "invalid_assets" });
});
