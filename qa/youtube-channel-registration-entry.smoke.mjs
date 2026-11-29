import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

const header = `<tp-yt-paper-tabs>
  <div id="tabsContainer" class="style-scope tp-yt-paper-tabs" style="touch-action:pan-y">
    <div id="tabsContent" class="tabs-content scrollable style-scope tp-yt-paper-tabs">
      <div id="selectionBar" class="selection-bar style-scope tp-yt-paper-tabs"></div>
      <yt-tab-group-shape class="tabGroupShapeHost tabGroupShapeOverflowHidden">
        <div class="tabGroupShapeTabs" role="tablist">
          <yt-tab-shape role="tab" tabindex="0" class="ytTabShapeHost ytTabShapeHostClickable" aria-selected="true" tab-title="동영상"><div class="ytTabShapeTab ytTabShapeTabSelected">동영상</div><div class="ytTabShapeTabBar ytTabShapeTabBarSelected"></div></yt-tab-shape>
          <yt-tab-shape role="tab" tabindex="0" class="ytTabShapeHost ytTabShapeHostClickable" aria-selected="false" tab-title="Shorts"><div class="ytTabShapeTab">Shorts</div></yt-tab-shape>
          <yt-tab-shape><button type="button" aria-label="검색">⌕</button></yt-tab-shape>
        </div>
      </yt-tab-group-shape>
    </div>
  </div>
</tp-yt-paper-tabs>`;

