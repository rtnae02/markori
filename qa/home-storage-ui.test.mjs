import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const homeSource = readFileSync("src/pages/home-page.tsx", "utf8");
const homeCss = readFileSync("src/pages/home-page.css", "utf8");
const extensionSource = readFileSync("src/lib/extension.ts", "utf8");

test("Home displays live extension storage usage", () => {
  assert.match(homeSource, /id="home-db-btn"/);
  assert.match(homeSource, /className="home-gauge"/);
  assert.match(homeSource, /role="progressbar"/);
  assert.match(homeSource, /getExtensionStorageUsage/);
  assert.match(homeSource, /subscribeExtensionStorage/);
  assert.match(homeSource, /className="home-preview-note" role="status"/);
  assert.match(homeSource, /messages\.home\.previewNotice/);
  assert.match(
    homeCss,
    /\.home-preview-note\s*\{[^}]*font-size:\s*14px;[^}]*font-weight:\s*500;[^}]*text-align:\s*center;/s,
  );
  assert.doesNotMatch(homeSource, /EmptyState|Blocks|home-empty-state/);
  assert.doesNotMatch(homeCss, /home-empty-state/);
  assert.match(extensionSource, /getBytesInUse/);
  assert.match(extensionSource, /10 \* 1024 \* 1024/);
  assert.match(homeCss, /conic-gradient/);
  assert.match(homeCss, /--gauge-pct/);
});
