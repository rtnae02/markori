import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/extension-settings.tsx", "utf8");
const appSource = readFileSync("src/App.tsx", "utf8");

test("shell settings expose display, help, and license surfaces", () => {
  assert.match(source, /themeMode/);
  assert.doesNotMatch(source, /getAuthAccount|signOut|LoginDialog|messages\.login/);
  assert.match(source, /type AppLanguage/);
  assert.match(source, /aria-pressed=\{options.themeMode === mode\}/);
  assert.match(source, /aria-haspopup="listbox"/);
  assert.match(source, /role="listbox"/);
  assert.match(source, /role="option"/);
  assert.match(source, /data-floating-surface="true"/);
  assert.match(source, /href="licenses.html"/);
  assert.match(readFileSync("src/licenses-page.tsx", "utf8"), /loadThirdPartyLicenses/);
  assert.doesNotMatch(source, /activePanel|NavigationButton/);
  assert.match(source, /href=\{IRUDA_WEBSITE_URL\}/);
  assert.match(readFileSync("src/lib/support-links.ts", "utf8"), /https:\/\/iruda\.app\//);
  assert.match(readFileSync("src/lib/support-links.ts", "utf8"), /DESKTOP_APP_URL = "https:\/\/github\.com\/rtnae02\/youtube_note"/);
  assert.match(readFileSync("src/App.tsx", "utf8"), /href=\{DESKTOP_APP_URL\}/);
  assert.match(source, /mailto:hello@iruda\.app/);
  assert.match(source, /href=\{IRUDA_COFFEE_URL\}/);
  assert.match(readFileSync("src/lib/support-links.ts", "utf8"), /https:\/\/github\.com\/sponsors\/rtnae02/);
  assert.doesNotMatch(source, /railTooltips|role="switch"/);
  assert.doesNotMatch(
    source,
    /toggleMode|native|calendar|planner|usage/i,
  );
  assert.doesNotMatch(source, /chrome\./);
  assert.match(source, /document\.documentElement\.lang = options\.lang/);
  assert.match(appSource, /document\.documentElement\.lang = options\.lang/);
});
