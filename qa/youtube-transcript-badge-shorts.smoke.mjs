import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import { waitForTranscriptHistoryCleanup } from './extension-cleanup-fixture.mjs';

const extensionPath = path.resolve("dist");
const videoId = "abcdefghijk";

test("Shorts copy checks stay on the current page and reset on reload", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-shorts-transcript-badge-"),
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
    await waitForTranscriptHistoryCleanup(serviceWorker);
    await serviceWorker.evaluate(async () => {
      await chrome.storage.local.set({
        options: { lang: "ko" },
        yt_transcript_enabled: true,
        yt_transcript_badges_enabled: true,
        yt_transcript_overlay_mode: "dim",
        yt_transcript_badge_actions_v1: {},
        yt_transcript_extracted_ids: ['abcdefghijk'],
        'yt_transcript_shorts_copied_v1:abcdefghijk': true,
        yt_registration_enabled: true,
      });
      chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (message?.type !== "iruda.youtubeTranscript.extractVideo") {
          return false;
        }
        sendResponse({
          copyText: "Mock Short\n\n첫 번째 자막",
          markdown: "---\ntitle: \"Mock Short\"\n---\n\n첫 번째 자막\n",
          ok: true,
          title: "Mock Short",
          videoId: message.videoId,
        });
        return false;
      });
    });

    await context.route("https://www.youtube.com/**", async (route) => {
      await route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <!doctype html>
          <html lang="ko">
            <head><style>
              body { font: 12px Arial; background: #161616; color: #fff; }
              #shorts-thumbnail { display: block; width: 160px; height: 90px; margin-bottom: 16px; }
              reel-action-bar-view-model { width: 64px; gap: 16px; padding: 16px; }
              .ytSpecButtonShapeNextMock { display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; width: 48px; height: 48px; color: #fff; background: #333; }
              .ytSpecButtonShapeWithLabelHost { display: flex; flex-direction: column; align-items: center; }
              .ytSpecButtonShapeWithLabelLabel { margin-top: 6px; text-align: center; }
            </style></head>
            <body>
              <ytd-watch-flexy><div id="secondary-inner"></div></ytd-watch-flexy>
              <a id="shorts-thumbnail" href="/shorts/${videoId}">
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
    const cdp = await context.newCDPSession(page), worlds = [];
    cdp.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context));
    cdp.on('Runtime.executionContextsCleared', () => { worlds.length = 0; });
    await cdp.send('Runtime.enable');
    await page.goto(`https://www.youtube.com/shorts/${videoId}`);
    const transcriptButton = page.locator(
      "#iruda-youtube-transcript-shorts-button",
    );
    await transcriptButton.waitFor();
    await page.locator('#iruda-youtube-register-style').waitFor({ state: 'attached' });
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'idle', 'stored copy records and note bookmarks do not check a new Shorts page');
    assert.equal(
      await page.locator(".iruda-youtube-transcript-extracted-badge").count(),
      0,
    );

    const peer = await context.newPage();
    await peer.goto(`https://www.youtube.com/shorts/${videoId}`);
    await peer.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="idle"]').waitFor();
    await page.bringToFront();

    await transcriptButton.click();
    await page.getByText("트랜스크립트를 복사했습니다.").waitFor();
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'copied');
    assert.equal(await transcriptButton.getAttribute('aria-label'), 'Shorts 자막 복사됨 · 다시 복사');
    assert.equal(await page.locator('[data-iruda-youtube-shorts-action-for="iruda-youtube-transcript-shorts-button"] .ytSpecButtonShapeWithLabelLabel').textContent(), '복사됨');
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /Mock Short[\s\S]*첫 번째 자막/,
    );

    assert.equal(await page.locator(".iruda-youtube-transcript-extracted-badge,.iruda-youtube-transcript-extracted-overlay").count(), 0);
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get([
      "yt_transcript_extracted_ids", "yt_transcript_badge_actions_v1",
    ])), { yt_transcript_extracted_ids: [videoId], yt_transcript_badge_actions_v1: {} }, "legacy history is preserved without recording new copies");
    assert.equal(await peer.locator('#iruda-youtube-transcript-shorts-button').getAttribute('data-copy-state'), 'idle', 'a copy in another tab does not check this Shorts button');
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get('yt_transcript_shorts_copied_v1:abcdefghijk')),
      { 'yt_transcript_shorts_copied_v1:abcdefghijk': true });
    await mkdir('output/youtube-transcript', { recursive: true });
    await page.locator('reel-action-bar-view-model').screenshot({ path: 'output/youtube-transcript/shorts-copied.png' });

    // The current video's feedback survives DOM replacement and same-page navigation.
    await page.locator('[data-iruda-youtube-shorts-action-for="iruda-youtube-transcript-shorts-button"]').evaluate(el => el.remove());
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="copied"]').waitFor();
    const navigate = async id => {
      await page.evaluate(id => { history.pushState({}, '', `/shorts/${id}`); document.dispatchEvent(new Event('yt-navigate-finish')); }, id);
      await page.locator(`#iruda-youtube-transcript-shorts-button[data-video-id="${id}"]`).waitFor();
    };
    await navigate('ZYXWVUTSRQ_');
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'idle');
    await navigate(videoId);
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'copied');
    await navigate('ZYXWVUTSRQ_');

    // Failed clipboard writes must not check the button; the fallback Copy can recover.
    let isolated;
    for (const world of worlds.filter(world => world.auxData?.type === 'isolated')) {
      const identity = await cdp.send('Runtime.evaluate', { contextId: world.id, expression: 'globalThis.chrome?.runtime?.id', returnByValue: true });
      if (identity.result.value === new URL(serviceWorker.url()).host) { isolated = world; break; }
    }
    assert.ok(isolated, 'extension isolated world is available');
    await cdp.send('Runtime.evaluate', { contextId: isolated.id, expression: `
      globalThis.originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
      globalThis.originalExecCommand = document.execCommand.bind(document);
      navigator.clipboard.writeText = async () => { throw new Error('denied'); };
      document.execCommand = () => false;
    ` });
    await transcriptButton.click();
    const dialog = page.locator('#iruda-youtube-transcript-shorts-dialog');
    await dialog.waitFor();
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'idle');
    await dialog.getByRole('button', { name: '트랜스크립트 복사', exact: true }).click();
    await dialog.getByText('트랜스크립트를 복사하지 못했습니다.', { exact: true }).waitFor();
    assert.equal(await transcriptButton.getAttribute('data-copy-state'), 'idle');
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get('yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_')), {}, 'failed copies do not persist a check');
    await cdp.send('Runtime.evaluate', { contextId: isolated.id, expression: 'navigator.clipboard.writeText = originalWriteText; document.execCommand = originalExecCommand;' });
    await dialog.getByRole('button', { name: '트랜스크립트 복사', exact: true }).click();
    await dialog.getByText('트랜스크립트를 복사했습니다.', { exact: true }).waitFor();
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="copied"]').waitFor();
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get('yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_')), {}, 'successful Shorts copies stay in page memory');
    await page.reload();
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="idle"]').waitFor();
    await peer.reload();
    await peer.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="idle"]').waitFor();
    await page.bringToFront();
    await transcriptButton.click();
    await page.getByText('트랜스크립트를 복사했습니다.', { exact: true }).waitFor();
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="copied"]').waitFor();
    await serviceWorker.evaluate(() => chrome.storage.local.set({ yt_transcript_enabled: false }));
    await transcriptButton.waitFor({ state: 'detached' });
    await serviceWorker.evaluate(() => chrome.storage.local.set({ yt_transcript_enabled: true }));
    await page.locator('#iruda-youtube-transcript-shorts-button[data-copy-state="idle"]').waitFor();
    assert.deepEqual(await serviceWorker.evaluate(() => chrome.storage.local.get([
      'yt_transcript_shorts_copied_v1:abcdefghijk', 'yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_',
    ])), { 'yt_transcript_shorts_copied_v1:abcdefghijk': true }, 'Shorts copies preserve existing records without writing new ones');
    await peer.goto(`https://www.youtube.com/watch?v=${videoId}`);
    await peer.locator('button[data-iruda-transcript-copy][data-copy-state="idle"]').waitFor();
    assert.equal(await peer.locator('button[data-iruda-transcript-copy]').getAttribute('title'), '트랜스크립트 복사', 'watch pages also ignore old persistent records');
    for (const target of [page, peer]) {
      assert.equal(await target.locator('.iruda-youtube-transcript-extracted-badge,.iruda-youtube-transcript-extracted-overlay').count(), 0, 'restored checks never decorate thumbnails');
    }
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
