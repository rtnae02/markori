import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
test("the toolbar opens a bounded YouTube toggle popup without side-panel permission", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  assert.equal(manifest.action.default_popup, "popup.html");
  assert.equal(manifest.side_panel, undefined);
  assert.ok(!manifest.permissions.includes("sidePanel"));
  assert.equal(existsSync("sidepanel.html"), false);
  assert.doesNotMatch(readFileSync("src/background.ts", "utf8"), /sidePanel|setPanelBehavior/);
  assert.doesNotMatch(readFileSync("src/App.tsx", "utf8"), /Sidebar|MainPanel|LoginDialog|chrome\./);
});
