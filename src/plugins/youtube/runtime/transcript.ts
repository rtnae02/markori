import {
  youtubeVideoIdFromUrl,
  type YoutubeRuntimeLanguage,
} from "./model";
import {
  readYoutubeStorage,
  sendYoutubeRuntimeMessage,
  subscribeYoutubeStorage,
  writeYoutubeStorage,
} from "./chrome";
import {
  collectShortsActionButtons,
  findShortsActionList,
  findShortsActionWrapper,
  findShortsShareWrapper,
  insertShortsAction,
  removeShortsAction,
  syncShortsActionTheme,
} from "./shorts-actions";
import {
  buildYoutubeTranscriptMarkdown,
  extractYoutubeChannelHandle,
  extractYoutubeConfigValue,
  extractYoutubeJsonObject,
  findYoutubeChannelHandleForChannel,
  formatYoutubeTranscriptOutput,
  normalizeYoutubeTranscriptUrl,
  parseYoutubeCaptionJson,
  parseYoutubeCaptionXml,
  parseYoutubeTranscriptSegments,
  type YoutubeTranscriptItem,
} from "./transcript-model";
import {
  MAX_YOUTUBE_TRANSCRIPT_PROMPTS,
  MAX_YOUTUBE_TRANSCRIPT_PROMPT_LENGTH,
  YOUTUBE_TRANSCRIPT_SETTINGS_KEY,
  normalizeYoutubeTranscriptSettings,
  type YoutubeTranscriptSettings,
} from "../transcript-settings-model";
import { createTranscriptReader, TRANSCRIPT_READER_CSS } from "./transcript-reader";
import type { TranscriptTrackOption } from "./transcript-reader-model";

const PANEL_ID = "iruda-youtube-transcript-panel";
const STYLE_ID = "iruda-youtube-transcript-style";
const NATIVE_PANEL_ACTIONS_ID =
  "iruda-youtube-native-transcript-actions";
const NATIVE_TRANSCRIPT_PANEL_SELECTOR =
  'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]';
const SHORTS_BUTTON_ID = "iruda-youtube-transcript-shorts-button";
const SHORTS_DIALOG_ID = "iruda-youtube-transcript-shorts-dialog";
const SHORTS_BACKDROP_ID = "iruda-youtube-transcript-shorts-backdrop";
const SHORTS_TOAST_ID = "iruda-youtube-transcript-shorts-toast";
const SETTINGS_DIALOG_ID = "iruda-youtube-transcript-settings-dialog";
const SETTINGS_BACKDROP_ID = "iruda-youtube-transcript-settings-backdrop";
const CLEANUP_KEY = "__irudaYoutubeTranscriptCleanup";
const YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE =
  "iruda.youtubeTranscript.extractVideo";
const SHORTS_TO_WATCH_BUTTON_ID = "iruda-youtube-shorts-to-watch-button";
const SCREENSHOT_SHORTS_BUTTON_ID = "iruda-youtube-screenshot-button";
const CACHE_TTL_MS = 10 * 60 * 1000;
const PROOF_TOKEN_TTL_MS = 5 * 60 * 1000;
const DEFAULT_WEB_CLIENT_VERSION = "2.20241228.00.00";
const REQUEST_RETRY_DELAYS = [0, 300] as const;
const PANEL_RETRY_DELAYS = [100, 200, 400, 800, 1_200, 2_000] as const;

const proofTokenCache = new Map<
  string,
  { token: string; timestamp: number }
>();

type TranscriptCopy = {
  title: string;
  contentLabel: string;
  extract: string;
  refresh: string;
  copy: string;
  copiedAction: string;
  download: string;
  idle: string;
  loading: string;
  waitingForAd: string;
  loadFailed: string;
  unavailable: string;
  copied: string;
  copyFailed: string;
  downloaded: string;
  shortAction: string;
  shortLabel: string;
  shortCopiedAction: string;
  shortCopiedLabel: string;
  shortCopying: string;
  shortCopyFallback: string;
  shortReady: string;
  close: string;
  closeSettings: string;
  settings: string;
  scriptSettings: string;
  outputSettingsDescription: string;
  showTimestamps: string;
  showTimestampsDescription: string;
  showTitle: string;
  showTitleDescription: string;
  showUrl: string;
  showUrlDescription: string;
  showDate: string;
  showDateDescription: string;
  showChannel: string;
  showChannelDescription: string;
  promptSettings: string;
  usePrompt: string;
  usePromptDescription: string;
  promptPosition: string;
  promptTop: string;
  promptBottom: string;
  promptList: string;
  promptCount: (count: number) => string;
  promptPlaceholder: string;
  newPrompt: string;
  addPrompt: string;
  deletePrompt: (index: number) => string;
  selectPrompt: (index: number) => string;
};

type CaptionTrack = TranscriptTrackOption & {
  baseUrl: string;
  languageCode: string;
  kind: string;
};

type ExtractedTranscript = {
  tracks?: TranscriptTrackOption[];
  selectedTrackId?: string | null;
  videoId: string;
  title: string;
  channel: string;
  channelHandle: string;
  channelId: string;
  channelTitle: string;
  channelUrl: string;
  date: string;
  items: YoutubeTranscriptItem[];
};

type TranscriptCacheEntry = {
  result: ExtractedTranscript;
  timestamp: number;
};

type WatchMetadata = {
  html: string;
  initialData: Record<string, any> | null;
  playerResponse: Record<string, any>;
};

type InnertubeConfig = {
  apiKey: string;
  clientName: string;
  clientNameHeader: string;
  clientVersion: string;
  visitorData: string;
  hl: string;
  gl: string;
};

type PanelElements = {
  reader?: ReturnType<typeof createTranscriptReader>;
  panel: HTMLElement;
  actions: HTMLElement;
  textarea: HTMLTextAreaElement;
  status: HTMLElement;
  refreshButton: HTMLButtonElement;
  copyButton: HTMLButtonElement;
  downloadButton: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
};

type ShortsDialogElements = {
  backdrop: HTMLElement;
  dialog: HTMLElement;
  status: HTMLElement;
  textarea: HTMLTextAreaElement;
  copyButton: HTMLButtonElement;
  downloadButton: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
};

type TranscriptSettingsDialogElements = {
  backdrop: HTMLElement;
  dialog: HTMLElement;
  update: (settings: YoutubeTranscriptSettings) => void;
};

type YoutubeTranscriptExportResult =
  | {
    copyText?: string;
    markdown: string;
    ok: true;
    title: string;
    videoId: string;
  }
  | { error: string; ok: false };

function isYoutubeTranscriptExportResult(
  value: unknown,
): value is YoutubeTranscriptExportResult {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    return false;
  }
  if (!value.ok) {
    return typeof value.error === "string";
  }
  return typeof value.videoId === "string"
    && /^[A-Za-z0-9_-]{11}$/.test(value.videoId)
    && typeof value.title === "string"
    && value.title.trim().length > 0
    && value.title.length <= 500
    && typeof value.markdown === "string"
    && value.markdown.trim().length > 0
    && value.markdown.length <= 4 * 1024 * 1024
    && (
      value.copyText === undefined
      || typeof value.copyText === "string"
        && value.copyText.trim().length > 0
        && value.copyText.length <= 4 * 1024 * 1024
    );
}

const COPY: Record<YoutubeRuntimeLanguage, TranscriptCopy> = {
  ko: {
    title: "YouTube Transcript",
    contentLabel: "추출된 트랜스크립트",
    extract: "자막 가져오기",
    refresh: "트랜스크립트 다시 추출",
    copy: "트랜스크립트 복사",
    copiedAction: "트랜스크립트 복사됨 · 다시 복사",
    download: "Markdown으로 저장",
    idle: "트랜스크립트를 준비하고 있습니다.",
    loading: "트랜스크립트를 추출하는 중입니다.",
    waitingForAd: "광고가 끝나면 자막을 자동으로 불러옵니다.",
    loadFailed: "자막을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    unavailable: "이 영상에서 사용할 수 있는 트랜스크립트를 찾지 못했습니다.",
    copied: "트랜스크립트를 복사했습니다.",
    copyFailed: "트랜스크립트를 복사하지 못했습니다.",
    downloaded: "트랜스크립트를 Markdown으로 저장했습니다.",
    shortAction: "Shorts 자막 복사",
    shortLabel: "자막",
    shortCopiedAction: "Shorts 자막 복사됨 · 다시 복사",
    shortCopiedLabel: "복사됨",
    shortCopying: "일반 영상 탭에서 Shorts 자막을 추출하는 중입니다.",
    shortCopyFallback: "자동 복사하지 못했습니다. 복사 버튼을 눌러 주세요.",
    shortReady: "Shorts 자막을 가져왔습니다.",
    close: "트랜스크립트 창 닫기",
    closeSettings: "설정 창 닫기",
    settings: "트랜스크립트 설정",
    scriptSettings: "스크립트 설정",
    outputSettingsDescription: "아래 설정은 일반 영상·Shorts의 복사, Markdown 저장과 앱 전송에 함께 적용됩니다.",
    showTimestamps: "타임스탬프 표시",
    showTimestampsDescription: "각 자막 항목의 시작 시간을 표시합니다.",
    showTitle: "제목 표시",
    showTitleDescription: "스크립트 상단에 영상 제목을 표시합니다.",
    showUrl: "URL 표시",
    showUrlDescription: "스크립트 상단에 원본 영상 링크를 표시합니다.",
    showDate: "게시 날짜 표시",
    showDateDescription: "스크립트 상단에 영상 게시 날짜를 표시합니다.",
    showChannel: "채널 표시",
    showChannelDescription: "스크립트 상단에 채널 이름을 표시합니다.",
    promptSettings: "프롬프트 설정",
    usePrompt: "프롬프트 기능 사용",
    usePromptDescription: "선택한 프롬프트를 복사·저장·전송하는 스크립트에 삽입합니다.",
    promptPosition: "삽입 위치",
    promptTop: "Top (상단)",
    promptBottom: "Bottom (하단)",
    promptList: "관리 목록",
    promptCount: (count) => `${count}개`,
    promptPlaceholder: "프롬프트를 입력하세요…",
    newPrompt: "새 프롬프트",
    addPrompt: "새 프롬프트 추가",
    deletePrompt: (index) => `${index}번 프롬프트 삭제`,
    selectPrompt: (index) => `${index}번 프롬프트 선택`,
  },
  en: {
    title: "YouTube Transcript",
    contentLabel: "Extracted transcript",
    extract: "Get transcript",
    refresh: "Extract the transcript again",
    copy: "Copy transcript",
    copiedAction: "Transcript copied · Copy again",
    download: "Save as Markdown",
    idle: "Preparing this video's transcript.",
    loading: "Extracting the transcript.",
    waitingForAd: "The transcript will load automatically after the ad.",
    loadFailed: "Could not load the transcript. Please try again shortly.",
    unavailable: "No transcript is available for this video.",
    copied: "The transcript was copied.",
    copyFailed: "The transcript could not be copied.",
    downloaded: "The transcript was saved as Markdown.",
    shortAction: "Copy the Shorts transcript",
    shortLabel: "Transcript",
    shortCopiedAction: "Shorts transcript copied · Copy again",
    shortCopiedLabel: "Copied",
    shortCopying: "Extracting the Shorts transcript in a regular video tab.",
    shortCopyFallback: "Automatic copy failed. Use the Copy button to continue.",
    shortReady: "The Shorts transcript is ready.",
    close: "Close transcript dialog",
    closeSettings: "Close settings",
    settings: "Transcript settings",
    scriptSettings: "Script settings",
    outputSettingsDescription: "These settings apply to copying, Markdown downloads, and app exports for videos and Shorts.",
    showTimestamps: "Show timestamps",
    showTimestampsDescription: "Show the start time for each caption item.",
    showTitle: "Show title",
    showTitleDescription: "Show the video title above the transcript.",
    showUrl: "Show URL",
    showUrlDescription: "Show the source video URL above the transcript.",
    showDate: "Show publish date",
    showDateDescription: "Show the video publish date above the transcript.",
    showChannel: "Show channel",
    showChannelDescription: "Show the channel name above the transcript.",
    promptSettings: "Prompt settings",
    usePrompt: "Use a prompt",
    usePromptDescription: "Insert the selected prompt when copying, saving, or exporting a transcript.",
    promptPosition: "Insert position",
    promptTop: "Top",
    promptBottom: "Bottom",
    promptList: "Prompt list",
    promptCount: (count) => `${count} item${count === 1 ? "" : "s"}`,
    promptPlaceholder: "Enter a prompt…",
    newPrompt: "New prompt",
    addPrompt: "Add a new prompt",
    deletePrompt: (index) => `Delete prompt ${index}`,
    selectPrompt: (index) => `Select prompt ${index}`,
  },
};

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function abortError() {
  return new DOMException("Aborted", "AbortError");
}

