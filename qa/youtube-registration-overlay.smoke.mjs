import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { connectNoteFolder, videoNote, writeNotes } from './note-folder-fixture.mjs';

test('note thumbnail overlays follow preferences and the note index without blocking media', { timeout:60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-registration-overlay-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, { channel:'chromium', headless:true,
    viewport:{ width:1050, height:800 }, args:[`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({ options:{ lang:'ko' } }));
    const notes = await connectNoteFolder(context, origin, { 'videos.md':videoNote(['AAAAAAAAAAA']) + ' https://youtube.com/shorts/BBBBBBBBBBB' });
    // Re-reading on mount is how an extension page picks up edited notes.
    const setNotes = async text => { await writeNotes(notes, { 'videos.md':text }); await notes.reload(); };
    const card = (key, id, shorts = false) => `<ytd-video-renderer id="${key}"><ytd-thumbnail>
      <a id="thumbnail" href="${shorts ? `/shorts/${id}` : `/watch?v=${id}`}"><img alt="${key}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='280' height='158'%3E%3Crect width='280' height='158' fill='%235379ab'/%3E%3Ccircle cx='140' cy='79' r='40' fill='%23eac96c'/%3E%3C/svg%3E"></a>
      </ytd-thumbnail><h3>${key}</h3></ytd-video-renderer>`;
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType:'text/html; charset=utf-8', body:`
      <!doctype html><html dark><head><style>
        body { margin:28px; background:#0f0f0f; color:#fff; font-family:Arial; }
        #cards { display:flex; flex-wrap:wrap; gap:20px; } ytd-video-renderer { display:block; width:280px; }
        ytd-thumbnail { display:block; height:158px; } a#thumbnail { display:block; width:280px; height:158px; border-radius:12px; }
        a#thumbnail img { width:100%; height:100%; border-radius:inherit; } h3 { font-size:16px; }
        #modern a { display:block; padding-bottom:12px; }
        yt-thumbnail-view-model { display:block; position:relative; width:280px; height:158px; border-radius:12px; overflow:hidden; background:#5379ab; }
        ytd-video-preview { display:block; position:relative; width:280px; padding:12px; border-radius:12px; margin-top:30px; }
        .ytdVideoPreviewMediaContainerLink { display:block; width:280px; height:158px; }
        #inline-preview-player { position:absolute; top:12px; left:12px; width:280px; height:158px; background:#5379ab; }
      </style></head><body><main id="cards">${card('저장한 영상','AAAAAAAAAAA')}${card('저장한 Shorts','BBBBBBBBBBB',true)}${card('미등록 영상','CCCCCCCCCCC')}</main>
      <section id="modern"><a class="ytLockupViewModelContentImage" href="/watch?v=AAAAAAAAAAA"><yt-thumbnail-view-model></yt-thumbnail-view-model></a></section>
      <yt-attributed-string><a href="/watch?v=AAAAAAAAAAA"><img alt="본문 링크" width="14" height="10">본문 링크</a></yt-attributed-string>
      <ytd-video-preview><a class="ytdVideoPreviewMediaContainerLink" href="/watch?v=AAAAAAAAAAA"><div id="inline-preview-player">미리보기 영상</div></a><h3>미리보기 제목</h3></ytd-video-preview>
      <script>window.mediaClicks=0; document.addEventListener('click',event=>{if(event.target.closest('a')) {window.mediaClicks++;event.preventDefault();}});</script>
      </body></html>` }));
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://www.youtube.com/results?search_query=overlay');
    const saved = page.locator('#cards a').first(), shorts = page.locator('#cards a').nth(1), unsaved = page.locator('#cards a').nth(2);
    await saved.locator('.iruda-youtube-register-ribbon').waitFor();
    const before = await saved.boundingBox();
    const overlay = saved.locator('.iruda-youtube-registration-overlay');
    await overlay.waitFor();
    assert.equal(await overlay.getAttribute('data-mode'), 'black', 'missing settings default to black');
    assert.equal(await overlay.evaluate(el => getComputedStyle(el).opacity), '1');

    const popup = await context.newPage();
    await popup.setViewportSize({ width:360, height:580 });
    await popup.goto(`${origin}/popup.html`);
    await popup.getByRole('button', { name:'노트 북마크 설정', exact:true }).click();
    const choice = popup.getByRole('combobox', { name:'썸네일 오버레이', exact:true });
    assert.equal(await choice.inputValue(), 'black');
    await choice.selectOption('dim');
    await page.waitForFunction(() => document.querySelector('.iruda-youtube-registration-overlay')?.dataset.mode === 'dim');
    assert.equal(await overlay.evaluate(el => getComputedStyle(el).opacity), '0.5');
    assert.equal(await shorts.locator('.iruda-youtube-registration-overlay').count(), 1);
    assert.equal(await unsaved.locator('.iruda-youtube-registration-overlay').count(), 0);
    assert.equal(await page.locator('yt-attributed-string .iruda-youtube-registration-overlay').count(), 0);
    assert.deepEqual(await saved.boundingBox(), before, 'the overlay never changes thumbnail dimensions');
    assert.deepEqual(await overlay.boundingBox(), before);
    const modernOverlay = page.locator('#modern .iruda-youtube-registration-overlay');
    assert.deepEqual(await modernOverlay.boundingBox(), await page.locator('#modern yt-thumbnail-view-model').boundingBox(), 'modern link spacing is outside the overlay');
    assert.equal(await modernOverlay.evaluate(el => getComputedStyle(el).borderRadius), '12px');
    const previewOverlay = page.locator('ytd-video-preview .iruda-youtube-registration-overlay');
    assert.deepEqual(await previewOverlay.boundingBox(), await page.locator('#inline-preview-player').boundingBox(), 'preview overlay covers only media, not its title');
    await mkdir('output/registration-overlay', { recursive:true });
    await page.screenshot({ path:'output/registration-overlay/dim.png' });
    await popup.screenshot({ path:'output/registration-overlay/settings.png' });

    await choice.selectOption('black');
    await page.waitForFunction(() => document.querySelector('.iruda-youtube-registration-overlay')?.dataset.mode === 'black');
    assert.deepEqual(await overlay.evaluate(el => { const css=getComputedStyle(el); return { color:css.backgroundColor, opacity:css.opacity, pointer:css.pointerEvents }; }), { color:'rgb(0, 0, 0)', opacity:'1', pointer:'none' });
    await page.bringToFront();
    await saved.click({ position:{ x:140, y:80 } });
    assert.equal(await page.evaluate(() => window.mediaClicks), 1, 'black overlay allows normal video clicks');
    const ribbonBox = await saved.locator('.iruda-youtube-register-ribbon').boundingBox();
    await page.mouse.click(ribbonBox.x + ribbonBox.width / 2, ribbonBox.y + ribbonBox.height / 2);
    assert.equal(await page.evaluate(() => window.mediaClicks), 2, 'the ribbon is a mark, so clicks reach the video link');
    await page.screenshot({ path:'output/registration-overlay/black.png' });
    await page.evaluate(() => { document.documentElement.removeAttribute('dark'); document.body.style.background='#fff'; document.body.style.color='#111'; });
    assert.equal(await overlay.evaluate(el => getComputedStyle(el).opacity), '1');
    await page.screenshot({ path:'output/registration-overlay/black-light.png' });

    // New cards and recycled links use their current ID; a cache deletion removes the mask.
    await page.locator('#cards').evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), card('새로 불러온 영상','AAAAAAAAAAA'));
    await page.locator('#cards ytd-video-renderer').last().locator('.iruda-youtube-registration-overlay').waitFor();
    await saved.evaluate(el => { el.href='/watch?v=CCCCCCCCCCC'; });
    await overlay.waitFor({ state:'detached' });
    await saved.evaluate(el => { el.href='/watch?v=AAAAAAAAAAA'; }); await overlay.waitFor();
    await saved.evaluate(el => { el.querySelector('.iruda-youtube-registration-overlay').remove(); }); await overlay.waitFor();
    await setNotes('https://youtu.be/BBBBBBBBBBB');
    await overlay.waitFor({ state:'detached' }); await previewOverlay.waitFor({ state:'detached' });
    assert.equal(await shorts.locator('.iruda-youtube-registration-overlay').count(), 1);
    await setNotes(videoNote(['AAAAAAAAAAA', 'BBBBBBBBBBB']));
    await overlay.waitFor();
    await worker.evaluate(() => chrome.storage.local.set({yt_registration_enabled:false}));
    await overlay.waitFor({ state:'detached' });
    assert.equal(await page.locator('.iruda-youtube-registration-overlay').count(),0);
    assert.equal(await page.locator('.iruda-youtube-registration-overlay-host').count(),0);
    assert.equal(await worker.evaluate(async () => (await chrome.storage.local.get('yt_iruda_registration_overlay_mode')).yt_iruda_registration_overlay_mode), 'black');
    await worker.evaluate(() => chrome.storage.local.set({yt_registration_enabled:true})); await overlay.waitFor();
    await page.reload(); await overlay.waitFor();
    assert.equal(await overlay.getAttribute('data-mode'),'black');
    await choice.selectOption('dim');
    await page.waitForFunction(() => document.querySelector('.iruda-youtube-registration-overlay')?.dataset.mode === 'dim');
    await worker.evaluate(() => chrome.storage.local.set({yt_iruda_registration_overlay_mode:'invalid'}));
    await page.waitForFunction(() => document.querySelector('.iruda-youtube-registration-overlay')?.dataset.mode === 'black');
    await choice.selectOption('none'); await overlay.waitFor({ state:'detached' });
    await page.reload(); await saved.locator('.iruda-youtube-register-ribbon').waitFor();
    assert.equal(await page.locator('.iruda-youtube-registration-overlay').count(),0);
    assert.deepEqual(errors,[]);
  } finally {
    await context.close();
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('iruda-registration-overlay-'));
    await rm(profile,{recursive:true,force:true});
  }
});
