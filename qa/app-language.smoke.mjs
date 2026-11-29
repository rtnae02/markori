import assert from 'node:assert/strict';
import { mkdtemp, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { chromium } from 'playwright';
import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import { connectNoteFolder, videoNote } from './note-folder-fixture.mjs';

test('saved language drives the popup and every YouTube note bookmark surface', { timeout: 60000 }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'iruda-language-ui-')), extension = path.join(root, 'extension');
  let context;
  try {
    await cp(path.resolve('dist'), extension, { recursive: true });
    context = await chromium.launchPersistentContext(path.join(root, 'profile'), { channel: 'chromium', headless: true,
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await waitForWatchedCleanup(worker);
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'en' } }));
    await (await connectNoteFolder(context, origin, { 'videos.md': videoNote(['abcdefghijk']) })).close();
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<html lang="ko"><style>body{font:16px Arial;margin:24px}ytd-backstage-post-renderer,ytd-video-renderer{display:block;margin:24px;max-width:600px}ytd-thumbnail{display:block;width:280px;height:160px;background:#456}#thumbnail{display:block;height:100%}tp-yt-paper-tabs{display:block}#tabsContainer{height:48px}#tabsContent{height:48px}</style><body>
      <tp-yt-paper-tabs><div id="tabsContainer"><div id="tabsContent">게시물</div></div></tp-yt-paper-tabs>
      <ytd-video-renderer><ytd-thumbnail><a id="thumbnail" href="/watch?v=abcdefghijk">Video</a></ytd-thumbnail><h3>Video</h3></ytd-video-renderer>
      <ytd-backstage-post-renderer><a id="author-text" href="/@example">Example</a><div id="published-time-text"><a href="/post/Ugkx1234567890abcdef">1 day ago</a></div><div id="content-text">Post text</div><div id="action-buttons"><button>Like</button></div></ytd-backstage-post-renderer></body></html>` }));
    const popup = await context.newPage(), errors = [];
    popup.on('pageerror', error => errors.push(error.message));
    await popup.goto(`${origin}/popup.html`);
    await popup.waitForFunction(() => document.querySelector('fieldset')?.disabled === false);
    await popup.locator('.youtube-popup__notes[data-state="ready"]').getByText('1 video in notes', { exact: true }).waitFor();
    async function language(lang) {
      await popup.bringToFront();
      const picker = popup.getByTestId('settings-language');
      if (!await picker.isVisible()) await popup.locator('.youtube-popup__settings').click();
      await picker.click(); await popup.getByTestId(`settings-language-${lang}`).click();
      await popup.waitForFunction(lang => document.documentElement.lang === lang, lang);
      await popup.keyboard.press('Escape');
    }
    const youtube = await context.newPage(); youtube.on('pageerror', error => errors.push(error.message));
    await youtube.goto('https://www.youtube.com/@example/posts');
    const actions = youtube.locator('#iruda-youtube-channel-actions');
    await youtube.locator('.iruda-youtube-register-ribbon[aria-label="In your notes"]').waitFor();
    await actions.getByRole('checkbox', { name: 'Hide noted videos', exact: true }).waitFor();
    await actions.getByRole('button', { name: 'Select videos', exact: true }).click();
    const bar = youtube.locator('#iruda-yt-url-selector-toast');
    await bar.getByRole('button', { name: 'Select loaded items', exact: true }).click();
    await bar.getByRole('button', { name: 'Copy URLs', exact: true }).waitFor();
    assert.doesNotMatch(await bar.textContent(), /[가-힣]/);
    await youtube.keyboard.press('Escape');

    await language('ko');
    await popup.locator('.youtube-popup__notes').getByText('노트 영상 1개', { exact: true }).waitFor();
    await youtube.locator('.iruda-youtube-register-ribbon[aria-label="노트에 있는 영상"]').waitFor();
    await actions.getByRole('checkbox', { name: '노트에 있는 영상 숨기기', exact: true }).waitFor();
    await actions.getByRole('button', { name: '영상 선택', exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    assert.equal(path.dirname(path.resolve(root)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith('iruda-language-ui-'));
    await rm(root, { recursive: true, force: true });
  }
});
