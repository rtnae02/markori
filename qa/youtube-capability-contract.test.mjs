import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
const viteSource = readFileSync("vite.config.ts", "utf8");
const appSource = readFileSync("src/App.tsx", "utf8");
const sidebarSource = readFileSync("src/components/sidebar.tsx", "utf8");
const youtubePageSource = readFileSync("src/pages/youtube-page.tsx", "utf8");
const contentScriptSource = readFileSync(
  "src/plugins/youtube/content-script.ts",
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
const shortsToWatchSource = readFileSync(
  "src/plugins/youtube/runtime/shorts-to-watch.ts",
  "utf8",
);
const cleanSource = readFileSync(
  "src/plugins/youtube/runtime/clean.ts",
  "utf8",
);
const screenshotSource = readFileSync(
  "src/plugins/youtube/runtime/screenshot.ts",
  "utf8",
);
const playerControlsSource = readFileSync(
  "src/plugins/youtube/runtime/player-controls.ts",
  "utf8",
);
const shortsActionsSource = readFileSync(
  "src/plugins/youtube/runtime/shorts-actions.ts",
  "utf8",
);
const transcriptSource = readFileSync(
  "src/plugins/youtube/runtime/transcript.ts",
  "utf8",
);
const transcriptModelSource = readFileSync(
  "src/plugins/youtube/runtime/transcript-model.ts",
  "utf8",
);
const transcriptSettingsSource = readFileSync(
  "src/plugins/youtube/transcript-settings-model.ts",
  "utf8",
);
const transcriptBridgeSource = readFileSync(
  "src/plugins/youtube/runtime/transcript-bridge.ts",
  "utf8",
);
const transcriptFilenameSource = readFileSync(
  "src/plugins/youtube/runtime/transcript-filename.ts",
  "utf8",
);
const transcriptExtractionSource = readFileSync(
  "src/lib/youtube-transcript-extraction.ts",
  "utf8",
);
const noteFoldersSource = readFileSync("src/lib/note-folders.ts", "utf8");
const backgroundSource = readFileSync("src/background.ts", "utf8");

test("the manifest grants only the approved YouTube page scopes", () => {
  assert.deepEqual(manifest.permissions, [

    "storage",
  ]);
  assert.deepEqual(manifest.optional_permissions, ["nativeMessaging"]);
  assert.deepEqual(
    manifest.host_permissions,
    undefined,
  );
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
  for (const key of [
    "yt_registration_enabled",
    "yt_shorts_to_watch_enabled",
    "plugin_youtube_clean_enabled",
    "yt_screenshot_enabled",
    "yt_transcript_enabled",
    "yt_transcript_actions_enabled",
  ]) {
    assert.match(modelSource, new RegExp(key));
  }
  for (const mount of [
    "mountYoutubeRegistration",
    "mountYoutubeShortsToWatch",
    "mountYoutubeClean",
    "mountYoutubeScreenshot",
    "mountYoutubeTranscript",
    "mountYoutubeTranscriptBridge",
  ]) {
    assert.match(contentScriptSource, new RegExp(mount));
  }
  assert.match(contentScriptSource, /subscribeYoutubeStorage/);
  assert.match(contentScriptSource, /STARTUP_SYNC_RETRY_DELAYS/);
  assert.match(contentScriptSource, /feature\.mount\(language\)/);
  assert.match(
    contentScriptSource,
    /Feature startup is isolated[\s\S]*?feature\.cleanup = null/,
  );
  assert.match(contentScriptSource, /window\.addEventListener\("pageshow"/);
  assert.match(contentScriptSource, /"yt-navigate-finish"/);
  assert.match(chromeSource, /YOUTUBE_STORAGE_READ_RETRY_DELAYS/);
  assert.match(chromeSource, /runtime\?\.lastError\?\.message/);
  assert.match(contentScriptSource, /runtime\/url-selector/);
  assert.doesNotMatch(contentScriptSource, /scripting|tabs|nativeMessaging/);

  for (const removedSource of [
    "src/plugins/youtube/runtime/folder.ts",
    "src/plugins/youtube/runtime/profile-snapshot.ts",
    "src/plugins/youtube/runtime/modal-design-tokens.ts",
    "src/plugins/youtube/runtime/youtube-account.ts",
  ]) {
    assert.equal(existsSync(removedSource), false);
  }
  assert.doesNotMatch(contentScriptSource, /mountYoutubeFolder|YOUTUBE_FOLDER/);
  assert.doesNotMatch(modelSource, /plugin_youtube_enabled|yt_folder/);

  assert.equal(existsSync("src/plugins/youtube/runtime/watched.ts"), false);
  for (const source of [modelSource, contentScriptSource,
    readFileSync("src/plugins/youtube/runtime/registration.ts", "utf8"),
    readFileSync("src/plugins/youtube/runtime/url-selector.ts", "utf8"),
    readFileSync("src/plugins/youtube/preferences.ts", "utf8"),
    readFileSync("src/plugins/youtube/registration-settings.tsx", "utf8")]) {
    assert.doesNotMatch(source, /watched|Watched|WATCHED|ytwl_/);
  }
  assert.match(backgroundSource, /cleanupYoutubeWatched/);

  assert.match(shortsToWatchSource, /\/watch\?v=/);
  assert.match(shortsActionsSource, /reel-action-bar-view-model/);
  assert.match(shortsActionsSource, /ytSpecButtonShapeWithLabelLabel/);
  assert.match(shortsActionsSource, /data-iruda-youtube-shorts-action-for/);
  assert.match(shortsActionsSource, /getComputedStyle\(templateButton\)\.color/);
  assert.match(shortsToWatchSource, /__irudaYoutubeShortsToWatchCleanup/);
  assert.match(shortsToWatchSource, /ytSpecButtonShapeNextIcon/);
  assert.match(shortsToWatchSource, /yt-touch-feedback-shape/);
  assert.match(shortsToWatchSource, /event\.stopPropagation\(\)/);
  assert.doesNotMatch(shortsToWatchSource, /\bchrome\./);

  for (const key of [
    "hideShorts",
    "hideComments",
    "hideHomePage",
    "hideRelated",
  ]) {
    assert.match(modelSource, new RegExp(key));
  }
  for (const option of [
    "hideShorts",
    "hideComments",
    "hideHomeFeed",
    "hideRelated",
  ]) {
    assert.match(cleanSource, new RegExp(option));
  }
  assert.match(cleanSource, /readYoutubeStorage|subscribeYoutubeStorage/);
  assert.match(cleanSource, /__irudaYoutubeCleanCleanup/);
  assert.doesNotMatch(cleanSource, /removeChild|querySelector[^;]+\.remove\(\)|\bchrome\./);

  assert.match(screenshotSource, /canvas\.toBlob/);
  assert.match(screenshotSource, /image\/png/);
  assert.match(screenshotSource, /__irudaYoutubeScreenshotCleanup/);
  assert.match(screenshotSource, /insertYoutubePlayerButton/);
  assert.match(screenshotSource, /insertShortsAction/);
  assert.match(screenshotSource, /shortLabel/);
  assert.match(screenshotSource, /ytd-reel-video-renderer\[is-active\]/);
  assert.match(screenshotSource, /video\.closest\("ytd-shorts"\)/);
  assert.match(screenshotSource, /visibleViewportArea/);
  assert.match(screenshotSource, /waitForYoutubeScreenshotVideo/);
  assert.match(playerControlsSource, /ytp-right-controls-left/);
  assert.match(playerControlsSource, /ytp-subtitles-button/);
  assert.match(playerControlsSource, /data\.tooltipTargetId|dataset\.tooltipTargetId/);
  assert.doesNotMatch(
    screenshotSource,
    /captureVisibleTab|CAPTURE_VISIBLE|\bchrome\./,
  );

  assert.equal(existsSync("src/plugins/youtube/runtime/native-transcript.ts"), false);
  assert.doesNotMatch(contentScriptSource, /mountYoutubeNativeTranscript|YOUTUBE_NATIVE_TRANSCRIPT_ENABLED_KEY/);

  assert.match(transcriptSource, /credentials:\s*"include"/);
  assert.match(transcriptSource, /ytInitialPlayerResponse/);
  assert.match(transcriptSource, /youtubei\/v1\/get_transcript/);
  assert.match(transcriptSource, /extractVisibleTranscript/);
  assert.match(transcriptSource, /panel\.getClientRects\(\)\.length === 0/);
  assert.match(transcriptSource, /segment\.getClientRects\(\)\.length === 0/);
  assert.match(
    transcriptSource,
    /fetchCaptionItems\(track, videoId, signal\)\.catch/,
  );
  assert.match(transcriptSource, /REQUEST_RETRY_DELAYS/);
  assert.match(transcriptSource, /PANEL_RETRY_DELAYS/);
  assert.match(
    transcriptSource,
    /performance\.getEntriesByType\("resource"\)/,
  );
  assert.match(transcriptSource, /searchParams\.set\("pot", proofToken\)/);
  assert.match(transcriptSource, /DEFAULT_WEB_CLIENT_VERSION/);
  assert.match(transcriptSource, /__irudaYoutubeTranscriptCleanup/);
  assert.match(
    transcriptSource,
    /iruda-youtube-native-transcript-actions/,
  );
  assert.match(
    transcriptSource,
    /ytd-engagement-panel-title-header-renderer #visibility-button/,
  );
  assert.match(transcriptSource, /syncNativePanelActions/);
  assert.match(transcriptSource, /restorePanelActions/);
  assert.match(transcriptSource, /insertShortsAction/);
  assert.match(transcriptSource, /SHORTS_DIALOG_ID/);
  assert.match(transcriptSource, /output:\s*"copy"/);
  assert.match(transcriptSource, /copyString\(exported\.copyText\)/);
  assert.doesNotMatch(transcriptSource, /recordTranscriptCopy|YOUTUBE_TRANSCRIPT_BADGE|YOUTUBE_TRANSCRIPT_EXTRACTED/);
  assert.match(transcriptSource, /createTranscriptMarkdownFilename/);
  assert.doesNotMatch(
    transcriptSource,
    /sanitizeFilename\([^)]*title[^)]*\)[^\n]*videoId/,
  );
  assert.match(transcriptSource, /shortCopyFallback/);
  assert.match(transcriptSource, /SETTINGS_DIALOG_ID/);
  assert.match(transcriptSource, /createTranscriptSettingsDialog/);
  assert.match(transcriptSource, /MAX_YOUTUBE_TRANSCRIPT_PROMPTS/);
  assert.match(transcriptSource, /writeYoutubeStorage/);
  assert.match(transcriptSource, /subscribeYoutubeStorage/);
  assert.match(transcriptSource, /shortLabel/);
  assert.match(transcriptSource, /html\[dark\] #\$\{PANEL_ID\}/);
  assert.match(transcriptModelSource, /url\.hostname === "www\.youtube\.com"/);
  assert.match(transcriptModelSource, /formatYoutubeTranscriptOutput/);
  assert.match(transcriptSettingsSource, /yt_transcript_settings_v1/);
  assert.match(transcriptSettingsSource, /MAX_YOUTUBE_TRANSCRIPT_PROMPTS = 5/);
  assert.match(transcriptSettingsSource, /MAX_YOUTUBE_TRANSCRIPT_PROMPT_LENGTH = 5_000/);
  assert.doesNotMatch(
    transcriptSource,
    /storage\.sync|nativeMessaging|sendNativeMessage|localhost|127\.0\.0\.1|\bchrome\./,
  );

  assert.doesNotMatch(transcriptBridgeSource, /BADGE|OVERLAY|MutationObserver|scanBadges|THUMBNAIL_SETTINGS|actionOutputSettings/);
  assert.equal(existsSync("src/plugins/youtube/runtime/transcript-thumbnail-settings-model.ts"), false);
  assert.equal(
    existsSync("src/plugins/youtube/runtime/assets/globe-icon-black.ico"),
    true,
  );
  assert.equal(
    existsSync("src/plugins/youtube/runtime/assets/globe-icon-white.ico"),
    true,
  );
  assert.match(transcriptFilenameSource, /createTranscriptMarkdownFilenames/);
  assert.doesNotMatch(transcriptFilenameSource, /application\/zip|ZIP_/);
  assert.match(transcriptBridgeSource, /YOUTUBE_TRANSCRIPT_EXPORT_CURRENT_MESSAGE/);
  assert.doesNotMatch(transcriptBridgeSource, /readVisibleYoutubeTranscriptForCurrentVideo/);
  assert.doesNotMatch(transcriptBridgeSource, /YOUTUBE_GUIDED_TRANSCRIPT/);
  assert.match(transcriptBridgeSource, /formatYoutubeTranscriptOutput/);
  assert.match(transcriptBridgeSource, /candidate\.output === "copy"/);
  assert.doesNotMatch(transcriptBridgeSource, /sendYoutubeRuntimeMessage/);
  assert.match(transcriptBridgeSource, /subscribeYoutubeRuntimeMessages/);
  assert.match(transcriptBridgeSource, /__irudaYoutubeTranscriptBridgeCleanup/);
  assert.doesNotMatch(
    transcriptBridgeSource,
    /MAX_BATCH_SIZE|YOUTUBE_URL_SELECTOR_SET_MODE_MESSAGE|createMarkdownArchive/,
  );
  assert.doesNotMatch(transcriptBridgeSource, /\bchrome\./);
  assert.match(transcriptExtractionSource, /active:\s*false/);
  assert.match(transcriptExtractionSource, /iruda_transcript_export/);
  assert.match(transcriptExtractionSource, /tabs\.remove/);
  assert.match(transcriptExtractionSource, /waitForTabComplete/);
  assert.match(
    transcriptExtractionSource,
    /YOUTUBE_TRANSCRIPT_EXPORT_RETRY_WINDOW_MS = 6_000/,
  );
  assert.match(
    transcriptExtractionSource,
    /isRetryableYoutubeTranscriptExportError/,
  );
  assert.match(transcriptExtractionSource, /isYoutubeSender/);
  assert.match(
    backgroundSource,
    /createYoutubeTranscriptExtractionMessageHandler/,
  );
  assert.match(backgroundSource, /createNoteFoldersMessageHandler/);
  assert.match(backgroundSource, /createNoteSaveMessageHandler/);
  assert.doesNotMatch(backgroundSource, /pingIrudaNativeHost|GuidedTranscript|NativeMessaging/);
  assert.match(noteFoldersSource, /isTrustedIrudaMessageSender/);
  // Note folders only gain new notes: nothing is deleted, moved or written over.
  assert.doesNotMatch(noteFoldersSource, /removeEntry|keepExistingData|\.move\(/);
  for (const retiredPath of [
    "src/plugins/youtube/url-selector-protocol.ts",
    "src/lib/youtube-guided-transcript-capture.ts",
    "src/plugins/youtube/guided-transcript-protocol.ts",
    "src/lib/native-host.ts",
    "src/lib/native-messaging-permission.ts",
    "src/lib/youtube-registration.ts",
  ]) {
    assert.equal(existsSync(retiredPath), false);
  }
  assert.match(chromeSource, /chrome\.storage\?\.local/);
});
test("the popup owns feature toggles and detailed YouTube settings", () => {
  assert.match(appSource, /saveYoutubeFeaturePreferences/);
  assert.doesNotMatch(appSource, /Sidebar|selectedMenu/);
  assert.match(appSource, /<YoutubeRegistrationSettings/);
  assert.match(appSource, /<YoutubeCleanSettings/);
  assert.match(appSource, /<SettingsPopover/);
  assert.match(youtubePageSource, /plugin-renderer plugin-renderer--youtube/);
  assert.match(youtubePageSource, /<FeatureCheckbox/);
  assert.match(readFileSync("src/plugins/youtube/settings-controls.tsx", "utf8"), /plugin-renderer__checkbox/);
  assert.match(youtubePageSource, /className="plugin-renderer__info"/);
  assert.match(youtubePageSource, /className="plugin-renderer__menu"/);
  assert.match(youtubePageSource, /youtube-transcript-card/);
  assert.doesNotMatch(youtubePageSource, /youtube-url-selector-card/);
  assert.doesNotMatch(youtubePageSource, /transcriptActionsEnabled/);
  assert.doesNotMatch(youtubePageSource, /<Captions/);
  assert.doesNotMatch(youtubePageSource, /openYoutubeUrlSelector|<FileDown\s*\/>/);
  assert.doesNotMatch(youtubePageSource, /transcriptBadgesEnabled/);
  assert.doesNotMatch(youtubePageSource, /transcriptOverlayMode/);
  assert.doesNotMatch(youtubePageSource, /transcript\.badgeTitle/);
});
