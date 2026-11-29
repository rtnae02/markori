import { getChromeExtensionApi, type ChromeLike } from "./extension.ts";

export const WATCHED_CLEANUP_KEY = "iruda_youtube_watched_cleanup_v1";

const RETIRED_WATCHED_KEYS = [
  "yt_watched_enabled",
  "ytwl_watched_ids",
  "ytwl_default_state",
  "ytwl_overlay_mode",
];

/** One-time removal of retired Watch records and settings; never clear the shared storage area. */
export async function cleanupYoutubeWatched(
  api: ChromeLike | undefined = getChromeExtensionApi(),
): Promise<{ status: "complete" | "already-complete" | "unavailable"; removed: number }> {
  const storage = api?.storage?.local;
  if (!storage?.get || !storage.set || !storage.remove) {
    return { status: "unavailable", removed: 0 };
  }
  const { get, set, remove } = storage;
  const checkError = () => {
    const message = api?.runtime?.lastError?.message;
    return message ? new Error(`watched_cleanup_failed: ${message}`) : null;
  };
  const read = (keys: string | string[]) => new Promise<Record<string, unknown>>((resolve, reject) => {
    get.call(storage, keys, items => {
      const error = checkError();
      if (error) reject(error);
      else resolve(items);
    });
  });

  if ((await read(WATCHED_CLEANUP_KEY))[WATCHED_CLEANUP_KEY] === true) {
    return { status: "already-complete", removed: 0 };
  }
  const keys = Object.keys(await read(RETIRED_WATCHED_KEYS)).filter(key => RETIRED_WATCHED_KEYS.includes(key));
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
    set.call(storage, { [WATCHED_CLEANUP_KEY]: true }, () => {
      const error = checkError();
      if (error) reject(error);
      else resolve();
    });
  });
  return { status: "complete", removed: keys.length };
}
