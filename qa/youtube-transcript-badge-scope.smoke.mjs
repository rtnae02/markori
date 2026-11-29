import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { waitForTranscriptHistoryCleanup } from './extension-cleanup-fixture.mjs';

test('legacy transcript badge preferences cannot decorate any links or thumbnails', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-transcript-badge-scope-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await waitForTranscriptHistoryCleanup(worker);
    const videoId = '3k6fR5EdLAo';
    await worker.evaluate(id => chrome.storage.local.set({
      options: { lang: 'ko' }, yt_transcript_badges_enabled: true, yt_transcript_overlay_mode: 'dim75',
      yt_transcript_extracted_ids: [id], yt_transcript_badge_actions_v1: { [id]: 'copy' }, yt_transcript_enabled: true,
    }), videoId);
    const icon = '<img class="ytAttributedStringImageElement" alt="" style="height:10px;width:14px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
    const thumbnail = '<img alt="Video thumbnail" style="width:240px;height:135px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">';
    await context.route('https://www.youtube.com/**', route => route.fulfill({
      contentType: 'text/html; charset=utf-8', body: `<!doctype html><html><body>
        <ytd-watch-flexy><div id="secondary-inner"></div></ytd-watch-flexy>
        <div id="description">
          <span dir="auto" style="background-color:rgba(255,255,255,.1);border-radius:8px;padding-bottom:1px">
            <a class="ytAttributedStringLink ytAttributedStringLinkCallToActionColor" href="/watch?v=${videoId}&amp;pp=0gcJCR0AztywvtLA" tabindex="0" force-new-state="true" aria-label="YouTube Channel Link: How To Become Dangerously Self-Educated With AI (for free)">
              &nbsp;&nbsp;<span class="ytAttributedStringInlineBlockMod" style="margin-top:.5px">${icon}</span>&nbsp;•&nbsp;How To Become Dangerously Self-Educated Wi...
            </a>
          </span>
          <a class="ytAttributedStringLink" href="/shorts/${videoId}">${icon}Shorts reference</a>
          <a href="/watch?v=${videoId}&amp;t=33">00:33 Timestamp</a>
        </div>
        <div id="comments">
          <yt-formatted-string><a href="https://www.youtube.com/watch?v=${videoId}">${icon}Comment reference</a></yt-formatted-string>
          <a href="/watch?v=${videoId}">${icon}Plain image link</a>
        </div>
        <div id="legacy"><ytd-thumbnail><a id="thumbnail" href="/watch?v=${videoId}">${thumbnail}</a></ytd-thumbnail></div>
        <div id="modern"><a class="ytLockupViewModelContentImage" href="/watch?v=${videoId}"><yt-thumbnail-view-model>${thumbnail}</yt-thumbnail-view-model></a></div>
        <div id="standalone"><a id="thumbnail" href="/watch?v=${videoId}">${thumbnail}</a></div>
        <div id="shorts"><a href="/shorts/${videoId}">${thumbnail}</a></div>
      </body></html>`,
    }));
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/watch?v=AAAAAAAAAAA');
    const badge = '.iruda-youtube-transcript-extracted-badge';
    const overlay = '.iruda-youtube-transcript-extracted-overlay';
    const decorated = `${badge}, ${overlay}, .iruda-youtube-transcript-extracted-thumbnail, [data-iruda-youtube-transcript-extracted-id]`;
    await page.locator('#iruda-youtube-transcript-panel').waitFor({ state: 'attached' });
    assert.equal(await page.locator(decorated).count(), 0, 'no transcript indicators even with enabled legacy preferences');
    await worker.evaluate(() => chrome.storage.local.set({ yt_transcript_overlay_mode: 'full', yt_transcript_badges_enabled: true }));
    await page.reload();
    await page.locator('#iruda-youtube-transcript-panel').waitFor({ state: 'attached' });
    assert.equal(await page.locator(decorated).count(), 0, 'reload cannot restore removed indicators');
    await page.locator('#description a').first().evaluate(anchor => anchor.parentElement.appendChild(anchor.cloneNode(true)));
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('yt-navigate-finish')));
    assert.equal(await page.locator(decorated).count(), 0, 'SPA links do not receive indicators');
    assert.deepEqual(await worker.evaluate(async () => (await chrome.storage.local.get('yt_transcript_extracted_ids')).yt_transcript_extracted_ids), [videoId], 'legacy history is not deleted');
  } finally {
    await context.close();
    assert.ok(path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(profile, { recursive: true, force: true });
  }
});
