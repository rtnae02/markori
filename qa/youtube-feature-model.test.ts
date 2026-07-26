import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeYoutubeFeaturePreferences,
} from "../src/plugins/youtube/preferences-model.ts";
import {
  normalizeWatchedIds,
  normalizeWatchedOverlayMode,
  normalizeYoutubeChannelUrl,
  normalizeYoutubeFolderState,
  youtubeVideoIdFromUrl,
} from "../src/plugins/youtube/runtime/model.ts";

test("YouTube feature preferences are opt-in and normalize overlay mode", () => {
  assert.deepEqual(normalizeYoutubeFeaturePreferences(null), {
    folderEnabled: false,
    watchedEnabled: false,
    watchedOverlayMode: "full",
  });
  assert.deepEqual(
    normalizeYoutubeFeaturePreferences({
      folderEnabled: true,
      watchedEnabled: true,
      watchedOverlayMode: "dim",
    }),
    {
      folderEnabled: true,
      watchedEnabled: true,
      watchedOverlayMode: "dim",
    },
  );
  assert.equal(
    normalizeYoutubeFeaturePreferences({
      watchedOverlayMode: "unexpected",
    }).watchedOverlayMode,
    "full",
  );
});

test("Watched data accepts only canonical YouTube video IDs", () => {
  assert.deepEqual(
    normalizeWatchedIds([
      "abcdefghijk",
      "abcdefghijk",
      "bad",
      "ZYXWVUTSRQ_",
      123,
    ]),
    ["abcdefghijk", "ZYXWVUTSRQ_"],
  );
  assert.equal(normalizeWatchedOverlayMode("none"), "none");
  assert.equal(normalizeWatchedOverlayMode("dim"), "dim");
  assert.equal(normalizeWatchedOverlayMode("other"), "full");
  assert.equal(
    youtubeVideoIdFromUrl("https://www.youtube.com/watch?v=abcdefghijk"),
    "abcdefghijk",
  );
  assert.equal(
    youtubeVideoIdFromUrl("/shorts/ZYXWVUTSRQ_"),
    "ZYXWVUTSRQ_",
  );
  assert.equal(youtubeVideoIdFromUrl("/watch?v=bad"), null);
  assert.equal(
    normalizeYoutubeChannelUrl("javascript:alert(1)", "UCabcdefghijk"),
    "https://www.youtube.com/channel/UCabcdefghijk",
  );
});

test("Folder state drops invalid records and dangling assignments", () => {
  assert.deepEqual(
    normalizeYoutubeFolderState({
      folders: [
        { id: "study", name: "Study", createdAt: 10 },
        { id: "", name: "Invalid" },
      ],
      channels: {
        valid: {
          id: "UCabcdefghijk",
          title: "Channel",
          url: "/channel/UCabcdefghijk",
        },
        invalid: {
          id: "not-a-channel",
          title: "Invalid",
        },
      },
      assignments: {
        UCabcdefghijk: "study",
        "not-a-channel": "study",
        UCmissing: "missing-folder",
      },
    }),
    {
      version: 1,
      folders: [
        { id: "study", name: "Study", createdAt: 10 },
      ],
      channels: {
        UCabcdefghijk: {
          id: "UCabcdefghijk",
          title: "Channel",
          url: "https://www.youtube.com/channel/UCabcdefghijk",
          thumbnailUrl: "",
        },
      },
      assignments: {
        UCabcdefghijk: "study",
      },
    },
  );
});
