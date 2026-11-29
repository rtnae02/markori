import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const extensionPath = path.resolve("dist");

test("YouTube tools run in a signed-out production shell", async () => {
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
    const authRequests = [];
    context.on("request", request => {
      if (/supabase\.co\/auth\/|accounts\.google\.com\/o\/oauth2/.test(request.url())) authRequests.push(request.url());
    });
    await context.grantPermissions(
      ["clipboard-read", "clipboard-write"],
      { origin: "https://www.youtube.com" },
    );
    const serviceWorker = context.serviceWorkers()[0]
      ?? await context.waitForEvent("serviceworker");
    const extensionId = new URL(serviceWorker.url()).host;
    const page = await context.newPage();
    const pageErrors = [];
    const pageWarnings = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    // ResizeObserver delivery errors dispatch window.error without pageerror.
    // Report into Node so errors survive each navigation in this scenario.
    await page.exposeFunction("reportWindowError", message => pageErrors.push(message));
    await page.addInitScript(() => {
      window.addEventListener("error", event => {
        if (event instanceof ErrorEvent) void window.reportWindowError(event.message);
      });
    });
    page.on("console", (message) => {
      if (message.type() === "warning" || message.type() === "error") {
        pageWarnings.push(message.text());
      }
    });

    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.getByRole("button", { name: "확장 셸 설정", exact: true }).click();
    await page.getByRole("heading", { name: "테마" }).waitFor();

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

    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("switch").count(), 5);
    for (const name of ["노트 북마크", "YouTube Transcript", "YouTube Screenshot", "YouTube Shorts To Watch", "YouTube Clean"]) {
      await page.getByRole("switch", { name, exact: true }).waitFor();
    }
    assert.equal(await page.getByRole("switch", { name: "YouTube Watched" }).count(), 0);
    const registrationCheckbox = page.getByRole("switch", { name: "노트 북마크", exact: true });
    assert.equal(await registrationCheckbox.isChecked(), false);
    await registrationCheckbox.click();
    await page.waitForFunction(() => document.querySelector('[data-feature="registrationEnabled"] input').checked);
    await page.getByRole("button", { name: "노트 북마크 설정", exact: true }).click();
    const registrationSettingsDialog = page.getByRole("dialog");
    await registrationSettingsDialog.getByRole("heading", { name: "노트에 있는 영상", exact: true }).waitFor();
    assert.equal(await registrationSettingsDialog.getByRole("link", { name: /노트 폴더 관리/ }).getAttribute("href"), "note-folders.html");
    assert.equal(await registrationSettingsDialog.getByRole("switch").count(), 0);
    assert.equal(await registrationSettingsDialog.getByRole("radio").count(), 0, "Watch settings are removed");
    assert.equal(await registrationSettingsDialog.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 8 && rect.right <= innerWidth - 8 && rect.bottom <= innerHeight - 8;
    }), true);
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(async () => {
      await chrome.storage.local.set({
        options: {
          themeMode: "light",
          railTooltips: true,
          lang: "ko",
        },
        yt_shorts_to_watch_enabled: true,
        plugin_youtube_clean_enabled: true,
        hideShorts: true,
        hideComments: true,
        hideHomePage: true,
        hideRelated: true,
        yt_screenshot_enabled: true,
        yt_transcript_enabled: true,
      });
    });
    await page.waitForFunction(() => (
      document.documentElement.dataset.resolvedThemeMode === "light"
    ));
    context.on("page", (candidate) => {
      let repairedHeadlessTranscriptNavigation = false;
      const requestedTranscriptUrl = "https://www.youtube.com/watch?v=ZYXWVUTSRQ_&iruda_transcript_export=1";
      const repairTemporaryTranscriptNavigation = () => {
        if (
          candidate.url() === "chrome-error://chromewebdata/"
          && !repairedHeadlessTranscriptNavigation
        ) {
          repairedHeadlessTranscriptNavigation = true;
          void candidate.goto(requestedTranscriptUrl);
        }
      };
      candidate.on("framenavigated", (frame) => {
        if (frame === candidate.mainFrame()) {
          repairTemporaryTranscriptNavigation();
        }
      });
      repairTemporaryTranscriptNavigation();
    });

    await context.route("https://www.youtube.com/**", async (route) => {
      if (route.request().url().includes("/api/timedtext")) {
        const requestUrl = new URL(route.request().url());
        const requestVideoId = requestUrl.searchParams.get("v");
        const acceptsDirectCaption = requestVideoId === "ZYXWVUTSRQ_";
        if (
          !acceptsDirectCaption
          && requestUrl.searchParams.get("pot") !== "mock-proof-token"
        ) {
          await route.fulfill({
            status: 403,
            contentType: "text/plain",
            body: "",
          });
          return;
        }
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

      const documentUrl = new URL(route.request().url());
      const fixtureVideoId = documentUrl.pathname.startsWith("/shorts/")
        ? documentUrl.pathname.split("/").filter(Boolean).at(-1)
        : documentUrl.searchParams.get("v") ?? "abcdefghijk";
      await route.fulfill({
        contentType: "text/html",
        body: `
          <!doctype html>
          <html lang="ko" dark>
            <head>
              <style>
                html[dark] {
                  --mock-youtube-guide-foreground: rgb(241, 241, 241);
                  --mock-youtube-guide-hover: rgba(255, 255, 255, .1);
                }
                html:not([dark]) {
                  --mock-youtube-guide-foreground: rgb(15, 15, 15);
                  --mock-youtube-guide-hover: rgba(0, 0, 0, .1);
                }
                [data-native-mini-guide-entry] {
                  background: transparent;
                  border: 0;
                  border-radius: 10px;
                  color: var(--mock-youtube-guide-foreground);
                  height: 72px;
                  width: 64px;
                }
                [data-native-mini-guide-entry]:hover {
                  background: var(--mock-youtube-guide-hover);
                }
              </style>
              <script>
                window.mockConfig = {
                  "INNERTUBE_API_KEY": "test-key",
                  "INNERTUBE_CONTEXT_CLIENT_VERSION": "1.0"
                };
                var ytInitialPlayerResponse = {
                  "videoDetails": {
                    "videoId": ${JSON.stringify(fixtureVideoId)},
                    "title": "Mock video",
                    "author": "Mock channel",
                    "channelId": "UC0000000000000000000000"
                  },
                  "microformat": {
                    "playerMicroformatRenderer": {
                      "publishDate": "2026-08-16",
                      "ownerChannelName": "Mock channel",
                      "ownerProfileUrl": "https://www.youtube.com/@mockchannel"
                    }
                  },
                  "captions": {
                    "playerCaptionsTracklistRenderer": {
                      "captionTracks": [{
                        "baseUrl": "https://www.youtube.com/api/timedtext?v=${fixtureVideoId}&lang=ko",
                        "languageCode": "ko",
                        "kind": ""
                      }]
                    }
                  }
                };
              </script>
            </head>
            <body>
              <ytd-guide-renderer>
                <ytd-guide-section-renderer>
                  <div id="items"></div>
                </ytd-guide-section-renderer>
              </ytd-guide-renderer>
              <ytd-mini-guide-renderer>
                <div id="items">
                  <a data-native-mini-guide-entry href="/feed/you">내 페이지</a>
                </div>
              </ytd-mini-guide-renderer>
              <div class="html5-video-player">
                <video class="html5-main-video"></video>
                <div class="ytp-right-controls">
                  <div class="ytp-right-controls-left">
                    <button
                      type="button"
                      class="ytp-button ytp-subtitles-button"
                      aria-label="자막"
                      aria-pressed="false"
                      onclick="
                        const nextPressed = this.getAttribute('aria-pressed') !== 'true';
                        this.setAttribute('aria-pressed', String(nextPressed));
                        if (nextPressed) {
                          fetch('/api/timedtext?v=${fixtureVideoId}&amp;lang=ko&amp;fmt=json3&amp;pot=mock-proof-token&amp;c=WEB');
                        }
                      "
                    ></button>
                    <button
                      type="button"
                      class="ytp-button ytp-settings-button"
                      aria-label="설정"
                    ></button>
                  </div>
                  <div class="ytp-right-controls-right"></div>
                </div>
              </div>
              <ytd-watch-flexy>
                <div id="secondary">
                  <div id="secondary-inner">
                    <div id="related">Related videos</div>
                  </div>
                </div>
              </ytd-watch-flexy>
              <div id="comments">Comments</div>
              <ytd-video-description-transcript-section-renderer>
                <button
                  type="button"
                  aria-label="스크립트 표시"
                  data-mock-show-transcript
                  onclick="
                    const panel = document.querySelector('[data-mock-transcript-panel]');
                    panel.hidden = false;
                    panel.style.display = 'block';
                    panel.setAttribute(
                      'visibility',
                      'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED'
                    );
                  "
                >스크립트 표시</button>
              </ytd-video-description-transcript-section-renderer>
              <ytd-engagement-panel-section-list-renderer
                data-mock-transcript-panel
                target-id="engagement-panel-searchable-transcript"
                hidden
                visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"
              >
                <ytd-engagement-panel-title-header-renderer
                  style="align-items:center;display:flex"
                >
                  <div id="title-container">스크립트</div>
                  <div id="visibility-button">
                    <ytd-button-renderer>
                      <button
                        type="button"
                        aria-label="Close"
                        data-mock-close-transcript
                        onclick="
                          const panel = this.closest('ytd-engagement-panel-section-list-renderer');
                          panel.hidden = true;
                          panel.setAttribute(
                            'visibility',
                            'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN'
                          );
                        "
                      >Close</button>
                    </ytd-button-renderer>
                  </div>
                </ytd-engagement-panel-title-header-renderer>
                <ytd-transcript-segment-renderer style="display:block">
                  <span class="segment-timestamp">0:00</span>
                  <yt-formatted-string>첫 번째 자막</yt-formatted-string>
                </ytd-transcript-segment-renderer>
                <ytd-transcript-segment-renderer style="display:block">
                  <span class="segment-timestamp">0:02</span>
                  <yt-formatted-string>Second caption</yt-formatted-string>
                </ytd-transcript-segment-renderer>
              </ytd-engagement-panel-section-list-renderer>
              <ytd-browse page-subtype="home">Home feed</ytd-browse>
              <ytd-reel-shelf-renderer>Shorts shelf</ytd-reel-shelf-renderer>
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
              <a
                class="ytLockupViewModelContentImage"
                href="/watch?v=abcdefghijk"
              >
                <yt-thumbnail-view-model>
                  <img alt="Mock video" />
                </yt-thumbnail-view-model>
              </a>
              <ytd-rich-item-renderer data-mock-second-video-card>
                <a
                  class="ytLockupViewModelContentImage"
                  href="/watch?v=ZYXWVUTSRQ_"
                >
                  <yt-thumbnail-view-model>
                    <img alt="Second mock video" />
                  </yt-thumbnail-view-model>
                </a>
              </ytd-rich-item-renderer>
              <ytd-rich-item-renderer data-mock-shorts-card>
                <a
                  class="shortsLockupViewModelHostEndpoint reel-item-endpoint"
                  href="/shorts/abcdefghijk"
                  tabindex="-1"
                >
                  <div class="shortsLockupViewModelHostThumbnailParentContainer">
                    <yt-thumbnail-view-model data-mock-shorts-thumbnail>
                      <img alt="Mock Short" />
                    </yt-thumbnail-view-model>
                  </div>
                </a>
                <h3 class="shortsLockupViewModelHostMetadataTitle">
                  <a
                    data-mock-shorts-title
                    class="shortsLockupViewModelHostEndpoint shortsLockupViewModelHostOutsideMetadataEndpoint"
                    href="/shorts/abcdefghijk"
                  >Mock Short title</a>
                </h3>
              </ytd-rich-item-renderer>
            </body>
          </html>
        `,
      });
    });

    await page.goto("https://www.youtube.com/watch?v=abcdefghijk");
    await page.locator("#iruda-youtube-register-style").waitFor({ state: "attached" });
    assert.equal(await page.locator(
      "#iruda-youtube-watched-player-button, #iruda-youtube-watched-shorts-button, .iruda-youtube-watched-thumbnail-action, .iruda-youtube-watched-thumbnail-button, #iruda-youtube-watched-thumbnail-menu",
    ).count(), 0, "standalone watched controls stay removed while registration is enabled");
    assert.equal(await page.locator(".iruda-youtube-watched-overlay, .iruda-youtube-watched-badge").count(), 0);

    const screenshotButton = page.locator(
      "#iruda-youtube-screenshot-button",
    );
    await screenshotButton.waitFor();
    assert.equal(
      await screenshotButton.evaluate((button) => button.parentElement?.className),
      "ytp-right-controls-left",
    );
    assert.equal(
      await screenshotButton.getAttribute("aria-label"),
      "현재 프레임을 PNG로 저장",
    );
    assert.equal(
      await screenshotButton.getAttribute("data-tooltip-title"),
      "현재 프레임을 PNG로 저장",
    );
    assert.equal(await screenshotButton.getAttribute("title"), null);
    await screenshotButton.click();
    await page.getByText("영상 프레임이 아직 준비되지 않았습니다.").waitFor();

    const transcriptPanel = page.locator(
      "#iruda-youtube-transcript-panel",
    );
    await transcriptPanel.waitFor();
    await page.waitForFunction(() => (
      document.querySelector("#iruda-youtube-transcript-panel textarea")
        ?.value.includes("첫 번째 자막")
    ));
    await transcriptPanel.getByRole("button", {
      name: "트랜스크립트 다시 추출",
    }).waitFor();
    const defaultTranscript = await transcriptPanel.locator("textarea")
      .inputValue();
    assert.match(defaultTranscript, /첫 번째 자막[\s\S]*Second caption/);
    assert.doesNotMatch(defaultTranscript, /\(00:00\)|\(00:02\)/);
    // Script 2 no longer opens this panel; the user can still open YouTube's UI.
    await page.locator("[data-mock-show-transcript]").click();
    const nativeTranscriptActions = page.locator(
      "#iruda-youtube-native-transcript-actions",
    );
    await nativeTranscriptActions.waitFor();
    assert.equal(
      await nativeTranscriptActions.getByRole("button", {
        name: "트랜스크립트 복사",
      }).isEnabled(),
      true,
    );
    assert.deepEqual(
      await nativeTranscriptActions.getByRole("button").evaluateAll(
        (buttons) => buttons.map((button) => button.getAttribute("aria-label")),
      ),
      ["트랜스크립트 복사", "Markdown으로 저장", "트랜스크립트 설정"],
    );
    assert.equal(
      await nativeTranscriptActions.evaluate((actions) => (
        actions.nextElementSibling?.id
      )),
      "visibility-button",
    );
    const nativeCloseButton = page.locator(
      "#visibility-button button[data-mock-close-transcript]",
    );
    assert.equal(
      await nativeCloseButton.count(),
      1,
      await page.locator("#visibility-button").innerHTML(),
    );
    assert.equal(
      await transcriptPanel.locator(
        ".iruda-transcript-footer",
      ).getByRole("button").count(),
      1,
    );
    const transcriptCopyButton = page.locator('button[data-iruda-transcript-copy]');
    assert.equal(await transcriptCopyButton.getAttribute('data-copy-state'), 'idle');
    // A rejected clipboard write must not persist a successful copy.
    const clipboardCdp = await context.newCDPSession(page), clipboardWorlds = [];
    clipboardCdp.on('Runtime.executionContextCreated', ({ context }) => clipboardWorlds.push(context));
    await clipboardCdp.send('Runtime.enable');
    let clipboardWorld;
    for (const world of clipboardWorlds.filter(world => world.auxData?.type === 'isolated')) {
      const identity = await clipboardCdp.send('Runtime.evaluate', { contextId: world.id, expression: 'globalThis.chrome?.runtime?.id', returnByValue: true });
      if (identity.result.value === extensionId) { clipboardWorld = world; break; }
    }
    assert.ok(clipboardWorld);
    await clipboardCdp.send('Runtime.evaluate', { contextId: clipboardWorld.id, expression: `
      globalThis.originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
      globalThis.originalExecCommand = document.execCommand.bind(document);
      navigator.clipboard.writeText = async () => { throw new Error('denied'); };
      document.execCommand = () => false;
    ` });
    await transcriptCopyButton.click();
    await transcriptPanel.getByText('트랜스크립트를 복사하지 못했습니다.', { exact: true }).waitFor();
    assert.equal(await transcriptCopyButton.getAttribute('data-copy-state'), 'idle');
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get('yt_transcript_shorts_copied_v1:abcdefghijk')), {});
    await clipboardCdp.send('Runtime.evaluate', { contextId: clipboardWorld.id, expression: 'navigator.clipboard.writeText = originalWriteText; document.execCommand = originalExecCommand;' });
    await transcriptCopyButton.click();
    await transcriptPanel.getByText('트랜스크립트를 복사했습니다.', { exact: true }).waitFor();
    assert.equal(await transcriptCopyButton.getAttribute('data-copy-state'), 'copied');
    assert.equal(await transcriptCopyButton.getAttribute('aria-label'), '트랜스크립트 복사됨 · 다시 복사');
    assert.equal(await transcriptCopyButton.getAttribute('title'), '트랜스크립트 복사됨 · 다시 복사');
    assert.equal(await transcriptCopyButton.locator('svg path').getAttribute('d'), 'm5 12 4 4L19 6');
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get('yt_transcript_shorts_copied_v1:abcdefghijk')), {}, 'successful watch copies stay in page memory');
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /첫 번째 자막[\s\S]*Second caption/,
    );
    const transcriptDownloadPromise = page.waitForEvent("download");
    await nativeTranscriptActions.getByRole("button", {
      name: "Markdown으로 저장",
    }).click();
    const transcriptDownload = await transcriptDownloadPromise;
    assert.equal(transcriptDownload.suggestedFilename(), "Mock video.md");
    const transcriptDownloadPath = await transcriptDownload.path();
    assert.ok(transcriptDownloadPath);
    const transcriptMarkdown = await readFile(transcriptDownloadPath, "utf8");
    assert.match(
      transcriptMarkdown,
      /date: "2026-08-16"\ntitle: "Mock video"\nchannel: "mockchannel"/,
    );
    assert.doesNotMatch(transcriptMarkdown, /url:/, 'Markdown follows the same default URL setting as copy');
    await page.evaluate(() => document.documentElement.setAttribute("dark", ""));
    await page.waitForFunction(() => (
      getComputedStyle(document.querySelector("#iruda-youtube-transcript-panel"))
        .backgroundColor === "rgb(15, 15, 15)"
    ));
    assert.equal(
      await transcriptPanel.locator("textarea").evaluate(
        (textarea) => getComputedStyle(textarea).backgroundColor,
      ),
      "rgb(36, 36, 38)",
    );
    await page.evaluate(() => document.documentElement.removeAttribute("dark"));

    await nativeTranscriptActions.getByRole("button", {
      name: "트랜스크립트 설정",
    }).click();
    const transcriptSettingsDialog = page.getByRole("dialog", {
      name: "트랜스크립트 설정",
    });
    await transcriptSettingsDialog.waitFor();
    const timestampSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "타임스탬프 표시",
    });
    const titleSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "제목 표시",
    });
    const urlSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "URL 표시",
    });
    const dateSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "게시 날짜 표시",
    });
    const channelSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "채널 표시",
    });
    const promptSetting = transcriptSettingsDialog.getByRole("checkbox", {
      name: "프롬프트 기능 사용",
    });
    assert.equal(await timestampSetting.isChecked(), false);
    assert.equal(await titleSetting.isChecked(), true);
    assert.equal(await urlSetting.isChecked(), false);
    assert.equal(await dateSetting.isChecked(), true);
    assert.equal(await channelSetting.isChecked(), true);
    assert.equal(await promptSetting.isChecked(), false);
    await timestampSetting.click();
    await titleSetting.click();
    await urlSetting.click();
    await promptSetting.click();
    await transcriptSettingsDialog.getByRole("button", {
      name: "새 프롬프트 추가",
    }).click();
    const promptInput = transcriptSettingsDialog.getByRole("textbox", {
      name: "관리 목록 1",
    });
    await promptInput.fill("요약해 주세요.");
    await promptInput.press("Tab");
    await transcriptSettingsDialog.getByRole("button", {
      name: "Top (상단)",
    }).click();
    await page.waitForFunction(() => {
      const value = document.querySelector(
        "#iruda-youtube-transcript-panel textarea",
      )?.value ?? "";
      return value.startsWith("---\nurl:")
        && value.indexOf("요약해 주세요.") < value.indexOf("(00:00)")
        && value.includes("url: \"https://www.youtube.com/watch?v=abcdefghijk\"")
        && !value.includes("title:")
        && value.includes("date: \"2026-08-16\"")
        && value.includes("channel: \"mockchannel\"")
        && value.includes("(00:00) 첫 번째 자막");
    });

    // All output paths use the visible settings even when obsolete preferences
    // contain conflicting values. Markdown keeps YAML at the start.
    await page.keyboard.press("Escape");
    await transcriptSettingsDialog.waitFor({ state: "detached" });
    const expectedOutput = await transcriptPanel.locator('textarea').inputValue();
    await transcriptCopyButton.click();
    assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'), expectedOutput);
    const configuredDownloadPromise = page.waitForEvent('download');
    await nativeTranscriptActions.getByRole('button', { name: 'Markdown으로 저장', exact: true }).click();
    const configuredDownload = await configuredDownloadPromise;
    assert.equal((await readFile(await configuredDownload.path(), 'utf8')).trimEnd(), expectedOutput.trimEnd());
    // The tab a first install opens can be the active one; the bridge talks to the active tab.
    await page.bringToFront();
    const bridgeOutput = await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({ yt_url_selector_settings_v1: {
        filenameMode: 'generated', includeTitle: false, includeUrl: false, includeDate: false, includeChannel: false,
      } });
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return chrome.tabs.sendMessage(tab.id, { type: 'IRUDA_YT_TRANSCRIPT_EXPORT_CURRENT', videoId: 'abcdefghijk', output: 'copy' });
    });
    assert.equal(bridgeOutput.ok, true);
    assert.equal(bridgeOutput.copyText, expectedOutput);
    assert.equal(bridgeOutput.markdown.trimEnd(), expectedOutput.trimEnd());
    await nativeTranscriptActions.getByRole('button', { name: '트랜스크립트 설정', exact: true }).click();
    await transcriptSettingsDialog.waitFor();

    await timestampSetting.click();
    await titleSetting.click();
    await urlSetting.click();
    await dateSetting.click();
    await channelSetting.click();
    await promptSetting.click();
    await page.keyboard.press("Escape");
    await transcriptSettingsDialog.waitFor({ state: "detached" });
    await page.evaluate(() => {
      const panel = document.querySelector(
        'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]',
      );
      panel.hidden = true;
      panel.setAttribute(
        "visibility",
        "ENGAGEMENT_PANEL_VISIBILITY_HIDDEN",
      );
    });
    await nativeTranscriptActions.waitFor({ state: "detached" });
    assert.deepEqual(
      await transcriptPanel.locator(
        ".iruda-transcript-footer",
      ).getByRole("button").evaluateAll(
        (buttons) => buttons.map((button) => button.getAttribute("aria-label")),
      ),
      [
        "트랜스크립트 다시 추출",
        "트랜스크립트 설정",
        "Markdown으로 저장",
        "트랜스크립트 복사됨 · 다시 복사",
      ],
    );
    await page.waitForFunction(() => {
      const value = document.querySelector(
        "#iruda-youtube-transcript-panel textarea",
      )?.value ?? "";
      return value.includes("title: \"Mock video\"")
        && !value.includes("(00:00)")
        && !value.includes("요약해 주세요.")
        && !value.includes("url:")
        && !value.includes("date:")
        && !value.includes("channel:");
    });

    const settingsPage = await context.newPage();
    await settingsPage.goto(
      `chrome-extension://${extensionId}/popup.html`,
    );
    await settingsPage.setViewportSize({ width: 363, height: 600 });
    const transcriptCard = settingsPage.locator('[data-feature="transcriptEnabled"]');
    await transcriptCard.waitFor();
    const transcriptSwitch = transcriptCard.getByRole("switch");
    const transcriptTitleLayout = await transcriptCard.locator('.youtube-popup__title').evaluate(el => ({
      width: el.clientWidth, scrollWidth: el.scrollWidth,
    }));
    assert.ok(transcriptTitleLayout.scrollWidth <= transcriptTitleLayout.width);
    const secondVideoThumbnail = page.locator(
      "[data-mock-second-video-card] yt-thumbnail-view-model",
    );
    const removedActions = page.locator(".iruda-youtube-transcript-actions");
    assert.equal(await removedActions.count(), 0);
    await secondVideoThumbnail.hover();
    assert.equal(await removedActions.count(), 0, "hover cannot restore removed buttons");
    assert.equal(await page.locator("[data-mock-shorts-thumbnail] .iruda-youtube-transcript-actions").count(), 0);
    assert.equal(await page.locator("#iruda-youtube-transcript-actions-tooltip").count(), 0);

    // Existing extraction history must survive removal of the thumbnail controls.
    await serviceWorker.evaluate(async () => {
      const previous = await chrome.storage.local.get([
        "yt_transcript_extracted_ids", "yt_transcript_badge_actions_v1",
      ]);
      await chrome.storage.local.set({
        yt_transcript_extracted_ids: [...new Set([
          ...(previous.yt_transcript_extracted_ids ?? []), "ZYXWVUTSRQ_",
        ])],
        yt_transcript_badge_actions_v1: {
          ...previous.yt_transcript_badge_actions_v1, ZYXWVUTSRQ_: "download",
        },
        'yt_transcript_shorts_copied_v1:abcdefghijk': true,
      });
    });
    await page.reload();
    await transcriptPanel.waitFor();
    await page.locator('button[data-iruda-transcript-copy][data-copy-state="idle"]').waitFor();
    assert.equal(await removedActions.count(), 0, "reload cannot restore removed buttons");
    assert.equal(await page.locator(".iruda-youtube-transcript-extracted-badge,.iruda-youtube-transcript-extracted-overlay").count(), 0, "legacy history cannot restore removed transcript indicators");
    assert.equal(await transcriptCard.getByRole("button", { name: "세부 설정 열기" }).count(), 0, "retired badge settings are removed");
    await transcriptCopyButton.click();
    await transcriptPanel.getByText('트랜스크립트를 복사했습니다.', { exact: true }).waitFor();
    assert.equal(await transcriptCopyButton.getAttribute('data-copy-state'), 'copied');
    await transcriptSwitch.click();
    await transcriptPanel.waitFor({ state: "detached" });
    assert.equal(await removedActions.count(), 0);
    await transcriptSwitch.click();
    await transcriptPanel.waitFor();
    await page.locator('button[data-iruda-transcript-copy][data-copy-state="idle"]').waitFor();
    assert.equal(await removedActions.count(), 0);

    // YouTube SPA navigation replaces thumbnail DOM without reloading the
    // content script. Replacement thumbnails must not restore retired actions.
    await page.evaluate(() => {
      const card = document.querySelector("[data-mock-second-video-card]");
      if (!(card instanceof HTMLElement)) throw new Error("missing SPA card");
      card.innerHTML = `
        <a class="ytLockupViewModelContentImage" href="/watch?v=LMNOPQRSTUV">
          <yt-thumbnail-view-model data-mock-spa-thumbnail>
            <img alt="SPA mock video" />
          </yt-thumbnail-view-model>
        </a>
      `;
      const churn = window.setInterval(() => {
        const marker = card.querySelector("[data-mock-spa-churn]");
        if (marker) marker.remove();
        else {
          const nextMarker = document.createElement("span");
          nextMarker.dataset.mockSpaChurn = "true";
          card.appendChild(nextMarker);
        }
      }, 30);
      window.setTimeout(() => window.clearInterval(churn), 1_200);
      document.dispatchEvent(new CustomEvent("yt-navigate-finish"));
    });
    await page.locator("[data-mock-spa-thumbnail]").waitFor();
    await page.waitForTimeout(1_400);
    assert.equal(await removedActions.count(), 0, "SPA changes cannot restore removed buttons");
    await settingsPage.close();

    const cleanContract = await page.evaluate(() => ({
      hideShorts: document.documentElement.getAttribute(
        "data-iruda-youtube-clean-hide-shorts",
      ),
      hideComments: document.documentElement.getAttribute(
        "data-iruda-youtube-clean-hide-comments",
      ),
      hideHomeFeed: document.documentElement.getAttribute(
        "data-iruda-youtube-clean-hide-home-feed",
      ),
      hideRelated: document.documentElement.getAttribute(
        "data-iruda-youtube-clean-hide-related",
      ),
      commentsDisplay: getComputedStyle(
        document.querySelector("#comments"),
      ).display,
      homeDisplay: getComputedStyle(
        document.querySelector('ytd-browse[page-subtype="home"]'),
      ).display,
      relatedDisplay: getComputedStyle(
        document.querySelector("#related"),
      ).display,
      shortsDisplay: getComputedStyle(
        document.querySelector("ytd-reel-shelf-renderer"),
      ).display,
    }));
    assert.deepEqual(cleanContract, {
      hideShorts: "true",
      hideComments: "true",
      hideHomeFeed: "true",
      hideRelated: "true",
      commentsDisplay: "none",
      homeDisplay: "none",
      relatedDisplay: "none",
      shortsDisplay: "none",
    });

    await page.goto("https://www.youtube.com/shorts/abcdefghijk");
    const shortsToWatchButton = page.locator(
      "#iruda-youtube-shorts-to-watch-button",
    );
    await shortsToWatchButton.waitFor();
    assert.equal(await page.locator("#iruda-youtube-watched-player-button, #iruda-youtube-watched-shorts-button").count(), 0);
    assert.equal(
      await shortsToWatchButton.getAttribute("aria-label"),
      "일반 영상으로 열기",
    );
    assert.equal(
      await shortsToWatchButton.evaluate((button) => (
        button.closest("[data-iruda-youtube-shorts-action-for]")
          ?.parentElement?.tagName
      )),
      "REEL-ACTION-BAR-VIEW-MODEL",
    );
    assert.equal(
      await shortsToWatchButton.evaluate((button) => (
        button.nextElementSibling?.textContent?.trim()
      )),
      "일반 영상",
    );
    const shortsScreenshotButton = page.locator(
      "#iruda-youtube-screenshot-button",
    );
    await shortsScreenshotButton.waitFor();
    assert.equal(
      await shortsScreenshotButton.getAttribute("aria-label"),
      "현재 프레임을 PNG로 저장",
    );
    assert.equal(
      await shortsScreenshotButton.evaluate((button) => (
        button.nextElementSibling?.textContent?.trim()
      )),
      "스크린샷",
    );
    assert.equal(
      await shortsScreenshotButton.evaluate((button) => {
        const wrapper = button.closest(
          "[data-iruda-youtube-shorts-action-for]",
        );
        const toWatchWrapper = document.querySelector(
          '[data-iruda-youtube-shorts-action-for="iruda-youtube-shorts-to-watch-button"]',
        );
        return wrapper?.previousElementSibling === toWatchWrapper;
      }),
      true,
    );
    assert.equal(
      await shortsScreenshotButton.evaluate((button) => {
        const wrapper = button.closest(
          "[data-iruda-youtube-shorts-action-for]",
        );
        return button.style.color.length > 0
          && wrapper?.style.color === button.style.color;
      }),
      true,
    );
    const shortsTranscriptButton = page.locator(
      "#iruda-youtube-transcript-shorts-button",
    );
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="idle"]').waitFor();
    assert.equal(
      await shortsTranscriptButton.getAttribute("aria-label"),
      "Shorts 자막 복사",
    );
    assert.equal(
      await shortsTranscriptButton.evaluate((button) => (
        button.nextElementSibling?.textContent?.trim()
      )),
      "자막",
    );
    assert.equal(
      await shortsTranscriptButton.evaluate((button) => {
        const wrapper = button.closest(
          "[data-iruda-youtube-shorts-action-for]",
        );
        const screenshotWrapper = document.querySelector(
          '[data-iruda-youtube-shorts-action-for="iruda-youtube-screenshot-button"]',
        );
        return wrapper?.previousElementSibling === screenshotWrapper;
      }),
      true,
    );
    // YouTube can rebuild a Shorts action list and discard our injected button.
    // Restoring it must not resize the observed list during observer delivery.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await shortsToWatchButton.evaluate(button => {
        button.closest("[data-iruda-youtube-shorts-action-for]").remove();
      });
      await shortsToWatchButton.waitFor();
      await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));
      assert.equal(await shortsToWatchButton.count(), 1);
    }
    assert.deepEqual(pageErrors, [], "restoring Shorts actions must not emit browser errors");
    await Promise.all([
      page.waitForURL("https://www.youtube.com/watch?v=abcdefghijk"),
      shortsToWatchButton.click(),
    ]);
    await page.locator('button[data-iruda-transcript-copy][data-copy-state="idle"]').waitFor();

    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.getByRole("button", { name: "확장 셸 설정", exact: true }).click();
    await page.getByRole("heading", { name: "테마" }).waitFor();
    const languageButton = page.getByTestId("settings-language");
    await languageButton.waitFor();
    assert.equal(await languageButton.innerText(), "한국어");
    assert.equal(await languageButton.getAttribute("aria-expanded"), "false");
    await languageButton.press("ArrowDown");
    const languageListbox = page.getByRole("listbox", {
      name: "언어 설정",
    });
    await languageListbox.waitFor();
    assert.equal(await languageButton.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page.getByTestId("settings-language-ko")
        .getAttribute("aria-selected"),
      "true",
    );
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'settings-language-ko');
    assert.equal(
      await page.getByTestId("settings-language-ko").evaluate(
        (option) => option === document.activeElement,
      ),
      true,
    );
    await page.keyboard.press("ArrowDown");
    assert.equal(
      await page.getByTestId("settings-language-en").evaluate(
        (option) => option === document.activeElement,
      ),
      true,
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.documentElement.lang === "en");
    assert.equal(await languageButton.innerText(), "English");
    assert.equal(await languageButton.getAttribute("aria-expanded"), "false");
    assert.equal(
      await page.evaluate(async () => (
        (await chrome.storage.local.get("options")).options.lang
      )),
      "en",
    );
    await languageButton.click();
    await page.getByTestId("settings-language-ko").click();
    await page.waitForFunction(() => document.documentElement.lang === "ko");
    assert.equal(await languageButton.innerText(), "한국어");
    assert.deepEqual(authRequests, [], "YouTube tools must work without any account network access");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "확장 셸 설정", exact: true }).click();
    assert.equal(
      await page.getByRole("link", { name: /Iruda 웹사이트/ })
        .getAttribute("href"),
      "https://iruda.app/",
    );
    assert.equal(
      await page.getByRole("link", { name: /문의 메일/ })
        .getAttribute("href"),
      "mailto:hello@iruda.app",
    );
    assert.equal(
      await page.locator("#youtube-shell-settings").getByRole("link", { name: /GitHub Sponsors/ })
        .getAttribute("href"),
      "https://github.com/sponsors/rtnae02",
    );
    const licenseTab = context.waitForEvent("page");
    await page.getByRole("link", { name: /오픈소스 라이선스/ }).click();
    const licenses = await licenseTab;
    await licenses.getByRole("heading", { name: "오픈소스 라이선스" }).waitFor();
    await licenses.locator('[data-license-package="pretendard"]').waitFor();
    await licenses.locator('[data-license-package="react"]').waitFor();
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
