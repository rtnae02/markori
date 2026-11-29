export const YOUTUBE_REGISTRATION_ENABLED_KEY = "yt_registration_enabled";
export const YOUTUBE_SHORTS_TO_WATCH_ENABLED_KEY =
  "yt_shorts_to_watch_enabled";
export const YOUTUBE_CLEAN_ENABLED_KEY = "plugin_youtube_clean_enabled";
export const YOUTUBE_CLEAN_HIDE_SHORTS_KEY = "hideShorts";
export const YOUTUBE_CLEAN_HIDE_COMMENTS_KEY = "hideComments";
export const YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY = "hideHomePage";
export const YOUTUBE_CLEAN_HIDE_RELATED_KEY = "hideRelated";
export const YOUTUBE_SCREENSHOT_ENABLED_KEY = "yt_screenshot_enabled";
export const YOUTUBE_TRANSCRIPT_ENABLED_KEY = "yt_transcript_enabled";
// Read-only compatibility alias for users who enabled the former standalone
// Transcript Actions card before it was merged into YouTube Transcript.
export const YOUTUBE_TRANSCRIPT_ACTIONS_ENABLED_KEY =
  "yt_transcript_actions_enabled";
export type YoutubeRuntimeLanguage = "ko" | "en";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeYoutubeLanguage(value: unknown): YoutubeRuntimeLanguage {
  if (isRecord(value) && value.lang === "en") {
    return "en";
  }

  return "ko";
}

export function isYoutubeVideoId(value: unknown): value is string {
  return /^[A-Za-z0-9_-]{11}$/.test(String(value ?? "").trim());
}

export function youtubeVideoIdFromUrl(
  href: string,
  base = "https://www.youtube.com/",
) {
  try {
    const url = new URL(href, base);

    // youtu.be/ID — 공유 버튼이 기본으로 뱉는 형태. 외부에서 들어오는 URL(노트 문서 등)에 많다.
    if (/(^|\.)youtu\.be$/i.test(url.hostname)) {
      const shortId = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
      return isYoutubeVideoId(shortId) ? shortId : null;
    }

    const pathMatch = url.pathname.match(
      /^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})(?:\/|$)/,
    );

    if (pathMatch?.[1]) {
      return pathMatch[1];
    }

    const videoId = url.searchParams.get("v");
    return isYoutubeVideoId(videoId) ? videoId : null;
  } catch {
    return null;
  }
}
