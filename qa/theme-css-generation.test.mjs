import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("generated startup theme CSS stays synchronized with runtime tokens", () => {
  const result = spawnSync(
    process.execPath,
    ["scripts/generate-theme-css.mjs", "--check"],
    { cwd: process.cwd(), encoding: "utf8" },
  );

  assert.equal(
    result.status,
    0,
    [result.stdout, result.stderr].filter(Boolean).join("\n"),
  );
});
