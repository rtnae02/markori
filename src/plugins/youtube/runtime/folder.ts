import {
  YOUTUBE_FOLDER_STATE_KEY,
  normalizeYoutubeChannelUrl,
  normalizeYoutubeThumbnailUrl,
  normalizeYoutubeFolderState,
  type YoutubeChannel,
  type YoutubeRuntimeLanguage,
} from "./model";
import {
  readYoutubeStorage,
  subscribeYoutubeStorage,
  writeYoutubeStorage,
} from "./chrome";

const GUIDE_STYLE_ID = "iruda-youtube-folder-guide-style";
const FOLDER_HOST_ID = "iruda-youtube-folder-host";
const GUIDE_BUTTON_ATTRIBUTE = "data-iruda-youtube-folder-button";
const YOUTUBE_API_BASE = "https://www.youtube.com/youtubei/v1/";

type YoutubeConfig = {
  apiKey: string;
  clientName: string;
  clientVersion: string;
  visitorData: string;
  sessionIndex: string;
  delegatedSessionId: string;
};

type FolderCopy = {
  entry: string;
  title: string;
  close: string;
  refresh: string;
  refreshing: string;
  refreshDone: string;
  refreshFailed: string;
  addPlaceholder: string;
  add: string;
  all: string;
  unassigned: string;
  subscriptions: string;
  search: string;
  noChannels: string;
  noFolders: string;
  selectFolder: string;
  deleteFolder: string;
  deleteConfirm: (name: string) => string;
};

const COPY: Record<YoutubeRuntimeLanguage, FolderCopy> = {
  ko: {
    entry: "YouTube Folder",
    title: "YouTube Folder",
    close: "닫기",
    refresh: "구독 새로고침",
    refreshing: "구독 정보를 불러오는 중입니다.",
    refreshDone: "구독 정보를 갱신했습니다.",
    refreshFailed: "구독 정보를 불러오지 못했습니다. YouTube 로그인 상태를 확인해 주세요.",
    addPlaceholder: "새 폴더 이름",
    add: "폴더 추가",
    all: "전체",
    unassigned: "미분류",
    subscriptions: "구독 채널",
    search: "채널 검색",
    noChannels: "표시할 구독 채널이 없습니다.",
    noFolders: "먼저 폴더를 추가해 주세요.",
    selectFolder: "폴더 선택",
    deleteFolder: "폴더 삭제",
    deleteConfirm: (name) => `"${name}" 폴더를 삭제할까요? 채널은 미분류로 이동합니다.`,
  },
  en: {
    entry: "YouTube Folder",
    title: "YouTube Folder",
    close: "Close",
    refresh: "Refresh subscriptions",
    refreshing: "Loading subscriptions.",
    refreshDone: "Subscriptions refreshed.",
    refreshFailed: "Could not load subscriptions. Check your YouTube sign-in state.",
    addPlaceholder: "New folder name",
    add: "Add folder",
    all: "All",
    unassigned: "Unassigned",
    subscriptions: "Subscriptions",
    search: "Search channels",
    noChannels: "There are no subscriptions to display.",
    noFolders: "Add a folder first.",
    selectFolder: "Select folder",
    deleteFolder: "Delete folder",
    deleteConfirm: (name) => `Delete "${name}"? Its channels will become unassigned.`,
  },
};

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function readConfigText() {
  return Array.from(document.scripts)
    .map((script) => script.textContent ?? "")
    .filter((text) => text.includes("INNERTUBE"))
    .join("\n");
}

function extractConfigValue(source: string, key: string) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return source.match(new RegExp(`"${escapedKey}"\\s*:\\s*"([^"]+)"`))?.[1] ?? "";
}

