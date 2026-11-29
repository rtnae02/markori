import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { connectNoteFolder, videoNote, writeNotes } from './note-folder-fixture.mjs';

const first = 'Ugkxmk0qK7OESONNGf5RrweJLh5Grq-o5pUH', second = 'UgkxFE-8x36xKWziblQfuoAC7BNHkOOsJ2Hf', third = 'Ugkx1234567890abcdef';
const video = (name, id, shorts = false) => `<ytd-rich-item-renderer id="${name}"><ytd-rich-grid-media><ytd-thumbnail><a id="thumbnail" href="${shorts ? '/shorts/' + id : '/watch?v=' + id}">영상 썸네일</a></ytd-thumbnail><h3>${name}</h3></ytd-rich-grid-media></ytd-rich-item-renderer>`;
const post = (name, id) => `<ytd-backstage-post-thread-renderer id="${name}"><ytd-backstage-post-renderer><a id="author-text" href="/@example">테스트 채널</a><div id="published-time-text"><a href="/post/${id}?feature=share">1일 전</a></div><div id="content-text">${name} 본문 <a href="/redirect?q=https%3A%2F%2Fexample.com%2Ffull">링크…</a></div><div id="content-attachment"><ytd-backstage-image-renderer><img src="https://yt3.ggpht.com/test-image"></ytd-backstage-image-renderer><ytd-video-renderer><a id="thumbnail" href="/watch?v=CCCCCCCCCCC">첨부 영상</a></ytd-video-renderer></div><div id="action-buttons"><button>좋아요</button><button>공유</button></div></ytd-backstage-post-renderer></ytd-backstage-post-thread-renderer>`;

