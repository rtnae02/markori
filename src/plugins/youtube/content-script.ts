import { mountYoutubeClean } from "./runtime/clean";
import { mountYoutubeScreenshot } from "./runtime/screenshot";
import { mountYoutubeShortsToWatch } from "./runtime/shorts-to-watch";
import { mountYoutubeTranscript } from "./runtime/transcript";
import { mountYoutubeTranscriptBridge } from "./runtime/transcript-bridge";
import { mountYoutubeRegistration } from "./runtime/registration";
import { mountYoutubeUrlSelector } from "./runtime/url-selector";
import {
  YOUTUBE_REGISTRATION_ENABLED_KEY,
  YOUTUBE_CLEAN_ENABLED_KEY,
  YOUTUBE_SCREENSHOT_ENABLED_KEY,
  YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY,
  YOUTUBE_TRANSCRIPT_ENABLED_KEY,
  YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY,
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
const TRANSCRIPT_EXPORT_QUERY = "iruda_transcript_export";
const STARTUP_SYNC_RETRY_DELAYS = [250, 1_000, 3_000] as const;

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
  const transcriptExportContext = new URL(location.href).searchParams.get(
    TRANSCRIPT_EXPORT_QUERY,
  ) === "1";
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeContentRuntime?: ContentRuntime;
  };

  runtimeGlobal[CONTENT_RUNTIME_KEY as "__irudaYoutubeContentRuntime"]
    ?.destroy();

  const features: Record<
    | "registration"
    | "urlSelector"
    | "shortsToWatch"
    | "clean"
    | "screenshot"
    | "transcript"
    | "transcriptBridge",
    FeatureRuntime
  > = {
    registration: { enabled: false, cleanup: null, mount: mountYoutubeRegistration },
    urlSelector: { enabled: true, cleanup: null, mount: mountYoutubeUrlSelector },
    // Transcript export needs this bridge even
    // when the main Transcript capability is disabled.
    transcriptBridge: {
      enabled: true,
      cleanup: null,
      mount: mountYoutubeTranscriptBridge,
    },
    shortsToWatch: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeShortsToWatch,
    },
    clean: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeClean,
    },
    screenshot: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeScreenshot,
    },
    transcript: {
      enabled: false,
      cleanup: null,
      mount: mountYoutubeTranscript,
    },
  };

  let language: YoutubeRuntimeLanguage = "ko";
  let destroyed = false;
  let syncGeneration = 0;
  let syncChain = Promise.resolve();
  const startupSyncTimers = new Set<number>();

  const unmount = (feature: FeatureRuntime) => {
    const cleanup = feature.cleanup;
    feature.cleanup = null;
    try {
      cleanup?.();
    } catch {
      // A broken cleanup must not block the remaining feature lifecycle.
    }
  };

  const performSync = async () => {
    const generation = ++syncGeneration;
    const stored = await readYoutubeStorage([
      YOUTUBE_REGISTRATION_ENABLED_KEY,
      YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY,
      YOUTUBE_CLEAN_ENABLED_KEY,
      YOUTUBE_SCREENSHOT_ENABLED_KEY,
      YOUTUBE_TRANSCRIPT_ENABLED_KEY,
      YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY,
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

    features.registration.enabled = !transcriptExportContext && normalizeBoolean(
      stored[YOUTUBE_REGISTRATION_ENABLED_KEY],
      false,
    );
    features.shortsToWatch.enabled = !transcriptExportContext
      && normalizeBoolean(stored[YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY], false);
    features.clean.enabled = !transcriptExportContext && normalizeBoolean(
      stored[YOUTUBE_CLEAN_ENABLED_KEY],
      false,
    );
    features.screenshot.enabled = !transcriptExportContext && normalizeBoolean(
      stored[YOUTUBE_SCREENSHOT_ENABLED_KEY],
      false,
    );
    const transcriptEnabled = !transcriptExportContext && (
      normalizeBoolean(stored[YOUTUBE_TRANSCRIPT_ENABLED_KEY], false)
      // One-way compatibility for the former standalone Actions toggle.
      || normalizeBoolean(
        stored[YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY],
        false,
      )
    );
    features.transcript.enabled = transcriptEnabled;
    features.transcriptBridge.enabled = true;
    features.urlSelector.enabled = !transcriptExportContext;

    for (const feature of Object.values(features)) {
      if (!feature.enabled) {
        unmount(feature);
        continue;
      }

      if (languageChanged) {
        unmount(feature);
      }

      if (!feature.cleanup) {
        try {
          const cleanup = await feature.mount(language);
          if (destroyed || generation !== syncGeneration || !feature.enabled) {
            try {
              cleanup();
            } catch {
              // Stale feature cleanup is best effort during a newer sync.
            }
            continue;
          }
          feature.cleanup = cleanup;
        } catch {
          // Feature startup is isolated, so an earlier optional feature cannot
          // suppress Transcript. The bounded startup resync and page lifecycle
          // resync below retry without requiring a Side Panel toggle.
          feature.cleanup = null;
        }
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

  const scheduleSync = (delay: number) => {
    const timer = window.setTimeout(() => {
      startupSyncTimers.delete(timer);
      if (!destroyed) void sync();
    }, delay);
    startupSyncTimers.add(timer);
  };

  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    if (
      changes[YOUTUBE_REGISTRATION_ENABLED_KEY]
      || changes[YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY]
      || changes[YOUTUBE_CLEAN_ENABLED_KEY]
      || changes[YOUTUBE_SCREENSHOT_ENABLED_KEY]
      || changes[YOUTUBE_TRANSCRIPT_ENABLED_KEY]
      || changes[YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY]
      || changes[EXTENSION_OPTIONS_KEY]
    ) {
      void sync();
    }
  });

  const handlePageLifecycle = () => {
    if (!destroyed) void sync();
  };
  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") handlePageLifecycle();
  };
  window.addEventListener("pageshow", handlePageLifecycle, true);
  window.addEventListener("yt-navigate-finish", handlePageLifecycle, true);
  document.addEventListener("visibilitychange", handleVisibilityChange, true);

  const destroy = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    syncGeneration += 1;
    for (const timer of startupSyncTimers) window.clearTimeout(timer);
    startupSyncTimers.clear();
    unsubscribeStorage();
    window.removeEventListener("pageshow", handlePageLifecycle, true);
    window.removeEventListener("yt-navigate-finish", handlePageLifecycle, true);
    document.removeEventListener(
      "visibilitychange",
      handleVisibilityChange,
      true,
    );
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
  for (const delay of STARTUP_SYNC_RETRY_DELAYS) scheduleSync(delay);
}