async function waitForDelay(delay: number, signal: AbortSignal) {
  if (signal.aborted) {
    throw abortError();
  }
  if (delay > 0) {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        window.clearTimeout(timer);
        reject(abortError());
      };
      const timer = window.setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, delay);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
  if (signal.aborted) {
    throw abortError();
  }
}

async function retryTranscriptItems(
  load: () => Promise<YoutubeTranscriptItem[]>,
  signal: AbortSignal,
) {
  for (const delay of REQUEST_RETRY_DELAYS) {
    await waitForDelay(delay, signal);
    try {
      const items = await load();
      if (items.length > 0) {
        return items;
      }
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
    }
  }
  return [];
}

function proofTokenFromResourceTimings(videoId: string) {
  try {
    const entries = performance.getEntriesByType("resource").reverse();
    for (const entry of entries) {
      if (!entry.name.includes("/api/timedtext?")) {
        continue;
      }
      const resourceUrl = new URL(entry.name);
      const resourceVideoId = resourceUrl.searchParams.get("v")?.trim() ?? "";
      if (resourceVideoId && resourceVideoId !== videoId) {
        continue;
      }
      const token = resourceUrl.searchParams.get("pot")?.trim() ?? "";
      if (token) {
        return token;
      }
    }
  } catch {
    // Resource timing can be restricted by the host page.
  }
  return "";
}

function findSubtitleButton() {
  return document.querySelector<HTMLButtonElement>([
    "#movie_player .ytp-right-controls-left .ytp-subtitles-button",
    "#movie_player .ytp-right-controls > .ytp-subtitles-button",
    ".html5-video-player .ytp-subtitles-button",
    "button.ytp-subtitles-button",
  ].join(","));
}

async function extractCaptionProofToken(
  videoId: string,
  signal: AbortSignal,
) {
  if (signal.aborted || isWatchAdvertisement(videoId)) throw abortError();
  const cached = proofTokenCache.get(videoId);
  if (cached && Date.now() - cached.timestamp < PROOF_TOKEN_TTL_MS) {
    return cached.token;
  }

  const existingToken = proofTokenFromResourceTimings(videoId);
  if (existingToken) {
    proofTokenCache.set(videoId, {
      token: existingToken,
      timestamp: Date.now(),
    });
    return existingToken;
  }

  const button = findSubtitleButton();
  if (!button) {
    return "";
  }

  const wasPressed = button.getAttribute("aria-pressed") === "true";
  try {
    button.click();
    if (wasPressed) {
      await waitForDelay(60, signal);
      button.click();
    }

    for (let elapsed = 0; elapsed <= 1_000; elapsed += 50) {
      await waitForDelay(50, signal);
      const token = proofTokenFromResourceTimings(videoId);
      if (!token) {
        continue;
      }
      proofTokenCache.set(videoId, { token, timestamp: Date.now() });
      return token;
    }
  } finally {
    const isPressed = button.getAttribute("aria-pressed") === "true";
    if (isPressed !== wasPressed && button.isConnected && currentWatchVideoId() === videoId) {
      button.click();
    }
  }

  return "";
}

function currentWatchVideoId() {
  if (!location.pathname.startsWith("/watch")) {
    return null;
  }
  return youtubeVideoIdFromUrl(location.href);
}

function isWatchAdvertisement(videoId: string) {
  return currentWatchVideoId() === videoId
    && Boolean(document.querySelector(
      "#movie_player.ad-showing, #movie_player.ad-interrupting, ytd-player .html5-video-player.ad-showing, ytd-player .html5-video-player.ad-interrupting",
    ));
}

async function waitForWatchAdvertisement(
  videoId: string,
  signal: AbortSignal,
  onWaiting?: (waiting: boolean) => void,
) {
  let waited = false;
  while (isWatchAdvertisement(videoId)) {
    if (!waited) onWaiting?.(true);
    waited = true;
    do {
      await waitForDelay(200, signal);
    } while (isWatchAdvertisement(videoId));
    // The main player and its caption metadata can lag the ad's removal.
    await waitForDelay(500, signal);
  }
  if (waited) onWaiting?.(false);
  return waited;
}

function playerResponseVideoId(value: Record<string, any>) {
  return String(
    value.videoDetails?.videoId
      ?? value.currentVideoEndpoint?.watchEndpoint?.videoId
      ?? value.microformat?.playerMicroformatRenderer?.externalVideoId
      ?? "",
  ).trim();
}

function jsonObjectFromDocument(variableName: string) {
  for (const script of document.scripts) {
    const text = script.textContent ?? "";
    if (!text.includes(variableName)) {
      continue;
    }
    const parsed = extractYoutubeJsonObject(text, variableName);
    if (parsed) {
      return parsed;
    }
  }
  return null;
}

function configurationSourceFromDocument() {
  return Array.from(document.scripts)
    .map((script) => script.textContent ?? "")
    .filter((source) => (
      source.includes("INNERTUBE_API_KEY")
      || source.includes("INNERTUBE_CLIENT_VERSION")
    ))
    .join("\n");
}

async function fetchWatchMetadata(
  videoId: string,
  signal: AbortSignal,
): Promise<WatchMetadata> {
  const documentPlayerResponse = jsonObjectFromDocument(
    "ytInitialPlayerResponse",
  );
  const documentInitialData = jsonObjectFromDocument("ytInitialData");
  const documentConfiguration = configurationSourceFromDocument();
  let response: Response;
  try {
    response = await fetch(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      {
        credentials: "include",
        signal,
      },
    );
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }
    if (
      documentPlayerResponse
      && playerResponseVideoId(documentPlayerResponse) === videoId
    ) {
      return {
        html: documentConfiguration,
        initialData: documentInitialData,
        playerResponse: documentPlayerResponse,
      };
    }
    throw error;
  }
  if (!response.ok) {
    if (
      documentPlayerResponse
      && playerResponseVideoId(documentPlayerResponse) === videoId
    ) {
      return {
        html: documentConfiguration,
        initialData: documentInitialData,
        playerResponse: documentPlayerResponse,
      };
    }
    throw new Error(`watch-response-${response.status}`);
  }
  const html = await response.text();
  const fetchedPlayerResponse = extractYoutubeJsonObject(
    html,
    "ytInitialPlayerResponse",
  );
  const playerResponse = fetchedPlayerResponse
    && playerResponseVideoId(fetchedPlayerResponse) === videoId
    ? fetchedPlayerResponse
    : documentPlayerResponse
      && playerResponseVideoId(documentPlayerResponse) === videoId
      ? documentPlayerResponse
      : null;
  if (!playerResponse) {
    throw new Error("player-response-missing");
  }
  return {
    html,
    initialData: extractYoutubeJsonObject(html, "ytInitialData")
      ?? documentInitialData,
    playerResponse,
  };
}

function transcriptParamsFromInitialData(initialData: Record<string, any> | null) {
  if (!initialData) {
    return "";
  }

  const findParams = (value: unknown, depth = 0): string => {
    if (depth > 14 || value === null || typeof value !== "object") {
      return "";
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        const params = findParams(item, depth + 1);
        if (params) {
          return params;
        }
      }
      return "";
    }

    const record = value as Record<string, unknown>;
    const endpoint = record.getTranscriptEndpoint;
    if (isRecord(endpoint)) {
      const params = String(endpoint.params ?? "").trim();
      if (params) {
        return params;
      }
    }
    for (const child of Object.values(record)) {
      const params = findParams(child, depth + 1);
      if (params) {
        return params;
      }
    }
    return "";
  };

  return findParams(initialData);
}

function innertubeConfigFromHtml(source: string): InnertubeConfig {
  return {
    apiKey: extractYoutubeConfigValue(source, "INNERTUBE_API_KEY"),
    clientName: extractYoutubeConfigValue(source, "INNERTUBE_CLIENT_NAME")
      || "WEB",
    clientNameHeader: extractYoutubeConfigValue(
      source,
      "INNERTUBE_CONTEXT_CLIENT_NAME",
    ) || "1",
    clientVersion: extractYoutubeConfigValue(
      source,
      "INNERTUBE_CLIENT_VERSION",
    ) || extractYoutubeConfigValue(
      source,
      "INNERTUBE_CONTEXT_CLIENT_VERSION",
    ) || DEFAULT_WEB_CLIENT_VERSION,
    visitorData: extractYoutubeConfigValue(source, "VISITOR_DATA"),
    hl: extractYoutubeConfigValue(source, "HL")
      || navigator.language.split("-")[0]
      || "en",
    gl: extractYoutubeConfigValue(source, "GL") || "US",
  };
}

function findTranscriptSegments(value: unknown, depth = 0): unknown[] | null {
  if (depth > 14 || value === null || typeof value !== "object") {
    return null;
  }
  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findTranscriptSegments(child, depth + 1);
      if (found) {
        return found;
      }
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    Array.isArray(record.initialSegments)
    && record.initialSegments.some((item) => (
      isRecord(item) && isRecord(item.transcriptSegmentRenderer)
    ))
  ) {
    return record.initialSegments;
  }
  for (const child of Object.values(record)) {
    const found = findTranscriptSegments(child, depth + 1);
    if (found) {
      return found;
    }
  }
  return null;
}

async function fetchInnertubeTranscript(
  params: string,
  config: InnertubeConfig,
  signal: AbortSignal,
) {
  if (!params || !config.apiKey) {
    return [];
  }

  return await retryTranscriptItems(async () => {
    const endpoint = new URL("https://www.youtube.com/youtubei/v1/get_transcript");
    endpoint.searchParams.set("prettyPrint", "false");
    endpoint.searchParams.set("key", config.apiKey);
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      signal,
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Visitor-Id": config.visitorData,
        "X-Youtube-Client-Name": config.clientNameHeader,
        "X-Youtube-Client-Version": config.clientVersion,
        "X-Origin": "https://www.youtube.com",
      },
      body: JSON.stringify({
        context: {
          client: {
            hl: config.hl,
            gl: config.gl,
            clientName: config.clientName,
            clientVersion: config.clientVersion,
            visitorData: config.visitorData,
          },
        },
        params,
      }),
    });
    if (!response.ok) {
      throw new Error(`get-transcript-response-${response.status}`);
    }
    const segments = findTranscriptSegments(await response.json());
    return parseYoutubeTranscriptSegments(segments);
  }, signal);
}

function captionTracksFromPlayerResponse(
  playerResponse: Record<string, any>,
): CaptionTrack[] {
  const tracks = playerResponse.captions
    ?.playerCaptionsTracklistRenderer
    ?.captionTracks;
  if (!Array.isArray(tracks)) {
    return [];
  }

  return tracks.flatMap((track, index): CaptionTrack[] => {
    if (!isRecord(track)) {
      return [];
    }
    const baseUrl = String(track.baseUrl ?? "").trim();
    if (!normalizeYoutubeTranscriptUrl(baseUrl)) {
      return [];
    }
    return [{
      id: `${String(track.languageCode ?? "")}:${String(track.kind ?? "")}:${String(track.vssId ?? index)}`,
      label: String(track.name?.simpleText ?? (Array.isArray(track.name?.runs)
        ? track.name.runs.map((run: { text?: string } | null) => run?.text ?? "").join("")
        : track.languageCode ?? "")).slice(0, 200),
      automatic: track.kind === "asr",
      baseUrl,
      languageCode: String(track.languageCode ?? "").trim(),
      kind: String(track.kind ?? "").trim(),
    }];
  });
}

