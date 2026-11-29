export const YOUTUBE_TRANSCRIPT_SETTINGS_KEY = "yt_transcript_settings_v1";
export const MAX_YOUTUBE_TRANSCRIPT_PROMPTS = 5;
export const MAX_YOUTUBE_TRANSCRIPT_PROMPT_LENGTH = 5_000;

export type YoutubeTranscriptPromptPosition = "top" | "bottom";

export type YoutubeTranscriptSettings = {
  version: 1;
  showTimestamps: boolean;
  showTitle: boolean;
  showUrl: boolean;
  showDate: boolean;
  showChannel: boolean;
  promptEnabled: boolean;
  promptPosition: YoutubeTranscriptPromptPosition;
  prompts: string[];
  selectedPromptIndex: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePrompt(value: unknown) {
  return String(value ?? "")
    .trim()
    .slice(0, MAX_YOUTUBE_TRANSCRIPT_PROMPT_LENGTH);
}

export function getDefaultYoutubeTranscriptSettings(): YoutubeTranscriptSettings {
  return {
    version: 1,
    showTimestamps: false,
    showTitle: true,
    showUrl: false,
    showDate: true,
    showChannel: true,
    promptEnabled: false,
    promptPosition: "bottom",
    prompts: [],
    selectedPromptIndex: -1,
  };
}

export function normalizeYoutubeTranscriptSettings(
  value: unknown,
): YoutubeTranscriptSettings {
  const candidate = isRecord(value) ? value : {};
  const prompts = Array.isArray(candidate.prompts)
    ? candidate.prompts
      .map(normalizePrompt)
      .filter(Boolean)
      .slice(0, MAX_YOUTUBE_TRANSCRIPT_PROMPTS)
    : [];
  const requestedIndex = Number(candidate.selectedPromptIndex);
  const selectedPromptIndex = Number.isInteger(requestedIndex)
    && requestedIndex >= 0
    && requestedIndex < prompts.length
    ? requestedIndex
    : prompts.length > 0 ? 0 : -1;

  return {
    version: 1,
    showTimestamps: candidate.showTimestamps === true,
    showTitle: candidate.showTitle !== false,
    showUrl: candidate.showUrl === true,
    showDate: candidate.showDate !== false,
    showChannel: candidate.showChannel !== false,
    promptEnabled: candidate.promptEnabled === true,
    promptPosition: candidate.promptPosition === "top" ? "top" : "bottom",
    prompts,
    selectedPromptIndex,
  };
}

export function selectedYoutubeTranscriptPrompt(
  settings: YoutubeTranscriptSettings,
) {
  if (!settings.promptEnabled || settings.selectedPromptIndex < 0) {
    return "";
  }
  return settings.prompts[settings.selectedPromptIndex] ?? "";
}
