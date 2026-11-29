import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import { connectNoteFolder, videoNote, writeNotes } from './note-folder-fixture.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

test('note ribbons exclude rich-text links in every feature combination, legacy Watch state included', { timeout: 90000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-badge-link-scope-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await waitForWatchedCleanup(worker);
    const id = '3k6fR5EdLAo';
    const notes = await connectNoteFolder(context, origin, { 'videos.md': videoNote([id]) });
    let saved = true;
    const icon = '<span class="ytAttributedStringInlineBlockMod"><img class="ytAttributedStringImageElement" alt="" style="height:10px;width:14px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></span>';
    const image = '<img alt="Video thumbnail" style="width:240px;height:135px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
    const plainIcon = '<img alt="" style="height:10px;width:14px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
    await context.route('https://www.youtube.com/**', route => route.fulfill({
      contentType: 'text/html; charset=utf-8', body: `<!doctype html><html lang="ko"><body>
        <div id="description">
          <a class="ytAttributedStringLink ytAttributedStringLinkCallToActionColor" href="/watch?v=${id}&amp;pp=0gcJCR0AztywvtLA">${icon} How To Become Dangerously Self-Educated With AI</a>
          <a class="ytAttributedStringLink" href="/shorts/${id}">${icon} Shorts reference</a>
          <a class="ytAttributedStringLink" href="https://www.youtube.com/shorts/${id}">${icon} Absolute Shorts reference</a>
          <a class="ytAttributedStringLink" href="/shorts/${id}">Text-only Shorts reference</a>
          <a href="/shorts/${id}">${icon} Icon-only markup reference</a>
          <a class="ytAttributedStringLink" href="/shorts/${id}">${plainIcon} Link-class reference</a>
        </div>
        <yt-attributed-string id="comments"><a href="/shorts/${id}">${plainIcon} Comment reference</a></yt-attributed-string>
        <yt-formatted-string id="legacy-description"><a href="/shorts/${id}">${plainIcon} Legacy reference</a></yt-formatted-string>
        <div id="real-watch"><a id="thumbnail" href="/watch?v=${id}">${image}</a></div>
        <div id="real-shorts"><a href="/shorts/${id}">${image}</a></div>
        <div id="modern-shorts"><a class="shortsLockupViewModelHostEndpoint" href="/shorts/${id}"><yt-thumbnail-view-model>${image}</yt-thumbnail-view-model></a></div>
      </body></html>`,
    }));
    const scenarios = [
      { registration: true, watched: false, saved: true, manual: false },
      { registration: false, watched: true, saved: true, manual: true },
      { registration: true, watched: true, saved: true, manual: true },
      { registration: true, watched: true, saved: false, manual: true },
      { registration: true, watched: false, saved: false, manual: false },
      { registration: false, watched: false, saved: false, manual: true },
    ];
    const ownedNodes = [
      '.iruda-youtube-register-ribbon', '.iruda-youtube-register-host', '.iruda-youtube-registration-overlay',
      '.iruda-youtube-library-badge', '.iruda-youtube-watched-badge', '.iruda-youtube-watched-overlay',
      '.iruda-youtube-watched-thumbnail-host', '.iruda-youtube-watched-thumbnail-action',
      '.iruda-youtube-watched-thumbnail', '[data-iruda-youtube-watched-id]', '[data-iruda-youtube-noted-id]',
      '[data-iruda-youtube-watched-action-id]',
    ].join(',');
    for (const scenario of scenarios) {
      const name = JSON.stringify(scenario);
      if (scenario.saved !== saved) {
        saved = scenario.saved;
        await writeNotes(notes, { 'videos.md': saved ? videoNote([id]) : 'no links here' });
        await notes.reload();
        await worker.evaluate(async ({ id, saved }) => {
          while (((await chrome.storage.local.get('yt_iruda_note_index_v1')).yt_iruda_note_index_v1?.videoIds ?? []).includes(id) !== saved) {
            await new Promise(resolve => setTimeout(resolve, 25));
          }
        }, { id, saved });
      }
      // Legacy Watch keys stay inert whatever they hold.
      await worker.evaluate(({ scenario, id }) => chrome.storage.local.set({
        options: { lang: 'ko' }, yt_registration_enabled: scenario.registration,
        yt_watched_enabled: scenario.watched, ytwl_watched_ids: scenario.manual ? [id] : [], ytwl_overlay_mode: 'dim75',
      }), { scenario, id });
      const page = await context.newPage();
      await page.goto('https://www.youtube.com/watch?v=AAAAAAAAAAA');
      const marked = scenario.registration && scenario.saved;
      if (scenario.registration) await page.locator('#iruda-youtube-register-style').waitFor({ state: 'attached' });
      for (const card of ['real-watch', 'real-shorts', 'modern-shorts']) {
        if (marked) await page.locator(`#${card} .iruda-youtube-register-ribbon`).waitFor();
        assert.equal(await page.locator(`#${card} .iruda-youtube-register-ribbon`).count(), Number(marked), `only noted videos get a ribbon: ${name}`);
        assert.equal(await page.locator(`#${card} .iruda-youtube-watched-badge`).count(), 0);
        assert.equal(await page.locator(`#${card} .iruda-youtube-watched-overlay`).count(), 0, 'legacy Watch state cannot dim thumbnails');
      }
      const assertTextLinksClean = async () => {
        for (const section of ['description', 'comments', 'legacy-description']) {
          assert.equal(await page.locator(`#${section}`).locator(ownedNodes).count(), 0, `${section} must not receive ribbons or overlays: ${name}`);
        }
      };
      await assertTextLinksClean();

      // SPA updates can reuse a decorated anchor as a reference inside text.
      // Existing injected nodes must be removed, not just skipped on first scan.
      await page.evaluate(() => document.querySelector('#comments').appendChild(document.querySelector('#real-shorts a')));
      await page.waitForFunction(selector => !document.querySelector('#comments').querySelector(selector), ownedNodes);
      await assertTextLinksClean();

      // The same link can return to a real card and regain its legitimate mark.
      await page.evaluate(() => document.querySelector('#real-shorts').appendChild(document.querySelector('#comments a:last-child')));
      if (marked) await page.locator('#real-shorts .iruda-youtube-register-ribbon').waitFor();
      assert.equal(await page.locator('.iruda-youtube-watched-overlay').count(), 0);
      assert.equal(await page.locator('.iruda-youtube-watched-thumbnail-action, .iruda-youtube-watched-thumbnail-button, #iruda-youtube-watched-thumbnail-menu').count(), 0,
        `thumbnail watched controls stay removed after DOM reuse: ${name}`);
      await page.close();
    }
  } finally {
    await context.close();
    assert.ok(path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(profile, { recursive: true, force: true });
  }
});
