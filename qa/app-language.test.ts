import assert from "node:assert/strict";
import test from "node:test";
import { readAppLanguage, subscribeAppLanguage } from "../src/lib/app-language.ts";
import type { ChromeLike, ChromeStorageChange } from "../src/lib/extension.ts";

test("content language uses saved options with safe defaults for missing or failed storage", async () => {
  let options: unknown = { lang: "en", themeMode: "dark" };
  const api: ChromeLike = { runtime: {}, storage: { local: { get(key, callback) {
    assert.equal(key, "options"); callback({ options });
  } } } };
  assert.equal(await readAppLanguage(api), "en");
  for (options of [{ lang: "ko" }, { lang: "fr" }, null, undefined]) assert.equal(await readAppLanguage(api), "ko");
  options = { lang: "en" }; api.runtime!.lastError = { message: "unavailable" };
  assert.equal(await readAppLanguage(api), "ko");
  assert.equal(await readAppLanguage({}), "ko");
  assert.equal(await readAppLanguage({ storage: { local: { get() { throw Error("context lost"); } } } }), "ko");
});

test("language subscriptions follow local options, handle removal and unsubscribe", () => {
  let listener: ((changes: Record<string, ChromeStorageChange>, area: string) => void) | undefined;
  const api: ChromeLike = { storage: { onChanged: {
    addListener(value) { listener = value; },
    removeListener(value) { assert.equal(value, listener); listener = undefined; },
  } } };
  const languages: string[] = [];
  const stop = subscribeAppLanguage(value => languages.push(value), api);
  listener!({ options: { newValue: { lang: "en" } } }, "sync");
  listener!({ unrelated: { newValue: true } }, "local");
  listener!({ options: { newValue: { lang: "en" } } }, "local");
  listener!({ options: {} }, "local");
  assert.deepEqual(languages, ["en", "ko"]);
  stop(); assert.equal(listener, undefined);
});
