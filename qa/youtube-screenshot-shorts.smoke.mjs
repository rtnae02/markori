import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const extensionPath = path.resolve("dist");

test("the Shorts screenshot button captures the active video", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-shorts-screenshot-"),
  );
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      "--autoplay-policy=no-user-gesture-required",
    ],
  });

  try {
    const serviceWorker = context.serviceWorkers()[0]
      ?? await context.waitForEvent("serviceworker");
    await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({
        options: { lang: "ko" },
        yt_screenshot_enabled: true,
      });
    });

    await context.route("https://www.youtube.com/**", async (route) => {
      await route.fulfill({
        contentType: "text/html",
        body: `
          <!doctype html>
          <html lang="ko" dark>
            <body>
              <video
                class="html5-main-video"
                data-mock-inactive-shorts-video
                style="display:none"
              ></video>
              <ytd-shorts>
                <video
                  class="html5-main-video"
                  data-mock-active-shorts-video
                  style="display:block;width:360px;height:640px"
                ></video>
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
              </ytd-shorts>
            </body>
          </html>
        `,
      });
    });

    const page = await context.newPage();
    await page.goto("https://www.youtube.com/shorts/abcdefghijk");
    const screenshotButton = page.locator(
      "#iruda-youtube-screenshot-button",
    );
    await screenshotButton.waitFor();

    await page.evaluate(async () => {
      const activeVideo = document.querySelector(
        "[data-mock-active-shorts-video]",
      );
      const source = document.createElement("canvas");
      source.width = 64;
      source.height = 96;
      const context = source.getContext("2d");
      let frame = 0;
      const paintFrame = () => {
        context.fillStyle = frame % 2 === 0 ? "#ff3355" : "#3355ff";
        context.fillRect(0, 0, source.width, source.height);
        frame += 1;
      };
      paintFrame();
      const paintTimer = window.setInterval(paintFrame, 50);
      const stream = source.captureStream(10);
      activeVideo.srcObject = stream;
      await Promise.race([
        activeVideo.play(),
        new Promise((_, reject) => window.setTimeout(
          () => reject(new Error("mock-video-play-timeout")),
          3000,
        )),
      ]);
      await new Promise((resolve, reject) => {
        const deadline = Date.now() + 3000;
        const waitForFrame = () => {
          if (
            activeVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
            && activeVideo.videoWidth > 0
          ) {
            resolve();
          } else if (Date.now() >= deadline) {
            reject(new Error("mock-video-frame-timeout"));
          } else {
            window.setTimeout(waitForFrame, 50);
          }
        };
        waitForFrame();
      });
      window.__mockShortsVideoStream = stream;
      window.__mockShortsPaintTimer = paintTimer;
    });

    const videoState = await page.evaluate(() => ({
      inactiveReadyState: document.querySelector(
        "[data-mock-inactive-shorts-video]",
      ).readyState,
      activeReadyState: document.querySelector(
        "[data-mock-active-shorts-video]",
      ).readyState,
    }));
    assert.equal(videoState.inactiveReadyState, 0);
    assert.ok(videoState.activeReadyState >= 2);

    await screenshotButton.click();
    await page.getByText("현재 프레임을 PNG로 저장했습니다.").waitFor();
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
