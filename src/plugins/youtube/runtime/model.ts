export const YOUTUBE_FOLDER_ENABLED_KEY = "plugin_youtube_enabled";
export const YOUTUBE_FOLDER_STATE_KEY = "yt_folder_state_v1";
export const YOUTUBE_WATCHED_ENABLED_KEY = "yt_watched_enabled";
export const YOUTUBE_WATCHED_IDS_KEY = "ytwl_watched_ids";
export const YOUTUBE_WATCHED_OVERLAY_KEY = "ytwl_overlay_mode";

export type YoutubeRuntimeLanguage = "ko" | "en";
export type YoutubeWatchedOverlayMode = "none" | "dim" | "full";

export type YoutubeFolder = {
  id: string;
  name: string;
  createdAt: number;
};

export type YoutubeChannel = {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
};

export type YoutubeFolderState = {
  version: 1;
  folders: YoutubeFolder[];
  assignments: Record<string, string>;
  channels: Record<string, YoutubeChannel>;
};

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

export function normalizeWatchedOverlayMode(
  value: unknown,
): YoutubeWatchedOverlayMode {
  return value === "none" || value === "dim" || value === "full"
    ? value
    : "full";
}

export function isYoutubeVideoId(value: unknown): value is string {
  return /^[A-Za-z0-9_-]{11}$/.test(String(value ?? "").trim());
}

export function normalizeWatchedIds(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }

  return Array.from(
    new Set(
      value
        .map((item) => String(item ?? "").trim())
        .filter(isYoutubeVideoId),
    ),
  );
}

export function youtubeVideoIdFromUrl(
  href: string,
  base = "https://www.youtube.com/",
) {
  try {
    const url = new URL(href, base);
    const shortsMatch = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})/);

    if (shortsMatch?.[1]) {
      return shortsMatch[1];
    }

    const videoId = url.searchParams.get("v");
    return isYoutubeVideoId(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

export function normalizeYoutubeChannelUrl(
  value: unknown,
  channelId: string,
) {
  const fallback = `https://www.youtube.com/channel/${channelId}`;

  try {
    const url = new URL(String(value ?? ""), "https://www.youtube.com/");
    if (
      url.protocol !== "https:"
      || url.hostname !== "www.youtube.com"
      || !(
        url.pathname.startsWith("/channel/")
        || url.pathname.startsWith("/@")
      )
    ) {
      return fallback;
    }
    return url.toString();
  } catch {
    return fallback;
  }
}

export function normalizeYoutubeThumbnailUrl(value: unknown) {
  if (!String(value ?? "").trim()) {
    return "";
  }

  try {
    const url = new URL(String(value ?? ""), "https://www.youtube.com/");
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeFolder(value: unknown): YoutubeFolder | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = String(value.id ?? "").trim();
  const name = String(value.name ?? "").trim().slice(0, 60);
  const createdAt = Number(value.createdAt);

  if (!id || !name) {
    return null;
  }

  return {
    id,
    name,
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
  };
}

function normalizeChannel(value: unknown): YoutubeChannel | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = String(value.id ?? "").trim();
  const title = String(value.title ?? "").trim().slice(0, 200);

  if (!/^UC[A-Za-z0-9_-]+$/.test(id)) {
    return null;
  }

  return {
    id,
    title: title || id,
    url: normalizeYoutubeChannelUrl(value.url, id),
    thumbnailUrl: normalizeYoutubeThumbnailUrl(value.thumbnailUrl),
  };
}

export function getEmptyYoutubeFolderState(): YoutubeFolderState {
  return {
    version: 1,
    folders: [],
    assignments: {},
    channels: {},
  };
}

export function normalizeYoutubeFolderState(value: unknown): YoutubeFolderState {
  if (!isRecord(value)) {
    return getEmptyYoutubeFolderState();
  }

  const folderList = Array.isArray(value.folders)
    ? value.folders.map(normalizeFolder).filter((folder) => folder !== null)
    : [];
  const folders = Array.from(
    new Map(folderList.map((folder) => [folder.id, folder])).values(),
  );
  const folderIds = new Set(folders.map((folder) => folder.id));
  const channels: Record<string, YoutubeChannel> = {};

  if (isRecord(value.channels)) {
    for (const channelValue of Object.values(value.channels)) {
      const channel = normalizeChannel(channelValue);
      if (channel) {
        channels[channel.id] = channel;
      }
    }
  }

  const assignments: Record<string, string> = {};
  if (isRecord(value.assignments)) {
    for (const [channelId, folderIdValue] of Object.entries(value.assignments)) {
      const folderId = String(folderIdValue ?? "");
      if (channels[channelId] && folderIds.has(folderId)) {
        assignments[channelId] = folderId;
      }
    }
  }

  return {
    version: 1,
    folders,
    assignments,
    channels,
  };
}