test('channel selection copies videos and posts and hides only noted video cards, with persistent reversible filtering', { timeout: 90000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-post-selection-'));
  const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true, viewport: { width: 1100, height: 900 },
    args: [`--disable-extensions-except=${path.resolve('dist')}`, `--load-extension=${path.resolve('dist')}`] });
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://www.youtube.com' });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' } }));
    const notes = await connectNoteFolder(context, origin, { 'videos.md': videoNote(['AAAAAAAAAAA']) });
    const setNotes = async files => { await writeNotes(notes, files); await notes.reload(); };
    await worker.evaluate(() => chrome.storage.local.set({ yt_registration_enabled: false }));
    await context.route('https://yt3.ggpht.com/**', route => route.abort());
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="ko"><style>
      body{margin:16px;font:16px Arial;background:#fff;color:#0f0f0f}html[dark] body{background:#0f0f0f;color:#f1f1f1}a{color:inherit}
      tp-yt-paper-tabs{display:block;border-bottom:1px solid #888}#tabsContainer{position:relative;height:48px;overflow:hidden}#tabsContent{position:absolute;height:48px;white-space:nowrap;overflow:auto}#tabsContent button{font:500 16px Arial;height:48px;border:0;background:transparent;color:inherit;padding:0 16px}
      main{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin-top:24px}ytd-rich-item-renderer,ytd-backstage-post-thread-renderer,ytd-backstage-post-renderer{display:block;min-width:0}ytd-backstage-post-renderer{box-sizing:border-box;border:1px solid #888;border-radius:12px;padding:16px}ytd-thumbnail{display:block;background:#42657b;height:120px}ytd-thumbnail a{display:block;height:100%}#content-text{margin-block:16px}img{width:32px;height:32px}#action-buttons{margin-top:24px}ytd-comment-thread-renderer{display:block;margin-top:24px}
      </style><body><h1>테스트 채널</h1><tp-yt-paper-tabs><div id="tabsContainer"><div id="tabsContent" role="tablist"><button role="tab">동영상</button><button role="tab">Shorts</button><button role="tab">게시물</button></div></div></tp-yt-paper-tabs>
      <main>${video('saved-video', 'AAAAAAAAAAA')}${video('short', 'BBBBBBBBBBB', true)}${post('first-post', first)}${post('second-post', second)}${post('third-post', third)}</main>
      <ytd-comment-thread-renderer>${post('comment-post', first)}</ytd-comment-thread-renderer></body></html>` }));
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://www.youtube.com/@example/posts');
    const entry = page.locator('#iruda-youtube-channel-register'), hide = page.getByRole('checkbox', { name: '노트에 있는 영상 숨기기', exact: true });
    const bar = page.locator('#iruda-yt-url-selector-toast');
    await entry.waitFor(); assert.equal(await hide.isChecked(), false);
    await entry.click();
    assert.equal(await page.locator('.iruda-url-selector-choice').count(), 5, 'attachments and comments are not independent selections');
    await bar.getByRole('button', { name: '현재 목록 선택', exact: true }).click();
    await bar.getByText('5개 선택', { exact: true }).waitFor();
    await bar.getByRole('button', { name: 'URL 복사', exact: true }).click();
    await bar.getByText('5개 URL을 복사했습니다.', { exact: true }).waitFor();
    const urls = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
    assert.equal(urls.length, 5); assert.ok(urls.includes(`https://www.youtube.com/post/${second}`));
    assert.ok(urls.includes('https://www.youtube.com/shorts/BBBBBBBBBBB'));

    // Hiding drops noted videos from the list and the selection; posts are never notes.
    await hide.check();
    await page.locator('#saved-video').waitFor({ state: 'hidden' });
    await bar.getByText('4개 선택', { exact: true }).waitFor();
    assert.equal(await page.locator('#first-post').isVisible(), true);
    assert.equal(await page.locator('#comment-post').isVisible(), true);
    await setNotes({ 'shorts.md': 'https://youtube.com/shorts/BBBBBBBBBBB' });
    await page.locator('#short').waitFor({ state: 'hidden' });
    await bar.getByText('3개 선택', { exact: true }).waitFor();
    await page.reload(); await entry.waitFor();
    assert.equal(await hide.isChecked(), true); await page.locator('#short').waitFor({ state: 'hidden' });
    await hide.uncheck(); await page.locator('#short').waitFor();

    const cdp = await context.newCDPSession(page), worlds = [];
    cdp.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context)); await cdp.send('Runtime.enable');
    let isolated;
    for (const world of worlds) {
      const result = await cdp.send('Runtime.evaluate', { contextId: world.id, expression: 'globalThis.chrome?.runtime?.id', returnByValue: true });
      if (result.result.value === new URL(worker.url()).host) isolated = world;
    }
    assert.ok(isolated);
    const evaluateContent = expression => cdp.send('Runtime.evaluate', { contextId: isolated.id, expression, returnByValue: true, awaitPromise: true });
    await evaluateContent('globalThis.originalSet = chrome.storage.local.set; chrome.storage.local.set = () => { throw Error("storage denied"); };');
    await hide.click();
    await page.getByRole('alert').getByText('저장하지 못했습니다. 다시 시도해 주세요.', { exact: true }).waitFor();
    assert.equal(await hide.isChecked(), false); assert.equal(await page.locator('#saved-video').isVisible(), true);
    await evaluateContent('chrome.storage.local.set = globalThis.originalSet;');
    await hide.check(); await page.locator('#saved-video').waitFor({ state: 'hidden' });
    await page.locator('main').evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), video('dynamic', 'AAAAAAAAAAA'));
    await page.waitForFunction(() => document.querySelector('#dynamic').classList.contains('iruda-youtube-registered-hidden'));
    await page.locator('#dynamic a').evaluate(a => { a.href = '/watch?v=DDDDDDDDDDD'; });
    await page.locator('#dynamic').waitFor();
    await setNotes({ 'videos.md': null });
    await page.locator('#saved-video').waitFor();
    assert.equal(await page.locator('#short').isVisible(), false, 'other notes still hide their videos');
    await setNotes({ 'videos.md': videoNote(['AAAAAAAAAAA']) });
    await page.locator('#saved-video').waitFor({ state: 'hidden' });
    const navigate = pathname => page.evaluate(pathname => {
      window.dispatchEvent(new Event('yt-navigate-start')); history.replaceState({}, '', pathname); window.dispatchEvent(new Event('yt-navigate-finish'));
    }, pathname);
    await navigate('/watch?v=AAAAAAAAAAA'); await entry.waitFor({ state: 'detached' }); await page.locator('#saved-video').waitFor();
    await navigate('/@example/posts'); await entry.waitFor(); await page.locator('#saved-video').waitFor({ state: 'hidden' });
    await hide.uncheck(); await page.locator('#saved-video').waitFor();
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'en' } }));
    await page.getByRole('checkbox', { name: 'Hide noted videos', exact: true }).waitFor();
    await mkdir('output/post-selection', { recursive: true });
    for (const width of [1100, 640, 380, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const geometry = await page.locator('#iruda-youtube-channel-actions').evaluate(root => {
        const label = root.querySelector('label').getBoundingClientRect(), button = root.querySelector('button').getBoundingClientRect();
        return { leftOfButton: label.right <= button.left, fits: label.left >= 0 && button.right <= innerWidth, nativeTabsVisible: document.querySelector('#tabsContent').getBoundingClientRect().width > 0 };
      });
      assert.deepEqual(geometry, { leftOfButton: true, fits: true, nativeTabsVisible: true }, `channel actions fit at ${width}px`);
    }
    await page.screenshot({ path: 'output/post-selection/english-narrow.png' });
    await page.setViewportSize({ width: 1100, height: 900 });
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' } }));
    await hide.waitFor();
    for (const dark of [false, true]) {
      await page.evaluate(dark => document.documentElement.toggleAttribute('dark', dark), dark);
      await page.screenshot({ path: `output/post-selection/${dark ? 'dark' : 'light'}.png` });
    }
    await hide.check(); await page.locator('#saved-video').waitFor({ state: 'hidden' });
    await evaluateContent('globalThis.__irudaYoutubeContentRuntime.destroy();');
    await entry.waitFor({ state: 'detached' }); await page.locator('#saved-video').waitFor();
    assert.equal(await page.locator('.iruda-youtube-registered-hidden,#iruda-youtube-registered-visibility-style').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('iruda-post-selection-'));
    await rm(profile, { recursive: true, force: true });
  }
});
