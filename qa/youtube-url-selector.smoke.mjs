import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { chromium } from 'playwright';

async function assertToolbarFits(bar) {
  const geometry = await bar.evaluate(el => {
    const r = el.getBoundingClientRect();
    const buttons = [...el.querySelectorAll('button')].filter(button => !button.hidden);
    return { fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
      overflow: el.scrollWidth > el.clientWidth,
      controlsFit: buttons.every(button => { const b = button.getBoundingClientRect(); return b.left >= r.left && b.right <= r.right; }) };
  });
  assert.deepEqual(geometry, { fits: true, overflow: false, controlsFit: true });
}

test('URL Selector copies selected videos, falls back to manual copy and never changes feature settings', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-url-selector-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true,
    viewport: { width: 1100, height: 820 }, args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://www.youtube.com' });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const extensionId = new URL(worker.url()).host;
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' }, yt_registration_enabled: false }));
    const card = (key, id, shorts = false) => `<ytd-video-renderer id="${key}">
      <ytd-thumbnail><a id="thumbnail" href="/${shorts ? `shorts/${id}?feature=share` : `watch?v=${id}&t=30&list=test`}"><img alt="${key}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='180'%3E%3Crect width='320' height='180' fill='%23435a70'/%3E%3C/svg%3E"></a></ytd-thumbnail>
      <h3>${key}</h3></ytd-video-renderer>`;
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html dark><head><style>
        body { margin: 24px; background: #0f0f0f; color: #fff; font-family: Arial; }
        #cards { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 20px; }
        ytd-video-renderer { display: block; min-width: 0; }
        ytd-thumbnail { display: block; position: relative; aspect-ratio: 16/9; }
        a#thumbnail { display: block; position: absolute; inset: 0; } img { width: 100%; height: 100%; }
      </style></head><body><h1>영상 목록</h1><div id="cards">${card('existing', 'AAAAAAAAAAA')}${card('short', 'BBBBBBBBBBB', true)}${card('failure', 'CCCCCCCCCCC')}${card('duplicate', 'AAAAAAAAAAA')}
      <ytd-video-renderer id="external"><a href="https://example.com/watch?v=DDDDDDDDDDD">External</a></ytd-video-renderer></div>
      <a href="/watch?v=EEEEEEEEEEE&t=30">Description timestamp</a>
      <div id="text-references">
        <a class="ytAttributedStringLink" href="/watch?v=FFFFFFFFFFF"><img style="width:14px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">Description video</a>
        <a href="/shorts/GGGGGGGGGGG"><img class="ytAttributedStringImageElement" style="width:14px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">Description Short</a>
        <yt-attributed-string id="comment"><a href="/shorts/HHHHHHHHHHH"><img style="width:14px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">Comment reference</a></yt-attributed-string>
        <yt-formatted-string><a href="/watch?v=IIIIIIIIIII"><img style="width:14px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">Legacy reference</a></yt-formatted-string>
      </div></body></html>` }));
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // YouTube installs delegated handlers before the document-idle content script.
    await page.addInitScript(() => {
      window.nativeCardActions = [];
      for (const type of ['pointerdown', 'mousedown', 'click', 'auxclick', 'keydown']) {
        document.addEventListener(type, event => {
          if (!document.querySelector('#iruda-yt-url-selector-toast') || !event.target.closest('ytd-video-renderer')) return;
          window.nativeCardActions.push(type);
          event.preventDefault(); event.stopImmediatePropagation();
        }, true);
      }
    });
    const cdp = await context.newCDPSession(page), worlds = [];
    cdp.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context));
    cdp.on('Runtime.executionContextsCleared', () => { worlds.length = 0; });
    await cdp.send('Runtime.enable');
    await page.goto('https://www.youtube.com/results?search_query=selector');
    // The real inline preview is a floating sibling of cards, not their descendant.
    await page.evaluate(() => {
      const box = document.querySelector('#existing ytd-thumbnail').getBoundingClientRect();
      const preview = document.createElement('div'); preview.id = 'video-preview';
      preview.style.cssText = `position:absolute;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;z-index:100`;
      preview.innerHTML = '<ytd-video-preview><a href="/watch?v=AAAAAAAAAAA"><div id="inline-preview-player" style="width:100%;height:100%;background:#435a70">Video preview</div></a></ytd-video-preview>';
      document.body.appendChild(preview);
    });
    assert.equal(await page.locator('#video-preview').isVisible(), true);
    const tabId = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id);
    const state = () => worker.evaluate(id => chrome.tabs.sendMessage(id, { type: 'IRUDA_YT_URL_SELECTOR_GET_STATE' }), tabId);
    await page.waitForTimeout(300);
    assert.deepEqual(await state(), { ok: true, selecting: false, selectedCount: 0 });
    assert.equal(await page.locator('.iruda-url-selector-choice').count(), 0, 'dormant mode has no page UI');
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await popup.getByRole('button', { name: '영상 선택', exact: true }).click();
    await popup.getByText('YouTube 탭을 열고 새로고침한 뒤 다시 눌러 주세요.').waitFor();
    // A popup opened as a test tab needs the active YouTube tab supplied at the adapter boundary.
    await popup.evaluate(id => { chrome.tabs.query = (_query, callback) => callback([{ id }]); }, tabId);
    await popup.getByRole('button', { name: '영상 선택', exact: true }).click();
    await page.locator('#iruda-yt-url-selector-toast').waitFor();
    const bar = page.locator('#iruda-yt-url-selector-toast');
    const copy = bar.getByRole('button', { name: 'URL 복사', exact: true });
    await page.bringToFront();
    await mkdir('output/youtube-selector', { recursive: true });
    const toolbarColors = () => bar.evaluate(el => {
      const primary = getComputedStyle(el.querySelector('.iruda-url-selector-copy'));
      const css = getComputedStyle(el);
      return { background: css.backgroundColor, text: css.color, scheme: css.colorScheme,
        copyBackground: primary.backgroundColor, copyText: primary.color };
    });
    assert.deepEqual(await toolbarColors(), { background: 'rgb(250, 250, 250)', text: 'rgb(17, 17, 17)', scheme: 'light', copyBackground: 'rgb(229, 230, 233)', copyText: 'rgb(146, 150, 159)' });
    assert.equal(await bar.getByRole('button', { name: '선택 해제', exact: true }).isDisabled(), true);
    assert.equal(await bar.getByRole('button', { name: '현재 목록 선택', exact: true }).isEnabled(), true);
    assert.equal(await copy.isDisabled(), true);
    assert.equal(await bar.getByRole('button', { name: /이루다|등록/ }).count(), 0, 'copying is the only selection action');
    assert.equal(await bar.locator('.iruda-url-selector-detail').textContent(), '카드를 클릭해 선택하세요');
    assert.equal(await bar.locator('[role="status"]').isVisible(), false, 'idle instructions do not add a third row');
    await assertToolbarFits(bar);
    await bar.screenshot({ path: 'output/youtube-selector/light-contrast-empty.png' });
    assert.equal(await page.getByRole('checkbox').count(), 4);
    assert.equal(await page.locator('#text-references .iruda-url-selector-choice').count(), 0,
      'icons in description and comment links do not make them selectable video cards');
    assert.equal(await page.locator('#video-preview').isVisible(), false, 'selection mode removes the floating preview hit target');
    await page.locator('#existing img').click();
    assert.equal(await page.locator('[role="checkbox"][aria-checked="true"]').count(), 2, 'duplicate cards share one selected ID');
    await page.locator('#existing img').click({ position: { x: 10, y: 10 } });
    assert.equal((await state()).selectedCount, 0, 'thumbnail corners deselect, just like its center');
    await page.locator('#existing h3').click();
    await page.locator('#short a').click();
    await page.locator('#short img').click({ button: 'middle' });
    assert.equal((await state()).selectedCount, 2, 'auxiliary clicks neither navigate nor toggle');
    await page.locator('#failure [role="checkbox"]').focus(); await page.keyboard.press('Space');
    assert.equal((await state()).selectedCount, 3);
    assert.equal(await bar.locator('.iruda-url-selector-detail').textContent(), '영상 2 · Shorts 1');
    assert.deepEqual(await toolbarColors(), { background: 'rgb(250, 250, 250)', text: 'rgb(17, 17, 17)', scheme: 'light', copyBackground: 'rgb(17, 17, 17)', copyText: 'rgb(255, 255, 255)' });
    assert.equal(await bar.evaluate(el => el.querySelector('.iruda-url-selector-header').getBoundingClientRect().bottom
      <= el.querySelector('.iruda-url-selector-footer').getBoundingClientRect().top
      && !!el.querySelector('.iruda-url-selector-footer .iruda-url-selector-copy')), true, 'the copy action sits in the footer row');
    await copy.focus();
    assert.equal(await copy.evaluate(el => el === document.activeElement), true);
    await page.locator('#failure [role="checkbox"]').focus();
    await bar.screenshot({ path: 'output/youtube-selector/light-contrast-selected.png' });
    assert.deepEqual(await page.evaluate(() => window.nativeCardActions), [], 'selection intercepts native handlers before they can play or navigate');
    assert.match(page.url(), /results/);
    await copy.click();
    await bar.getByText('3개 URL을 복사했습니다.').waitFor();
    const expectedUrls = 'https://www.youtube.com/watch?v=AAAAAAAAAAA\nhttps://www.youtube.com/shorts/BBBBBBBBBBB\nhttps://www.youtube.com/watch?v=CCCCCCCCCCC';
    assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'), expectedUrls);
    assert.equal((await state()).selectedCount, 3, 'copying keeps the selection');

    // Clipboard rejection leaves the selected URLs available for manual copy.
    let isolated;
    for (const world of worlds.filter(world => world.auxData?.type === 'isolated')) {
      const identity = await cdp.send('Runtime.evaluate', { contextId: world.id, expression: 'globalThis.chrome?.runtime?.id', returnByValue: true });
      if (identity.result.value === extensionId) { isolated = world; break; }
    }
    assert.ok(isolated, 'extension isolated world is available');
    await cdp.send('Runtime.evaluate', { contextId: isolated.id,
      expression: 'globalThis.originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard); globalThis.originalExecCommand = document.execCommand.bind(document); navigator.clipboard.writeText = async () => { throw new Error("denied"); }; document.execCommand = () => false;' });
    await copy.click();
    await bar.getByRole('textbox', { name: '복사할 URL' }).waitFor();
    assert.equal(await bar.getByRole('textbox').inputValue(), expectedUrls);
    await bar.getByText('복사하지 못했습니다. 아래 URL을 직접 복사해 주세요.').waitFor();
    await assertToolbarFits(bar);
    await bar.screenshot({ path: 'output/youtube-selector/light-contrast-error.png' });
    await cdp.send('Runtime.evaluate', { contextId: isolated.id, expression: 'navigator.clipboard.writeText = originalWriteText; document.execCommand = originalExecCommand;' });
    await bar.getByRole('button', { name: '선택 해제', exact: true }).click();
    await bar.getByRole('textbox').waitFor({ state: 'hidden' });

    // Dynamic insertion and recycled hrefs get fresh controls, with no stale checked state.
    await page.locator('#cards').evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), card('dynamic', 'DDDDDDDDDDD'));
    await page.locator('#dynamic [role="checkbox"]').waitFor();
    await page.evaluate(() => document.querySelector('#comment').appendChild(document.querySelector('#dynamic')));
    await page.locator('#dynamic [role="checkbox"]').waitFor({ state: 'detached' });
    await page.evaluate(() => document.querySelector('#cards').appendChild(document.querySelector('#dynamic')));
    await page.locator('#dynamic [role="checkbox"]').waitFor();
    await page.locator('#dynamic h3').click();
    await page.locator('#dynamic a').evaluate(a => { a.href = '/watch?v=EEEEEEEEEEE'; });
    await page.waitForFunction(() => document.querySelector('#dynamic [role="checkbox"]')?.getAttribute('aria-checked') === 'false');
    await bar.getByRole('button', { name: '선택 해제', exact: true }).click();
    await bar.getByRole('button', { name: '현재 목록 선택', exact: true }).click();
    assert.equal((await state()).selectedCount, 4);

    for (const dark of [true, false]) {
      await page.evaluate(value => { document.documentElement.toggleAttribute('dark', value); document.body.style.background = value ? '#0f0f0f' : '#fff'; document.body.style.color = value ? '#fff' : '#0f0f0f'; }, dark);
      await page.mouse.move(0, 0);
      assert.equal((await toolbarColors()).background, 'rgb(250, 250, 250)', 'the contrast surface stays light in both page themes');
      assert.equal((await toolbarColors()).copyBackground, 'rgb(17, 17, 17)');
      await page.screenshot({ path: `output/youtube-selector/${dark ? 'dark' : 'light'}.png` });
    }
    for (const width of [760, 720, 641, 640, 380, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await assertToolbarFits(bar);
    }
    await page.screenshot({ path: 'output/youtube-selector/narrow.png' });

    // YouTube navigation closes selection mode; reopening starts empty.
    await page.evaluate(() => window.dispatchEvent(new Event('yt-navigate-start')));
    assert.equal(await page.getByRole('checkbox').count(), 0);
    assert.equal(await page.locator('#iruda-yt-url-selector-style').count(), 0);
    await worker.evaluate(id => chrome.tabs.sendMessage(id, { type: 'IRUDA_YT_URL_SELECTOR_SET_MODE', on: true }), tabId);
    await bar.waitFor();
    assert.equal((await state()).selectedCount, 0);
    await page.keyboard.press('Escape');
    assert.equal(await bar.count(), 0);
    assert.equal(await page.locator('.iruda-yt-url-selector-selected,.iruda-yt-url-selector-positioned').count(), 0);
    assert.equal(await page.locator('#video-preview').isVisible(), true, 'closing restores normal preview behavior');
    await page.locator('#video-preview').evaluate(el => el.remove());

    // A language remount does not preserve a hidden selection; English can open afresh.
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'en' } }));
    await popup.getByRole('button', { name: 'Select videos', exact: true }).waitFor();
    await popup.getByRole('button', { name: 'Select videos', exact: true }).click();
    await bar.getByRole('button', { name: 'Copy URLs', exact: true }).waitFor();
    assert.equal(await bar.getByRole('button', { name: /Iruda/ }).count(), 0);
    for (const width of [760, 720, 641, 640, 380, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await assertToolbarFits(bar);
    }
    await bar.screenshot({ path: 'output/youtube-selector/light-contrast-english-narrow.png' });
    await page.bringToFront();
    const extraCards = Array.from({ length: 55 }, (_, index) => card(`extra-${index}`, `S${String(index).padStart(10, '0')}`)).join('');
    await page.locator('#cards').evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), extraCards);
    await page.locator('#extra-54 [role="checkbox"]').waitFor({ state: 'attached' });
    await bar.getByRole('button', { name: 'Select loaded items', exact: true }).click();
    assert.equal((await state()).selectedCount, 50);
    await bar.getByText('Select up to 50 items at a time.', { exact: true }).waitFor();
    await page.locator('#extra-54 h3').click();
    assert.equal((await state()).selectedCount, 50);
    await page.keyboard.press('Escape');
    await page.locator('#existing a').click();
    await page.waitForURL('**/watch?v=AAAAAAAAAAA&t=30&list=test');
    assert.equal(await page.locator('#iruda-yt-url-selector-toast').count(), 0, 'normal card navigation resumes after close');
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.yt_registration_enabled, false, 'selection does not change feature preferences');
    assert.equal(stored.yt_watched_enabled, undefined, 'selection never recreates the removed Watch preference');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('iruda-url-selector-'));
    await rm(profile, { recursive: true, force: true });
  }
});
