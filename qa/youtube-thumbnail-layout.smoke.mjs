import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import { connectNoteFolder, videoNote, writeNotes } from './note-folder-fixture.mjs';
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import sharp from "sharp";

async function assertRibbonIsMark(ribbon, name = '노트에 있는 영상') {
  assert.deepEqual(await ribbon.evaluate(element => ({
    text: element.textContent,
    tooltipCount: element.querySelectorAll('[role="tooltip"]').length,
    tag: element.tagName, role: element.getAttribute('role'), name: element.getAttribute('aria-label'),
    pointerEvents: getComputedStyle(element).pointerEvents,
  })), { text: '', tooltipCount: 0, tag: 'SPAN', role: 'img', name, pointerEvents: 'none' },
  'the note ribbon is one labelled image that never takes the click');
}

test("note ribbons preserve thumbnail layout without retired Watch visuals", { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-thumbnail-layout-"));
  const extension = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true, viewport: { width: 1200, height: 850 },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await waitForWatchedCleanup(worker);
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: "ko" } }));
    const notes = await connectNoteFolder(context, origin, { "videos.md": videoNote(["abcdefghijk"]) });
    const setNotes = async text => { await writeNotes(notes, { "videos.md": text }); await notes.reload(); };
    await context.route("https://www.youtube.com/**", route => route.fulfill({
      contentType: "text/html; charset=utf-8", body: `<!doctype html><html><head><style>
        body { margin: 24px; }
        .card { display: flex; gap: 16px; margin-bottom: 24px; }
        ytd-thumbnail { display: block; position: relative; width: 40vw; flex: none; }
        /* YouTube reserves the image ratio, then fills it with an absolute link. */
        ytd-thumbnail::before { content: ""; display: block; padding-top: 56.25%; }
        ytd-thumbnail #thumbnail { display: block; position: absolute; inset: 0; }
        .modern { position: relative; }
        .modern, .static { display: block; width: 240px; height: 135px; }
        .static { width: 202px; height: 360px; background: linear-gradient(135deg, #fafafa 30%, #101010 70%); }
        yt-thumbnail-view-model { display: block; width: 100%; height: 100%; }
        img { display: block; width: 100%; height: 100%; }
        h3 { margin: 0; }
      </style></head><body>
        <div class="card" id="search-card">
          <ytd-thumbnail><a id="thumbnail" href="/watch?v=abcdefghijk"><img alt="Search thumbnail" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360'%3E%3Crect width='640' height='360' fill='teal'/%3E%3C/svg%3E"></a></ytd-thumbnail>
          <h3>Search result title</h3>
        </div>
        <div class="card"><a class="modern" href="/watch?v=abcdefghijk"><yt-thumbnail-view-model>Modern thumbnail</yt-thumbnail-view-model></a></div>
        <div class="card"><a class="static" id="thumbnail" href="/shorts/abcdefghijk"><img alt="Shorts thumbnail" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='202' height='360'%3E%3Crect width='202' height='180' fill='%23eee'/%3E%3Crect y='180' width='202' height='180' fill='%23111'/%3E%3C/svg%3E"></a></div>
        <script>window.linkClicks = 0; document.addEventListener('click', event => { if (event.target.closest('a')) { window.linkClicks++; event.preventDefault(); } });</script>
      </body></html>`,
    }));
    const page = await context.newPage();
    await page.goto("https://www.youtube.com/results?search_query=thumbnail");
    await page.locator("#search-card .iruda-youtube-register-ribbon").waitFor();
    const ribbons = page.locator(".iruda-youtube-register-ribbon");

    for (const width of [1200, 800]) {
      await page.setViewportSize({ width, height: 850 });
      const layout = await page.locator("#search-card").evaluate(card => {
        const host = card.querySelector("ytd-thumbnail");
        const anchor = host.querySelector("a");
        const rect = element => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return { x, y, width, height };
        };
        return { host: rect(host), anchor: rect(anchor), image: rect(anchor.querySelector("img")),
          titleY: card.querySelector("h3").getBoundingClientRect().y,
          position: getComputedStyle(anchor).position };
      });
      assert.equal(layout.position, "absolute", "keep YouTube's native absolute positioning");
      assert.deepEqual(layout.anchor, layout.host, "link fills the reserved thumbnail area");
      assert.deepEqual(layout.image, layout.host, "image is not pushed below its reserved area");
      assert.equal(layout.titleY, layout.image.y, "thumbnail stays aligned with the title");
      assert.ok(Math.abs(layout.image.height - layout.image.width * 9 / 16) < 1);
    }

    for (const selector of ["#search-card a", "a.modern", "a.static"]) {
      const anchor = page.locator(selector);
      const clicks = await page.evaluate(() => window.linkClicks);
      const geometry = await anchor.evaluate(element => {
        const host = element.getBoundingClientRect();
        const ribbon = element.querySelector(".iruda-youtube-register-ribbon").getBoundingClientRect();
        return { top: ribbon.top - host.top, left: ribbon.left - host.left, width: ribbon.width, height: ribbon.height,
          count: element.querySelectorAll(".iruda-youtube-register-ribbon").length,
          linkHit: document.elementFromPoint(ribbon.x + 16, ribbon.y + 16)?.closest("a") === element };
      });
      assert.deepEqual(geometry, { top: 0, left: 8, width: 32, height: 44, count: 1, linkHit: true });
      await page.mouse.click(...await anchor.locator(".iruda-youtube-register-ribbon").evaluate(el => {
        const rect = el.getBoundingClientRect(); return [rect.x + 16, rect.y + 16];
      }));
      assert.equal(await page.evaluate(() => window.linkClicks), clicks + 1, "a click on the ribbon opens the video");
      await anchor.hover();
      await assertRibbonIsMark(anchor.locator(".iruda-youtube-register-ribbon"));
      await page.mouse.move(0, 0);
      await anchor.focus();
      await assertRibbonIsMark(anchor.locator(".iruda-youtube-register-ribbon"));
    }

    await worker.evaluate(() => chrome.storage.local.set({ ytwl_watched_ids: ['abcdefghijk'] }));
    await mkdir('output/youtube-ribbon', { recursive: true });
    // Note bookmarks are the only thumbnail feature; legacy Watch values have no effect.
    for (const [registration, watched] of [[true, true], [false, true], [false, false], [true, false]]) {
      await worker.evaluate(([registration, watched]) => chrome.storage.local.set({
        yt_registration_enabled: registration, yt_watched_enabled: watched,
      }), [registration, watched]);
      await page.waitForFunction(registration => document.querySelectorAll('.iruda-youtube-register-ribbon').length === (registration ? 3 : 0)
        && document.querySelectorAll('.iruda-youtube-watched-badge, .iruda-youtube-watched-overlay').length === 0, registration);
      for (const dark of [false, true]) {
        await page.evaluate(value => {
          document.documentElement.toggleAttribute('dark', value);
          document.body.style.background = value ? '#0f0f0f' : '#fff';
          document.body.style.color = value ? '#f1f1f1' : '#0f0f0f';
        }, dark);
        for (const selector of ['#search-card ytd-thumbnail', 'a.modern', 'a.static']) {
          const host = page.locator(selector);
          const ribbon = host.locator('.iruda-youtube-register-ribbon');
          if (!registration) { assert.equal(await ribbon.count(), 0); continue; }
          const paint = await ribbon.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const host = element.parentElement.getBoundingClientRect();
            const style = getComputedStyle(element);
            const shape = getComputedStyle(element, '::before');
            const edge = getComputedStyle(element, '::after');
            return { width: rect.width, height: rect.height, top: rect.top - host.top,
              left: rect.left - host.left, color: style.color, background: shape.backgroundColor,
              edge: edge.backgroundColor, edgeReceivesPointer: edge.pointerEvents,
              clip: shape.clipPath, svg: element.querySelector('svg path')?.getAttribute('d') };
          });
          assert.deepEqual(paint, { width: 32, height: 44, top: 0, left: 8,
            color: dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)',
            background: dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)',
            edge: dark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.4)', edgeReceivesPointer: 'none',
            clip: 'polygon(0px 0px, 100% 0px, 100% 100%, 50% 82%, 0px 100%)', svg: 'm20 6-11 11-5-5' });
          assert.equal(await host.locator('.iruda-youtube-watched-badge').count(), 0, 'no separate watched capsule');
          await assertRibbonIsMark(ribbon);
        }
        await page.locator('a.static').screenshot({
          path: `output/youtube-ribbon/shorts-registration-${registration}-watched-${watched}-${dark ? 'dark' : 'light'}.png`,
        });
      }
    }

    // Edited notes change only the ribbon.
    await worker.evaluate(() => chrome.storage.local.set({ yt_watched_enabled: true }));
    await setNotes('no links');
    await page.waitForFunction(() => document.querySelectorAll('.iruda-youtube-register-ribbon').length === 0);
    assert.equal(await page.locator('.iruda-youtube-watched-badge').count(), 0);
    await setNotes(videoNote(['abcdefghijk']));
    await page.waitForFunction(() => document.querySelectorAll('.iruda-youtube-register-ribbon').length === 3);
    assert.equal(await page.locator('.iruda-youtube-watched-overlay').count(), 0);
    await page.locator('a.static').evaluate(el => { el.href = '/shorts/ZYXWVUTSRQ_'; document.dispatchEvent(new Event('yt-navigate-finish')); });
    await page.waitForFunction(() => !document.querySelector('a.static .iruda-youtube-register-ribbon'));
    await page.locator('a.static').evaluate(el => { el.href = '/shorts/abcdefghijk'; document.dispatchEvent(new Event('yt-navigate-finish')); });
    await page.locator('a.static .iruda-youtube-register-ribbon').waitFor();
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'en' } }));
    await page.waitForFunction(() => [...document.querySelectorAll('.iruda-youtube-register-ribbon')]
      .filter(ribbon => ribbon.getAttribute('aria-label') === 'In your notes').length === 3);
    await assertRibbonIsMark(ribbons.first(), 'In your notes');

    // Legacy Watch changes cannot affect ribbons or add visuals.
    await worker.evaluate(() => chrome.storage.local.set({ ytwl_watched_ids: [] }));
    await page.waitForFunction(() => document.querySelectorAll('.iruda-youtube-watched-badge, .iruda-youtube-watched-overlay').length === 0);
    assert.equal(await ribbons.count(), 3);
    await worker.evaluate(() => chrome.storage.local.set({ ytwl_watched_ids: ['abcdefghijk'], yt_watched_enabled: false, options: { lang: 'ko' } }));
    await page.waitForFunction(() => document.querySelectorAll('.iruda-youtube-watched-overlay').length === 0
      && [...document.querySelectorAll('.iruda-youtube-register-ribbon')].filter(ribbon => ribbon.getAttribute('aria-label') === '노트에 있는 영상').length === 3);
    assert.deepEqual(await worker.evaluate(async () => (await chrome.storage.local.get('ytwl_watched_ids')).ytwl_watched_ids), ['abcdefghijk'],
      'note changes and feature toggles preserve manual watched history');

    // Check the actual ribbon fill in both page themes and on both image extremes, including the notch.
    await worker.evaluate(() => chrome.storage.local.set({ yt_iruda_registration_overlay_mode: 'none' }));
    await page.waitForFunction(() => !document.querySelector('.iruda-youtube-registration-overlay'));
    const luminance = channels => channels.slice(0, 3).map(value => {
      const s = value / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    for (const dark of [false, true]) {
      await page.evaluate(value => document.documentElement.toggleAttribute("dark", value), dark);
      for (const selector of ["#search-card a", "a.modern", "a.static"]) {
        const ribbon = page.locator(selector).locator(".iruda-youtube-register-ribbon");
        const paint = await ribbon.evaluate(element => {
          const rect = element.getBoundingClientRect();
          const host = element.parentElement.getBoundingClientRect();
          return { background: getComputedStyle(element, '::before').backgroundColor, color: getComputedStyle(element).color,
            fits: rect.left >= host.left && rect.right <= host.right };
        });
        const background = paint.background.match(/[\d.]+/g).map(Number);
        const foreground = paint.color.match(/[\d.]+/g).map(Number);
        assert.equal(background[3] ?? 1, 1, "the ribbon background stays opaque");
        assert.equal(foreground[3] ?? 1, 1);
        const levels = [luminance(background), luminance(foreground)].sort((a, b) => a - b);
        assert.ok((levels[1] + 0.05) / (levels[0] + 0.05) >= 7, "the check mark has strong contrast");
        assert.ok(paint.fits, "the ribbon fits narrow Shorts cards");
      }
      const host = page.locator('a.modern'), ribbon = host.locator('.iruda-youtube-register-ribbon');
      for (const background of ['#fafafa', '#101010']) {
        await host.evaluate((element, value) => { element.style.background = value; }, background);
        const { data, info } = await sharp(await ribbon.screenshot()).raw().toBuffer({ resolveWithObject: true });
        const channel = (x, y) => data[(y * info.width + x) * info.channels];
        const fill = dark ? 255 : 0;
        assert.equal(channel(2, 24), fill, 'the interior keeps the pure theme color');
        assert.equal(channel(0, 24), dark ? 166 : 102, 'the 1px side outline is painted');
        assert.ok([34, 35, 36].some(y => channel(16, y) > 0 && channel(16, y) < 240), 'the V-shaped notch has a visible stroke');
        await host.screenshot({ path: `output/youtube-ribbon/outline-${dark ? 'dark' : 'light'}-on-${background === '#fafafa' ? 'light' : 'dark'}.png` });
      }
    }
  } finally {
    await context.close();
    assert.ok(path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(profile, { recursive: true, force: true });
  }
});
