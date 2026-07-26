import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const extensionPath = path.resolve("dist");

test("the production shell loads with opt-in YouTube feature controls", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-shell-smoke-"),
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
    const extensionId = new URL(serviceWorker.url()).host;
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.getByRole("heading", { name: "홈" }).waitFor();
    await page.getByText("Iruda 기능을 선택해 시작하세요").waitFor();

    const typography = await page.evaluate(async () => {
      await document.fonts.load(
        '16px "Pretendard Variable"',
        "Iruda 이루다 123",
      );
      return {
        bodyFontFamily: getComputedStyle(document.body).fontFamily,
        rootFontFamily: getComputedStyle(document.documentElement).fontFamily,
        token: getComputedStyle(document.documentElement)
          .getPropertyValue("--font-family-app")
          .trim(),
        loaded: [...document.fonts].some(
          (fontFace) => (
            fontFace.family.replaceAll('"', "") === "Pretendard Variable"
            && fontFace.status === "loaded"
          ),
        ),
      };
    });
    assert.equal(typography.loaded, true);
    assert.match(
      typography.bodyFontFamily,
      /^"Pretendard Variable"/,
      JSON.stringify(typography),
    );

    const body = await page.locator("body").innerText();
    assert.doesNotMatch(body, /캘린더|플래너|사용 리포트/);

    await page.getByRole("button", { name: "YouTube" }).click();
    await page.getByRole("heading", { name: "YouTube", exact: true }).waitFor();
    await page.getByRole("heading", { name: "YouTube Folder" }).waitFor();
    await page.getByRole("heading", { name: "YouTube Watched" }).waitFor();
    const youtubeSwitches = page.getByRole("switch");
    await youtubeSwitches.nth(0).waitFor();
    assert.equal(await youtubeSwitches.nth(0).getAttribute("aria-checked"), "false");
    assert.equal(await youtubeSwitches.nth(1).getAttribute("aria-checked"), "false");
    await youtubeSwitches.nth(0).click();
    await page.waitForFunction(() => (
      document.querySelectorAll('[role="switch"]')[0]
        ?.getAttribute("aria-checked") === "true"
    ));
    await youtubeSwitches.nth(1).click();
    await page.waitForFunction(() => (
      document.querySelectorAll('[role="switch"]')[1]
        ?.getAttribute("aria-checked") === "true"
    ));

    await context.route("https://www.youtube.com/**", async (route) => {
      if (route.request().url().includes("/youtubei/v1/")) {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            contents: [
              {
                guideEntryRenderer: {
                  title: { simpleText: "Study Channel" },
                  navigationEndpoint: {
                    browseEndpoint: {
                      browseId: "UCabcdefghijk",
                      canonicalBaseUrl: "/channel/UCabcdefghijk",
                    },
                  },
                  thumbnail: {
                    thumbnails: [
                      { url: "https://www.youtube.com/avatar.png" },
                    ],
                  },
                },
              },
            ],
          }),
        });
        return;
      }

      await route.fulfill({
        contentType: "text/html",
        body: `
          <!doctype html>
          <html lang="ko">
            <head>
              <script>
                window.mockConfig = {
                  "INNERTUBE_API_KEY": "test-key",
                  "INNERTUBE_CONTEXT_CLIENT_VERSION": "1.0"
                };
              </script>
            </head>
            <body>
              <ytd-guide-renderer>
                <ytd-guide-section-renderer>
                  <div id="items"></div>
                </ytd-guide-section-renderer>
              </ytd-guide-renderer>
              <div class="html5-video-player">
                <div class="ytp-right-controls"></div>
              </div>
              <ytd-thumbnail>
                <a id="thumbnail" href="/watch?v=abcdefghijk">
                  <img alt="Mock video" />
                </a>
              </ytd-thumbnail>
            </body>
          </html>
        `,
      });
    });

    await page.goto("https://www.youtube.com/watch?v=abcdefghijk");
    const folderEntry = page.locator(
      '[data-iruda-youtube-folder-button="expanded"]',
    );
    await folderEntry.waitFor();
    const watchedButton = page.locator(
      "#iruda-youtube-watched-player-button",
    );
    await watchedButton.waitFor();
    await watchedButton.click();
    await page.locator(".iruda-youtube-watched-badge").waitFor();
    assert.equal(await watchedButton.getAttribute("aria-pressed"), "true");

    await folderEntry.click();
    await page.waitForFunction(() => {
      const host = document.querySelector("#iruda-youtube-folder-host");
      return Boolean(
        host
        && !host.hasAttribute("hidden")
        && host.shadowRoot?.querySelector('[role="dialog"]'),
      );
    });
    await page.waitForFunction(() => {
      const host = document.querySelector("#iruda-youtube-folder-host");
      return Boolean(
        host?.shadowRoot?.querySelector('[data-channel-list] .channel-row'),
      );
    });

    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page.getByRole("heading", { name: "표시" }).waitFor();
    await page.getByRole("button", { name: /오픈소스 라이선스/ }).click();
    await page.getByRole("heading", { name: "오픈소스 라이선스" }).waitFor();
    await page.locator('[data-license-package="pretendard"]').waitFor();
    await page.locator('[data-license-package="react"]').waitFor();
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
