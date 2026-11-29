import { getChromeExtensionApi, type ChromeLike } from "./extension.ts";

export const TRANSCRIPT_HISTORY_CLEANUP_KEY = "iruda_youtube_transcript_history_cleanup_v1";

function isRetiredTranscriptHistoryKey(key: string) {
  return key === "yt_transcript_extracted_ids"
    || key === "yt_transcript_badge_actions_v1"
    || /^yt_transcript_shorts_copied_v1:[A-Za-z0-9_-]{11}$/.test(key);
}

/** One-time removal of retired copy history; never clear the shared storage area. */
export async function cleanupYoutubeTranscriptHistory(
  api: ChromeLike | undefined = getChromeExtensionApi(),
): Promise<{ status: "complete" | "already-complete" | "unavailable"; removed: number }> {
  const storage = api?.storage?.local;
  if (!storage?.get || !storage.set || !storage.remove) {
    return { status: "unavailable", removed: 0 };
  }
  const { get, set, remove } = storage;
  const checkError = () => {
    const message = api?.runtime?.lastError?.message;
    return message ? new Error(`transcript_history_cleanup_failed: ${message}`) : null;
  };
  const read = (keys: string | null) => new Promise<Record<string, unknown>>((resolve, reject) => {
    get.call(storage, keys, items => {
      const error = checkError();
      if (error) reject(error);
      else resolve(items);
    });
  });

  if ((await read(TRANSCRIPT_HISTORY_CLEANUP_KEY))[TRANSCRIPT_HISTORY_CLEANUP_KEY] === true) {
    return { status: "already-complete", removed: 0 };
  }
  const keys = Object.keys(await read(null)).filter(isRetiredTranscriptHistoryKey);
  if (keys.length) {
    await new Promise<void>((resolve, reject) => {
      remove.call(storage, keys, () => {
        const error = checkError();
        if (error) reject(error);
        else resolve();
      });
    });
  }
  // Commit only after removal succeeds. A failed attempt retries on worker restart.
  await new Promise<void>((resolve, reject) => {
    set.call(storage, { [TRANSCRIPT_HISTORY_CLEANUP_KEY]: true }, () => {
      const error = checkError();
      if (error) reject(error);
      else resolve();
    });
  });
  return { status: "complete", removed: keys.length };
}
