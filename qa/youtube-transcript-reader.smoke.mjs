import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import { waitForTranscriptHistoryCleanup } from "./extension-cleanup-fixture.mjs";

const videoId = "abcdefghijk";
const segments = Array.from({ length: 45 }, (_, index) => ({
  tStartMs: index * 5000,
  segs: [{ utf8: index === 1 ? 'AI ai [a+b].* <img src=x onerror=alert(1)>' : `자막 ${index + 1} 내용을 읽고 필요한 부분을 선택합니다.` }],
}));

function watchHtml(id) {
  const player = {
    videoDetails: { videoId: id, title: "Reader fixture", author: "테스트 채널" },
    captions: { playerCaptionsTracklistRenderer: { captionTracks: [
      { languageCode: "ko", name: { simpleText: "한국어" } },
      { languageCode: "en", name: { runs: [{ text: "English" }] }, kind: "asr" },
      { languageCode: "ja", name: { simpleText: "日本語" } },
    ].map(track => ({ ...track, vssId: track.languageCode, baseUrl: `https://www.youtube.com/api/timedtext?v=${id}&lang=${track.languageCode}` })) } },
  };
  return `<!doctype html><html lang="ko"><head><title>Reader fixture - YouTube</title><style>
    body { margin:16px; font:14px Arial; } #secondary-inner { max-width:520px; }
    ytd-watch-flexy { display:block; } video { width:1px; height:1px; }
    html[dark] { background:#0f0f0f; --yt-spec-call-to-action:#3ea6ff; }
    </style><script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script></head>
    <body><div id="movie_player"><video class="html5-main-video"></video></div>
    <ytd-watch-flexy><div id="secondary-inner"></div></ytd-watch-flexy>
    </body></html>`;
}

