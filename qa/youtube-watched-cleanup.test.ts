import assert from "node:assert/strict";
import test from "node:test";
import type { ChromeLike } from "../src/lib/extension.ts";
import { cleanupYoutubeWatched, WATCHED_CLEANUP_KEY } from "../src/lib/youtube-watched-cleanup.ts";

function fixture(initial: Record<string, unknown>) {
  const data = structuredClone(initial);
  const removals: string[][] = [];
  const api: ChromeLike = { runtime: {}, storage: { local: {
    get(keys, callback) {
      assert.notEqual(keys, null, "Watch cleanup reads only its own keys");
      const list = typeof keys === "string" ? [keys] : keys as string[];
      callback(Object.fromEntries(list.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]])));
    },
    set(items, callback) { Object.assign(data, items); callback?.(); },
    remove(keys, callback) {
      const list = typeof keys === "string" ? [keys] : keys;
      removals.push([...list]);
      for (const key of list) delete data[key];
      callback?.();
    },
  } } };
  return { api, data, removals };
}

test("Watch cleanup removes only the four retired records, preserving Iruda registration and other features", async () => {
  const preserved = {
    yt_registration_enabled: true,
    yt_iruda_noted_index_v1: { videoIds: ["abcdefghijk"], postIds: ["post-keep"] },
    yt_iruda_youtube_note_connected: true,
    yt_iruda_noted_auto_sync: false,
    yt_transcript_settings_v1: { prompts: ["Keep this prompt"] },
    yt_transcript_enabled: true,
    yt_shorts_to_watch_enabled: true,
    options: { lang: "ko", themeMode: "dark" },
    ytwl_unrelated: { keep: true },
  };
  const f = fixture({ ...preserved, yt_watched_enabled: true,
    ytwl_watched_ids: ["abcdefghijk"], ytwl_default_state: "watched", ytwl_overlay_mode: "full" });
  assert.deepEqual(await cleanupYoutubeWatched(f.api), { status: "complete", removed: 4 });
  assert.deepEqual(f.data, { ...preserved, [WATCHED_CLEANUP_KEY]: true });
  assert.deepEqual(await cleanupYoutubeWatched(f.api), { status: "already-complete", removed: 0 });
  assert.equal(f.removals.length, 1);
});

test("failed Watch cleanup never commits and retries after a read, removal or commit failure", async () => {
  for (const operation of ["get", "remove", "set"] as const) {
    const f = fixture({ ytwl_watched_ids: ["abcdefghijk"], yt_iruda_noted_index_v1: { videoIds: ["abcdefghijk"] } });
    const storage = f.api.storage!.local!;
    const original = storage[operation]!;
    storage[operation] = ((_input: unknown, callback: (items?: unknown) => void) => {
      f.api.runtime!.lastError = { message: `${operation} denied` };
      callback({});
      delete f.api.runtime!.lastError;
    }) as typeof original;
    await assert.rejects(cleanupYoutubeWatched(f.api), new RegExp(`${operation} denied`));
    assert.equal(f.data[WATCHED_CLEANUP_KEY], undefined);
    assert.deepEqual(f.data.yt_iruda_noted_index_v1, { videoIds: ["abcdefghijk"] });
    storage[operation] = original;
    assert.equal((await cleanupYoutubeWatched(f.api)).status, "complete");
    assert.equal(f.data.ytwl_watched_ids, undefined);
  }
});

test("Watch cleanup handles unavailable APIs and empty installations", async () => {
  assert.deepEqual(await cleanupYoutubeWatched({}), { status: "unavailable", removed: 0 });
  const f = fixture({ yt_registration_enabled: false });
  assert.deepEqual(await cleanupYoutubeWatched(f.api), { status: "complete", removed: 0 });
  assert.deepEqual(f.removals, []);
});
