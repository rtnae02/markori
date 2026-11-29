import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  readExtensionStorageValue,
  writeExtensionStorageValue,
  type ChromeLike,
} from "../src/lib/extension.ts";

const globalWithChrome = globalThis as typeof globalThis & {
  chrome?: ChromeLike;
};

test("Extension storage distinguishes an unavailable Chrome API", async () => {
  const previousChrome = globalWithChrome.chrome;
  globalWithChrome.chrome = undefined;

  try {
    assert.deepEqual(await readExtensionStorageValue("options"), {
      available: false,
    });
    assert.equal(
      await writeExtensionStorageValue("options", { themeMode: "dark" }),
      false,
    );
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});

test("Extension storage reads and writes through the Chrome adapter", async () => {
  const previousChrome = globalWithChrome.chrome;
  let storedOptions: unknown = { themeMode: "light" };
  globalWithChrome.chrome = {
    runtime: {},
    storage: {
      local: {
        get(key, callback) {
          assert.equal(key, "options");
          callback({ options: storedOptions });
        },
        set(items, callback) {
          storedOptions = items.options;
          callback?.();
        },
      },
    },
  };

  try {
    assert.deepEqual(await readExtensionStorageValue("options"), {
      available: true,
      value: { themeMode: "light" },
    });
    assert.equal(
      await writeExtensionStorageValue("options", { themeMode: "dark" }),
      true,
    );
    assert.deepEqual(storedOptions, { themeMode: "dark" });
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});

test("Extension storage rejects callback errors instead of reporting success", async () => {
  const previousChrome = globalWithChrome.chrome;
  const runtime: NonNullable<ChromeLike["runtime"]> = {
    lastError: { message: "read denied" },
  };
  globalWithChrome.chrome = {
    runtime,
    storage: {
      local: {
        get(_key, callback) {
          callback({});
        },
        set(_items, callback) {
          runtime.lastError = { message: "write denied" };
          callback?.();
        },
      },
    },
  };

  try {
    await assert.rejects(
      readExtensionStorageValue("options"),
      /chrome_storage_get_failed: read denied/,
    );
    await assert.rejects(
      writeExtensionStorageValue("options", {}),
      /chrome_storage_set_failed: write denied/,
    );
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});

test("Extension options update the local mirror only after Chrome accepts the write", async () => {
  const source = await readFile(
    new URL("../src/theme/preferences.ts", import.meta.url),
    "utf8",
  );
  const chromeWrite = source.indexOf("await writeChromeOptions(next);");
  const localWrite = source.indexOf("writeLocalOptions(next);", chromeWrite);

  assert.ok(chromeWrite >= 0);
  assert.ok(localWrite > chromeWrite);
  assert.match(source, /return next;/);
  assert.doesNotMatch(source, /void chromeApi\?\.runtime\?\.lastError/);
});
