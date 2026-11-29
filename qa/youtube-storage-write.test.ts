import assert from "node:assert/strict";
import test from "node:test";
import { writeYoutubeStorage } from "../src/plugins/youtube/runtime/chrome.ts";

test("YouTube storage writes report missing APIs, rejected callbacks and thrown writes", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const install = (value: unknown) => Object.defineProperty(globalThis, "chrome", { configurable: true, value });
  try {
    install(undefined);
    assert.equal(await writeYoutubeStorage({ yt_iruda_hide_registered: true }), false);
    const writes: unknown[] = [];
    const runtime: { lastError?: { message: string } } = {};
    install({ runtime, storage: { local: { set(items: unknown, callback: () => void) { writes.push(items); callback(); } } } });
    assert.equal(await writeYoutubeStorage({ yt_iruda_hide_registered: true }), true);
    assert.deepEqual(writes, [{ yt_iruda_hide_registered: true }]);
    runtime.lastError = { message: "Storage quota exceeded" };
    assert.equal(await writeYoutubeStorage({ yt_iruda_hide_registered: false }), false);
    install({ storage: { local: { set() { throw Error("Extension context invalidated"); } } } });
    assert.equal(await writeYoutubeStorage({ yt_iruda_hide_registered: false }), false);
  } finally {
    if (original) Object.defineProperty(globalThis, "chrome", original);
    else Reflect.deleteProperty(globalThis, "chrome");
  }
});
