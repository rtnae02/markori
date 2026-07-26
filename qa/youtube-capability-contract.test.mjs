import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
const viteSource = readFileSync("vite.config.ts", "utf8");
const appSource = readFileSync("src/App.tsx", "utf8");
const sidebarSource = readFileSync("src/components/sidebar.tsx", "utf8");
const contentScriptSource = readFileSync(
  "src/plugins/youtube/content-script.ts",
  "utf8",
);
const folderSource = readFileSync(
  "src/plugins/youtube/runtime/folder.ts",
  "utf8",
);
const chromeSource = readFileSync(
  "src/plugins/youtube/runtime/chrome.ts",
  "utf8",
);
const modelSource = readFileSync(
  "src/plugins/youtube/runtime/model.ts",
  "utf8",
);
const watchedSource = readFileSync(
  "src/plugins/youtube/runtime/watched.ts",
  "utf8",
);

test("the manifest grants host-page access only to desktop YouTube", () => {
  assert.deepEqual(manifest.permissions, ["sidePanel", "storage"]);
  assert.equal(Object.hasOwn(manifest, "host_permissions"), false);
  assert.equal(Object.hasOwn(manifest, "optional_host_permissions"), false);
  assert.equal(Object.hasOwn(manifest, "web_accessible_resources"), false);
  assert.deepEqual(manifest.content_scripts, [
    {
      matches: ["https://www.youtube.com/*"],
      js: ["content-scripts/youtube.js"],
      run_at: "document_idle",
      all_frames: false,
    },
  ]);
});

test("the YouTube runtime builds as one fixed content-script entry", () => {
  assert.match(
    viteSource,
    /youtube:\s*path\.resolve\(__dirname,\s*"src\/plugins\/youtube\/content-script\.ts"\)/,
  );
  assert.match(
    viteSource,
    /chunkInfo\.name === "youtube"[\s\S]*?"content-scripts\/youtube\.js"/,
  );
});

test("the approved features have isolated lifecycle and storage keys", () => {
  for (const key of ["plugin_youtube_enabled", "yt_watched_enabled"]) {
    assert.match(modelSource, new RegExp(key));
  }
  assert.match(contentScriptSource, /YOUTUBE_FOLDER_ENABLED_KEY/);
  assert.match(contentScriptSource, /YOUTUBE_WATCHED_ENABLED_KEY/);
  assert.match(contentScriptSource, /subscribeYoutubeStorage/);
  assert.match(contentScriptSource, /mountYoutubeFolder/);
  assert.match(contentScriptSource, /mountYoutubeWatched/);
  assert.doesNotMatch(contentScriptSource, /scripting|tabs|nativeMessaging/);

  assert.match(folderSource, /https:\/\/www\.youtube\.com\/youtubei\/v1\//);
  assert.match(folderSource, /credentials:\s*"include"/);
  assert.match(folderSource, /readYoutubeStorage|writeYoutubeStorage/);
  assert.doesNotMatch(folderSource, /\bchrome\./);
  assert.match(folderSource, /__irudaYoutubeFolderCleanup/);

  assert.match(watchedSource, /YOUTUBE_WATCHED_IDS_KEY/);
  assert.match(watchedSource, /YOUTUBE_WATCHED_OVERLAY_KEY/);
  assert.match(modelSource, /ytwl_watched_ids/);
  assert.match(modelSource, /ytwl_overlay_mode/);
  assert.match(watchedSource, /readYoutubeStorage|writeYoutubeStorage/);
  assert.doesNotMatch(watchedSource, /\bchrome\./);
  assert.match(watchedSource, /__irudaYoutubeWatchedCleanup/);
  assert.doesNotMatch(watchedSource, /GET_NOTED_URLS|downloaded|native/);

  assert.match(chromeSource, /chrome\.storage\?\.local/);
});

test("the Side Rail activates a real YouTube settings surface", () => {
  assert.match(appSource, /useState<SidebarSelectableMenuId>\("home"\)/);
  assert.match(appSource, /selectedMenu={selectedMenu}/);
  assert.match(appSource, /onSelectMenu={setSelectedMenu}/);
  assert.match(sidebarSource, /SidebarSelectableMenuId = "home" \| "youtube"/);
  assert.match(sidebarSource, /onClick={\(\) => onSelectMenu\("youtube"\)}/);
  assert.doesNotMatch(sidebarSource, /label={messages\.sidebar\.labels\.youtube}[\s\S]*?disabled/);
});