function readYoutubeConfig(): YoutubeConfig {
  const source = readConfigText();

  return {
    apiKey: extractConfigValue(source, "INNERTUBE_API_KEY"),
    clientName:
      source.match(/"INNERTUBE_CONTEXT_CLIENT_NAME"\s*:\s*"?(\d+)"?/)?.[1]
      ?? "1",
    clientVersion:
      extractConfigValue(source, "INNERTUBE_CONTEXT_CLIENT_VERSION")
      || extractConfigValue(source, "INNERTUBE_CLIENT_VERSION")
      || "2.20250701.00.00",
    visitorData: extractConfigValue(source, "VISITOR_DATA"),
    sessionIndex:
      source.match(/"SESSION_INDEX"\s*:\s*"?(\d+)"?/)?.[1] ?? "0",
    delegatedSessionId: extractConfigValue(source, "DELEGATED_SESSION_ID"),
  };
}

function getCookieValue(name: string) {
  try {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return decodeURIComponent(
      document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`))?.[1] ?? "",
    );
  } catch {
    return "";
  }
}

async function createSapisidHash() {
  const sapisid = [
    "SAPISID",
    "__Secure-1PAPISID",
    "__Secure-3PAPISID",
    "APISID",
  ]
    .map(getCookieValue)
    .find(Boolean);

  if (!sapisid) {
    return "";
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const payload = new TextEncoder().encode(
      `${timestamp} ${sapisid} https://www.youtube.com`,
    );
    const digest = await crypto.subtle.digest("SHA-1", payload);
    const hash = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    return `${timestamp}_${hash}`;
  } catch {
    return "";
  }
}

