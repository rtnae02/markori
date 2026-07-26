export type YoutubeWatchedOverlayMode = "none" | "dim" | "full";

export type YoutubeFeaturePreferences = {
  folderEnabled: boolean;
  watchedEnabled: boolean;
  watchedOverlayMode: YoutubeWatchedOverlayMode;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalizeYoutubeFeaturePreferences(
  value: unknown,
): YoutubeFeaturePreferences {
  const candidate = isRecord(value) ? value : {};
  const overlayMode = candidate.watchedOverlayMode;

  return {
    folderEnabled:
      typeof candidate.folderEnabled === "boolean"
        ? candidate.folderEnabled
        : false,
    watchedEnabled:
      typeof candidate.watchedEnabled === "boolean"
        ? candidate.watchedEnabled
        : false,
    watchedOverlayMode:
      overlayMode === "none"
      || overlayMode === "dim"
      || overlayMode === "full"
        ? overlayMode
        : "full",
  };
}

export function getDefaultYoutubeFeaturePreferences(): YoutubeFeaturePreferences {
  return {
    folderEnabled: false,
    watchedEnabled: false,
    watchedOverlayMode: "full",
  };
}