function selectCaptionTrack(
  tracks: readonly CaptionTrack[],
  language: YoutubeRuntimeLanguage,
) {
  return tracks.find((track) => (
    track.languageCode.toLocaleLowerCase().startsWith(language)
    && track.kind !== "asr"
  ))
    ?? tracks.find((track) => (
      track.languageCode.toLocaleLowerCase().startsWith(language)
    ))
    ?? tracks.find((track) => track.kind !== "asr")
    ?? tracks[0]
    ?? null;
}

async function fetchCaptionItems(
  track: CaptionTrack,
  videoId: string,
  signal: AbortSignal,
) {
  const originalUrl = normalizeYoutubeTranscriptUrl(track.baseUrl);
  if (!originalUrl) {
    throw new Error("caption-url-rejected");
  }

  const fetchJsonItems = async (url: URL) => {
    const response = await fetch(url, {
      credentials: "include",
      signal,
    });
    if (!response.ok) {
      throw new Error(`caption-json-response-${response.status}`);
    }
    const source = await response.text();
    if (!source.trim().startsWith("{")) {
      return [];
    }
    return parseYoutubeCaptionJson(JSON.parse(source));
  };

  const jsonUrl = new URL(originalUrl);
  jsonUrl.searchParams.set("fmt", "json3");
  let items = await retryTranscriptItems(
    () => fetchJsonItems(jsonUrl),
    signal,
  );
  if (items.length > 0) {
    return items;
  }

  items = await retryTranscriptItems(async () => {
    const xmlResponse = await fetch(originalUrl, {
      credentials: "include",
      signal,
    });
    if (!xmlResponse.ok) {
      throw new Error(`caption-xml-response-${xmlResponse.status}`);
    }
    return parseYoutubeCaptionXml(await xmlResponse.text());
  }, signal);
  if (items.length > 0) {
    return items;
  }

  const proofToken = await extractCaptionProofToken(videoId, signal);
  if (!proofToken) {
    return [];
  }
  const proofUrl = new URL(originalUrl);
  proofUrl.searchParams.set("fmt", "json3");
  proofUrl.searchParams.set("pot", proofToken);
  proofUrl.searchParams.set("c", "WEB");
  return await retryTranscriptItems(
    () => fetchJsonItems(proofUrl),
    signal,
  );
}

function parseVisibleTranscript() {
  const items: YoutubeTranscriptItem[] = [];
  for (const segment of document.querySelectorAll<HTMLElement>(
    `${NATIVE_TRANSCRIPT_PANEL_SELECTOR} ytd-transcript-segment-renderer`,
  )) {
    const panel = segment.closest<HTMLElement>(
      "ytd-engagement-panel-section-list-renderer",
    );
    if (
      !panel
      || panel.hidden
      || panel.getAttribute("aria-hidden") === "true"
      || panel.getAttribute("visibility")
        === "ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"
      || panel.getClientRects().length === 0
      || segment.getClientRects().length === 0
    ) {
      continue;
    }
    const timestamp = segment
      .querySelector<HTMLElement>(".segment-timestamp")
      ?.textContent
      ?.trim() ?? "";
    const text = segment
      .querySelector<HTMLElement>("yt-formatted-string")
      ?.textContent
      ?.replace(/\s+/g, " ")
      .trim() ?? "";
    const parts = timestamp.split(":").map((part) => Number(part));
    if (!text || parts.some((part) => !Number.isFinite(part))) {
      continue;
    }
    const seconds = parts.length === 3
      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts[0] * 60 + parts[1];
    items.push({ startMs: seconds * 1000, text });
  }
  return items;
}

async function extractVisibleTranscript(signal: AbortSignal) {
  let items = parseVisibleTranscript();
  if (items.length > 0) {
    return items;
  }
  // Only read a panel the user has already opened. Never open YouTube UI.
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const panel = document.querySelector<HTMLElement>(NATIVE_TRANSCRIPT_PANEL_SELECTOR);
    if (!panel || panel.hidden || panel.getAttribute("aria-hidden") === "true"
      || panel.getAttribute("visibility") === "ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"
      || panel.getClientRects().length === 0) return [];
    await waitForDelay(100, signal);
    items = parseVisibleTranscript();
    if (items.length > 0) {
      return items;
    }
  }
  return [];
}

async function extractTranscriptAttempt(
  videoId: string,
  language: YoutubeRuntimeLanguage,
  signal: AbortSignal,
  allowVisibleFallback = true,
  requestedTrackId?: string,
  onTracks?: (tracks: TranscriptTrackOption[]) => void,
): Promise<ExtractedTranscript> {
  const metadata = await fetchWatchMetadata(videoId, signal);
  const playerResponse = metadata.playerResponse;
  const title = String(
    playerResponse.videoDetails?.title
      ?? document.title.replace(/\s*-\s*YouTube\s*$/i, "")
      ?? "YouTube Transcript",
  ).trim() || "YouTube Transcript";
  const playerMicroformat = playerResponse.microformat
    ?.playerMicroformatRenderer;
  const channelId = String(
    playerResponse.videoDetails?.channelId
      ?? playerMicroformat?.externalChannelId
      ?? "",
  ).trim();
  const channelHandle = extractYoutubeChannelHandle(
    playerMicroformat?.ownerProfileUrl,
    playerMicroformat?.vanityChannelUrl,
  ) || findYoutubeChannelHandleForChannel(
    metadata.initialData,
    channelId,
  );
  const channelTitle = String(
    playerResponse.videoDetails?.author
      ?? playerMicroformat?.ownerChannelName
      ?? "",
  ).trim();
  const channel = channelHandle || channelTitle;
  const stableChannelId = /^UC[A-Za-z0-9_-]{22}$/.test(channelId)
    ? channelId
    : "";
  const channelUrl = stableChannelId
    ? `https://www.youtube.com/channel/${stableChannelId}`
    : channelHandle
      ? `https://www.youtube.com/@${encodeURIComponent(channelHandle)}`
      : "";
  const date = String(
    playerMicroformat?.publishDate
      ?? playerMicroformat?.uploadDate
      ?? "",
  ).trim();
  const params = transcriptParamsFromInitialData(metadata.initialData);
  const tracks = captionTracksFromPlayerResponse(playerResponse);
  const availableTracks = tracks.map(({ id, languageCode, label, automatic }) => ({ id, languageCode, label, automatic }));
  onTracks?.(availableTracks);
  const requestedTrack = requestedTrackId ? tracks.find(track => track.id === requestedTrackId) : null;
  if (requestedTrackId && !requestedTrack) throw new Error("transcript-language-unavailable");
  let selectedTrackId: string | null = null;
  let items = requestedTrackId ? [] : await fetchInnertubeTranscript(
    params,
    innertubeConfigFromHtml(
      `${metadata.html}\n${configurationSourceFromDocument()}`,
    ),
    signal,
  ).catch((error) => {
    if (signal.aborted) {
      throw error;
    }
    return [];
  });
  const track = requestedTrack ?? selectCaptionTrack(
    tracks,
    language,
  );
  if (items.length === 0 && track) {
    items = await fetchCaptionItems(track, videoId, signal).catch((error) => {
      if (signal.aborted) {
        throw error;
      }
      return [];
    });
    if (items.length) selectedTrackId = track.id;
  }
  // Explicit choices must never silently return another language from the native panel.
  if (items.length === 0 && allowVisibleFallback && !requestedTrackId) {
    items = await extractVisibleTranscript(signal);
  }
  if (items.length === 0) {
    const declaredTracks = playerResponse.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    const hasNoCaptions = playerResponse.playabilityStatus?.status === "OK"
      && !params && (declaredTracks === undefined || Array.isArray(declaredTracks) && declaredTracks.length === 0);
    throw new Error(hasNoCaptions ? "transcript-unavailable" : "transcript-load-failed");
  }
  return {
    tracks: availableTracks,
    selectedTrackId,
    channel,
    channelHandle: channelHandle ? `@${channelHandle}` : "",
    channelId: stableChannelId,
    channelTitle: channelTitle || channelHandle || "YouTube Channel",
    channelUrl,
    date,
    videoId,
    title,
    items,
  };
}

async function extractTranscript(
  videoId: string,
  language: YoutubeRuntimeLanguage,
  signal: AbortSignal,
  allowVisibleFallback = true,
  requestedTrackId?: string,
  onTracks?: (tracks: TranscriptTrackOption[]) => void,
  onWaitingForAd?: (waiting: boolean) => void,
): Promise<ExtractedTranscript> {
  let retriesAfterAd = 0;
  while (true) {
    if (await waitForWatchAdvertisement(videoId, signal, onWaitingForAd)) retriesAfterAd = 1;
    if (signal.aborted) throw abortError();
    const attempt = new AbortController();
    let interruptedByAd = false;
    const abortAttempt = () => attempt.abort();
    const checkAdvertisement = () => {
      if (!interruptedByAd && isWatchAdvertisement(videoId)) {
        interruptedByAd = true;
        attempt.abort();
      }
    };
    // Observe only while extracting, including player replacement during SPA playback.
    const observer = new MutationObserver(checkAdvertisement);
    observer.observe(document.documentElement, {
      attributes: true, attributeFilter: ["class"], childList: true, subtree: true,
    });
    signal.addEventListener("abort", abortAttempt, { once: true });
    try {
      checkAdvertisement();
      if (attempt.signal.aborted) throw abortError();
      const result = await extractTranscriptAttempt(
        videoId, language, attempt.signal, allowVisibleFallback, requestedTrackId, onTracks,
      );
      checkAdvertisement();
      if (attempt.signal.aborted) throw abortError();
      return result;
    } catch (error) {
      if (signal.aborted) throw abortError();
      if (interruptedByAd || isWatchAdvertisement(videoId)) {
        retriesAfterAd = 1;
      } else if (retriesAfterAd > 0) {
        retriesAfterAd -= 1;
        await waitForDelay(1_000, signal);
      } else {
        throw error;
      }
    } finally {
      observer.disconnect();
      signal.removeEventListener("abort", abortAttempt);
    }
  }
}

function transcriptFailureMessage(error: unknown, copy: TranscriptCopy) {
  return error instanceof Error && error.message === "transcript-unavailable"
    ? copy.unavailable
    : copy.loadFailed;
}

export async function extractYoutubeTranscriptForVideo(
  videoId: string,
  language: YoutubeRuntimeLanguage,
  signal: AbortSignal,
  allowVisibleFallback = false,
) {
  return await extractTranscript(
    videoId,
    language,
    signal,
    allowVisibleFallback,
  );
}