async function requestYoutubeApi(
  endpoint: "browse" | "guide",
  body: Record<string, unknown>,
) {
  const config = readYoutubeConfig();
  if (!config.apiKey) {
    throw new Error("youtube_api_config_unavailable");
  }

  const headers = new Headers({
    "accept-language": navigator.languages.join(","),
    "content-type": "application/json",
    "x-origin": "https://www.youtube.com",
    "x-youtube-client-name": config.clientName,
    "x-youtube-client-version": config.clientVersion,
  });

  if (config.visitorData) {
    headers.set("x-goog-visitor-id", config.visitorData);
  }
  if (config.sessionIndex) {
    headers.set("x-goog-authuser", config.sessionIndex);
  }
  if (config.delegatedSessionId) {
    headers.set("x-goog-pageid", config.delegatedSessionId);
  }

  const authHash = await createSapisidHash();
  if (authHash) {
    headers.set("authorization", `SAPISIDHASH ${authHash}`);
  }

  const response = await fetch(
    `${YOUTUBE_API_BASE}${endpoint}?prettyPrint=false&key=${encodeURIComponent(config.apiKey)}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB",
            clientVersion: config.clientVersion,
            visitorData: config.visitorData || undefined,
          },
        },
        ...body,
      }),
      credentials: "include",
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(`youtube_api_${response.status}`);
  }

  return await response.json() as unknown;
}

function textFromRuns(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }

  const candidate = value as {
    simpleText?: unknown;
    runs?: Array<{ text?: unknown }>;
  };

  if (typeof candidate.simpleText === "string") {
    return candidate.simpleText;
  }

  return Array.isArray(candidate.runs)
    ? candidate.runs.map((run) => String(run?.text ?? "")).join("")
    : "";
}

function thumbnailFrom(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }

  const thumbnails = (value as {
    thumbnails?: Array<{ url?: unknown }>;
  }).thumbnails;

  if (!Array.isArray(thumbnails) || thumbnails.length === 0) {
    return "";
  }

  return String(thumbnails.at(-1)?.url ?? thumbnails[0]?.url ?? "");
}

function collectChannels(
  value: unknown,
  channels: Record<string, YoutubeChannel>,
  visited = new WeakSet<object>(),
) {
  if (!value || typeof value !== "object") {
    return;
  }
  if (visited.has(value)) {
    return;
  }
  visited.add(value);

  const node = value as Record<string, unknown>;
  const renderer = (
    node.gridChannelRenderer
    ?? node.channelRenderer
    ?? node.guideEntryRenderer
  ) as Record<string, unknown> | undefined;

  if (renderer) {
    const navigation = renderer.navigationEndpoint as
      | { browseEndpoint?: { browseId?: unknown; canonicalBaseUrl?: unknown } }
      | undefined;
    const channelId = String(
      renderer.channelId
      ?? navigation?.browseEndpoint?.browseId
      ?? "",
    );

    if (/^UC[A-Za-z0-9_-]+$/.test(channelId)) {
      const canonicalPath = String(
        navigation?.browseEndpoint?.canonicalBaseUrl ?? `/channel/${channelId}`,
      );
      const title = textFromRuns(renderer.title)
        || textFromRuns(renderer.formattedTitle)
        || channelId;
      const thumbnailUrl = thumbnailFrom(renderer.thumbnail)
        || thumbnailFrom(renderer.icon);

      channels[channelId] = {
        id: channelId,
        title,
        url: normalizeYoutubeChannelUrl(canonicalPath, channelId),
        thumbnailUrl: normalizeYoutubeThumbnailUrl(thumbnailUrl),
      };
    }
  }

  for (const nestedValue of Object.values(node)) {
    if (nestedValue && typeof nestedValue === "object") {
      collectChannels(nestedValue, channels, visited);
    }
  }
}

function collectContinuationTokens(
  value: unknown,
  tokens = new Set<string>(),
  visited = new WeakSet<object>(),
) {
  if (!value || typeof value !== "object") {
    return tokens;
  }
  if (visited.has(value)) {
    return tokens;
  }
  visited.add(value);

  const node = value as Record<string, unknown>;
  const nextContinuation = (
    node.nextContinuationData as { continuation?: unknown } | undefined
  )?.continuation;
  const continuationCommand = (
    node.continuationCommand as { token?: unknown } | undefined
  )?.token;

  if (typeof nextContinuation === "string") {
    tokens.add(nextContinuation);
  }
  if (typeof continuationCommand === "string") {
    tokens.add(continuationCommand);
  }

  for (const nestedValue of Object.values(node)) {
    if (nestedValue && typeof nestedValue === "object") {
      collectContinuationTokens(nestedValue, tokens, visited);
    }
  }

  return tokens;
}

function collectChannelsFromDocument() {
  const channels: Record<string, YoutubeChannel> = {};
  const anchors = document.querySelectorAll<HTMLAnchorElement>(
    'ytd-guide-section-renderer a[href*="/channel/UC"], a[href^="/channel/UC"]',
  );

  for (const anchor of anchors) {
    const channelId = anchor.href.match(/\/channel\/(UC[A-Za-z0-9_-]+)/)?.[1];
    if (!channelId) {
      continue;
    }

    const title = (
      anchor.getAttribute("title")
      || anchor.querySelector("#endpoint")?.getAttribute("title")
      || anchor.textContent
      || channelId
    ).trim();
    const thumbnailUrl = anchor.querySelector<HTMLImageElement>("img")?.src ?? "";

    channels[channelId] = {
      id: channelId,
      title,
      url: normalizeYoutubeChannelUrl(anchor.href, channelId),
      thumbnailUrl: normalizeYoutubeThumbnailUrl(thumbnailUrl),
    };
  }

  return channels;
}

async function fetchSubscriptions() {
  const channels = collectChannelsFromDocument();

  try {
    const initial = await requestYoutubeApi("browse", {
      browseId: "FEchannels",
    });
    collectChannels(initial, channels);

    const pending = Array.from(collectContinuationTokens(initial));
    const processed = new Set<string>();

    while (pending.length > 0 && processed.size < 20) {
      const continuation = pending.shift();
      if (!continuation || processed.has(continuation)) {
        continue;
      }
      processed.add(continuation);

      const response = await requestYoutubeApi("browse", { continuation });
      collectChannels(response, channels);
      for (const token of collectContinuationTokens(response)) {
        if (!processed.has(token)) {
          pending.push(token);
        }
      }
    }
  } catch {
    try {
      const guide = await requestYoutubeApi("guide", {});
      collectChannels(guide, channels);
    } catch {
      // The DOM fallback above remains useful when the internal endpoint changes.
    }
  }

  return channels;
}

function folderIconSvg() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3l2 2h8A2.5 2.5 0 0 1 21 8.5v8A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/>
    </svg>
  `;
}

function createGuideStyle() {
  if (document.getElementById(GUIDE_STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = GUIDE_STYLE_ID;
  style.textContent = `
    [${GUIDE_BUTTON_ATTRIBUTE}] {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 10px;
      box-sizing: border-box;
      color: var(--yt-spec-text-primary);
      cursor: pointer;
      display: flex;
      font: inherit;
      gap: 24px;
      height: 40px;
      padding: 0 12px;
      text-align: left;
      width: 100%;
    }
    [${GUIDE_BUTTON_ATTRIBUTE}]:hover {
      background: var(--yt-spec-10-percent-layer);
    }
    [${GUIDE_BUTTON_ATTRIBUTE}] svg {
      fill: none;
      flex: 0 0 24px;
      height: 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.8;
      width: 24px;
    }
    [${GUIDE_BUTTON_ATTRIBUTE}="mini"] {
      flex-direction: column;
      font-size: 10px;
      gap: 4px;
      height: 64px;
      justify-content: center;
      overflow: hidden;
      padding: 8px 2px;
      text-align: center;
    }
  `;
  document.head.appendChild(style);
}

function createFolderHost(copy: FolderCopy) {
  const host = document.createElement("div");
  host.id = FOLDER_HOST_ID;
  host.hidden = true;
  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      :host {
        color-scheme: light dark;
        font-family: Arial, sans-serif;
      }
      * { box-sizing: border-box; }
      button, input, select { font: inherit; }
      .backdrop {
        align-items: center;
        background: rgba(0, 0, 0, .58);
        display: flex;
        inset: 0;
        justify-content: center;
        padding: 24px;
        position: fixed;
        z-index: 2147483646;
      }
      .dialog {
        background: #fff;
        border: 1px solid #ddd;
        border-radius: 16px;
        box-shadow: 0 24px 80px rgba(0, 0, 0, .32);
        color: #0f0f0f;
        display: grid;
        grid-template-rows: auto auto minmax(0, 1fr);
        height: min(720px, calc(100vh - 48px));
        overflow: hidden;
        width: min(960px, calc(100vw - 48px));
      }
      .header, .toolbar {
        align-items: center;
        border-bottom: 1px solid #e5e5e5;
        display: flex;
        gap: 10px;
        padding: 14px 18px;
      }
      .header h2 { flex: 1; font-size: 20px; margin: 0; }
      .icon-button, .button {
        align-items: center;
        background: transparent;
        border: 1px solid #d6d6d6;
        border-radius: 9px;
        color: inherit;
        cursor: pointer;
        display: inline-flex;
        height: 36px;
        justify-content: center;
        padding: 0 12px;
      }
      .icon-button { font-size: 22px; padding: 0; width: 36px; }
      .button:hover, .icon-button:hover { background: #f2f2f2; }
      .add-form { display: flex; flex: 1; gap: 8px; min-width: 0; }
      .input, .select {
        background: transparent;
        border: 1px solid #d6d6d6;
        border-radius: 9px;
        color: inherit;
        height: 36px;
        min-width: 0;
        padding: 0 10px;
      }
      .add-form .input { flex: 1; }
      .content {
        display: grid;
        grid-template-columns: 210px minmax(0, 1fr);
        min-height: 0;
      }
      .folder-nav {
        border-right: 1px solid #e5e5e5;
        min-height: 0;
        overflow: auto;
        padding: 12px;
      }
      .folder-row { align-items: center; display: flex; gap: 4px; }
      .folder-button {
        background: transparent;
        border: 0;
        border-radius: 8px;
        color: inherit;
        cursor: pointer;
        flex: 1;
        overflow: hidden;
        padding: 9px 10px;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .folder-button:hover { background: #f2f2f2; }
      .folder-button[aria-current="true"] {
        background: #e6f0ff;
        color: #065fd4;
        font-weight: 700;
      }
      .delete-button {
        background: transparent;
        border: 0;
        border-radius: 7px;
        color: #777;
        cursor: pointer;
        flex: 0 0 28px;
        height: 28px;
      }
      .delete-button:hover { background: #f2f2f2; color: #c00; }
      .channel-panel {
        display: grid;
        grid-template-rows: auto auto minmax(0, 1fr);
        min-height: 0;
        padding: 16px;
      }
      .channel-heading {
        align-items: center;
        display: flex;
        gap: 12px;
        margin-bottom: 10px;
      }
      .channel-heading h3 { flex: 1; font-size: 16px; margin: 0; }
      .status {
        color: #606060;
        font-size: 12px;
        min-height: 18px;
        margin-bottom: 8px;
      }
      .channel-list { min-height: 0; overflow: auto; }
      .channel-row {
        align-items: center;
        border-bottom: 1px solid #eee;
        display: grid;
        gap: 12px;
        grid-template-columns: 40px minmax(0, 1fr) 190px;
        padding: 10px 4px;
      }
      .avatar {
        background: #eee;
        border-radius: 999px;
        height: 40px;
        object-fit: cover;
        width: 40px;
      }
      .channel-link {
        color: inherit;
        font-weight: 600;
        overflow: hidden;
        text-decoration: none;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .empty { color: #606060; padding: 36px 12px; text-align: center; }
      @media (prefers-color-scheme: dark) {
        .dialog { background: #212121; border-color: #444; color: #f1f1f1; }
        .header, .toolbar, .folder-nav, .channel-row { border-color: #3f3f3f; }
        .button, .icon-button, .input, .select { border-color: #555; }
        .button:hover, .icon-button:hover, .folder-button:hover, .delete-button:hover {
          background: #333;
        }
        .folder-button[aria-current="true"] { background: #263850; color: #8ab4f8; }
        .status, .empty { color: #aaa; }
        .avatar { background: #333; }
        option { background: #212121; color: #f1f1f1; }
      }
      @media (max-width: 720px) {
        .backdrop { padding: 0; }
        .dialog { border-radius: 0; height: 100vh; width: 100vw; }
        .content { grid-template-columns: 150px minmax(0, 1fr); }
        .channel-row { grid-template-columns: 34px minmax(0, 1fr); }
        .channel-row .select { grid-column: 1 / -1; }
      }
    </style>
    <div class="backdrop" part="backdrop">
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="iruda-folder-title">
        <header class="header">
          <h2 id="iruda-folder-title">${escapeHtml(copy.title)}</h2>
          <button class="icon-button" type="button" data-close aria-label="${escapeHtml(copy.close)}">×</button>
        </header>
        <div class="toolbar">
          <form class="add-form" data-add-form>
            <input class="input" data-folder-name maxlength="60" placeholder="${escapeHtml(copy.addPlaceholder)}" />
            <button class="button" type="submit">${escapeHtml(copy.add)}</button>
          </form>
          <button class="button" type="button" data-refresh>${escapeHtml(copy.refresh)}</button>
        </div>
        <div class="content">
          <nav class="folder-nav" data-folder-nav aria-label="${escapeHtml(copy.title)}"></nav>
          <section class="channel-panel">
            <div class="channel-heading">
              <h3 data-channel-title>${escapeHtml(copy.subscriptions)}</h3>
              <input class="input" data-search type="search" placeholder="${escapeHtml(copy.search)}" />
            </div>
            <div class="status" data-status aria-live="polite"></div>
            <div class="channel-list" data-channel-list></div>
          </section>
        </div>
      </section>
    </div>
  `;

  document.body.appendChild(host);
  return { host, shadow };
}

function createFolderId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `folder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

export async function mountYoutubeFolder(language: YoutubeRuntimeLanguage) {
  const previousCleanup = (
    globalThis as typeof globalThis & {
      __irudaYoutubeFolderCleanup?: () => void;
    }
  ).__irudaYoutubeFolderCleanup;
  previousCleanup?.();

  const copy = COPY[language];
  const stored = await readYoutubeStorage(YOUTUBE_FOLDER_STATE_KEY);
  let folderState = normalizeYoutubeFolderState(stored[YOUTUBE_FOLDER_STATE_KEY]);
  let selectedFolderId = "all";
  let searchQuery = "";
  let statusMessage = "";
  let destroyed = false;
  let guideTimer: number | undefined;
  let refreshInFlight: Promise<void> | null = null;

  createGuideStyle();
  const { host, shadow } = createFolderHost(copy);
  const folderNav = shadow.querySelector<HTMLElement>("[data-folder-nav]");
  const channelList = shadow.querySelector<HTMLElement>("[data-channel-list]");
  const channelTitle = shadow.querySelector<HTMLElement>("[data-channel-title]");
  const status = shadow.querySelector<HTMLElement>("[data-status]");
  const search = shadow.querySelector<HTMLInputElement>("[data-search]");
  const folderName = shadow.querySelector<HTMLInputElement>("[data-folder-name]");
  const refreshButton = shadow.querySelector<HTMLButtonElement>("[data-refresh]");

  const save = async () => {
    folderState = normalizeYoutubeFolderState(folderState);
    await writeYoutubeStorage({
      [YOUTUBE_FOLDER_STATE_KEY]: folderState,
    });
  };

  const visibleChannels = () => {
    const query = searchQuery.trim().toLocaleLowerCase();

    return Object.values(folderState.channels)
      .filter((channel) => {
        const assignedFolder = folderState.assignments[channel.id];
        if (selectedFolderId === "unassigned" && assignedFolder) {
          return false;
        }
        if (
          selectedFolderId !== "all"
          && selectedFolderId !== "unassigned"
          && assignedFolder !== selectedFolderId
        ) {
          return false;
        }
        return !query || channel.title.toLocaleLowerCase().includes(query);
      })
      .sort((left, right) => left.title.localeCompare(right.title));
  };

  const render = () => {
    if (!folderNav || !channelList || !channelTitle || !status) {
      return;
    }

    const selectionLabel = selectedFolderId === "all"
      ? copy.all
      : selectedFolderId === "unassigned"
        ? copy.unassigned
        : folderState.folders.find((folder) => folder.id === selectedFolderId)?.name
          ?? copy.all;

    folderNav.innerHTML = `
      <div class="folder-row">
        <button class="folder-button" type="button" data-folder-select="all" aria-current="${selectedFolderId === "all"}">
          ${escapeHtml(copy.all)} (${Object.keys(folderState.channels).length})
        </button>
      </div>
      <div class="folder-row">
        <button class="folder-button" type="button" data-folder-select="unassigned" aria-current="${selectedFolderId === "unassigned"}">
          ${escapeHtml(copy.unassigned)} (${Object.keys(folderState.channels).filter((id) => !folderState.assignments[id]).length})
        </button>
      </div>
      ${folderState.folders.map((folder) => `
        <div class="folder-row">
          <button class="folder-button" type="button" data-folder-select="${escapeHtml(folder.id)}" aria-current="${selectedFolderId === folder.id}">
            ${escapeHtml(folder.name)} (${Object.values(folderState.assignments).filter((folderId) => folderId === folder.id).length})
          </button>
          <button class="delete-button" type="button" data-delete-folder="${escapeHtml(folder.id)}" aria-label="${escapeHtml(copy.deleteFolder)}">×</button>
        </div>
      `).join("")}
    `;

    const channels = visibleChannels();
    channelTitle.textContent = `${selectionLabel} · ${channels.length}`;
    status.textContent = statusMessage;

    if (channels.length === 0) {
      channelList.innerHTML = `<div class="empty">${escapeHtml(copy.noChannels)}</div>`;
      return;
    }

    channelList.innerHTML = channels.map((channel) => `
      <article class="channel-row">
        ${channel.thumbnailUrl
          ? `<img class="avatar" alt="" src="${escapeHtml(channel.thumbnailUrl)}" referrerpolicy="no-referrer" />`
          : '<span class="avatar" aria-hidden="true"></span>'}
        <a class="channel-link" href="${escapeHtml(channel.url)}" target="_blank" rel="noreferrer">${escapeHtml(channel.title)}</a>
        <select class="select" data-channel-folder="${escapeHtml(channel.id)}" aria-label="${escapeHtml(copy.selectFolder)}">
          <option value="">${escapeHtml(copy.unassigned)}</option>
          ${folderState.folders.map((folder) => `
            <option value="${escapeHtml(folder.id)}" ${folderState.assignments[channel.id] === folder.id ? "selected" : ""}>
              ${escapeHtml(folder.name)}
            </option>
          `).join("")}
        </select>
      </article>
    `).join("");
  };

  const refreshSubscriptions = () => {
    if (refreshInFlight) {
      return refreshInFlight;
    }

    statusMessage = copy.refreshing;
    if (refreshButton) {
      refreshButton.disabled = true;
    }
    render();

    refreshInFlight = fetchSubscriptions()
      .then(async (channels) => {
        if (destroyed) {
          return;
        }

        if (Object.keys(channels).length === 0) {
          statusMessage = copy.refreshFailed;
          return;
        }

        folderState = {
          ...folderState,
          channels: {
            ...folderState.channels,
            ...channels,
          },
        };
        statusMessage = copy.refreshDone;
        await save();
      })
      .catch(() => {
        statusMessage = copy.refreshFailed;
      })
      .finally(() => {
        refreshInFlight = null;
        if (refreshButton) {
          refreshButton.disabled = false;
        }
        render();
      });

    return refreshInFlight;
  };

  const open = () => {
    if (destroyed) {
      return;
    }
    host.hidden = false;
    render();
    shadow.querySelector<HTMLButtonElement>("[data-close]")?.focus();
    if (Object.keys(folderState.channels).length === 0) {
      void refreshSubscriptions();
    }
  };

  const close = () => {
    host.hidden = true;
  };

  const createGuideButton = (kind: "expanded" | "mini") => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute(GUIDE_BUTTON_ATTRIBUTE, kind);
    button.setAttribute("aria-label", copy.entry);
    button.title = copy.entry;
    button.innerHTML = kind === "mini"
      ? `${folderIconSvg()}<span>${escapeHtml(copy.entry)}</span>`
      : `${folderIconSvg()}<span>${escapeHtml(copy.entry)}</span>`;
    button.addEventListener("click", open);
    return button;
  };

  const ensureGuideButtons = () => {
    if (destroyed) {
      return;
    }

    const expandedTarget = document.querySelector<HTMLElement>(
      "ytd-guide-renderer ytd-guide-section-renderer #items",
    );
    if (
      expandedTarget
      && !document.querySelector(`[${GUIDE_BUTTON_ATTRIBUTE}="expanded"]`)
    ) {
      expandedTarget.appendChild(createGuideButton("expanded"));
    }

    const miniTarget = document.querySelector<HTMLElement>(
      "ytd-mini-guide-renderer #items",
    );
    if (
      miniTarget
      && !document.querySelector(`[${GUIDE_BUTTON_ATTRIBUTE}="mini"]`)
    ) {
      miniTarget.appendChild(createGuideButton("mini"));
    }
  };

  const scheduleGuideButtons = () => {
    window.clearTimeout(guideTimer);
    guideTimer = window.setTimeout(ensureGuideButtons, 100);
  };

  const guideObserver = new MutationObserver(scheduleGuideButtons);
  guideObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const handleFolderNavClick = async (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const selectButton = target.closest<HTMLElement>("[data-folder-select]");
    if (selectButton) {
      selectedFolderId = selectButton.dataset.folderSelect || "all";
      render();
      return;
    }

    const deleteButton = target.closest<HTMLElement>("[data-delete-folder]");
    const folderId = deleteButton?.dataset.deleteFolder;
    if (!folderId) {
      return;
    }

    const folder = folderState.folders.find((candidate) => candidate.id === folderId);
    if (!folder || !window.confirm(copy.deleteConfirm(folder.name))) {
      return;
    }

    folderState = {
      ...folderState,
      folders: folderState.folders.filter((candidate) => candidate.id !== folderId),
      assignments: Object.fromEntries(
        Object.entries(folderState.assignments)
          .filter(([, assignedFolderId]) => assignedFolderId !== folderId),
      ),
    };
    if (selectedFolderId === folderId) {
      selectedFolderId = "unassigned";
    }
    await save();
    render();
  };

  const handleChannelFolderChange = async (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    const channelId = target.dataset.channelFolder;
    if (!channelId) {
      return;
    }

    const nextAssignments = { ...folderState.assignments };
    if (target.value) {
      nextAssignments[channelId] = target.value;
    } else {
      delete nextAssignments[channelId];
    }
    folderState = {
      ...folderState,
      assignments: nextAssignments,
    };
    await save();
    render();
  };

  const handleAddFolder = async (event: Event) => {
    event.preventDefault();
    const name = folderName?.value.trim().slice(0, 60) ?? "";
    if (!name) {
      folderName?.focus();
      return;
    }

    const folder = {
      id: createFolderId(),
      name,
      createdAt: Date.now(),
    };
    folderState = {
      ...folderState,
      folders: [...folderState.folders, folder],
    };
    selectedFolderId = folder.id;
    if (folderName) {
      folderName.value = "";
    }
    await save();
    render();
  };

  const handleSearch = () => {
    searchQuery = search?.value ?? "";
    render();
  };

  const handleBackdropClick = (event: Event) => {
    const target = event.target;
    if (target instanceof Element && target.classList.contains("backdrop")) {
      close();
    }
  };

  const handleDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !host.hidden) {
      close();
    }
  };

  shadow.querySelector("[data-close]")?.addEventListener("click", close);
  shadow.querySelector("[data-add-form]")?.addEventListener(
    "submit",
    handleAddFolder,
  );
  shadow.querySelector("[data-refresh]")?.addEventListener(
    "click",
    refreshSubscriptions,
  );
  shadow.querySelector(".backdrop")?.addEventListener("click", handleBackdropClick);
  folderNav?.addEventListener("click", handleFolderNavClick);
  channelList?.addEventListener("change", handleChannelFolderChange);
  search?.addEventListener("input", handleSearch);
  document.addEventListener("keydown", handleDocumentKeydown);

  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local" || !changes[YOUTUBE_FOLDER_STATE_KEY]) {
      return;
    }
    folderState = normalizeYoutubeFolderState(
      changes[YOUTUBE_FOLDER_STATE_KEY].newValue,
    );
    render();
  });

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    window.clearTimeout(guideTimer);
    guideObserver.disconnect();
    unsubscribeStorage();
    document.removeEventListener("keydown", handleDocumentKeydown);
    document
      .querySelectorAll(`[${GUIDE_BUTTON_ATTRIBUTE}]`)
      .forEach((button) => button.remove());
    document.getElementById(GUIDE_STYLE_ID)?.remove();
    host.remove();
    delete (
      globalThis as typeof globalThis & {
        __irudaYoutubeFolderCleanup?: () => void;
      }
    ).__irudaYoutubeFolderCleanup;
  };

  (
    globalThis as typeof globalThis & {
      __irudaYoutubeFolderCleanup?: () => void;
    }
  ).__irudaYoutubeFolderCleanup = cleanup;

  ensureGuideButtons();
  render();

  return cleanup;
}
