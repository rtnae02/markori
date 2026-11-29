import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeYoutubeFeaturePreferences,
} from "../src/plugins/youtube/preferences-model.ts";
import {
  getDefaultYoutubeTranscriptSettings,
  normalizeYoutubeTranscriptSettings,
  selectedYoutubeTranscriptPrompt,
} from "../src/plugins/youtube/transcript-settings-model.ts";
import {
  youtubeVideoIdFromUrl,
} from "../src/plugins/youtube/runtime/model.ts";

test("YouTube feature preferences are opt-in and ignore retired Watch settings", () => {
  assert.deepEqual(normalizeYoutubeFeaturePreferences(null), {
    registrationEnabled: false,
    registrationOverlayMode: "black",
    shortsToWatchEnabled: false,
    cleanEnabled: false,
    cleanHideShorts: false,
    cleanHideComments: false,
    cleanHideHomeFeed: false,
    cleanHideRelated: false,
    screenshotEnabled: false,
    transcriptEnabled: false,
  });
  assert.deepEqual(
    normalizeYoutubeFeaturePreferences({
      registrationEnabled: true,
      notedAutoSyncEnabled: false,
      shortsToWatchEnabled: true,
      cleanEnabled: true,
      cleanHideShorts: true,
      cleanHideComments: true,
      cleanHideHomeFeed: true,
      cleanHideRelated: true,
      screenshotEnabled: true,
      // Retired settings from an older installation cannot restore Script 2.
      nativeTranscriptEnabled: true,
      transcriptEnabled: true,
      // Legacy value is accepted but folded into transcriptEnabled.
      transcriptActionsEnabled: true,
      transcriptSettings: {
        showTimestamps: false,
        showTitle: false,
        showUrl: true,
        showDate: true,
        showChannel: true,
        promptEnabled: true,
        promptPosition: "top",
        prompts: ["Summarize"],
        selectedPromptIndex: 0,
      },
    }),
    {
      registrationEnabled: true,
      registrationOverlayMode: "black",
      shortsToWatchEnabled: true,
      cleanEnabled: true,
      cleanHideShorts: true,
      cleanHideComments: true,
      cleanHideHomeFeed: true,
      cleanHideRelated: true,
      screenshotEnabled: true,
      transcriptEnabled: true,
    },
  );
  assert.equal(
    normalizeYoutubeFeaturePreferences({ registrationEnabled: "true" }).registrationEnabled,
    false,
  );
  assert.equal(
    normalizeYoutubeFeaturePreferences({
      transcriptActionsEnabled: true,
    }).transcriptEnabled,
    true,
  );
  const legacy = normalizeYoutubeFeaturePreferences({ watchedEnabled: true, watchedDefaultState: "unwatched", watchedOverlayMode: "full" });
  for (const field of ["watchedEnabled", "watchedDefaultState", "watchedOverlayMode"]) assert.equal(field in legacy, false);
  assert.equal(legacy.registrationEnabled, false, "retired Watch settings cannot enable app registration");
  const retired = normalizeYoutubeFeaturePreferences({ transcriptBadgesEnabled: true, transcriptOverlayMode: "full" });
  assert.equal("transcriptBadgesEnabled" in retired, false);
  assert.equal("transcriptOverlayMode" in retired, false);
});

test("registration overlays accept only explicit saved-video display modes", () => {
  for (const mode of ["none", "dim", "black"]) {
    assert.equal(normalizeYoutubeFeaturePreferences({ registrationOverlayMode: mode }).registrationOverlayMode, mode);
  }
  for (const mode of [null, true, 0.5, "full", "invalid", {}]) {
    assert.equal(normalizeYoutubeFeaturePreferences({ registrationOverlayMode: mode }).registrationOverlayMode, "black");
  }
  assert.equal(normalizeYoutubeFeaturePreferences({ watchedOverlayMode: "full" }).registrationOverlayMode, "black");
});

test("YouTube Transcript settings normalize prompt limits and selection", () => {
  assert.equal(getDefaultYoutubeTranscriptSettings().showTimestamps, false);
  assert.equal(normalizeYoutubeTranscriptSettings({}).showTimestamps, false);
  assert.equal(getDefaultYoutubeTranscriptSettings().showDate, true);
  assert.equal(getDefaultYoutubeTranscriptSettings().showChannel, true);
  assert.equal(normalizeYoutubeTranscriptSettings({}).showDate, true);
  assert.equal(normalizeYoutubeTranscriptSettings({}).showChannel, true);
  assert.equal(
    normalizeYoutubeTranscriptSettings({ showDate: false }).showDate,
    false,
  );
  assert.equal(
    normalizeYoutubeTranscriptSettings({ showChannel: false }).showChannel,
    false,
  );
  assert.equal(
    normalizeYoutubeTranscriptSettings({ showTimestamps: true }).showTimestamps,
    true,
  );
  const settings = normalizeYoutubeTranscriptSettings({
    showTimestamps: false,
    showTitle: false,
    showUrl: true,
    showDate: true,
    showChannel: true,
    promptEnabled: true,
    promptPosition: "top",
    prompts: [" First ", "", "Second", "3", "4", "5", "ignored"],
    selectedPromptIndex: 99,
  });

  assert.deepEqual(settings, {
    version: 1,
    showTimestamps: false,
    showTitle: false,
    showUrl: true,
    showDate: true,
    showChannel: true,
    promptEnabled: true,
    promptPosition: "top",
    prompts: ["First", "Second", "3", "4", "5"],
    selectedPromptIndex: 0,
  });
  assert.equal(selectedYoutubeTranscriptPrompt(settings), "First");
  assert.equal(selectedYoutubeTranscriptPrompt({
    ...settings,
    promptEnabled: false,
  }), "");
});

test("YouTube video URLs accept only canonical video IDs", () => {
  assert.equal(
    youtubeVideoIdFromUrl("https://www.youtube.com/watch?v=abcdefghijk"),
    "abcdefghijk",
  );
  assert.equal(
    youtubeVideoIdFromUrl("/shorts/ZYXWVUTSRQ_"),
    "ZYXWVUTSRQ_",
  );
  assert.equal(youtubeVideoIdFromUrl("/watch?v=bad"), null);
  // youtu.be(공유 버튼 기본 형태)와 embed — 외부에서 들어오는 URL에 섞여 온다.
  assert.equal(
    youtubeVideoIdFromUrl("https://youtu.be/abcdefghijk"),
    "abcdefghijk",
  );
  assert.equal(
    youtubeVideoIdFromUrl("https://youtu.be/abcdefghijk?t=120"),
    "abcdefghijk",
  );
  assert.equal(
    youtubeVideoIdFromUrl("https://www.youtube.com/embed/abcdefghijk"),
    "abcdefghijk",
  );
  assert.equal(youtubeVideoIdFromUrl("https://youtu.be/"), null);
  assert.equal(youtubeVideoIdFromUrl("https://youtu.be/tooshort"), null);
});
