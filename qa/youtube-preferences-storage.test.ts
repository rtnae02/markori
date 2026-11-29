import assert from "node:assert/strict";
import test from "node:test";
import {
  loadYoutubeFeaturePreferences,
  saveYoutubeFeaturePreferences,
} from "../src/plugins/youtube/preferences.ts";

function withStorage(initial: Record<string, unknown>, run: (state: {
  stored: Record<string, unknown>;
  writes: Record<string, unknown>[];
  mirror: Map<string, string>;
  runtime: { lastError?: { message: string } };
}) => Promise<void>) {
  const previousChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const stored = structuredClone(initial);
  const writes: Record<string, unknown>[] = [];
  const mirror = new Map<string, string>();
  const runtime: { lastError?: { message: string } } = {};
  Object.defineProperty(globalThis, "chrome", { configurable: true, value: {
    runtime, storage: { local: {
      get(_keys: unknown, callback: (items: Record<string, unknown>) => void) { callback(structuredClone(stored)); },
      set(items: Record<string, unknown>, callback: () => void) {
        writes.push(structuredClone(items));
        if (!runtime.lastError) Object.assign(stored, structuredClone(items));
        callback();
      },
    } },
  } });
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: {
    getItem: (key: string) => mirror.get(key) ?? null,
    setItem: (key: string, value: string) => { mirror.set(key, value); },
  } } });
  return run({ stored, writes, mirror, runtime }).finally(() => {
    for (const [key, descriptor] of [["chrome", previousChrome], ["window", previousWindow]] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
}

test("concurrent feature changes preserve each other and unrelated transcript settings", () => withStorage({
  yt_registration_enabled: false,
  ytwl_default_state: "unwatched",
  ytwl_watched_ids: ["abcdefghijk"],
  yt_iruda_noted_index_v1: { videoIds: ["ZYXWVUTSRQ_"] },
  yt_screenshot_enabled: false,
  yt_transcript_settings_v1: { showTitle: false, prompts: ["Keep this prompt"], futureOption: true },
  yt_url_selector_settings_v1: { includeTitle: false },
}, async ({ stored, writes }) => {
  const originalTranscript = structuredClone(stored.yt_transcript_settings_v1);
  const results = await Promise.all([
    saveYoutubeFeaturePreferences({ registrationEnabled: true }),
    saveYoutubeFeaturePreferences({ screenshotEnabled: true }),
  ]);
  assert.deepEqual(writes, [{ yt_registration_enabled: true }, { yt_screenshot_enabled: true }]);
  assert.equal(stored.yt_registration_enabled, true);
  assert.equal(stored.ytwl_default_state, "unwatched", "the retired preference is left untouched");
  assert.deepEqual(stored.ytwl_watched_ids, ["abcdefghijk"]);
  assert.deepEqual(stored.yt_iruda_noted_index_v1, { videoIds: ["ZYXWVUTSRQ_"] });
  assert.equal(stored.yt_screenshot_enabled, true);
  assert.deepEqual(stored.yt_transcript_settings_v1, originalTranscript);
  assert.deepEqual(stored.yt_url_selector_settings_v1, { includeTitle: false });
  for (const result of results) {
    assert.equal(result.registrationEnabled, true);
    assert.equal("watchedDefaultState" in result, false);
    assert.equal("watchedOverlayMode" in result, false);
    assert.equal(result.screenshotEnabled, true);
    assert.equal("transcriptSettings" in result, false);
  }
}));

test("only explicit normalized settings are written and transcript compatibility stays local to its toggle", () => withStorage({
  yt_transcript_actions_enabled: true, hideComments: true,
}, async ({ stored, writes }) => {
  await saveYoutubeFeaturePreferences({ screenshotEnabled: true });
  assert.deepEqual(writes[0], { yt_screenshot_enabled: true });
  assert.equal(stored.yt_transcript_actions_enabled, true);
  const saved = await saveYoutubeFeaturePreferences({ transcriptEnabled: false });
  assert.deepEqual(writes[1], { yt_transcript_enabled: false, yt_transcript_actions_enabled: false });
  assert.equal(saved.transcriptEnabled, false);
  assert.equal(saved.cleanHideComments, true);
  await saveYoutubeFeaturePreferences({});
  assert.equal(writes.length, 2, "empty patches do not overwrite defaults");
}));

test("a rejected settings save preserves the confirmed local mirror", () => withStorage({
  yt_registration_enabled: false,
}, async ({ mirror, runtime, stored }) => {
  await loadYoutubeFeaturePreferences();
  const before = mirror.get("iruda-youtube-preferences");
  runtime.lastError = { message: "storage denied" };
  await assert.rejects(saveYoutubeFeaturePreferences({ registrationEnabled: true }), /storage denied/);
  assert.equal(stored.yt_registration_enabled, false);
  assert.equal(mirror.get("iruda-youtube-preferences"), before);
}));

test("thumbnail display writes only its own key and preserves the last setting after failure", () => withStorage({
  yt_registration_enabled: false,
  yt_iruda_note_index_v1: { version: 1, videoIds: ["abcdefghijk"], folders: [] },
}, async ({ stored, writes, runtime, mirror }) => {
  const saved = await saveYoutubeFeaturePreferences({ registrationOverlayMode: "dim" });
  assert.equal(saved.registrationOverlayMode, "dim");
  assert.deepEqual(writes[0], { yt_iruda_registration_overlay_mode: "dim" });
  assert.equal(stored.yt_registration_enabled, false);
  assert.deepEqual(stored.yt_iruda_note_index_v1, { version: 1, videoIds: ["abcdefghijk"], folders: [] });
  const before = mirror.get("iruda-youtube-preferences");
  runtime.lastError = { message: "storage denied" };
  await assert.rejects(saveYoutubeFeaturePreferences({ registrationOverlayMode: "black" }), /storage denied/);
  assert.equal(stored.yt_iruda_registration_overlay_mode, "dim");
  assert.equal(mirror.get("iruda-youtube-preferences"), before);
}));

test("without Chrome, concurrent changes merge into the latest local mirror", () => withStorage({}, async () => {
  Reflect.deleteProperty(globalThis, "chrome");
  await Promise.all([
    saveYoutubeFeaturePreferences({ cleanHideComments: true }),
    saveYoutubeFeaturePreferences({ screenshotEnabled: true }),
    saveYoutubeFeaturePreferences({ registrationOverlayMode: "black" }),
  ]);
  const saved = await loadYoutubeFeaturePreferences();
  assert.equal(saved.cleanHideComments, true);
  assert.equal(saved.screenshotEnabled, true);
  assert.equal(saved.registrationOverlayMode, "black");
}));
