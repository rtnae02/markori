import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { waitForTranscriptHistoryCleanup, waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';

test('extension startup removes only old transcript history while all features are disabled', { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-transcript-cleanup-'));
  const extension = path.resolve('dist');
  const launch = () => chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  let context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await waitForWatchedCleanup(worker);
    await waitForTranscriptHistoryCleanup(worker);
    const marker = 'iruda_youtube_transcript_history_cleanup_v1';
    const before = await worker.evaluate(async marker => {
      await chrome.storage.local.set({
        yt_registration_enabled: false, yt_watched_enabled: false, yt_transcript_enabled: false,
        yt_iruda_noted_index_v1: { version: 1, profileId: 'youtube-note:keep', revision: '42', videoIds: ['abcdefghijk'] },
        yt_iruda_youtube_note_connected: true, yt_iruda_noted_auto_sync: true,
        ytwl_watched_ids: ['abcdefghijk', 'ZYXWVUTSRQ_'], ytwl_overlay_mode: 'dim75',
        yt_transcript_settings_v1: { prompts: ['Keep this prompt'], showTitle: true },
        options: { lang: 'ko', themeMode: 'dark' },
        yt_transcript_extracted_ids: ['abcdefghijk'],
        yt_transcript_badge_actions_v1: { abcdefghijk: 'copy' },
        'yt_transcript_shorts_copied_v1:abcdefghijk': true,
        'yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_': true,
        yt_transcript_badges_enabled: true, yt_transcript_overlay_mode: 'dim75',
      });
      await chrome.storage.local.remove(marker);
      return chrome.storage.local.get(null);
    }, marker);
    // Reopen the same persistent profile to run the worker against existing storage.
    await context.close();
    context = await launch();
    const newWorker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    await waitForTranscriptHistoryCleanup(newWorker);
    const after = await newWorker.evaluate(() => chrome.storage.local.get(null));
    const expected = { ...before, [marker]: true };
    for (const key of ['yt_transcript_extracted_ids', 'yt_transcript_badge_actions_v1',
      'yt_transcript_shorts_copied_v1:abcdefghijk', 'yt_transcript_shorts_copied_v1:ZYXWVUTSRQ_']) delete expected[key];
    assert.deepEqual(after, expected, 'registration, watched history, settings and unrelated keys remain byte-for-byte equivalent');
  } finally {
    await context.close();
    assert.ok(path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep));
    await rm(profile, { recursive: true, force: true });
  }
});
