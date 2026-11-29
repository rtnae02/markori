import assert from "node:assert/strict";
import test from "node:test";
import {
  sendExtensionMessageToActiveTab,
  type ChromeLike,
} from "../src/lib/extension.ts";

const globalWithChrome = globalThis as typeof globalThis & {
  chrome?: ChromeLike;
};

test("active-tab messaging targets the current active tab", async () => {
  const previousChrome = globalWithChrome.chrome;
  let sentMessage: unknown;
  globalWithChrome.chrome = {
    runtime: {},
    tabs: {
      query(queryInfo, callback) {
        assert.deepEqual(queryInfo, { active: true, currentWindow: true });
        callback([{ id: 42 }]);
      },
      sendMessage(tabId, message, callback) {
        assert.equal(tabId, 42);
        sentMessage = message;
        callback({ ok: true });
      },
    },
  };

  try {
    assert.deepEqual(
      await sendExtensionMessageToActiveTab({ type: "test-message" }),
      { ok: true, response: { ok: true } },
    );
    assert.deepEqual(sentMessage, { type: "test-message" });
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});

test("active-tab messaging fails safely when no tab is active", async () => {
  const previousChrome = globalWithChrome.chrome;
  globalWithChrome.chrome = {
    runtime: {},
    tabs: {
      query(_queryInfo, callback) {
        callback([]);
      },
      sendMessage() {
        throw new Error("must not send without a tab");
      },
    },
  };

  try {
    assert.deepEqual(
      await sendExtensionMessageToActiveTab({ type: "test-message" }),
      { ok: false, reason: "no_active_tab" },
    );
  } finally {
    globalWithChrome.chrome = previousChrome;
  }
});