test('channel header offers a text-only selection entry backed by the URL selector', { timeout:60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-channel-entry-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, { channel:'chromium', headless:true,
    viewport:{ width:1327, height:899 }, args:[`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await worker.evaluate(() => chrome.storage.local.set({ options:{ lang:'ko' }, yt_registration_enabled:false }));
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType:'text/html; charset=utf-8', body:`
      <!doctype html><html dark lang="ko"><head><meta charset="utf-8"><style>
        html { --yt-spec-text-primary:#0f0f0f; --yt-spec-text-secondary:#606060; background:white; color:#0f0f0f; }
        html[dark] { --yt-spec-text-primary:#f1f1f1; --yt-spec-text-secondary:#aaa; background:#0f0f0f; color:#f1f1f1; }
        body { margin:24px; font-family:Roboto,Arial,sans-serif; }
        h1 { margin-bottom:8px; } p { color:var(--yt-spec-text-secondary); }
        #channel-header { border-bottom:1px solid #555; margin-top:40px; }
        tp-yt-paper-tabs { display:block; } #tabsContainer { position:relative; height:48px; overflow:hidden; }
        #tabsContent { position:absolute; height:100%; white-space:nowrap; overflow:auto; }
        .tabGroupShapeTabs { display:flex; height:48px; } yt-tab-shape { display:flex; align-items:center; flex:none; position:relative; }
        .ytTabShapeTab { display:flex; align-items:center; height:22px; margin-right:32px; color:var(--yt-spec-text-secondary); font:500 16px/22px Roboto,Arial,sans-serif; white-space:nowrap; }
        .ytTabShapeTabSelected { color:var(--yt-spec-text-primary); }
        .ytTabShapeTabBarSelected { position:absolute; bottom:0; left:0; right:32px; height:2px; background:currentColor; }
        yt-tab-shape button { color:inherit; border:0; background:transparent; font-size:24px; }
        #cards { display:flex; gap:20px; margin-top:24px; } ytd-video-renderer { display:block; width:280px; }
        ytd-thumbnail { display:block; position:relative; height:158px; background:#425b70; border-radius:12px; }
        ytd-thumbnail a { display:block; height:100%; } h3 { font-size:16px; }
      </style></head><body><h1>강병준</h1><p>@marcneverstops · 구독자 1.23만명 · 동영상 6개</p>
      <section id="channel-header"></section><main id="cards">
        <ytd-video-renderer><ytd-thumbnail><a id="thumbnail" href="/watch?v=AAAAAAAAAAA"></a></ytd-thumbnail><h3>첫 번째 영상</h3></ytd-video-renderer>
        <ytd-video-renderer><ytd-thumbnail><a id="thumbnail" href="/shorts/BBBBBBBBBBB"></a></ytd-thumbnail><h3>두 번째 영상</h3></ytd-video-renderer>
      </main></body></html>` }));
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://www.youtube.com/channel/UCIg5rOKmgW0sxaQtiGIojCQ');
    const entry = page.locator('#iruda-youtube-channel-register');
    const bar = page.locator('#iruda-yt-url-selector-toast');
    assert.equal(await entry.count(), 0, 'wait for the actual channel header');
    await page.locator('#channel-header').evaluate((element, html) => { element.innerHTML = html; }, header);
    await entry.waitFor();
    assert.equal(await entry.textContent(), '영상 선택');
    assert.equal(await entry.locator('svg, img').count(), 0);
    assert.equal(await page.locator('[role="tab"][aria-selected="true"]').textContent(), '동영상');
    assert.equal(await entry.evaluate(element => !!element.closest('[role="tablist"]')), false);
    const geometry = await entry.evaluate(element => {
      const button = element.getBoundingClientRect(), tabs = document.querySelector('#tabsContainer').getBoundingClientRect();
      const native = document.querySelector('.ytTabShapeTabSelected').getBoundingClientRect();
      const css = getComputedStyle(element), original = getComputedStyle(document.querySelector('.ytTabShapeTab:not(.ytTabShapeTabSelected)'));
      return { rightInset:Math.round(tabs.right - button.right), sameRow:button.top + button.height / 2 === native.top + native.height / 2,
        sameHeight:button.height === tabs.height, background:css.backgroundColor, border:css.borderWidth,
        sameTypography:css.font === original.font, color:css.color };
    });
    assert.deepEqual(geometry, { rightInset:24, sameRow:true, sameHeight:true, background:'rgba(0, 0, 0, 0)', border:'0px', sameTypography:true, color:'rgb(170, 170, 170)' });
    await mkdir('output/channel-entry', { recursive:true });
    await page.screenshot({ path:'output/channel-entry/dark.png' });
    await entry.focus(); await page.keyboard.press('Enter');
    await bar.waitFor();
    assert.equal(await entry.getAttribute('aria-pressed'), 'true');
    assert.equal(await entry.evaluate(element => getComputedStyle(element, '::after').opacity), '1');
    assert.equal(await page.locator('.iruda-url-selector-choice').count(), 2);
    assert.equal(await page.getByRole('checkbox', { name:'노트에 있는 영상 숨기기' }).count(), 1);
    await page.locator('h3').first().click();
    await bar.getByText('1개 선택', { exact:true }).waitFor();
    assert.deepEqual(await bar.getByRole('button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label') ?? button.textContent.trim())),
      ['현재 목록 선택', '선택 해제', '선택 모드 닫기', 'URL 복사'], 'copying is the only selection action');
    await page.screenshot({ path:'output/channel-entry/selecting.png' });
    await page.keyboard.press('Escape');
    assert.equal(await entry.getAttribute('aria-pressed'), 'false');
    assert.equal(await entry.evaluate(element => element === document.activeElement), true);
    await page.keyboard.press('Space'); await bar.waitFor();
    await entry.click(); await bar.waitFor({ state:'detached' });

    // Replaced headers, repeated page events, and hidden cached headers must not duplicate entries.
    await page.locator('#channel-header').evaluate((element, html) => {
      const cached = document.createElement('section'); cached.id = 'cached-header'; cached.hidden = true; cached.innerHTML = html;
      element.before(cached); element.innerHTML = html;
      window.dispatchEvent(new Event('yt-navigate-finish'));
      window.dispatchEvent(new Event('yt-navigate-finish'));
    }, header);
    await page.locator('#channel-header #iruda-youtube-channel-register').waitFor();
    assert.equal(await entry.count(), 1);

    const navigate = async pathname => page.evaluate(pathname => {
      window.dispatchEvent(new Event('yt-navigate-start'));
      history.pushState({}, '', pathname);
      window.dispatchEvent(new Event('yt-navigate-finish'));
    }, pathname);
    await entry.click();
    await navigate('/watch?v=AAAAAAAAAAA');
    await entry.waitFor({ state:'detached' }); await bar.waitFor({ state:'detached' });
    assert.equal(await page.locator('#channel-header .iruda-youtube-channel-tabs').count(), 0);
    assert.equal(await page.locator('#iruda-youtube-channel-register-style').count(), 0);
    for (const pathname of ['/results?search_query=test', '/feed/subscriptions', '/shorts/BBBBBBBBBBB']) {
      await navigate(pathname);
      await page.waitForTimeout(100);
      assert.equal(await entry.count(), 0, pathname);
    }
    for (const pathname of ['/@marcneverstops/videos', '/c/example/shorts', '/user/example/videos']) {
      await navigate(pathname); await entry.waitFor();
      assert.equal(await entry.count(), 1);
    }
    // Browser back/forward can restore a channel without a YouTube navigation-finish event.
    await page.evaluate(() => { history.replaceState({}, '', '/results'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await entry.waitFor({ state:'detached' });
    await page.evaluate(() => { history.replaceState({}, '', '/@marcneverstops'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await entry.waitFor();

    await worker.evaluate(() => chrome.storage.local.set({ options:{ lang:'en' } }));
    await page.getByRole('button', { name:'Select videos', exact:true }).waitFor();
    assert.equal(await entry.count(), 1);
    await page.evaluate(() => document.documentElement.removeAttribute('dark'));
    await page.mouse.move(0, 0);
    assert.equal(await entry.evaluate(element => getComputedStyle(element).color), 'rgb(96, 96, 96)');
    await page.screenshot({ path:'output/channel-entry/light-english.png' });
    for (const width of [640, 380, 320]) {
      await page.setViewportSize({ width, height:700 });
      assert.equal(await entry.evaluate(element => {
        const box = element.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.width >= element.scrollWidth;
      }), true, `entry fits at ${width}px`);
    }
    await page.screenshot({ path:'output/channel-entry/narrow.png' });
    await entry.click(); await bar.waitFor();
    await worker.evaluate(() => chrome.storage.local.set({ options:{ lang:'ko' } }));
    await page.getByRole('button', { name:'영상 선택', exact:true }).waitFor();
    await bar.waitFor({ state:'detached' });
    assert.equal(await entry.getAttribute('aria-pressed'), 'false');
    assert.equal(await worker.evaluate(async () => (await chrome.storage.local.get('yt_registration_enabled')).yt_registration_enabled), false);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('iruda-channel-entry-'));
    await rm(profile, { recursive:true, force:true });
  }
});