function createStyle() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    ${TRANSCRIPT_READER_CSS}
    #${PANEL_ID},
    #${SHORTS_DIALOG_ID},
    #${SETTINGS_DIALOG_ID} {
      --iruda-transcript-surface: #fff;
      --iruda-transcript-raised: #f2f2f2;
      --iruda-transcript-text: #0f0f0f;
      --iruda-transcript-muted: #606060;
      --iruda-transcript-border: rgba(0, 0, 0, .14);
      --iruda-transcript-hover: rgba(0, 0, 0, .1);
      --iruda-transcript-error: #c00;
      color-scheme: light;
    }
    html[dark] #${PANEL_ID},
    html[dark] #${SHORTS_DIALOG_ID},
    html[dark] #${SETTINGS_DIALOG_ID} {
      --iruda-transcript-surface: #0f0f0f;
      --iruda-transcript-raised: #272727;
      --iruda-transcript-text: #f1f1f1;
      --iruda-transcript-muted: #aaa;
      --iruda-transcript-border: rgba(255, 255, 255, .2);
      --iruda-transcript-hover: rgba(255, 255, 255, .1);
      --iruda-transcript-error: #ff7070;
      color-scheme: dark;
    }
    #${PANEL_ID} {
      --iruda-transcript-raised: #f5f5f7;
      --iruda-transcript-border: #e5e5e9;
      --iruda-transcript-hover: #ececf0;
      --iruda-transcript-accent: #292931;
      --iruda-transcript-on-accent: #fff;
      --iruda-transcript-current: #e53935;
      background: var(--iruda-transcript-surface);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 14px;
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      font-family: "Pretendard Variable", Pretendard, Roboto, Arial, sans-serif;
      margin-bottom: 12px;
      padding: 0 16px;
      width: 100%;
      min-width: 0;
      container: iruda-transcript / inline-size;
      box-shadow: 0 2px 8px rgba(0, 0, 0, .025);
    }
    html[dark] #${PANEL_ID} {
      --iruda-transcript-raised: #242426;
      --iruda-transcript-border: #37373b;
      --iruda-transcript-hover: #333338;
      --iruda-transcript-accent: #f1f1f3;
      --iruda-transcript-on-accent: #202024;
      --iruda-transcript-current: #ff625d;
    }
    #${PANEL_ID} *, #${PANEL_ID} *::before, #${PANEL_ID} *::after {
      box-sizing: border-box;
    }
    #${PANEL_ID} .iruda-transcript-header {
      align-items: center;
      display: grid;
      grid-template-columns: minmax(0, 1fr) clamp(108px, 38cqw, 190px);
      gap: 12px;
      border-bottom: 1px solid var(--iruda-transcript-border);
      padding: 18px 0 14px;
    }
    #${PANEL_ID} .iruda-transcript-identity {
      min-width: 0;
    }
    #${PANEL_ID} .iruda-transcript-header .iruda-transcript-language {
      width: 100%;
      margin: 0;
    }
    #${PANEL_ID} .iruda-transcript-title {
      align-items: center;
      display: flex;
      font-size: 22px;
      font-weight: 700;
      gap: 10px;
      line-height: 1.3;
      letter-spacing: -.5px;
      min-width: 0;
    }
    #${PANEL_ID} .iruda-transcript-title svg {
      fill: none;
      height: 24px;
      flex: 0 0 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
    }
    #${PANEL_ID} .iruda-transcript-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 12px 0;
      border-top: 1px solid var(--iruda-transcript-border);
    }
    #${PANEL_ID} .iruda-transcript-action {
      align-items: center;
      background: var(--iruda-transcript-surface);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 8px;
      color: var(--iruda-transcript-text);
      cursor: pointer;
      display: inline-flex;
      min-height: 36px;
      gap: 6px;
      font: 600 12px/1.3 "Pretendard Variable", Pretendard, Roboto, Arial, sans-serif;
      justify-content: center;
      padding: 8px 11px;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background .14s, border-color .14s, box-shadow .14s;
    }
    #${PANEL_ID} .iruda-transcript-action:hover:not(:disabled) {
      background: var(--iruda-transcript-hover);
      border-color: var(--iruda-transcript-muted);
    }
    #${PANEL_ID} .iruda-transcript-action:active:not(:disabled) {
      box-shadow: inset 0 1px 3px rgba(0, 0, 0, .15);
    }
    #${PANEL_ID} .iruda-transcript-action[data-action="download"] {
      margin-inline-start: auto;
    }
    #${PANEL_ID} .iruda-transcript-action[data-action="copy"] {
      background: var(--iruda-transcript-accent);
      border-color: var(--iruda-transcript-accent);
      color: var(--iruda-transcript-on-accent);
      min-width: 104px;
    }
    #${PANEL_ID} .iruda-transcript-action[data-action="copy"]:hover:not(:disabled) {
      background: color-mix(in srgb, var(--iruda-transcript-accent) 85%, var(--iruda-transcript-surface));
    }
    #${PANEL_ID} .iruda-transcript-action[aria-busy="true"] {
      cursor: progress;
    }
    #${PANEL_ID} .iruda-transcript-action:focus-visible {
      outline: 2px solid var(--iruda-transcript-accent);
      outline-offset: 2px;
    }
    #${PANEL_ID} .iruda-transcript-action:disabled {
      cursor: default;
      opacity: .45;
    }
    #${PANEL_ID} .iruda-transcript-action svg {
      fill: none;
      height: 16px;
      flex: 0 0 16px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 16px;
    }
    @container iruda-transcript (max-width: 480px) {
      #${PANEL_ID} .iruda-transcript-action:is([data-action="refresh"], [data-action="settings"]) {
        width: 36px;
        padding: 8px;
      }
      #${PANEL_ID} .iruda-transcript-action:is([data-action="refresh"], [data-action="settings"]) .iruda-transcript-action-label {
        display: none;
      }
      #${PANEL_ID} .iruda-transcript-title { font-size: 19px; }
      #${PANEL_ID} .iruda-transcript-header { gap: 10px; }
    }
    @container iruda-transcript (max-width: 380px) {
      #${PANEL_ID} .iruda-transcript-header { gap: 8px; }
      #${PANEL_ID} .iruda-transcript-title { font-size: 16px; gap: 7px; }
      #${PANEL_ID} .iruda-transcript-title svg { width: 20px; height: 20px; flex-basis: 20px; }
      #${PANEL_ID} .iruda-transcript-title span { min-width: 0; overflow-wrap: anywhere; }
      #${PANEL_ID} .iruda-transcript-status { font-size: 11px; padding-inline-start: 27px; }
    }
    @media (pointer: coarse) {
      #${PANEL_ID} .iruda-transcript-footer { --iruda-transcript-utility-size: 44px; }
      #${PANEL_ID} .iruda-transcript-action { min-height: 44px; }
      #${PANEL_ID} .iruda-transcript-action:is([data-action="refresh"], [data-action="settings"]) { min-width: 44px; }
    }
    @container iruda-transcript (max-width: 320px) {
      #${PANEL_ID} .iruda-transcript-footer {
        display: grid;
        grid-template-columns: repeat(2, var(--iruda-transcript-utility-size, 36px)) minmax(0, 1fr) minmax(0, 1.45fr);
        gap: 5px;
      }
      #${PANEL_ID} .iruda-transcript-footer .iruda-transcript-action:is([data-action="download"], [data-action="copy"]) {
        width: 100%;
        min-width: 0;
        margin: 0;
        padding-inline: 5px;
        font-size: 11px;
        gap: 5px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      #${PANEL_ID} .iruda-transcript-action { transition: none; }
    }
    #${NATIVE_PANEL_ACTIONS_ID} {
      align-items: center;
      display: flex;
      flex: 0 0 auto;
      gap: 0;
      margin-left: auto;
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: var(--yt-spec-text-primary, currentColor);
      cursor: pointer;
      display: inline-flex;
      height: 40px;
      justify-content: center;
      padding: 0;
      width: 40px;
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action:hover {
      background: var(--yt-spec-badge-chip-background, rgba(0, 0, 0, .1));
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action:focus-visible {
      outline: 2px solid var(--yt-spec-call-to-action, #065fd4);
      outline-offset: 2px;
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action:disabled {
      cursor: default;
      opacity: .45;
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action svg {
      fill: none;
      height: 20px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 20px;
    }
    #${NATIVE_PANEL_ACTIONS_ID} .iruda-transcript-action-label {
      display: none;
    }
    #${PANEL_ID} .iruda-transcript-status {
      color: var(--iruda-transcript-muted);
      font-size: 12px;
      line-height: 18px;
      margin-top: 5px;
      padding-inline-start: 34px;
      min-height: 18px;
    }
    #${PANEL_ID} .iruda-transcript-status[data-state="error"] {
      color: var(--iruda-transcript-error);
    }
    #${PANEL_ID} .iruda-transcript-content {
      background: var(--iruda-transcript-raised);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 8px;
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      font: 13px/1.7 "Pretendard Variable", Pretendard, Roboto, Arial, sans-serif;
      height: 320px;
      min-height: 160px;
      max-height: 60vh;
      display: block;
      padding: 10px 12px;
      resize: vertical;
      scrollbar-color: var(--iruda-transcript-border) transparent;
      width: 100%;
    }
    #${PANEL_ID} .iruda-transcript-content:focus-visible {
      border-color: var(--iruda-transcript-accent);
      outline: 2px solid var(--iruda-transcript-accent);
      outline-offset: 1px;
    }
    #${SHORTS_BUTTON_ID}.iruda-youtube-transcript-shorts-button {
      align-items: center;
      cursor: pointer;
      display: inline-flex;
      justify-content: center;
    }
    #${SHORTS_BUTTON_ID}.iruda-youtube-transcript-shorts-button svg {
      display: block;
      fill: none;
      height: 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
    }
    #${SHORTS_BUTTON_ID}.iruda-youtube-transcript-shorts-fallback {
      background: rgba(0, 0, 0, .55);
      border: 0;
      border-radius: 999px;
      color: #fff;
      height: 48px;
      margin: 0;
      padding: 0;
      width: 48px;
    }
    #${SHORTS_BUTTON_ID}[aria-busy="true"] {
      cursor: progress;
      opacity: .6;
    }
    #${SHORTS_TOAST_ID} {
      background: rgba(15, 15, 15, .94);
      border: 1px solid rgba(255, 255, 255, .2);
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
      color: #fff;
      font-family: Roboto, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.4;
      max-width: min(420px, 78vw);
      padding: 9px 12px;
      pointer-events: none;
      position: fixed;
      right: 16px;
      top: 16px;
      z-index: 2147483647;
    }
    [data-iruda-youtube-shorts-action-for="${SHORTS_BUTTON_ID}"] {
      align-items: center;
      display: flex;
      justify-content: center;
      width: 100%;
    }
    [data-iruda-youtube-shorts-action-for="${SHORTS_BUTTON_ID}"]
      > .ytSpecButtonShapeWithLabelHost {
      align-items: center;
      display: flex;
      flex-direction: column;
    }
    #${SHORTS_BACKDROP_ID} {
      align-items: center;
      background: rgba(0, 0, 0, .58);
      display: flex;
      inset: 0;
      justify-content: center;
      padding: 20px;
      position: fixed;
      z-index: 2147483647;
    }
    #${SETTINGS_BACKDROP_ID} {
      align-items: center;
      background: rgba(0, 0, 0, .58);
      display: flex;
      inset: 0;
      justify-content: center;
      padding: 20px;
      position: fixed;
      z-index: 2147483647;
    }
    #${SETTINGS_DIALOG_ID} {
      background: var(--iruda-transcript-surface);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 16px;
      box-shadow: 0 18px 56px rgba(0, 0, 0, .42);
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      display: flex;
      flex-direction: column;
      font-family: Roboto, Arial, sans-serif;
      max-height: min(760px, calc(100vh - 40px));
      overflow: hidden;
      width: min(520px, calc(100vw - 40px));
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-header {
      align-items: center;
      border-bottom: 1px solid var(--iruda-transcript-border);
      display: flex;
      flex: 0 0 auto;
      justify-content: space-between;
      padding: 14px 18px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-title {
      font-size: 18px;
      font-weight: 600;
      line-height: 24px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-action {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 8px;
      color: var(--iruda-transcript-text);
      cursor: pointer;
      display: inline-flex;
      height: 32px;
      justify-content: center;
      padding: 0;
      width: 32px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-action:hover {
      background: var(--iruda-transcript-hover);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-action svg {
      fill: none;
      height: 18px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 18px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-body {
      overflow-y: auto;
      padding: 18px;
      scrollbar-color: var(--iruda-transcript-border) transparent;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-section +
      .iruda-transcript-settings-section {
      margin-top: 20px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-section-title {
      font-size: 14px;
      font-weight: 600;
      line-height: 20px;
      margin: 0 0 10px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-settings-list {
      background: var(--iruda-transcript-raised);
      border-radius: 10px;
      overflow: hidden;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-setting-item {
      align-items: center;
      display: flex;
      gap: 16px;
      justify-content: space-between;
      min-height: 52px;
      padding: 10px 12px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-setting-item +
      .iruda-transcript-setting-item {
      border-top: 1px solid var(--iruda-transcript-border);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-setting-copy {
      min-width: 0;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-setting-label {
      font-size: 13px;
      font-weight: 500;
      line-height: 18px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-setting-description {
      color: var(--iruda-transcript-muted);
      font-size: 11px;
      line-height: 16px;
      margin-top: 2px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch {
      display: inline-flex;
      flex: 0 0 auto;
      position: relative;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch input {
      cursor: pointer;
      height: 100%;
      inset: 0;
      margin: 0;
      opacity: 0;
      position: absolute;
      width: 100%;
      z-index: 1;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch-track {
      background: var(--iruda-transcript-border);
      border-radius: 999px;
      display: block;
      height: 24px;
      position: relative;
      transition: background-color .15s ease;
      width: 42px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch-thumb {
      background: #fff;
      border-radius: 999px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, .28);
      height: 18px;
      left: 3px;
      position: absolute;
      top: 3px;
      transition: transform .15s ease;
      width: 18px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch input:checked +
      .iruda-transcript-switch-track {
      background: var(--yt-spec-call-to-action, #065fd4);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch input:checked +
      .iruda-transcript-switch-track .iruda-transcript-switch-thumb {
      transform: translateX(18px);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-switch input:focus-visible +
      .iruda-transcript-switch-track {
      outline: 2px solid var(--yt-spec-call-to-action, #065fd4);
      outline-offset: 2px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-segment-row,
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-header {
      align-items: center;
      display: flex;
      gap: 12px;
      justify-content: space-between;
      margin-top: 12px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-segment-label,
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-label {
      font-size: 12px;
      font-weight: 500;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-segment-control {
      background: var(--iruda-transcript-raised);
      border-radius: 8px;
      display: inline-flex;
      padding: 3px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-segment-button {
      background: transparent;
      border: 0;
      border-radius: 6px;
      color: var(--iruda-transcript-muted);
      cursor: pointer;
      font: 500 11px/1 Roboto, Arial, sans-serif;
      min-height: 28px;
      padding: 0 9px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-segment-button.is-active {
      background: var(--iruda-transcript-surface);
      color: var(--iruda-transcript-text);
      box-shadow: 0 1px 3px rgba(0, 0, 0, .16);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-count {
      color: var(--iruda-transcript-muted);
      font-size: 11px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-list {
      display: grid;
      gap: 8px;
      margin-top: 10px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-item {
      align-items: center;
      background: var(--iruda-transcript-raised);
      border: 1px solid transparent;
      border-radius: 8px;
      display: grid;
      gap: 7px;
      grid-template-columns: 24px minmax(0, 1fr) 28px;
      padding: 6px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-item.is-selected {
      border-color: var(--yt-spec-call-to-action, #065fd4);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-select,
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-delete {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 6px;
      color: var(--iruda-transcript-muted);
      cursor: pointer;
      display: inline-flex;
      height: 28px;
      justify-content: center;
      padding: 0;
      width: 28px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-select[aria-pressed="true"] {
      color: var(--yt-spec-call-to-action, #065fd4);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-select::before {
      border: 1px solid currentColor;
      border-radius: 999px;
      content: "";
      height: 12px;
      width: 12px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-select[aria-pressed="true"]::after {
      background: currentColor;
      border-radius: 999px;
      content: "";
      height: 6px;
      position: absolute;
      width: 6px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-select {
      position: relative;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-delete:hover {
      background: var(--iruda-transcript-hover);
      color: var(--iruda-transcript-error);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-delete svg {
      fill: none;
      height: 15px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 15px;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-prompt-input {
      background: var(--iruda-transcript-surface);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 6px;
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      font: 12px/1.4 Roboto, Arial, sans-serif;
      min-width: 0;
      padding: 7px 8px;
      width: 100%;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-add-prompt {
      background: transparent;
      border: 1px dashed var(--iruda-transcript-border);
      border-radius: 8px;
      color: var(--iruda-transcript-text);
      cursor: pointer;
      font: 500 12px/1 Roboto, Arial, sans-serif;
      margin-top: 10px;
      min-height: 36px;
      width: 100%;
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-add-prompt:hover {
      background: var(--iruda-transcript-hover);
    }
    #${SETTINGS_DIALOG_ID} .iruda-transcript-add-prompt:disabled {
      cursor: default;
      opacity: .45;
    }
    #${SHORTS_DIALOG_ID} {
      background: var(--iruda-transcript-surface);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 12px;
      box-shadow: 0 18px 56px rgba(0, 0, 0, .42);
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      font-family: Roboto, Arial, sans-serif;
      max-height: min(720px, calc(100vh - 40px));
      padding: 16px;
      width: min(640px, calc(100vw - 40px));
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-header {
      align-items: center;
      display: flex;
      gap: 12px;
      justify-content: space-between;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-title {
      align-items: center;
      display: flex;
      font-size: 16px;
      font-weight: 600;
      gap: 8px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-actions {
      display: flex;
      gap: 4px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-title svg,
    #${SHORTS_DIALOG_ID} .iruda-transcript-action svg {
      fill: none;
      height: 20px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 20px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-action {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 8px;
      color: var(--iruda-transcript-text);
      cursor: pointer;
      display: inline-flex;
      height: 32px;
      justify-content: center;
      padding: 0;
      width: 32px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-action:hover {
      background: var(--iruda-transcript-hover);
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-content {
      background: var(--iruda-transcript-raised);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 8px;
      box-sizing: border-box;
      color: var(--iruda-transcript-text);
      font: 13px/1.55 Roboto, Arial, sans-serif;
      height: min(420px, 55vh);
      padding: 10px 12px;
      resize: vertical;
      width: 100%;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-status {
      color: var(--iruda-transcript-muted);
      font-size: 12px;
      line-height: 18px;
      margin: 8px 0;
      min-height: 18px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-status[data-state="error"] {
      color: var(--iruda-transcript-error);
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-dialog-footer {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin-top: 10px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-dialog-button {
      background: var(--iruda-transcript-raised);
      border: 1px solid var(--iruda-transcript-border);
      border-radius: 8px;
      color: var(--iruda-transcript-text);
      cursor: pointer;
      font: 600 12px/1 Roboto, Arial, sans-serif;
      height: 32px;
      padding: 0 12px;
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-dialog-button:hover {
      background: var(--iruda-transcript-hover);
    }
    #${SHORTS_DIALOG_ID} .iruda-transcript-dialog-button:disabled {
      cursor: default;
      opacity: .45;
    }
    @media (prefers-reduced-motion: reduce) {
      #${PANEL_ID} * { scroll-behavior: auto !important; }
    }
  `;
  (document.head ?? document.documentElement).appendChild(style);
}

function iconSvg(
  name: "file" | "check" | "refresh" | "copy" | "download" | "close" | "settings" | "delete",
) {
  const paths = {
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    settings: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    delete: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  } as const;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}

function createActionButton(label: string, icon: string, visibleLabel?: string) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "iruda-transcript-action";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = icon;
  if (visibleLabel) {
    const text = document.createElement("span");
    text.className = "iruda-transcript-action-label";
    text.textContent = visibleLabel;
    button.append(text);
  }
  return button;
}

function setActionButtonLabel(button: HTMLButtonElement, label: string) {
  button.setAttribute("aria-label", label);
  button.title = label;
}

function createPanel(copy: TranscriptCopy, videoId: string, language: YoutubeRuntimeLanguage): PanelElements {
  const ko = language === "ko";
  const panel = document.createElement("section");
  panel.id = PANEL_ID;
  panel.dataset.irudaYoutubeTranscript = "true";
  panel.dataset.videoId = videoId;
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", copy.title);

  const header = document.createElement("div");
  header.className = "iruda-transcript-header";
  const title = document.createElement("div");
  title.className = "iruda-transcript-title";
  title.innerHTML = `${iconSvg("file")}<span>${copy.title}</span>`;
  const actions = document.createElement("div");
  actions.className = "iruda-transcript-actions iruda-transcript-footer";
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", ko ? "자막 도구" : "Transcript tools");
  const refreshButton = createActionButton(copy.extract, iconSvg("refresh"), ko ? "새로고침" : "Refresh");
  refreshButton.dataset.action = "refresh";
  refreshButton.setAttribute("aria-busy", "false");
  const copyButton = createActionButton(copy.copy, iconSvg("copy"), ko ? "전체 복사" : "Copy all");
  copyButton.dataset.action = "copy";
  copyButton.dataset.irudaTranscriptCopy = "true";
  const downloadButton = createActionButton(copy.download, iconSvg("download"), ko ? "저장" : "Save");
  downloadButton.dataset.action = "download";
  const settingsButton = createActionButton(copy.settings, iconSvg("settings"), ko ? "설정" : "Settings");
  settingsButton.dataset.action = "settings";
  copyButton.disabled = true;
  downloadButton.disabled = true;
  actions.append(refreshButton, settingsButton, downloadButton, copyButton);

  const status = document.createElement("div");
  status.className = "iruda-transcript-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = copy.idle;
  status.dataset.state = "idle";
  const identity = document.createElement("div");
  identity.className = "iruda-transcript-identity";
  identity.append(title, status);
  header.append(identity);

  const textarea = document.createElement("textarea");
  textarea.className = "iruda-transcript-content";
  textarea.readOnly = true;
  textarea.setAttribute("aria-label", copy.contentLabel);

  panel.append(header, textarea, actions);
  return {
    panel,
    actions,
    textarea,
    status,
    refreshButton,
    copyButton,
    downloadButton,
    settingsButton,
  };
}

function restorePanelActions(panelElements: PanelElements) {
  const buttons = [
    panelElements.refreshButton,
    panelElements.settingsButton,
    panelElements.downloadButton,
    panelElements.copyButton,
  ];
  if (buttons.some((button, index) => panelElements.actions.children[index] !== button)) {
    panelElements.actions.append(...buttons);
  }
  document.getElementById(NATIVE_PANEL_ACTIONS_ID)?.remove();
}

function syncNativePanelActions(
  panelElements: PanelElements,
  copy: TranscriptCopy,
) {
  const nativePanel = document.querySelector<HTMLElement>(
    NATIVE_TRANSCRIPT_PANEL_SELECTOR,
  );
  if (
    !nativePanel
    || nativePanel.hidden
    || nativePanel.getAttribute("aria-hidden") === "true"
    || nativePanel.getAttribute("visibility")
      !== "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"
  ) {
    restorePanelActions(panelElements);
    return;
  }

  const visibilityButton = nativePanel.querySelector<HTMLElement>(
    "ytd-engagement-panel-title-header-renderer #visibility-button",
  );
  if (!visibilityButton?.parentElement) {
    restorePanelActions(panelElements);
    return;
  }

  let actions = document.getElementById(NATIVE_PANEL_ACTIONS_ID);
  if (actions && !nativePanel.contains(actions)) {
    actions.remove();
    actions = null;
  }
  if (!actions) {
    actions = document.createElement("div");
    actions.id = NATIVE_PANEL_ACTIONS_ID;
    actions.dataset.irudaYoutubeTranscriptActions = "true";
    actions.setAttribute("role", "group");
    actions.setAttribute("aria-label", copy.title);
  }

  const buttons = [
    panelElements.copyButton,
    panelElements.downloadButton,
    panelElements.settingsButton,
  ];
  if (
    buttons.some((button, index) => actions?.children[index] !== button)
    || actions.childElementCount !== buttons.length
  ) {
    actions.append(...buttons);
  }
  if (actions.nextElementSibling !== visibilityButton) {
    visibilityButton.before(actions);
  }
}

function createShortsActionButton(
  copy: TranscriptCopy,
  template: HTMLButtonElement | null,
  activate: () => void,
) {
  const button = document.createElement("button");
  button.id = SHORTS_BUTTON_ID;
  button.type = "button";
  button.dataset.irudaYoutubeTranscriptShorts = "true";
  button.setAttribute("aria-label", copy.shortAction);
  button.title = copy.shortAction;

  const templateClasses = String(template?.className ?? "")
    .split(/\s+/)
    .filter((className) => /^(?:ytSpec|yt-spec-)/.test(className));
  button.className = templateClasses.length > 0
    ? `${templateClasses.join(" ")} iruda-youtube-transcript-shorts-button`
    : "iruda-youtube-transcript-shorts-button iruda-youtube-transcript-shorts-fallback";

  const modern = templateClasses.some((className) => (
    className.startsWith("ytSpecButtonShapeNext")
  ));
  const icon = document.createElement("div");
  icon.className = modern
    ? "ytSpecButtonShapeNextIcon ytSpecButtonShapeNextElevatedContent"
    : "yt-spec-button-shape-next__icon";
  icon.classList.add("iruda-transcript-shorts-icon");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = iconSvg("file");
  const feedback = document.createElement("yt-touch-feedback-shape");
  feedback.className = modern
    ? "ytSpecTouchFeedbackShapeHost ytSpecTouchFeedbackShapeTouchResponse"
    : "yt-spec-touch-feedback-shape yt-spec-touch-feedback-shape--touch-response";
  button.append(icon, feedback);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    activate();
  });
  return button;
}

function createShortsDialog(
  copy: TranscriptCopy,
  videoId: string,
  close: () => void,
): ShortsDialogElements {
  const backdrop = document.createElement("div");
  backdrop.id = SHORTS_BACKDROP_ID;
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      close();
    }
  });

  const dialog = document.createElement("section");
  dialog.id = SHORTS_DIALOG_ID;
  dialog.dataset.videoId = videoId;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", copy.title);

  const header = document.createElement("div");
  header.className = "iruda-transcript-header";
  const title = document.createElement("div");
  title.className = "iruda-transcript-title";
  title.innerHTML = `${iconSvg("file")}<span>${copy.title}</span>`;
  const actions = document.createElement("div");
  actions.className = "iruda-transcript-actions";
  const settingsButton = createActionButton(copy.settings, iconSvg("settings"));
  const closeButton = createActionButton(copy.close, iconSvg("close"));
  closeButton.addEventListener("click", close);
  actions.append(settingsButton, closeButton);
  header.append(title, actions);

  const status = document.createElement("div");
  status.className = "iruda-transcript-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.dataset.state = "busy";
  status.textContent = copy.loading;

  const textarea = document.createElement("textarea");
  textarea.className = "iruda-transcript-content";
  textarea.readOnly = true;
  textarea.setAttribute("aria-label", copy.contentLabel);

  const footer = document.createElement("div");
  footer.className = "iruda-transcript-dialog-footer";
  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "iruda-transcript-dialog-button";
  copyButton.textContent = copy.copy;
  copyButton.disabled = true;
  const downloadButton = document.createElement("button");
  downloadButton.type = "button";
  downloadButton.className = "iruda-transcript-dialog-button";
  downloadButton.textContent = copy.download;
  downloadButton.disabled = true;
  footer.append(copyButton, downloadButton);

  dialog.append(header, status, textarea, footer);
  backdrop.appendChild(dialog);
  (document.body ?? document.documentElement).appendChild(backdrop);
  closeButton.focus();
  return {
    backdrop,
    dialog,
    status,
    textarea,
    copyButton,
    downloadButton,
    settingsButton,
  };
}

function createTranscriptSettingsDialog(
  copy: TranscriptCopy,
  initialSettings: YoutubeTranscriptSettings,
  onChange: (settings: YoutubeTranscriptSettings) => void,
  close: () => void,
): TranscriptSettingsDialogElements {
  let current = normalizeYoutubeTranscriptSettings(initialSettings);
  const backdrop = document.createElement("div");
  backdrop.id = SETTINGS_BACKDROP_ID;
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      close();
    }
  });

  const dialog = document.createElement("section");
  dialog.id = SETTINGS_DIALOG_ID;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", copy.settings);

  const header = document.createElement("div");
  header.className = "iruda-transcript-settings-header";
  const title = document.createElement("div");
  title.className = "iruda-transcript-settings-title";
  title.textContent = copy.settings;
  const closeButton = createActionButton(copy.closeSettings, iconSvg("close"));
  closeButton.addEventListener("click", close);
  header.append(title, closeButton);

  const body = document.createElement("div");
  body.className = "iruda-transcript-settings-body";
  dialog.append(header, body);
  backdrop.appendChild(dialog);
  (document.body ?? document.documentElement).appendChild(backdrop);

  const commit = (
    value: YoutubeTranscriptSettings,
    rerender = false,
  ) => {
    current = normalizeYoutubeTranscriptSettings(value);
    onChange(current);
    if (rerender) {
      render();
    }
  };

  const createToggle = (
    label: string,
    description: string,
    checked: boolean,
    onToggle: (checked: boolean) => void,
  ) => {
    const item = document.createElement("div");
    item.className = "iruda-transcript-setting-item";
    const text = document.createElement("div");
    text.className = "iruda-transcript-setting-copy";
    const itemLabel = document.createElement("div");
    itemLabel.className = "iruda-transcript-setting-label";
    itemLabel.textContent = label;
    const itemDescription = document.createElement("div");
    itemDescription.className = "iruda-transcript-setting-description";
    itemDescription.textContent = description;
    text.append(itemLabel, itemDescription);

    const toggle = document.createElement("label");
    toggle.className = "iruda-transcript-switch";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.setAttribute("aria-label", label);
    const track = document.createElement("span");
    track.className = "iruda-transcript-switch-track";
    const thumb = document.createElement("span");
    thumb.className = "iruda-transcript-switch-thumb";
    track.appendChild(thumb);
    toggle.append(input, track);
    input.addEventListener("change", () => onToggle(input.checked));
    item.append(text, toggle);
    return item;
  };

  const render = () => {
    body.replaceChildren();

    const scriptSection = document.createElement("section");
    scriptSection.className = "iruda-transcript-settings-section";
    const scriptTitle = document.createElement("h3");
    scriptTitle.className = "iruda-transcript-settings-section-title";
    scriptTitle.textContent = copy.scriptSettings;
    const outputDescription = document.createElement("p");
    outputDescription.className = "iruda-transcript-setting-description";
    outputDescription.textContent = copy.outputSettingsDescription;
    const scriptList = document.createElement("div");
    scriptList.className = "iruda-transcript-settings-list";
    scriptList.append(
      createToggle(
        copy.showTimestamps,
        copy.showTimestampsDescription,
        current.showTimestamps,
        (showTimestamps) => commit({ ...current, showTimestamps }),
      ),
      createToggle(
        copy.showTitle,
        copy.showTitleDescription,
        current.showTitle,
        (showTitle) => commit({ ...current, showTitle }),
      ),
      createToggle(
        copy.showUrl,
        copy.showUrlDescription,
        current.showUrl,
        (showUrl) => commit({ ...current, showUrl }),
      ),
      createToggle(
        copy.showDate,
        copy.showDateDescription,
        current.showDate,
        (showDate) => commit({ ...current, showDate }),
      ),
      createToggle(
        copy.showChannel,
        copy.showChannelDescription,
        current.showChannel,
        (showChannel) => commit({ ...current, showChannel }),
      ),
    );
    scriptSection.append(scriptTitle, outputDescription, scriptList);

    const promptSection = document.createElement("section");
    promptSection.className = "iruda-transcript-settings-section";
    const promptTitle = document.createElement("h3");
    promptTitle.className = "iruda-transcript-settings-section-title";
    promptTitle.textContent = copy.promptSettings;
    const promptSettingsList = document.createElement("div");
    promptSettingsList.className = "iruda-transcript-settings-list";
    promptSettingsList.appendChild(createToggle(
      copy.usePrompt,
      copy.usePromptDescription,
      current.promptEnabled,
      (promptEnabled) => commit({ ...current, promptEnabled }),
    ));

    const segmentRow = document.createElement("div");
    segmentRow.className = "iruda-transcript-segment-row";
    const segmentLabel = document.createElement("div");
    segmentLabel.className = "iruda-transcript-segment-label";
    segmentLabel.textContent = copy.promptPosition;
    const segmentControl = document.createElement("div");
    segmentControl.className = "iruda-transcript-segment-control";
    const topButton = document.createElement("button");
    topButton.type = "button";
    topButton.className = `iruda-transcript-segment-button${
      current.promptPosition === "top" ? " is-active" : ""
    }`;
    topButton.textContent = copy.promptTop;
    topButton.setAttribute(
      "aria-pressed",
      String(current.promptPosition === "top"),
    );
    const bottomButton = document.createElement("button");
    bottomButton.type = "button";
    bottomButton.className = `iruda-transcript-segment-button${
      current.promptPosition === "bottom" ? " is-active" : ""
    }`;
    bottomButton.textContent = copy.promptBottom;
    bottomButton.setAttribute(
      "aria-pressed",
      String(current.promptPosition === "bottom"),
    );
    topButton.addEventListener("click", () => commit({
      ...current,
      promptPosition: "top",
    }, true));
    bottomButton.addEventListener("click", () => commit({
      ...current,
      promptPosition: "bottom",
    }, true));
    segmentControl.append(topButton, bottomButton);
    segmentRow.append(segmentLabel, segmentControl);

    const promptHeader = document.createElement("div");
    promptHeader.className = "iruda-transcript-prompt-header";
    const promptLabel = document.createElement("div");
    promptLabel.className = "iruda-transcript-prompt-label";
    promptLabel.textContent = copy.promptList;
    const promptCount = document.createElement("div");
    promptCount.className = "iruda-transcript-prompt-count";
    promptCount.textContent = copy.promptCount(current.prompts.length);
    promptHeader.append(promptLabel, promptCount);

    const promptList = document.createElement("div");
    promptList.className = "iruda-transcript-prompt-list";
    current.prompts.forEach((prompt, index) => {
      const row = document.createElement("div");
      row.className = `iruda-transcript-prompt-item${
        current.selectedPromptIndex === index ? " is-selected" : ""
      }`;
      const selectButton = document.createElement("button");
      selectButton.type = "button";
      selectButton.className = "iruda-transcript-prompt-select";
      selectButton.setAttribute(
        "aria-label",
        copy.selectPrompt(index + 1),
      );
      selectButton.setAttribute(
        "aria-pressed",
        String(current.selectedPromptIndex === index),
      );
      selectButton.addEventListener("click", () => commit({
        ...current,
        selectedPromptIndex: index,
      }, true));

      const input = document.createElement("input");
      input.className = "iruda-transcript-prompt-input";
      input.type = "text";
      input.maxLength = MAX_YOUTUBE_TRANSCRIPT_PROMPT_LENGTH;
      input.value = prompt;
      input.placeholder = copy.promptPlaceholder;
      input.setAttribute("aria-label", `${copy.promptList} ${index + 1}`);
      input.addEventListener("input", () => {
        const prompts = [...current.prompts];
        prompts[index] = input.value;
        commit({ ...current, prompts });
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "iruda-transcript-prompt-delete";
      deleteButton.setAttribute(
        "aria-label",
        copy.deletePrompt(index + 1),
      );
      deleteButton.innerHTML = iconSvg("delete");
      deleteButton.addEventListener("click", () => {
        const prompts = current.prompts.filter((_, itemIndex) => (
          itemIndex !== index
        ));
        const selectedPromptIndex = current.selectedPromptIndex === index
          ? Math.min(index, prompts.length - 1)
          : current.selectedPromptIndex > index
            ? current.selectedPromptIndex - 1
            : current.selectedPromptIndex;
        commit({ ...current, prompts, selectedPromptIndex }, true);
      });
      row.append(selectButton, input, deleteButton);
      promptList.appendChild(row);
    });

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "iruda-transcript-add-prompt";
    addButton.textContent = copy.addPrompt;
    addButton.disabled = current.prompts.length >= MAX_YOUTUBE_TRANSCRIPT_PROMPTS;
    addButton.addEventListener("click", () => {
      if (current.prompts.length >= MAX_YOUTUBE_TRANSCRIPT_PROMPTS) {
        return;
      }
      const selectedPromptIndex = current.prompts.length;
      commit({
        ...current,
        prompts: [...current.prompts, copy.newPrompt],
        selectedPromptIndex,
      }, true);
      window.requestAnimationFrame(() => {
        const inputs = dialog.querySelectorAll<HTMLInputElement>(
          ".iruda-transcript-prompt-input",
        );
        const input = inputs.item(inputs.length - 1);
        input?.focus();
        input?.select();
      });
    });

    promptSection.append(
      promptTitle,
      promptSettingsList,
      segmentRow,
      promptHeader,
      promptList,
      addButton,
    );
    body.append(scriptSection, promptSection);
  };

  render();
  closeButton.focus();
  return {
    backdrop,
    dialog,
    update: (settings) => {
      current = normalizeYoutubeTranscriptSettings(settings);
      render();
    },
  };
}

function findPanelHost() {
  const flexy = document.querySelector<HTMLElement>("ytd-watch-flexy");
  if (!flexy) {
    return null;
  }
  const isVisible = (element: HTMLElement) => {
    let current: HTMLElement | null = element;
    while (current) {
      const style = getComputedStyle(current);
      if (
        current.hidden
        || style.display === "none"
        || style.visibility === "hidden"
      ) {
        return false;
      }
      if (current === flexy) {
        break;
      }
      current = current.parentElement;
    }
    return true;
  };
  const secondary = flexy.querySelector<HTMLElement>("#secondary-inner");
  if (secondary && isVisible(secondary)) {
    return secondary;
  }
  const related = flexy.querySelector<HTMLElement>("#related");
  if (related && isVisible(related)) {
    return related;
  }
  const below = flexy.querySelector<HTMLElement>("#below");
  return below && isVisible(below) ? below : null;
}

// Keep this local so the classic YouTube content script does not gain a
// shared ESM chunk with the thumbnail-actions runtime.
function createTranscriptMarkdownFilename(title: string) {
  const base = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 96) || "YouTube Transcript";
  return `${base}.md`;
}

function downloadText(text: string, filename: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  (document.body ?? document.documentElement).appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

function showShortsToast(message: string, timeoutMs = 2400) {
  document.getElementById(SHORTS_TOAST_ID)?.remove();
  const toast = document.createElement("div");
  toast.id = SHORTS_TOAST_ID;
  toast.role = "status";
  toast.setAttribute("aria-live", "polite");
  toast.textContent = message;
  (document.body ?? document.documentElement).appendChild(toast);
  if (timeoutMs > 0) {
    window.setTimeout(() => toast.remove(), timeoutMs);
  }
}

async function copyString(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // The selection fallback can still work when async clipboard access is
      // unavailable or no longer covered by the original user activation.
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.cssText = [
    "height:1px",
    "left:-9999px",
    "opacity:0",
    "position:fixed",
    "top:0",
    "width:1px",
  ].join(";");
  (document.body ?? document.documentElement).appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    if (!document.execCommand("copy")) {
      throw new Error("copy-failed");
    }
  } finally {
    textarea.remove();
  }
}

async function copyText(textarea: HTMLTextAreaElement) {
  await copyString(textarea.value);
}

export async function mountYoutubeTranscript(
  language: YoutubeRuntimeLanguage,
) {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeTranscriptCleanup?: () => void;
  };
  runtimeGlobal.__irudaYoutubeTranscriptCleanup?.();

  const copy = COPY[language];
  const storedSettings = await readYoutubeStorage(
    YOUTUBE_TRANSCRIPT_SETTINGS_KEY,
  );
  let transcriptSettings = normalizeYoutubeTranscriptSettings(
    storedSettings[YOUTUBE_TRANSCRIPT_SETTINGS_KEY],
  );
  const cache = new Map<string, TranscriptCacheEntry>();
  let destroyed = false;
  let panelElements: PanelElements | null = null;
  let activeResult: ExtractedTranscript | null = null;
  let extractionController: AbortController | null = null;
  let extractionGeneration = 0;
  let shortsDialogElements: ShortsDialogElements | null = null;
  let shortsExtractionController: AbortController | null = null;
  let shortsExtractionGeneration = 0;
  // Copy feedback lasts only for this runtime visit, including SPA navigation.
  const copiedTranscripts = new Set<string>();
  const copiedShorts = new Set<string>();
  let shortsMarkdown = "";
  let shortsFilename = "";
  let shortsResult: ExtractedTranscript | null = null;
  let settingsDialogElements: TranscriptSettingsDialogElements | null = null;
  let settingsReturnFocus: HTMLElement | null = null;
  let ensureTimer = 0;
  let panelRetryIndex = 0;
  let rerenderOutputs = () => {};

  createStyle();

  const setStatus = (message: string, state: "idle" | "busy" | "error") => {
    if (!panelElements) {
      return;
    }
    panelElements.status.textContent = message;
    panelElements.status.dataset.state = state;
    if (!panelElements.status.isConnected) {
      panelElements.panel.querySelector(".iruda-transcript-identity")?.appendChild(panelElements.status);
    }
  };

  const renderResult = (result: ExtractedTranscript) => {
    if (!panelElements) {
      return;
    }
    activeResult = result;
    panelElements.textarea.value = formatYoutubeTranscriptOutput(
      result,
      transcriptSettings,
    );
    panelElements.reader?.setItems(result.items);
    panelElements.reader?.setTracks(result.tracks ?? [], result.selectedTrackId ?? null);
    panelElements.reader?.setBusy(false);
    panelElements.copyButton.disabled = false;
    panelElements.downloadButton.disabled = false;
    syncNativePanelActions(panelElements, copy);
    setActionButtonLabel(panelElements.refreshButton, copy.refresh);
    panelElements.status.remove();
  };

  const closeSettingsDialog = () => {
    settingsDialogElements?.backdrop.remove();
    settingsDialogElements = null;
    if (settingsReturnFocus?.isConnected) {
      settingsReturnFocus.focus();
    }
    settingsReturnFocus = null;
  };

  const applyTranscriptSettings = (
    settings: YoutubeTranscriptSettings,
    persist = true,
  ) => {
    transcriptSettings = normalizeYoutubeTranscriptSettings(settings);
    rerenderOutputs();
    if (persist) {
      void writeYoutubeStorage({
        [YOUTUBE_TRANSCRIPT_SETTINGS_KEY]: transcriptSettings,
      });
    }
  };

  const openSettingsDialog = (trigger: HTMLElement) => {
    closeSettingsDialog();
    settingsReturnFocus = trigger;
    settingsDialogElements = createTranscriptSettingsDialog(
      copy,
      transcriptSettings,
      (settings) => applyTranscriptSettings(settings),
      closeSettingsDialog,
    );
  };

  const loadTranscript = async (force = false, trackId: string | null = activeResult?.selectedTrackId ?? null) => {
    const currentPanel = panelElements;
    const videoId = currentPanel?.panel.dataset.videoId;
    if (!videoId || destroyed) {
      return;
    }

    const cacheKey = `${videoId}:${trackId ?? "default"}`;
    extractionController?.abort();
    const generation = ++extractionGeneration;
    if (!force) {
      const cached = cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        renderResult(cached.result);
        currentPanel.refreshButton.disabled = false;
        currentPanel.refreshButton.setAttribute("aria-busy", "false");
        return;
      }
    }

    extractionController = new AbortController();
    const previousResult = activeResult;
    currentPanel.refreshButton.disabled = true;
    currentPanel.refreshButton.setAttribute("aria-busy", "true");
    currentPanel.copyButton.disabled = true;
    currentPanel.downloadButton.disabled = true;
    currentPanel.reader?.setBusy(true);
    if (!previousResult) currentPanel.textarea.value = "";
    setStatus(copy.loading, "busy");

    try {
      const result = await extractTranscript(
        videoId,
        language,
        extractionController.signal,
        true,
        trackId ?? undefined,
        tracks => {
          if (!destroyed && generation === extractionGeneration && panelElements === currentPanel) currentPanel.reader?.setTracks(tracks, trackId ?? null);
        },
        waiting => {
          if (!destroyed && generation === extractionGeneration && panelElements === currentPanel) {
            setStatus(waiting ? copy.waitingForAd : copy.loading, "busy");
          }
        },
      );
      if (
        destroyed
        || generation !== extractionGeneration
        || panelElements?.panel.dataset.videoId !== videoId
      ) {
        return;
      }
      cache.set(cacheKey, { result, timestamp: Date.now() });
      if (cache.size > 20) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) {
          cache.delete(oldestKey);
        }
      }
      renderResult(result);
    } catch (error) {
      if (
        destroyed
        || generation !== extractionGeneration
        || error instanceof DOMException && error.name === "AbortError"
      ) {
        return;
      }
      console.warn("[iruda-youtube-transcript] extraction failed", {
        error: error instanceof Error ? error.message : String(error),
        videoId,
      });
      if (previousResult) renderResult(previousResult);
      else currentPanel.reader?.setBusy(false);
      setStatus(trackId ? (language === "ko" ? "선택한 자막을 불러오지 못했습니다. 언어를 다시 선택해 주세요." : "Could not load the selected captions. Please select a language again.") : transcriptFailureMessage(error, copy), "error");
    } finally {
      if (
        !destroyed
        && generation === extractionGeneration
        && panelElements === currentPanel
      ) {
        currentPanel.refreshButton.disabled = false;
        currentPanel.refreshButton.setAttribute("aria-busy", "false");
        setActionButtonLabel(
          currentPanel.refreshButton,
          activeResult ? copy.refresh : copy.extract,
        );
      }
    }
  };

  const removePanel = () => {
    extractionController?.abort();
    extractionController = null;
    extractionGeneration += 1;
    document.getElementById(NATIVE_PANEL_ACTIONS_ID)?.remove();
    panelElements?.reader?.dispose();
    panelElements?.panel.remove();
    panelElements = null;
    activeResult = null;
  };

  const closeShortsDialog = () => {
    shortsExtractionController?.abort();
    shortsExtractionController = null;
    shortsExtractionGeneration += 1;
    document.getElementById(SHORTS_TOAST_ID)?.remove();
    shortsDialogElements?.backdrop.remove();
    shortsDialogElements = null;
    shortsMarkdown = "";
    shortsFilename = "";
    shortsResult = null;
    const button = document.getElementById(SHORTS_BUTTON_ID);
    button?.removeAttribute("aria-busy");
    if (location.pathname.startsWith("/shorts/") && button?.isConnected) {
      button.focus();
    }
  };

  const setShortsStatus = (
    message: string,
    state: "idle" | "busy" | "error",
  ) => {
    if (!shortsDialogElements) {
      return;
    }
    shortsDialogElements.status.textContent = message;
    shortsDialogElements.status.dataset.state = state;
  };

  const updatePanelCopyButton = (force = false) => {
    if (!panelElements) return;
    const copied = copiedTranscripts.has(panelElements.panel.dataset.videoId ?? "");
    const button = panelElements.copyButton;
    const state = copied ? "copied" : "idle";
    if (button.getAttribute("aria-busy") === "true" || !force && button.dataset.copyState === state) return;
    button.dataset.copyState = state;
    const icon = button.querySelector("svg");
    if (icon) icon.outerHTML = iconSvg(copied ? "check" : "copy");
    const label = button.querySelector(".iruda-transcript-action-label");
    if (label) label.textContent = language === "ko" ? copied ? "복사됨" : "전체 복사" : copied ? "Copied" : "Copy all";
    setActionButtonLabel(button, copied ? copy.copiedAction : copy.copy);
  };

  const updateShortsCopyButton = (button: HTMLButtonElement, videoId: string) => {
    const copied = copiedShorts.has(videoId);
    const state = copied ? "copied" : "idle";
    if (button.dataset.copyState !== state) {
      button.dataset.copyState = state;
      const icon = button.querySelector(".iruda-transcript-shorts-icon");
      if (icon) icon.innerHTML = iconSvg(copied ? "check" : "file");
      setActionButtonLabel(button, copied ? copy.shortCopiedAction : copy.shortAction);
    }
    const label = findShortsActionWrapper(SHORTS_BUTTON_ID)
      ?.querySelector(".ytSpecButtonShapeWithLabelLabel span");
    const text = copied ? copy.shortCopiedLabel : copy.shortLabel;
    if (label && label.textContent !== text) label.textContent = text;
  };

  const markTranscriptCopied = (videoId: string) => {
    copiedTranscripts.add(videoId);
    if (panelElements?.panel.dataset.videoId === videoId) updatePanelCopyButton();
  };

  const markShortsCopied = (videoId: string) => {
    copiedShorts.add(videoId);
    const button = document.getElementById(SHORTS_BUTTON_ID);
    if (button instanceof HTMLButtonElement && button.dataset.videoId === videoId) {
      updateShortsCopyButton(button, videoId);
    }
  };

  const loadShortsTranscript = async (videoId: string) => {
    const button = document.getElementById(SHORTS_BUTTON_ID);
    if (button?.getAttribute("aria-busy") === "true") {
      return;
    }
    closeShortsDialog();
    button?.setAttribute("aria-busy", "true");
    shortsExtractionController = new AbortController();
    const signal = shortsExtractionController.signal;
    const generation = ++shortsExtractionGeneration;
    showShortsToast(copy.shortCopying, 0);

    try {
      const exported = await sendYoutubeRuntimeMessage({
        type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
        videoId,
        output: "copy",
      });
      if (
        !isYoutubeTranscriptExportResult(exported)
        || exported.ok !== true
        || exported.videoId !== videoId
        || !exported.copyText?.trim()
      ) {
        throw new Error(
          isYoutubeTranscriptExportResult(exported) && exported.ok === false
            ? exported.error
            : "invalid-copy-export",
        );
      }

      if (
        destroyed
        || signal.aborted
        || generation !== shortsExtractionGeneration
      ) {
        return;
      }
      shortsResult = null;
      shortsMarkdown = exported.markdown;
      shortsFilename = createTranscriptMarkdownFilename(exported.title);

      try {
        await copyString(exported.copyText);
        if (
          destroyed
          || signal.aborted
          || generation !== shortsExtractionGeneration
        ) {
          return;
        }
        markShortsCopied(videoId);
        showShortsToast(copy.copied);
      } catch {
        if (
          destroyed
          || signal.aborted
          || generation !== shortsExtractionGeneration
        ) {
          return;
        }
        document.getElementById(SHORTS_TOAST_ID)?.remove();
        shortsDialogElements = createShortsDialog(
          copy,
          videoId,
          closeShortsDialog,
        );
        const currentDialog = shortsDialogElements;
        currentDialog.settingsButton.hidden = true;
        currentDialog.textarea.value = exported.copyText;
        currentDialog.copyButton.disabled = false;
        currentDialog.downloadButton.disabled = false;
        currentDialog.copyButton.addEventListener("click", () => {
          void copyText(currentDialog.textarea)
            .then(() => {
              if (destroyed || signal.aborted || generation !== shortsExtractionGeneration) return;
              markShortsCopied(videoId);
              setShortsStatus(copy.copied, "idle");
            })
            .catch(() => {
              if (destroyed || signal.aborted || generation !== shortsExtractionGeneration) return;
              setShortsStatus(copy.copyFailed, "error");
            });
        });
        currentDialog.downloadButton.addEventListener("click", () => {
          if (!shortsMarkdown || !shortsFilename) {
            return;
          }
          downloadText(shortsMarkdown, shortsFilename);
          setShortsStatus(copy.downloaded, "idle");
        });
        setShortsStatus(copy.shortCopyFallback, "error");
      }
    } catch (error) {
      if (
        destroyed
        || signal.aborted
        || generation !== shortsExtractionGeneration
      ) {
        return;
      }
      console.warn("[iruda-youtube-transcript] Shorts extraction failed", {
        error: error instanceof Error ? error.message : String(error),
        videoId,
      });
      showShortsToast(transcriptFailureMessage(error, copy));
    } finally {
      if (generation === shortsExtractionGeneration) {
        shortsExtractionController = null;
        button?.removeAttribute("aria-busy");
      }
    }
  };

  rerenderOutputs = () => {
    if (activeResult && panelElements) {
      panelElements.textarea.value = formatYoutubeTranscriptOutput(activeResult, transcriptSettings);
    }
    if (shortsResult && shortsDialogElements) {
      shortsMarkdown = buildYoutubeTranscriptMarkdown(
        shortsResult,
        transcriptSettings,
      );
      shortsDialogElements.textarea.value = formatYoutubeTranscriptOutput(
        shortsResult,
        transcriptSettings,
      );
    }
  };

  const ensureShortsButton = () => {
    const videoId = youtubeVideoIdFromUrl(location.href);
    const list = findShortsActionList();
    if (!videoId || !list) {
      removeShortsAction(SHORTS_BUTTON_ID);
      return;
    }
    if (
      shortsDialogElements
      && shortsDialogElements.dialog.dataset.videoId !== videoId
    ) {
      closeShortsDialog();
    }

    const shareWrapper = findShortsShareWrapper(list);
    const existingButton = document.getElementById(SHORTS_BUTTON_ID);
    const existingWrapper = findShortsActionWrapper(SHORTS_BUTTON_ID);
    if (
      existingButton instanceof HTMLButtonElement
      && existingButton.dataset.videoId === videoId
      && existingWrapper?.parentElement === list
    ) {
      syncShortsActionTheme(existingButton, shareWrapper);
      updateShortsCopyButton(existingButton, videoId);
      return;
    }

    removeShortsAction(SHORTS_BUTTON_ID);
    const template = shareWrapper?.querySelector<HTMLButtonElement>("button")
      ?? collectShortsActionButtons(list, 1)[0]
      ?? null;
    const button = createShortsActionButton(
      copy,
      template,
      () => void loadShortsTranscript(videoId),
    );
    button.dataset.videoId = videoId;
    const screenshotWrapper = findShortsActionWrapper(
      SCREENSHOT_SHORTS_BUTTON_ID,
    );
    const toWatchWrapper = findShortsActionWrapper(
      SHORTS_TO_WATCH_BUTTON_ID,
    );
    insertShortsAction({
      list,
      after: screenshotWrapper?.parentElement === list
        ? screenshotWrapper
        : toWatchWrapper?.parentElement === list
          ? toWatchWrapper
          : shareWrapper,
      button,
      label: copy.shortLabel,
      templateWrapper: shareWrapper,
    });
    updateShortsCopyButton(button, videoId);
  };

  const ensurePanel = () => {
    if (destroyed) {
      return;
    }
    const videoId = currentWatchVideoId();
    if (!videoId) {
      removePanel();
      return;
    }
    const host = findPanelHost();
    if (!host) {
      const retryDelay = PANEL_RETRY_DELAYS[Math.min(
        panelRetryIndex,
        PANEL_RETRY_DELAYS.length - 1,
      )];
      panelRetryIndex += 1;
      scheduleEnsure(retryDelay);
      return;
    }
    panelRetryIndex = 0;

    if (
      panelElements
      && panelElements.panel.dataset.videoId === videoId
    ) {
      if (panelElements.panel.parentElement !== host) {
        host.prepend(panelElements.panel);
      }
      syncNativePanelActions(panelElements, copy);
      updatePanelCopyButton();
      return;
    }

    removePanel();
    panelElements = createPanel(copy, videoId, language);
    panelElements.reader = createTranscriptReader({
      videoId, language, preview: panelElements.textarea,
      changeTrack: id => { void loadTranscript(false, id || null); },
    });
    panelElements.actions.before(panelElements.reader.root);
    panelElements.panel.querySelector(".iruda-transcript-header")?.append(panelElements.reader.languageSelect);
    updatePanelCopyButton();
    panelElements.settingsButton.addEventListener("click", () => {
      if (panelElements) {
        openSettingsDialog(panelElements.settingsButton);
      }
    });
    panelElements.refreshButton.addEventListener("click", () => {
      void loadTranscript(Boolean(activeResult));
    });
    panelElements.copyButton.addEventListener("click", () => {
      const currentPanel = panelElements;
      if (!currentPanel?.textarea.value || currentPanel.copyButton.disabled) {
        return;
      }
      currentPanel.copyButton.disabled = true;
      currentPanel.copyButton.setAttribute("aria-busy", "true");
      const label = currentPanel.copyButton.querySelector(".iruda-transcript-action-label");
      if (label) label.textContent = language === "ko" ? "복사 중…" : "Copying…";
      void copyText(currentPanel.textarea)
        .then(() => {
          if (destroyed) return;
          markTranscriptCopied(videoId);
          if (!destroyed && panelElements === currentPanel) setStatus(copy.copied, "idle");
        })
        .catch(() => {
          if (!destroyed && panelElements === currentPanel) setStatus(copy.copyFailed, "error");
        })
        .finally(() => {
          currentPanel.copyButton.removeAttribute("aria-busy");
          if (!destroyed && panelElements === currentPanel) {
            currentPanel.copyButton.disabled = currentPanel.refreshButton.disabled || !currentPanel.textarea.value;
            updatePanelCopyButton(true);
          }
        });
    });
    panelElements.downloadButton.addEventListener("click", () => {
      if (!activeResult) {
        return;
      }
      downloadText(
        buildYoutubeTranscriptMarkdown(activeResult, transcriptSettings),
        createTranscriptMarkdownFilename(activeResult.title),
      );
      setStatus(copy.downloaded, "idle");
    });
    host.prepend(panelElements.panel);
    syncNativePanelActions(panelElements, copy);
    void loadTranscript();
  };

  const ensureSurface = () => {
    if (destroyed) {
      return;
    }
    if (location.pathname.startsWith("/shorts/")) {
      removePanel();
      ensureShortsButton();
      return;
    }
    removeShortsAction(SHORTS_BUTTON_ID);
    closeShortsDialog();
    if (location.pathname.startsWith("/watch")) {
      ensurePanel();
    } else {
      removePanel();
    }
  };

  const scheduleEnsure = (delay = 80) => {
    window.clearTimeout(ensureTimer);
    ensureTimer = window.setTimeout(ensureSurface, delay);
  };
  const mutationObserver = new MutationObserver(() => scheduleEnsure());
  mutationObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["aria-hidden", "dark", "hidden", "visibility"],
    childList: true,
    subtree: true,
  });
  const unsubscribeSettings = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local" || !changes[YOUTUBE_TRANSCRIPT_SETTINGS_KEY]) return;
    const nextSettings = normalizeYoutubeTranscriptSettings(
      changes[YOUTUBE_TRANSCRIPT_SETTINGS_KEY].newValue,
    );
    if (
      JSON.stringify(nextSettings) === JSON.stringify(transcriptSettings)
    ) {
      return;
    }
    applyTranscriptSettings(nextSettings, false);
    settingsDialogElements?.update(nextSettings);
  });

  const handleYoutubeNavigation = () => {
    panelRetryIndex = 0;
    closeSettingsDialog();
    closeShortsDialog();
    scheduleEnsure(120);
  };
  const handleLayoutChange = () => scheduleEnsure(120);
  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      handleYoutubeNavigation();
    }
  };
  window.addEventListener("yt-navigate", handleYoutubeNavigation, true);
  window.addEventListener("yt-navigate-finish", handleYoutubeNavigation, true);
  window.addEventListener("popstate", handleYoutubeNavigation, true);
  window.addEventListener("pageshow", handleYoutubeNavigation, true);
  window.addEventListener("resize", handleLayoutChange, { passive: true });
  document.addEventListener("visibilitychange", handleVisibilityChange, true);
  document.addEventListener(
    "yt-page-data-updated",
    handleYoutubeNavigation,
    true,
  );
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") {
      return;
    }
    if (settingsDialogElements) {
      event.preventDefault();
      closeSettingsDialog();
      return;
    }
    if (shortsDialogElements) {
      event.preventDefault();
      closeShortsDialog();
    }
  };
  window.addEventListener("keydown", handleKeyDown, true);

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    window.clearTimeout(ensureTimer);
    mutationObserver.disconnect();
    unsubscribeSettings();
    window.removeEventListener("yt-navigate", handleYoutubeNavigation, true);
    window.removeEventListener(
      "yt-navigate-finish",
      handleYoutubeNavigation,
      true,
    );
    window.removeEventListener("popstate", handleYoutubeNavigation, true);
    window.removeEventListener("pageshow", handleYoutubeNavigation, true);
    window.removeEventListener("resize", handleLayoutChange);
    document.removeEventListener(
      "visibilitychange",
      handleVisibilityChange,
      true,
    );
    document.removeEventListener(
      "yt-page-data-updated",
      handleYoutubeNavigation,
      true,
    );
    window.removeEventListener("keydown", handleKeyDown, true);
    removePanel();
    closeShortsDialog();
    closeSettingsDialog();
    removeShortsAction(SHORTS_BUTTON_ID);
    cache.clear();
    copiedTranscripts.clear();
    copiedShorts.clear();
    document.getElementById(STYLE_ID)?.remove();
    delete runtimeGlobal[CLEANUP_KEY];
  };

  runtimeGlobal[CLEANUP_KEY] = cleanup;
  ensureSurface();
  scheduleEnsure(300);
  return cleanup;
}
