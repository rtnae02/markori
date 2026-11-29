import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const retiredPaths = [
  "src/content-toggle.ts",
  "src/components/auth-dialog.tsx",
  "src/components/auth-dialog.css",
  "src/pages/calendar-page.tsx",
  "src/pages/planner-page.tsx",
  "src/pages/usage-report-page.tsx",
  "src/pages/usage-report-domain.ts",
  "src/background/content-feature-injection-policy.ts",
  "src/background/content-feature-registry.ts",
  "src/background/domain",
  "src/lib/account-snapshot.ts",
  "src/lib/auth-error-message.ts",
  "src/lib/auth-session-migration.ts",
  "src/lib/auth-session-private-store.ts",
  "src/lib/auth-session-refresh.ts",
  "src/lib/auth-session-revoke.ts",
  "src/lib/auth-session.ts",
  "src/lib/browser.ts",
  "src/lib/google-auth.ts",
  "src/lib/supabase-config.ts",
  "scripts/release-auth-guard.mjs",
];

const forbiddenRuntimeTerms = [
  "calendar",
  "planner",
  "usage-report",
  "screenTime",
  "content-toggle",
];

test("the extension keeps the reusable shell, approved YouTube capability, and Native Host baseline", () => {
  for (const path of retiredPaths) {
    assert.equal(existsSync(path), false, `${path} must be removed from the shell baseline`);
  }

  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  assert.deepEqual(manifest.permissions, [

    "storage",
  ]);
  assert.deepEqual(manifest.optional_permissions, ["nativeMessaging"]);
  assert.deepEqual(
    manifest.host_permissions,
    undefined,
  );
  assert.deepEqual(
    manifest.content_scripts?.flatMap((entry) => entry.matches ?? []),
    ["https://www.youtube.com/*"],
  );

  const shippedSources = [
    readFileSync("src/background.ts", "utf8"),
    readFileSync("src/App.tsx", "utf8"),
    readFileSync("src/components/main-panel.tsx", "utf8"),
    readFileSync("src/components/sidebar.tsx", "utf8"),
    readFileSync("src/extension-settings.tsx", "utf8"),
    readFileSync("src/i18n/messages.ts", "utf8"),
    readFileSync("src/lib/note-folders.ts", "utf8"),
    readFileSync("src/pages/home-page.tsx", "utf8"),
    readFileSync("vite.config.ts", "utf8"),
  ].join("\n");

  for (const term of forbiddenRuntimeTerms) {
    assert.equal(
      shippedSources.includes(term),
      false,
      `shell runtime must not retain ${term}`,
    );
  }

  const backgroundSource = readFileSync("src/background.ts", "utf8");
  assert.doesNotMatch(backgroundSource, /sidePanel|setPanelBehavior/);
  assert.equal(manifest.action.default_popup, "popup.html");
  assert.equal(manifest.side_panel, undefined);
  assert.match(backgroundSource, /createNoteFoldersMessageHandler/);
  assert.doesNotMatch(backgroundSource, /pingIrudaNativeHost/);
  assert.doesNotMatch(backgroundSource, /connectNative|sendNativeMessage/);
});
