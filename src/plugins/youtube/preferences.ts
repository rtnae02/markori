import {
  callChromeMethod,
  getChromeExtensionApi,
} from "../../lib/extension.ts";
import {
  getDefaultYoutubeFeaturePreferences,
  normalizeYoutubeFeaturePreferences,
  type YoutubeFeaturePreferences,
} from "./preferences-model.ts";

export {
  getDefaultYoutubeFeaturePreferences,
  normalizeYoutubeFeaturePreferences,
};
export type {
  YoutubeFeaturePreferences,
};

export const YOUTUBE_REGISTRATION_ENABLED_KEY = "yt_registration_enabled";
export const YOUTUBE_REGISTRATION_OVERLAY_KEY = "yt_iruda_registration_overlay_mode";
export const YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY =
  "yt_shorts_to_watch_enabled";
export const YOUTUBE_CLEAN_ENABLED_KEY = "plugin_youtube_clean_enabled";
export const YOUTUBE_CLEAN_HIDE_SHORTS_KEY = "hideShorts";
export const YOUTUBE_CLEAN_HIDE_COMMENTS_KEY = "hideComments";
export const YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY = "hideHomePage";
export const YOUTUBE_CLEAN_HIDE_RELATED_KEY = "hideRelated";
export const YOUTUBE_SCREENSHOT_ENABLED_KEY = "yt_screenshot_enabled";
export const YOUTUBE_TRANSCRIPT_ENABLED_KEY = "yt_transcript_enabled";
// Legacy mirror kept so existing Transcript Actions users migrate without
// losing their enabled state. New UI and runtime use transcriptEnabled only.
export const YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY =
  "yt_transcript_actions_enabled";

const YOUTUBE_LOCAL_MIRROR_KEY = "iruda-youtube-preferences";
// Each UI field owns only its storage key. Transcript output settings belong
// to the transcript runtime and are never part of a feature-toggle save.
const PREFERENCE_STORAGE_KEYS = {
  registrationEnabled: YOUTUBE_REGISTRATION_ENABLED_KEY,
  registrationOverlayMode: YOUTUBE_REGISTRATION_OVERLAY_KEY,
  shortsToWatchEnabled: YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY,
  cleanEnabled: YOUTUBE_CLEAN_ENABLED_KEY,
  cleanHideShorts: YOUTUBE_CLEAN_HIDE_SHORTS_KEY,
  cleanHideComments: YOUTUBE_CLEAN_HIDE_COMMENTS_KEY,
  cleanHideHomeFeed: YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY,
  cleanHideRelated: YOUTUBE_CLEAN_HIDE_RELATED_KEY,
  screenshotEnabled: YOUTUBE_SCREENSHOT_ENABLED_KEY,
  transcriptEnabled: YOUTUBE_TRANSCRIPT_ENABLED_KEY,
} satisfies Record<keyof YoutubeFeaturePreferences, string>;
const YOUTUBE_PREFERENCE_STORAGE_KEYS = [
  ...Object.values(PREFERENCE_STORAGE_KEYS),
  YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY,
];

function preferencesFromStorageItems(items: Record<string, unknown>): YoutubeFeaturePreferences {
  return normalizeYoutubeFeaturePreferences({
    ...Object.fromEntries(Object.entries(PREFERENCE_STORAGE_KEYS).map(
      ([field, key]) => [field, items[key]],
    )),
    transcriptActionsEnabled: items[YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY],
  });
}

function readLocalPreferences() {
  if (typeof window === "undefined") {
    return getDefaultYoutubeFeaturePreferences();
  }

  try {
    return normalizeYoutubeFeaturePreferences(
      JSON.parse(
        window.localStorage.getItem(YOUTUBE_LOCAL_MIRROR_KEY) ?? "{}",
      ),
    );
  } catch {
    return getDefaultYoutubeFeaturePreferences();
  }
}

function writeLocalPreferences(preferences: YoutubeFeaturePreferences) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    YOUTUBE_LOCAL_MIRROR_KEY,
    JSON.stringify(preferences),
  );
}

async function readChromePreferences() {
  const chromeApi = getChromeExtensionApi();
  const storage = chromeApi?.storage?.local;

  if (!storage?.get) {
    return null;
  }

  return await new Promise<YoutubeFeaturePreferences>((resolve, reject) => {
    callChromeMethod(
      storage,
      storage.get,
      [...YOUTUBE_PREFERENCE_STORAGE_KEYS],
      (items: Record<string, unknown>) => {
        const error = chromeApi?.runtime?.lastError?.message;
        if (error) { reject(new Error(error)); return; }
        resolve(preferencesFromStorageItems(items));
      },
    );
  });
}

async function writeChromePreferences(
  patch: Partial<YoutubeFeaturePreferences>,
) {
  const chromeApi = getChromeExtensionApi();
  const storage = chromeApi?.storage?.local;

  if (!storage?.set) {
    return;
  }

  const normalized = normalizeYoutubeFeaturePreferences(patch);
  const items: Record<string, unknown> = {};
  for (const field of Object.keys(PREFERENCE_STORAGE_KEYS) as (keyof YoutubeFeaturePreferences)[]) {
    if (Object.hasOwn(patch, field)) items[PREFERENCE_STORAGE_KEYS[field]] = normalized[field];
  }
  if (Object.hasOwn(patch, "transcriptEnabled")) {
    // Keep compatibility only when the user explicitly changes this toggle.
    items[YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY] = normalized.transcriptEnabled;
  }
  if (Object.keys(items).length === 0) return;

  await new Promise<void>((resolve, reject) => {
    callChromeMethod(
      storage,
      storage.set,
      items,
      () => {
        const error = chromeApi?.runtime?.lastError?.message;
        if (error) { reject(new Error(error)); return; }
        resolve();
      },
    );
  });
}

export async function loadYoutubeFeaturePreferences() {
  const preferences = (
    await readChromePreferences()
  ) ?? readLocalPreferences();
  writeLocalPreferences(preferences);
  return preferences;
}

export async function saveYoutubeFeaturePreferences(
  patch: Partial<YoutubeFeaturePreferences>,
) {
  await writeChromePreferences(patch);
  // Re-read committed storage so this result includes concurrent changes from
  // other surfaces. The no-Chrome fallback merges against the latest mirror.
  const saved = (await readChromePreferences()) ?? normalizeYoutubeFeaturePreferences({
    ...readLocalPreferences(),
    ...patch,
  });
  writeLocalPreferences(saved);
  return saved;
}

export function subscribeYoutubeFeaturePreferences(
  listener: (preferences: YoutubeFeaturePreferences) => void,
) {
  const storageChanges = getChromeExtensionApi()?.storage?.onChanged;

  if (storageChanges?.addListener) {
    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (
        areaName !== "local"
        || !YOUTUBE_PREFERENCE_STORAGE_KEYS.some((key) => changes[key])
      ) {
        return;
      }

      void readChromePreferences().then((preferences) => {
        if (!preferences) {
          return;
        }
        writeLocalPreferences(preferences);
        listener(preferences);
      }).catch(() => {
        // Keep the last confirmed state; explicit loads and saves report failures.
      });
    };

    storageChanges.addListener(handleStorageChange);
    return () => storageChanges.removeListener?.(handleStorageChange);
  }

  if (typeof window !== "undefined") {
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === YOUTUBE_LOCAL_MIRROR_KEY) {
        listener(readLocalPreferences());
      }
    };
    window.addEventListener("storage", handleStorageEvent);
    return () => window.removeEventListener("storage", handleStorageEvent);
  }

  return () => {};
}
