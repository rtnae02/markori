import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const extensionPath = path.resolve("dist");

test("legacy Script 2 preferences cannot auto-open the native panel or block signed-out features", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-native-transcript-"),
  );
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    const serviceWorker = context.serviceWorkers()[0]
      ?? await context.waitForEvent("serviceworker");
    await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({
        options: { lang: "ko" },
        yt_native_transcript_enabled: true,
        yt_screenshot_enabled: true,
      });
    });

    await context.route("https://www.youtube.com/**", async (route) => {
      await route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <!doctype html>
          <html lang="ko">
            <head><meta charset="utf-8"></head>
            <body>
              <div class="html5-video-player">
                <video class="html5-main-video"></video>
                <div class="ytp-right-controls">
                  <button class="ytp-subtitles-button"></button>
                </div>
              </div>
              <ytd-video-description-transcript-section-renderer>
                <button type="button" aria-label="스크립트 표시">
                  스크립트 표시
                </button>
              </ytd-video-description-transcript-section-renderer>
              <ytd-engagement-panel-section-list-renderer
                target-id="engagement-panel-searchable-transcript"
                visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"
                hidden
              ></ytd-engagement-panel-section-list-renderer>
              <script>
                window.nativeTranscriptClickCount = 0;
                const button = document.querySelector(
                  'button[aria-label="스크립트 표시"]'
                );
                const panel = document.querySelector(
                  '[target-id="engagement-panel-searchable-transcript"]'
                );
                button.addEventListener("click", () => {
                  window.nativeTranscriptClickCount += 1;
                  panel.hidden = false;
                  panel.setAttribute(
                    "visibility",
                    "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"
                  );
                });
              </script>
            </body>
          </html>
        `,
      });
    });

    const page = await context.newPage();
    await page.goto("https://www.youtube.com/watch?v=abcdefghijk");
    await page.locator("#iruda-youtube-screenshot-button").waitFor();
    // Include the content runtime's last delayed startup retry.
    await page.waitForTimeout(3_300);
    assert.equal(
      await page.evaluate(() => window.nativeTranscriptClickCount),
      0,
    );

    await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({ yt_native_transcript_enabled: false });
      await chrome.storage.local.set({ yt_native_transcript_enabled: true });
    });
    await page.evaluate(() => {
      history.pushState({}, "", "/watch?v=ZYXWVUTSRQ_");
      document.dispatchEvent(new CustomEvent("yt-navigate-finish"));
    });
    await page.waitForTimeout(1_000);
    assert.equal(
      await page.evaluate(() => window.nativeTranscriptClickCount),
      0,
      "retired storage and SPA navigation must not restore Script 2",
    );
    // YouTube's own transcript entry remains under the user's control.
    assert.equal(await page.locator("ytd-video-description-transcript-section-renderer button").count(), 1,
      JSON.stringify({ url: page.url(), body: (await page.locator("body").innerText()).slice(0, 500) }));
    await page.getByRole("button", { name: "스크립트 표시" }).click();
    assert.equal(await page.evaluate(() => window.nativeTranscriptClickCount), 1);
  } finally {
    await context.close();
    assert.equal(path.dirname(userDataDir), os.tmpdir());
    assert.ok(path.basename(userDataDir).startsWith("iruda-native-transcript-"));
    await rm(userDataDir, { recursive: true, force: true });
  }
});
