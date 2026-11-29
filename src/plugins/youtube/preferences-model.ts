export type YoutubeRegistrationOverlayMode = "none" | "dim" | "black";

export function normalizeYoutubeRegistrationOverlayMode(value: unknown): YoutubeRegistrationOverlayMode {
  return value === "none" || value === "dim" ? value : "black";
}

export type YoutubeFeaturePreferences = {
  registrationEnabled: boolean;
  registrationOverlayMode: YoutubeRegistrationOverlayMode;
  shortsToWatchEnabled: boolean;
  cleanEnabled: boolean;
  cleanHideShorts: boolean;
  cleanHideComments: boolean;
  cleanHideHomeFeed: boolean;
  cleanHideRelated: boolean;
  screenshotEnabled: boolean;
  transcriptEnabled: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalizeYoutubeFeaturePreferences(
  value: unknown,
): YoutubeFeaturePreferences {
  const candidate = isRecord(value) ? value : {};

  return {
    registrationEnabled: candidate.registrationEnabled === true,
    registrationOverlayMode: normalizeYoutubeRegistrationOverlayMode(candidate.registrationOverlayMode),
    shortsToWatchEnabled:
      typeof candidate.shortsToWatchEnabled === "boolean"
        ? candidate.shortsToWatchEnabled
        : false,
    cleanEnabled:
      typeof candidate.cleanEnabled === "boolean"
        ? candidate.cleanEnabled
        : false,
    cleanHideShorts:
      typeof candidate.cleanHideShorts === "boolean"
        ? candidate.cleanHideShorts
        : false,
    cleanHideComments:
      typeof candidate.cleanHideComments === "boolean"
        ? candidate.cleanHideComments
        : false,
    cleanHideHomeFeed:
      typeof candidate.cleanHideHomeFeed === "boolean"
        ? candidate.cleanHideHomeFeed
        : false,
    cleanHideRelated:
      typeof candidate.cleanHideRelated === "boolean"
        ? candidate.cleanHideRelated
        : false,
    screenshotEnabled:
      typeof candidate.screenshotEnabled === "boolean"
        ? candidate.screenshotEnabled
        : false,
    // Merge the former thumbnail-action toggle into YouTube Transcript.
    transcriptEnabled:
      candidate.transcriptEnabled === true
      || candidate.transcriptActionsEnabled === true,
  };
}

export function getDefaultYoutubeFeaturePreferences(): YoutubeFeaturePreferences {
  return {
    registrationEnabled: false,
    registrationOverlayMode: "black",
    shortsToWatchEnabled: false,
    cleanEnabled: false,
    cleanHideShorts: false,
    cleanHideComments: false,
    cleanHideHomeFeed: false,
    cleanHideRelated: false,
    screenshotEnabled: false,
    transcriptEnabled: false,
  };
}
