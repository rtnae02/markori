import { mountYoutubeFolder } from "./runtime/folder";
import { mountYoutubeWatched } from "./runtime/watched";
import {
  YOUTUBE_FOLDER_ENABLED_KEY,
  YOUTUBE_WATCHED_ENABLED_KEY,
  normalizeBoolean,
  normalizeYoutubeLanguage,
  type YoutubeRuntimeLanguage,
} from "./runtime/model";
import {
  readYoutubeStorage,
  subscribeYoutubeStorage,
} from "./runtime/chrome";

const CONTENT_RUNTIME_KEY = "__irudaYoutubeContentRuntime";
const EXTENSION_OPTIONS_KEY = "options";

type FeatureRuntime = {
  enabled: boolean;
  cleanup: (() => void) | null;
  mount: (language: YoutubeRuntimeLanguage) => Promise<() => void>;
};

type ContentRuntime = {
  destroy: () => void;
  sync: () => Promise<void>;
};

function isDesktopYoutube() {
  return location.protocol === "https:"
    && location.hostname === "www.youtube.com"
    && window.top === window;
}

if (isDesktopYoutube()) {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeContentRuntime?: ContentRuntime;
  };

  runtimeGlobal[CONTENT_RUNTIME_KEY as "__irudaYoutubeContentRuntime"]
    ?.destroy();

  const features: Record<"folder" | "watched", FeatureRuntime> = {
    folder: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeFolder,
    },
    watched: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeWatched,
    },
  };

  let language: YoutubeRuntimeLanguage = "ko";
  let destroyed = false;
  let syncGeneration = 0;
  let syncChain = Promise.resolve();

  const unmount = (feature: FeatureRuntime) => {
    feature.cleanup?.();
    feature.cleanup = null;
  };

  const performSync = async () => {
    const generation = ++syncGeneration;
    const stored = await readYoutubeStorage([
      YOUTUBE_FOLDER_ENABLED_KEY,
      YOUTUBE_WATCHED_ENABLED_KEY,
      EXTENSION_OPTIONS_KEY,
    ]);

    if (destroyed || generation !== syncGeneration) {
      return;
    }

    const nextLanguage = normalizeYoutubeLanguage(
      stored[EXTENSION_OPTIONS_KEY],
    );
    const languageChanged = nextLanguage !== language;
    language = nextLanguage;

    features.folder.enabled = normalizeBoolean(
      stored[YOUTUBE_FOLDER_ENABLED_KEY],
      false,
    );
    features.watched.enabled = normalizeBoolean(
      stored[YOUTUBE_WATCHED_ENABLED_KEY],
      false,
    );

    for (const feature of Object.values(features)) {
      if (!feature.enabled) {
        unmount(feature);
        continue;
      }

      if (languageChanged) {
        unmount(feature);
      }

      if (!feature.cleanup) {
        const cleanup = await feature.mount(language);
        if (destroyed || generation !== syncGeneration || !feature.enabled) {
          cleanup();
          continue;
        }
        feature.cleanup = cleanup;
      }
    }
  };

  const sync = () => {
    syncChain = syncChain
      .catch(() => {
        // Keep later storage changes actionable after a feature failure.
      })
      .then(performSync);
    return syncChain;
  };

  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    if (
      changes[YOUTUBE_FOLDER_ENABLED_KEY]
      || changes[YOUTUBE_WATCHED_ENABLED_KEY]
      || changes[EXTENSION_OPTIONS_KEY]
    ) {
      void sync();
    }
  });

  const destroy = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    syncGeneration += 1;
    unsubscribeStorage();
    for (const feature of Object.values(features)) {
      unmount(feature);
    }
    delete runtimeGlobal.__irudaYoutubeContentRuntime;
  };

  runtimeGlobal.__irudaYoutubeContentRuntime = {
    destroy,
    sync,
  };

  void sync();
}
