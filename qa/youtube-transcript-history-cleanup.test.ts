import assert from "node:assert/strict";
import test from "node:test";
import type { ChromeLike } from "../src/lib/extension.ts";
import { cleanupYoutubeTranscriptHistory, TRANSCRIPT_HISTORY_CLEANUP_KEY } from "../src/lib/youtube-transcript-history-cleanup.ts";

function fixture(initial: Record<string, unknown>) {
  const data = structuredClone(initial);
  const calls: { reads: (string | null)[]; removals: string[][] } = { reads: [], removals: [] };
  const api: ChromeLike = { runtime: {}, storage: { local: {
    get(keys, callback) {
      assert.ok(keys === null || typeof keys === "string");
      calls.reads.push(keys);
      callback(keys === null ? structuredClone(data) : { [keys]: data[keys] });
    },
    set(items, callback) { Object.assign(data, items); callback?.(); },
    remove(keys, callback) {
      const list = typeof keys === "string" ? [keys] : keys;
      calls.removals.push([...list]);
      for (const key of list) delete data[key];
      callback?.();
    },
  } } };
  return { api, data, calls };
}

test("cleanup deletes only retired transcript records and preserves registered/watched data exactly", async () => {
  const preserved = {
    yt_iruda_noted_index_v1: { version: 1, profileId: "youtube-note:keep", videoIds: ["abcdefghijk"] },
    yt_iruda_youtube_note_connected: true,
    yt_registration_enabled: true,
    yt_iruda_noted_auto_sync: false,
    ytwl_watched_ids: ["abcdefghijk", "ZYXWVUTSRQ_"],
    yt_watched_enabled: true,
    ytwl_overlay_mode: "dim75",
    yt_transcript_settings_v1: { showTitle: true, prompts: ["Keep my prompt"] },
    yt_transcript_enabled: false,
    yt_transcript_badges_enabled: false,
    yt_transcript_overlay_mode: "dim",
    yt_url_selector_settings_v1: { includeTitle: true },
    options: { lang: "ko", themeMode: "dark" },
    "yt_transcript_shorts_copied_v1:settings": { keep: true },
    "yt_transcript_shorts_copied_v1:abcdefghijk:extra": true,
  };
  const f = fixture({ ...preserved,
    yt_transcript_extracted_ids: ["abcdefghijk"],
    yt_transcript_badge_actions_v1: { abcdefghijk: "copy", ZYXWVUTSRQ_: "download" },
    "yt_transcript_shorts_copied_v1:abcdefghijk": true,
    "yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_": false,
  });
  assert.deepEqual(await cleanupYoutubeTranscriptHistory(f.api), { status: "complete", removed: 4 });
  assert.deepEqual(f.data, { ...preserved, [TRANSCRIPT_HISTORY_CLEANUP_KEY]: true });
  assert.deepEqual(await cleanupYoutubeTranscriptHistory(f.api), { status: "already-complete", removed: 0 });
  assert.equal(f.calls.removals.length, 1);
  assert.deepEqual(f.calls.reads, [TRANSCRIPT_HISTORY_CLEANUP_KEY, null, TRANSCRIPT_HISTORY_CLEANUP_KEY]);
});

test("cleanup does not commit a failed read/removal/write and can retry", async () => {
  for (const operation of ["get", "remove", "set"] as const) {
    const f = fixture({ yt_transcript_extracted_ids: ["abcdefghijk"], ytwl_watched_ids: ["abcdefghijk"] });
    const storage = f.api.storage!.local!;
    const original = storage[operation]!;
    storage[operation] = ((_input: unknown, callback: (items?: unknown) => void) => {
      f.api.runtime!.lastError = { message: `${operation} denied` };
      callback({});
      delete f.api.runtime!.lastError;
    }) as typeof original;
    await assert.rejects(cleanupYoutubeTranscriptHistory(f.api), new RegExp(`${operation} denied`));
    assert.equal(f.data[TRANSCRIPT_HISTORY_CLEANUP_KEY], undefined);
    assert.deepEqual(f.data.ytwl_watched_ids, ["abcdefghijk"]);
    if (operation !== "set") assert.deepEqual(f.data.yt_transcript_extracted_ids, ["abcdefghijk"]);
    storage[operation] = original;
    assert.equal((await cleanupYoutubeTranscriptHistory(f.api)).status, "complete");
    assert.equal(f.data.yt_transcript_extracted_ids, undefined);
  }
});

test("cleanup skips unavailable APIs and commits an empty migration without deletion", async () => {
  assert.deepEqual(await cleanupYoutubeTranscriptHistory({}), { status: "unavailable", removed: 0 });
  const f = fixture({ yt_transcript_settings_v1: { showUrl: true } });
  assert.deepEqual(await cleanupYoutubeTranscriptHistory(f.api), { status: "complete", removed: 0 });
  assert.deepEqual(f.calls.removals, []);
});
