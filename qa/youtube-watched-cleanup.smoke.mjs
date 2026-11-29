import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { waitForTranscriptHistoryCleanup, waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';

test('extension startup deletes legacy Watch history and settings while preserving Iruda registrations', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-watched-cleanup-'));
  const extension = path.resolve('dist');
  const launch = () => chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  let context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await waitForTranscriptHistoryCleanup(worker);
    await waitForWatchedCleanup(worker);
    const marker = 'iruda_youtube_watched_cleanup_v1';
    const before = await worker.evaluate(async marker => {
      await chrome.storage.local.set({
        yt_registration_enabled: false, yt_watched_enabled: true,
        ytwl_watched_ids: ['abcdefghijk', 'ZYXWVUTSRQ_'], ytwl_default_state: 'watched', ytwl_overlay_mode: 'full',
        yt_iruda_noted_index_v1: { version: 1, profileId: 'youtube-note:keep', revision: '42', videoIds: ['abcdefghijk'] },
        yt_iruda_youtube_note_connected: true, yt_iruda_noted_auto_sync: true,
        yt_transcript_settings_v1: { prompts: ['Keep this prompt'], showTitle: true },
        yt_shorts_to_watch_enabled: true, options: { lang: 'ko', themeMode: 'dark' },
        ytwl_unrelated: { keep: true },
      });
      await chrome.storage.local.remove(marker);
      return chrome.storage.local.get(null);
    }, marker);
    await context.close();
    context = await launch();
    const newWorker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await waitForWatchedCleanup(newWorker);
    const expected = { ...before, [marker]: true };
    for (const key of ['yt_watched_enabled', 'ytwl_watched_ids', 'ytwl_default_state', 'ytwl_overlay_mode']) delete expected[key];
    assert.deepEqual(await newWorker.evaluate(() => chrome.storage.local.get(null)), expected);
  } finally {
    await context.close();
    assert.equal(path.dirname(path.resolve(profile)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(profile).startsWith('iruda-watched-cleanup-'));
    await rm(profile, { recursive: true, force: true });
  }
});
