import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const extensionPath = path.resolve("dist");
const videoId = "abcdefghijk";

test("the Shorts transcript action copies through a temporary watch tab", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-shorts-transcript-"),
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
    await context.grantPermissions(
      ["clipboard-read", "clipboard-write"],
      { origin: "https://www.youtube.com" },
    );
    const serviceWorker = context.serviceWorkers()[0]
      ?? await context.waitForEvent("serviceworker");
    await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({
        options: { lang: "ko" },
        yt_transcript_enabled: true,
        yt_transcript_settings_v1: {
          promptEnabled: true,
          promptPosition: "bottom",
          prompts: ["Summarize this Short."],
          selectedPromptIndex: 0,
          showTimestamps: false,
          showTitle: false,
          showUrl: true,
        },
        yt_url_selector_settings_v1: { includeTitle: true, includeUrl: false, filenameMode: "generated" },
      });
    });

    let resolveTemporaryPage;
    const temporaryPagePromise = new Promise((resolve) => {
      resolveTemporaryPage = resolve;
    });
    context.on("page", (candidate) => {
      let repairedHeadlessNavigation = false;
      const record = () => {
        if (candidate.url().includes("iruda_transcript_export=1")) {
          resolveTemporaryPage(candidate);
        } else if (
          candidate.url() === "chrome-error://chromewebdata/"
          && !repairedHeadlessNavigation
        ) {
          repairedHeadlessNavigation = true;
          void candidate.goto(
            `https://www.youtube.com/watch?v=${videoId}&iruda_transcript_export=1`,
          );
        }
      };
      candidate.on("framenavigated", (frame) => {
        if (frame === candidate.mainFrame()) record();
      });
      record();
    });

    await context.route("https://www.youtube.com/**", async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname === "/api/timedtext") {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            events: [
              { tStartMs: 0, segs: [{ utf8: "첫 번째 자막" }] },
              { tStartMs: 2500, segs: [{ utf8: "Second caption" }] },
            ],
          }),
        });
        return;
      }
      if (requestUrl.pathname.startsWith("/youtubei/v1/")) {
        await route.fulfill({
          contentType: "application/json",
          body: "{}",
        });
        return;
      }

      const currentVideoId = requestUrl.pathname.startsWith("/shorts/")
        ? requestUrl.pathname.split("/").filter(Boolean).at(-1)
        : requestUrl.searchParams.get("v") ?? videoId;
      await route.fulfill({
        contentType: "text/html",
        body: `
          <!doctype html>
          <html lang="ko" dark>
            <head>
              <script>
                window.mockConfig = {
                  "INNERTUBE_API_KEY": "test-key",
                  "INNERTUBE_CONTEXT_CLIENT_VERSION": "1.0"
                };
                var ytInitialPlayerResponse = {
                  "videoDetails": {
                    "videoId": ${JSON.stringify(currentVideoId)},
                    "title": "Mock Short"
                  },
                  "captions": {
                    "playerCaptionsTracklistRenderer": {
                      "captionTracks": [{
                        "baseUrl": "https://www.youtube.com/api/timedtext?v=${currentVideoId}&lang=ko",
                        "languageCode": "ko",
                        "kind": ""
                      }]
                    }
                  }
                };
              </script>
            </head>
            <body>
              <a id="mock-shorts-thumbnail" href="/shorts/${currentVideoId}">
                <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Mock Short">
              </a>
              <reel-action-bar-view-model style="display:flex;flex-direction:column">
                <button-view-model
                  class="ytSpecButtonViewModelHost ytwReelActionBarViewModelHostDesktopActionButton"
                >
                  <label class="ytSpecButtonShapeWithLabelHost">
                    <button
                      type="button"
                      class="ytSpecButtonShapeNextMock"
                      aria-label="공유"
                    >공유</button>
                    <div class="ytSpecButtonShapeWithLabelLabel">
                      <span class="ytAttributedStringHost">공유</span>
                    </div>
                  </label>
                </button-view-model>
              </reel-action-bar-view-model>
            </body>
          </html>
        `,
      });
    });

    const page = await context.newPage();
    await page.goto(`https://www.youtube.com/shorts/${videoId}`);
    const transcriptButton = page.locator(
      "#iruda-youtube-transcript-shorts-button",
    );
    await transcriptButton.waitFor();
    assert.equal(
      await transcriptButton.getAttribute("aria-label"),
      "Shorts 자막 복사",
    );
    assert.equal(
      await page.locator(".iruda-youtube-transcript-extracted-badge").count(),
      0,
    );

    await transcriptButton.click();
    await page.getByText("트랜스크립트를 복사했습니다.").waitFor();
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'copied');
    assert.equal(await transcriptButton.getAttribute('aria-label'), 'Shorts 자막 복사됨 · 다시 복사');
    assert.equal(await transcriptButton.locator('svg path').getAttribute('d'), 'm5 12 4 4L19 6');
    assert.equal(
      await page.locator("#iruda-youtube-transcript-shorts-dialog").count(),
      0,
    );
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    assert.match(copied, /url: "https:\/\/www\.youtube\.com\/watch\?v=abcdefghijk"/);
    assert.match(copied, /첫 번째 자막[\s\S]*Second caption[\s\S]*Summarize this Short\.$/);
    assert.doesNotMatch(copied, /title:|Mock Short/);
    assert.equal(await page.locator(".iruda-youtube-transcript-extracted-badge,.iruda-youtube-transcript-extracted-overlay").count(), 0);
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get([
      "yt_transcript_extracted_ids", "yt_transcript_badge_actions_v1",
    ])), {}, "copying does not create retired badge history");

    const temporaryPage = await temporaryPagePromise;
    if (!temporaryPage.isClosed()) {
      await temporaryPage.waitForEvent("close");
    }
    assert.equal(
      context.pages().some((candidate) => (
        candidate.url().includes("iruda_transcript_export=1")
      )),
      false,
    );
    assert.equal(page.url(), `https://www.youtube.com/shorts/${videoId}`);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
