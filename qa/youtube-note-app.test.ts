import assert from "node:assert/strict";
import test from "node:test";
import { APP_HOST, APP_INDEX_KEY, mergeAppIndex, readAppState, registerAppVideo, syncAppIndex, type AppIndex } from "../src/lib/youtube-note-app.ts";

const answer = (extra: Record<string, unknown>) => ({ type: "youtubeNotedIndex", protocolVersion: 2, profileId: "lib-a", revision: "7", videoIds: [], ...extra });

test("only a changed, valid answer from the app replaces the stored index", () => {
  const stored: AppIndex = { version: 1, profileId: "lib-a", revision: "6", videoIds: ["abcdefghij1"] };
  assert.equal(mergeAppIndex(stored, null), stored, "no answer keeps the bookmarks while the app is closed");
  assert.equal(mergeAppIndex(stored, { type: "error", code: "app_unavailable" }), stored);
  assert.equal(mergeAppIndex(stored, answer({ notModified: true })), stored);
  assert.deepEqual(mergeAppIndex(stored, answer({ videoIds: ["abcdefghij2", "bad", 3, "abcdefghij3"] })),
    { version: 1, profileId: "lib-a", revision: "7", videoIds: ["abcdefghij2", "abcdefghij3"] });
});

// A stand-in for the granted permission, Chrome storage and the app's Native Messaging host.
function install(host: (request: Record<string, unknown>) => unknown, granted = true) {
  const items: Record<string, unknown> = {}, requests: Record<string, unknown>[] = [];
  (globalThis as { chrome?: unknown }).chrome = {
    runtime: {
      ...(granted ? { sendNativeMessage: (name: string, request: Record<string, unknown>, callback: (response: unknown) => void) => {
        assert.equal(name, APP_HOST);
        assert.equal(request.protocolVersion, 2);
        assert.equal(typeof request.requestId, "string");
        requests.push(request);
        callback(host(request));
      } } : {}),
    },
    permissions: { contains: (_: unknown, callback: (granted: boolean) => void) => callback(granted) },
    storage: { local: {
      get: (key: string, callback: (items: Record<string, unknown>) => void) => callback({ [key]: items[key] }),
      set: (values: Record<string, unknown>, callback?: () => void) => { Object.assign(items, values); callback?.(); },
    } },
  };
  return { items, requests };
}

test("the app's videos are fetched once and an unchanged library is not sent again", async () => {
  const { items, requests } = install(request => request.knownRevision === "7" ? answer({ notModified: true }) : answer({ videoIds: ["abcdefghij1"] }));
  assert.deepEqual(await readAppState(), { videoIds: [], found: false }, "connected, but the app has not answered yet");
  await syncAppIndex();
  assert.deepEqual(await readAppState(), { videoIds: ["abcdefghij1"], found: true });
  const stored = items[APP_INDEX_KEY];
  await syncAppIndex();
  assert.equal(items[APP_INDEX_KEY], stored);
  assert.deepEqual(requests.map(request => request.knownRevision), [undefined, "7"]);
});

test("the same revision in another library is asked for in full", async () => {
  const { items, requests } = install(request => request.knownRevision ? answer({ profileId: "lib-b", notModified: true }) : answer({ profileId: "lib-b", videoIds: ["abcdefghij9"] }));
  items[APP_INDEX_KEY] = { version: 1, profileId: "lib-a", revision: "7", videoIds: ["abcdefghij1"] };
  assert.deepEqual((await syncAppIndex())?.videoIds, ["abcdefghij9"]);
  assert.equal(requests.length, 2);
});

test("a saved video is registered by a running app; a closed app leaves it to the folders", async () => {
  let running = true;
  const { requests } = install(request => running
    ? { type: "youtubeVideoRegistered", duplicate: false, index: answer({ revision: "8", videoIds: ["abcdefghij1"] }) }
    : { type: "error", code: "app_unavailable", requestId: request.requestId });
  assert.deepEqual(await registerAppVideo("abcdefghij1"), { saved: true });
  assert.equal(requests[0].url, "https://www.youtube.com/watch?v=abcdefghij1");
  assert.deepEqual((await readAppState())?.videoIds, ["abcdefghij1"]);
  running = false;
  assert.equal(await registerAppVideo("abcdefghij2"), null);
  assert.deepEqual((await readAppState())?.videoIds, ["abcdefghij1"], "the last list stays while the app is closed");
});

test("without the permission nothing is asked and the app is not part of the index", async () => {
  const { requests } = install(() => assert.fail("the host must not be started"), false);
  assert.equal(await readAppState(), null);
  assert.equal(await syncAppIndex(), null);
  assert.equal(await registerAppVideo("abcdefghij1"), null);
  assert.equal(requests.length, 0);
});
