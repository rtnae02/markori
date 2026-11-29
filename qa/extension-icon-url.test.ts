import assert from "node:assert/strict";
import test from "node:test";
import {
  getExtensionIconUrl,
  type ChromeLike,
} from "../src/lib/extension.ts";

const globalWithChrome = globalThis as typeof globalThis & {
  chrome?: ChromeLike;
};

test("extension icon URL follows the active manifest in root-loader and packaged builds", () => {
  const previousChrome = globalWithChrome.chrome;
  const resolveIconUrl = (iconPath: string) => {
    globalWithChrome.chrome = {
      runtime: {
        getManifest: () => ({ icons: { "128": iconPath } }),
        getURL: (path) => `chrome-extension://extension-id/${path}`,
      },
    };

    return getExtensionIconUrl(128);
  };

  try {
    assert.equal(
      resolveIconUrl("dist/icons/icon128.png"),
      "chrome-extension://extension-id/dist/icons/icon128.png",
    );
    assert.equal(
      resolveIconUrl("icons/icon128.png"),
      "chrome-extension://extension-id/icons/icon128.png",
    );
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});
