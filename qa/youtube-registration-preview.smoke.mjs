import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { connectNoteFolder, videoNote, writeNotes } from './note-folder-fixture.mjs';

test('note ribbons align over floating previews without blocking them and follow recycled video links', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-registration-preview-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, viewport: { width: 1100, height: 800 },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' } }));
    const notes = await connectNoteFolder(context, origin, { 'videos.md': videoNote(['AAAAAAAAAAA']) });
    await context.route('https://www.youtube.com/**', route => route.fulfill({
      contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="ko"><head><style>
        body { margin: 32px; }
        .cards { display: flex; gap: 24px; }
        a#thumbnail { display: block; width: 320px; height: 180px; background: #ded9ed; }
        #video-preview { position: absolute; left: 32px; top: 32px; width: 320px; height: 180px; z-index: 100; }
        ytd-video-preview { --preview-padding: 12px; display: flex; position: absolute; inset: calc(-1 * var(--preview-padding)); padding: var(--preview-padding); pointer-events: none; }
        @media (max-width: 800px) { ytd-video-preview { --preview-padding: 20px; } }
        .ytdVideoPreviewMediaContainer, .ytdVideoPreviewMediaContainerLink { width: 100%; height: 100%; }
        .ytdVideoPreviewMediaContainerLink { display: flex; pointer-events: auto; }
        .ytdVideoPreviewPlayerContainerWrapper { position: absolute; width: 320px; height: 180px; background: #435a70; }
        .native-controls { position: absolute; bottom: 8px; left: 8px; z-index: 1; pointer-events: auto; }
        [hidden] { display: none !important; }
      </style></head><body><div class="cards">
        <a id="thumbnail" href="/watch?v=AAAAAAAAAAA" aria-label="First video"></a>
        <a id="thumbnail" href="/watch?v=BBBBBBBBBBB" aria-label="Second video"></a>
      </div></body></html>`,
    }));
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/results?search_query=preview');
    const first = page.getByRole('link', { name: 'First video' }), second = page.getByRole('link', { name: 'Second video' });
    await first.locator('.iruda-youtube-register-ribbon').waitFor();
    assert.equal(await second.locator('.iruda-youtube-register-ribbon').count(), 0, 'only videos in notes get a ribbon');

    // YouTube's current preview is a separate floating renderer, not a card child.
    await page.evaluate(() => {
      const preview = document.createElement('div'); preview.id = 'video-preview';
      preview.innerHTML = `<ytd-video-preview><div class="ytdVideoPreviewMediaContainer">
        <a class="yt-simple-endpoint ytdVideoPreviewMediaContainerLink" href="/watch?v=AAAAAAAAAAA">
          <div class="ytdVideoPreviewPlayerContainerWrapper"><ytd-player>Playing preview</ytd-player></div>
        </a><button class="native-controls">Mute preview</button>
        <a class="preview-title" href="/watch?v=AAAAAAAAAAA">Preview title</a>
      </div></ytd-video-preview>`;
      document.body.appendChild(preview);
    });
    const preview = page.locator('ytd-video-preview');
    const ribbon = preview.locator('.iruda-youtube-register-ribbon');
    const assertAligned = async () => {
      await page.waitForFunction(() => {
        const ribbon = document.querySelector('ytd-video-preview .iruda-youtube-register-ribbon');
        const player = document.querySelector('.ytdVideoPreviewPlayerContainerWrapper, #inline-preview-player');
        if (!ribbon || !player) return false;
        const box = ribbon.getBoundingClientRect(), media = player.getBoundingClientRect();
        return box.top === media.top && box.left === media.left + 8;
      }, null, { timeout: 5000 });
      const media = await preview.locator('.ytdVideoPreviewPlayerContainerWrapper, #inline-preview-player').boundingBox();
      assert.deepEqual(media, await first.boundingBox(), 'preview image keeps the original thumbnail bounds');
      assert.deepEqual(await ribbon.boundingBox(), { x: media.x + 8, y: media.y, width: 32, height: 44 },
        'preview ribbon uses the same image-relative position and size as the thumbnail');
    };
    const assertMarked = async () => {
      await ribbon.waitFor({ timeout: 5000 });
      await assertAligned();
      assert.deepEqual(await ribbon.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return { opacity: getComputedStyle(element).opacity, toPlayer: !!hit?.closest('a[href*="/watch"]') && !element.contains(hit) };
      }), { opacity: '1', toPlayer: true }, 'the ribbon is painted above the player and lets pointer input reach it');
    };
    await assertMarked();
    assert.equal(await ribbon.count(), 1, 'title links do not create duplicate marks');
    // YouTube replaces className when playback starts. Check before any runtime
    // rescan so a one-frame disappearance cannot hide behind an eventual assertion.
    for (const className of ['ytdVideoPreviewHost ytdVideoPreviewActive', 'ytdVideoPreviewHost ytdVideoPreviewActive ytdVideoPreviewPlaying']) {
      assert.equal(await preview.evaluate((element, value) => {
        element.className = value;
        return getComputedStyle(element.querySelector('.iruda-youtube-register-ribbon')).opacity;
      }, className), '1', 'the ribbon stays visible through native preview class replacement');
    }
    assert.equal(await preview.locator('.ytdVideoPreviewMediaContainerLink').evaluate(el => getComputedStyle(el).position), 'static', 'native player containing blocks stay unchanged');
    await preview.getByRole('button', { name: 'Mute preview' }).click({ trial: true });

    // Responsive padding changes must not move the ribbon away from the image.
    await page.setViewportSize({ width: 780, height: 800 });
    await assertAligned();
    await page.setViewportSize({ width: 1100, height: 800 });
    await assertAligned();

    // Polymer can clear injected children while keeping the same preview/link nodes.
    await preview.evaluate(element => element.querySelectorAll('.iruda-youtube-register-ribbon').forEach(node => node.remove()));
    await assertMarked();
    await preview.locator('.ytdVideoPreviewMediaContainerLink').evaluate(anchor => { anchor.href = '/watch?v=BBBBBBBBBBB&t=10'; });
    await ribbon.waitFor({ state: 'detached' });
    await writeNotes(notes, { 'later.md': 'https://youtu.be/BBBBBBBBBBB' });
    await notes.reload();
    await assertMarked();
    await second.locator('.iruda-youtube-register-ribbon').waitFor();

    // Reuse the preview for another video, then remove its href during teardown.
    await preview.locator('.ytdVideoPreviewMediaContainerLink').evaluate(anchor => { anchor.href = '/watch?v=AAAAAAAAAAA'; });
    await assertMarked();
    await preview.locator('.ytdVideoPreviewMediaContainerLink').evaluate(anchor => anchor.removeAttribute('href'));
    await ribbon.waitFor({ state: 'detached' });

    // Older preview markup also has a player link distinct from ordinary thumbnails.
    await preview.evaluate(element => {
      element.style.setProperty('--preview-padding', '0px');
      element.innerHTML = '<a id="media-container" href="/watch?v=AAAAAAAAAAA" style="display:block;width:100%;height:100%;pointer-events:auto"><div id="inline-preview-player" style="width:100%;height:100%;background:#435a70">Preview</div></a>';
    });
    await assertMarked();

    await worker.evaluate(() => chrome.storage.local.set({ yt_registration_enabled: false }));
    await page.waitForFunction(() => !document.querySelector('.iruda-youtube-register-ribbon,.iruda-youtube-register-host,.iruda-youtube-register-preview'));
    await worker.evaluate(() => chrome.storage.local.set({ yt_registration_enabled: true }));
    await ribbon.waitFor();
    await page.locator('#video-preview').evaluate(element => element.remove());
    await first.locator('.iruda-youtube-register-ribbon').waitFor({ state: 'attached' });
    assert.equal(await page.locator('.iruda-youtube-register-preview').count(), 0);
  } finally {
    await context.close();
    assert.ok(path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(profile, { recursive: true, force: true });
  }
});
