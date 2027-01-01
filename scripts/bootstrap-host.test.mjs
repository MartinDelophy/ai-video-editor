import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the Windows bootstrap script parses in Windows PowerShell 5.1", async () => {
  const source = await readFile(
    new URL("../skills/edit-timeline-studio/scripts/bootstrap-host.ps1", import.meta.url),
  );
  // 5.1 reads a script without a BOM in the ANSI code page, so only ASCII is safe.
  const line = source.subarray(0, source.findIndex((byte) => byte > 0x7f) + 1)
    .toString("latin1").split("\n").length;
  assert.ok(source.every((byte) => byte <= 0x7f), `non-ASCII character on line ${line}`);
});
