import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/options-app.tsx", "utf8");

test("options keeps only reusable shell preferences", () => {
  assert.match(source, /themeMode/);
  assert.match(source, /railTooltips/);
  assert.match(source, /type AppLanguage/);
  assert.match(source, /role="switch"/);
  assert.match(source, /aria-pressed=\{active\}/);
  assert.match(source, /loadThirdPartyLicenses/);
  assert.match(source, /activePanel === "licenses"/);
  assert.doesNotMatch(
    source,
    /account|support|toggleMode|native|calendar|planner|usage/i,
  );
});