test("transcript reader supports seeking, preview and exact language choices without search or selection controls or persistent copy state", async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-transcript-reader-"));
  const extensionPath = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, { channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] });
  try {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://www.youtube.com" });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await waitForWatchedCleanup(worker);
    await waitForTranscriptHistoryCleanup(worker);
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: "ko" }, yt_transcript_enabled: true,
      yt_transcript_settings_v1: { showTitle: true, showChannel: true, showTimestamps: false, prompts: ["학습용으로 정리해줘"], selectedPromptIndex: 0, promptEnabled: true, promptPosition: "top" },
      ytwl_watched_ids: ["abcdefghijk"], yt_iruda_noted_index_v1: { version: 1, profileId: "fixture", revision: "1", videoIds: ["abcdefghijk"] } }));
    const storedBefore = await worker.evaluate(() => chrome.storage.local.get(null));
    let holdJapanese = false, releaseJapanese, notifyJapanese;
    let japaneseStarted;
    const requests = [];
    await context.route("https://www.youtube.com/**", async route => {
      const url = new URL(route.request().url());
      requests.push(url.href);
      if (url.pathname === "/api/timedtext") {
        const language = url.searchParams.get("lang");
        if (language === "ja" && holdJapanese) {
          notifyJapanese?.();
          await new Promise(resolve => { releaseJapanese = resolve; });
        }
        await route.fulfill({ contentType: "application/json", body: JSON.stringify({ events: language === "ja" ? [] : language === "en"
          ? [{ tStartMs: 0, segs: [{ utf8: "English captions only" }] }, { tStartMs: 10000, segs: [{ utf8: "Second English segment" }] }]
          : segments }) }).catch(() => {});
        return;
      }
      await route.fulfill({ contentType: "text/html", body: watchHtml(url.searchParams.get("v") ?? videoId) });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`https://www.youtube.com/watch?v=${videoId}`);
    const panel = page.locator("#iruda-youtube-transcript-panel");
    const reader = panel.locator('.iruda-transcript-reader');
    const list = panel.locator('.iruda-transcript-lines');
    const rows = panel.locator('.iruda-transcript-line');
    const tracks = panel.getByRole('combobox', { name: '자막 언어' });
    const wholeCopy = page.locator('[data-iruda-transcript-copy]');
    await page.waitForFunction(() => document.querySelectorAll('.iruda-transcript-line').length === 45 && document.querySelector('.iruda-transcript-reader')?.getAttribute('aria-busy') === 'false');
    assert.equal(await list.isVisible(), true);
    assert.equal(await panel.getByRole('searchbox').count(), 0);
    assert.equal(await panel.locator('.iruda-transcript-search,.iruda-transcript-match-count').count(), 0);
    assert.equal(await panel.locator('textarea').isVisible(), false);
    assert.match(await panel.locator('textarea').inputValue(), /title: "Reader fixture"/);
    assert.match(await panel.locator('textarea').inputValue(), /학습용으로 정리해줘/);
    assert.doesNotMatch(await list.textContent(), /학습용으로 정리해줘|title:/);
    assert.equal(await tracks.inputValue(), 'ko::ko');
    assert.match(await tracks.textContent(), /한국어 · 제공 자막.*English · 자동 생성/s);
    assert.equal(await rows.locator('img').count(), 0, 'caption strings never become markup');
    assert.equal(await reader.getByRole('checkbox').count(), 0, 'reading rows contain timestamps and captions without selection checkboxes');
    assert.equal(await reader.locator('.iruda-transcript-selection').count(), 0, 'there is no obsolete selection toolbar');
    assert.equal(await rows.locator('.iruda-transcript-time').count(), 45, 'every segment still has a seek button');
    const footer = panel.locator('.iruda-transcript-footer');
    assert.deepEqual(await footer.getByRole('button').evaluateAll(buttons => buttons.map(button => button.dataset.action)), ['refresh', 'settings', 'download', 'copy']);
    assert.equal(await panel.locator('.iruda-transcript-header select').count(), 1);
    assert.equal(await panel.locator('.current-badge').count(), 0);
    const footerTop = (await footer.boundingBox()).y;
    assert.ok(footerTop > (await list.boundingBox()).y + (await list.boundingBox()).height, 'tools sit below the reading viewport');
    await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
    assert.equal((await footer.boundingBox()).y, footerTop, 'scrolling captions keeps tools in place');
    await list.evaluate(el => { el.scrollTop = 0; });
    await mkdir('output/youtube-transcript', { recursive: true });
    await panel.screenshot({ path: 'output/youtube-transcript/reader-mono-light.png' });
    const trackLabel = await tracks.evaluate(select => select.selectedOptions[0].label);
    await tracks.evaluate(select => { select.selectedOptions[0].label = '영어(미국) (자동 생성됨) · 자동 생성'; });
    for (const width of [484, 380, 320]) {
      await page.setViewportSize({ width, height: 820 });
      const identity = await panel.locator('.iruda-transcript-identity').boundingBox();
      const language = await tracks.boundingBox();
      assert.ok(language.x >= identity.x + identity.width, `language stays to the right at ${width}px`);
      assert.ok(Math.abs(language.y + language.height / 2 - identity.y - identity.height / 2) < 1, `language stays in the header row at ${width}px`);
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `long language label fits at ${width}px`);
      if (width === 484) {
        await panel.screenshot({ path: 'output/youtube-transcript/reader-header-right-light.png' });
        await page.evaluate(() => document.documentElement.setAttribute('dark', ''));
        await panel.screenshot({ path: 'output/youtube-transcript/reader-header-right-dark.png' });
        await page.evaluate(() => document.documentElement.removeAttribute('dark'));
      }
    }
    await tracks.evaluate((select, label) => { select.selectedOptions[0].label = label; }, trackLabel);
    await page.setViewportSize({ width: 1280, height: 720 });

    const seek = async seconds => page.locator('video').evaluate((video, time) => { video.currentTime = time; video.dispatchEvent(new Event('timeupdate')); }, seconds);
    await seek(150);
    assert.equal(await rows.nth(30).getAttribute('aria-current'), 'true');
    const followedScroll = await list.evaluate(el => el.scrollTop);
    assert.ok(followedScroll > 0);
    await list.dispatchEvent('wheel');
    await seek(0);
    assert.equal(await list.evaluate(el => el.scrollTop), followedScroll, 'manual scrolling suspends follow');
    await panel.getByRole('button', { name: '따라가기 재개', exact: true }).click();
    await seek(180);
    assert.ok(await list.evaluate(el => el.scrollTop) > followedScroll, 'explicit resume follows playback after manual scrolling');
    await panel.getByRole('button', { name: '복사 미리보기', exact: true }).click();
    await seek(0);
    await panel.getByRole('button', { name: '자막 읽기', exact: true }).click();
    assert.equal(await list.evaluate(el => el.scrollTop), 0, 'returning to reading follows the latest position');
    await rows.nth(3).locator('.iruda-transcript-time').click();
    assert.equal(await page.locator('video').evaluate(video => video.currentTime), 15);
    assert.equal(await page.locator('video').evaluate(video => video.paused), true, 'seeking does not start paused playback');

    await panel.getByRole('button', { name: '복사 미리보기', exact: true }).click();
    assert.equal(await list.isVisible(), false);
    assert.equal(await panel.locator('textarea').isVisible(), true);
    assert.match(await panel.locator('textarea').inputValue(), /자막 45/);
    const settings = await worker.evaluate(async () => (await chrome.storage.local.get('yt_transcript_settings_v1')).yt_transcript_settings_v1);
    await worker.evaluate(settings => chrome.storage.local.set({ yt_transcript_settings_v1: { ...settings, showTimestamps: true } }), settings);
    await page.waitForFunction(() => document.querySelector('#iruda-transcript-copy-preview')?.value.includes('00:05'));
    await panel.getByRole('button', { name: '자막 읽기', exact: true }).click();
    assert.equal(await rows.nth(3).getAttribute('aria-current'), 'true', 'format settings preserve the current reading segment');

    await tracks.selectOption('en:asr:en');
    await page.getByText('English captions only', { exact: true }).waitFor();
    assert.equal(await rows.count(), 2);
    assert.match(await panel.locator('textarea').inputValue(), /English captions only/);
    await tracks.selectOption('ja::ja');
    await panel.locator('.iruda-transcript-status[data-state="error"]').waitFor({ timeout: 20000 });
    assert.equal(await tracks.inputValue(), 'en:asr:en');
    assert.equal(await rows.first().locator('.iruda-transcript-line-text').textContent(), 'English captions only', 'failed language cannot masquerade as another language');
    assert.equal(await reader.getAttribute('aria-busy'), 'false');
    holdJapanese = true;
    japaneseStarted = new Promise(resolve => { notifyJapanese = resolve; });
    await tracks.selectOption('ja::ja'); await japaneseStarted;
    // A settings update cannot re-enable copying while another language is loading.
    await worker.evaluate(settings => chrome.storage.local.set({ yt_transcript_settings_v1: { ...settings, showTimestamps: false } }), settings);
    await page.waitForFunction(() => !document.querySelector('#iruda-transcript-copy-preview')?.value.includes('00:00'));
    assert.equal(await wholeCopy.isDisabled(), true);
    await tracks.selectOption(''); // Cached default aborts the pending request.
    await rows.nth(44).waitFor();
    holdJapanese = false; releaseJapanese();
    assert.equal(await tracks.inputValue(), 'ko::ko');
    assert.equal(await reader.getAttribute('aria-busy'), 'false');

    await wholeCopy.click();
    await page.locator('[data-iruda-transcript-copy][data-copy-state="copied"]').waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /자막 1 /);
    assert.match(copied, /자막 45 /);
    assert.match(copied, /학습용으로 정리해줘/);
    assert.equal(await wholeCopy.locator('.iruda-transcript-action-label').textContent(), '복사됨');
    await page.setViewportSize({ width: 380, height: 820 });
    await page.evaluate(() => document.documentElement.setAttribute('dark', ''));
    await mkdir('output/youtube-transcript', { recursive: true });
    await panel.screenshot({ path: 'output/youtube-transcript/reader-dark.png' });
    assert.ok(await reader.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'reader fits a narrow column');
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'header and footer fit a narrow column');
    assert.equal(await footer.locator('[data-action="refresh"] .iruda-transcript-action-label').isVisible(), false);
    assert.equal(await page.locator('.iruda-youtube-transcript-extracted-badge,.iruda-youtube-transcript-extracted-overlay').count(), 0);
    await page.reload();
    await page.locator('[data-iruda-transcript-copy][data-copy-state="idle"]').waitFor();
    await rows.nth(44).waitFor();
    assert.equal(await panel.getByRole('searchbox').count(), 0);
    assert.equal(await reader.getByRole('checkbox').count(), 0);
    assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(['ytwl_watched_ids', 'yt_iruda_noted_index_v1'])), { ytwl_watched_ids: storedBefore.ytwl_watched_ids, yt_iruda_noted_index_v1: storedBefore.yt_iruda_noted_index_v1 });
    const storedAfter = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.deepEqual(Object.keys(storedAfter).filter(key => !Object.hasOwn(storedBefore, key)), [], 'reading/copying does not create storage records');
    await worker.evaluate(() => chrome.storage.local.set({ yt_transcript_enabled: false }));
    await panel.waitFor({ state: 'detached' });
    await seek(50);
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'en' }, yt_transcript_enabled: true }));
    await panel.getByRole('button', { name: 'Read transcript', exact: true }).waitFor();
    assert.equal(await panel.getByRole('searchbox').count(), 0);
    await page.getByText('English captions only', { exact: true }).waitFor();
    await page.evaluate(() => document.documentElement.removeAttribute('dark'));
    await panel.screenshot({ path: 'output/youtube-transcript/reader-light-en.png' });
    assert.ok(await reader.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.setViewportSize({ width: 320, height: 820 });
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'English tools fit at 320px');
    const touchSession = await context.newCDPSession(page);
    await touchSession.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
    assert.ok(await wholeCopy.evaluate(el => el.getBoundingClientRect().height >= 44), 'touch copy target is at least 44px');
    assert.ok(await rows.first().locator('.iruda-transcript-time').evaluate(el => el.getBoundingClientRect().height >= 44), 'touch timestamp target is at least 44px');
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'touch tools fit at 320px');
    await panel.screenshot({ path: 'output/youtube-transcript/reader-touch-320.png' });
    await touchSession.detach();
    await page.evaluate(() => { history.pushState({}, '', '/watch?v=ZYXWVUTSRQ_'); document.dispatchEvent(new Event('yt-navigate-finish')); });
    await page.locator('#iruda-youtube-transcript-panel[data-video-id="ZYXWVUTSRQ_"] .iruda-transcript-line').first().waitFor();
    assert.equal(await page.locator('#iruda-youtube-transcript-panel').count(), 1);
    assert.equal(await wholeCopy.getAttribute('data-copy-state'), 'idle');
    assert.deepEqual(errors, []);
    assert.ok(requests.every(url => new URL(url).origin === 'https://www.youtube.com'));
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
