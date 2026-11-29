// Legacy-data fixtures must run after the real startup migration completes.
export async function waitForTranscriptHistoryCleanup(worker) {
  await worker.evaluate(async () => {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if ((await chrome.storage.local.get('iruda_youtube_transcript_history_cleanup_v1')).iruda_youtube_transcript_history_cleanup_v1 === true) return;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw new Error('Transcript history startup cleanup did not complete');
  });
}

export async function waitForWatchedCleanup(worker) {
  await worker.evaluate(async () => {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if ((await chrome.storage.local.get('iruda_youtube_watched_cleanup_v1')).iruda_youtube_watched_cleanup_v1 === true) return;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    throw new Error('Watch startup cleanup did not complete');
  });
}
