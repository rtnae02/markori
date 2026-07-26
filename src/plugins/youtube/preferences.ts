import {
  callChromeMethod,
  getChromeExtensionApi,
} from "@/lib/extension";
import {
  getDefaultYoutubeFeaturePreferences,
  normalizeYoutubeFeaturePreferences,
  type YoutubeFeaturePreferences,
  type YoutubeWatchedOverlayMode,
} from "@/plugins/youtube/preferences-model";

export {
  getDefaultYoutubeFeaturePreferences,
  normalizeYoutubeFeaturePreferences,
};
export type {
  YoutubeFeaturePreferences,
  YoutubeWatchedOverlayMode,
};

export const YOUTUBE_FOLDER_ENABLED_KEY = "plugin_youtube_enabled";
export const YOUTUBE_WATCHED_ENABLED_KEY = "yt_watched_enabled";
export const YOUTUBE_WATCHED_OVERLAY_KEY = "ytwl_overlay_mode";

const YOUTUBE_LOCAL_MIRROR_KEY = "iruda-youtube-preferences";

function preferencesFromStorageItems(
  items: Record<string, unknown>,
): YoutubeFeaturePreferences {
  return normalizeYoutubeFeaturePreferences({
    folderEnabled: items[YOUTUBE_FOLDER_ENABLED_KEY],
    watchedEnabled: items[YOUTUBE_WATCHED_ENABLED_KEY],
    watchedOverlayMode: items[YOUTUBE_WATCHED_OVERLAY_KEY],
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

  return await new Promise<YoutubeFeaturePreferences>((resolve) => {
    callChromeMethod(
      storage,
      storage.get,
      [
        YOUTUBE_FOLDER_ENABLED_KEY,
        YOUTUBE_WATCHED_ENABLED_KEY,
        YOUTUBE_WATCHED_OVERLAY_KEY,
      ],
      (items: Record<string, unknown>) => {
        void chromeApi?.runtime?.lastError;
        resolve(preferencesFromStorageItems(items));
      },
    );
  });
}

async function writeChromePreferences(
  preferences: YoutubeFeaturePreferences,
) {
  const chromeApi = getChromeExtensionApi();
  const storage = chromeApi?.storage?.local;

  if (!storage?.set) {
    return;
  }

  await new Promise<void>((resolve) => {
    callChromeMethod(
      storage,
      storage.set,
      {
        [YOUTUBE_FOLDER_ENABLED_KEY]: preferences.folderEnabled,
        [YOUTUBE_WATCHED_ENABLED_KEY]: preferences.watchedEnabled,
        [YOUTUBE_WATCHED_OVERLAY_KEY]: preferences.watchedOverlayMode,
      },
      () => {
        void chromeApi?.runtime?.lastError;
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
  await writeChromePreferences(preferences);
  return preferences;
}

export async function saveYoutubeFeaturePreferences(
  patch: Partial<YoutubeFeaturePreferences>,
) {
  const current = (
    await readChromePreferences()
  ) ?? readLocalPreferences();
  const next = normalizeYoutubeFeaturePreferences({
    ...current,
    ...patch,
  });

  writeLocalPreferences(next);
  await writeChromePreferences(next);
  return next;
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
        || !(
          changes[YOUTUBE_FOLDER_ENABLED_KEY]
          || changes[YOUTUBE_WATCHED_ENABLED_KEY]
          || changes[YOUTUBE_WATCHED_OVERLAY_KEY]
        )
      ) {
        return;
      }

      void readChromePreferences().then((preferences) => {
        if (!preferences) {
          return;
        }
        writeLocalPreferences(preferences);
        listener(preferences);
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
