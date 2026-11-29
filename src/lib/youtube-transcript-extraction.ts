import { getChromeExtensionApi, type ChromeLike } from "./extension.ts";

export const YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE =
  "iruda.youtubeTranscript.extractVideo";
const YOUTUBE_TRANSCRIPT_EXPORT_CURRENT_MESSAGE =
  "IRUDA_YT_TRANSCRIPT_EXPORT_CURRENT";
const YOUTUBE_TRANSCRIPT_EXPORT_QUERY = "iruda_transcript_export";
const YOUTUBE_TRANSCRIPT_EXPORT_RETRY_WINDOW_MS = 6_000;
const YOUTUBE_TRANSCRIPT_EXPORT_RETRY_DELAY_MS = 300;

export type YoutubeTranscriptExportOutput = "copy" | "markdown";

const RETRYABLE_EXPORT_ERRORS = new Set([
  "player-response-missing",
  "transcript-unavailable",
  "transcript-load-failed",
  "video_mismatch",
]);

export type YoutubeTranscriptExportResult =
  | {
    channelHandle?: string;
    channelId?: string;
    channelTitle?: string;
    channelUrl?: string;
    copyText?: string;
    markdown: string;
    ok: true;
    title: string;
    videoId: string;
  }
  | {
    error: string;
    ok: false;
  };

type YoutubeMessageSender = {
  frameId?: number;
  url?: string;
};

type ExtractionDependencies = {
  extractVideo: (
    videoId: string,
    output: YoutubeTranscriptExportOutput,
  ) => Promise<YoutubeTranscriptExportResult>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVideoId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);
}

function isYoutubeTranscriptExportResult(
  value: unknown,
): value is YoutubeTranscriptExportResult {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    return false;
  }
  if (!value.ok) {
    return typeof value.error === "string";
  }
  return isVideoId(value.videoId)
    && typeof value.title === "string"
    && value.title.trim().length > 0
    && value.title.length <= 500
    && typeof value.markdown === "string"
    && value.markdown.trim().length > 0
    && value.markdown.length <= 4 * 1024 * 1024
    && (value.channelHandle === undefined || typeof value.channelHandle === "string")
    && (value.channelId === undefined || typeof value.channelId === "string")
    && (value.channelTitle === undefined || typeof value.channelTitle === "string")
    && (value.channelUrl === undefined || typeof value.channelUrl === "string")
    && (
      value.copyText === undefined
      || typeof value.copyText === "string"
        && value.copyText.trim().length > 0
        && value.copyText.length <= 4 * 1024 * 1024
    );
}

function isYoutubeSender(sender: unknown) {
  if (!isRecord(sender)) {
    return false;
  }
  const candidate = sender as YoutubeMessageSender;
  if (typeof candidate.frameId === "number" && candidate.frameId !== 0) {
    return false;
  }
  try {
    const url = new URL(String(candidate.url ?? ""));
    return url.protocol === "https:" && url.hostname === "www.youtube.com";
  } catch {
    return false;
  }
}

function runtimeError(api: ChromeLike | undefined) {
  return api?.runtime?.lastError?.message?.trim() ?? "";
}

export function isRetryableYoutubeTranscriptExportError(error: string) {
  return RETRYABLE_EXPORT_ERRORS.has(error)
    || error.startsWith("watch-response-")
    || error.startsWith("get-transcript-response-")
    || error.startsWith("caption-json-response-")
    || error.startsWith("caption-xml-response-");
}

async function waitForTabComplete(
  api: ChromeLike,
  tabId: number,
  timeoutMs = 15_000,
) {
  const tabs = api.tabs;
  const updates = tabs?.onUpdated;
  if (!tabs || !updates?.addListener) {
    throw new Error("tabs_update_unavailable");
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timeoutId);
      updates.removeListener?.(listener);
      if (error) reject(error);
      else resolve();
    };
    const listener = (
      updatedTabId: number,
      changeInfo: { status?: string },
      tab: { status?: string },
    ) => {
      if (
        updatedTabId === tabId
        && (changeInfo.status === "complete" || tab.status === "complete")
      ) {
        finish();
      }
    };
    const timeoutId = globalThis.setTimeout(() => {
      finish(new Error("tab_load_timeout"));
    }, timeoutMs);

    updates.addListener?.(listener);
    tabs.get?.(tabId, (tab) => {
      const error = runtimeError(api);
      if (error) {
        finish(new Error(error));
      } else if (tab.status === "complete") {
        finish();
      }
    });
  });
}

export async function sendYoutubeTranscriptExportRequest(
  api: ChromeLike,
  tabId: number,
  videoId: string,
  output: YoutubeTranscriptExportOutput = "markdown",
) {
  const tabs = api.tabs;
  const sendMessage = tabs?.sendMessage;
  if (!tabs || !sendMessage) {
    return { ok: false, error: "tabs_message_unavailable" } as const;
  }

  const startedAt = Date.now();
  let lastFailure: YoutubeTranscriptExportResult | null = null;
  do {
    const response = await new Promise<unknown>((resolve) => {
      try {
        Reflect.apply(sendMessage, tabs, [
          tabId,
          {
            type: YOUTUBE_TRANSCRIPT_EXPORT_CURRENT_MESSAGE,
            videoId,
            output,
          },
          (value: unknown) => {
            void api.runtime?.lastError;
            resolve(value);
          },
        ]);
      } catch {
        resolve(undefined);
      }
    });
    if (isYoutubeTranscriptExportResult(response)) {
      if (response.ok === true) {
        return response;
      }
      lastFailure = response;
      if (!isRetryableYoutubeTranscriptExportError(response.error)) {
        return response;
      }
    }
    const remainingMs = YOUTUBE_TRANSCRIPT_EXPORT_RETRY_WINDOW_MS
      - (Date.now() - startedAt);
    if (remainingMs <= 0) {
      break;
    }
    await new Promise((resolve) => globalThis.setTimeout(
      resolve,
      Math.min(YOUTUBE_TRANSCRIPT_EXPORT_RETRY_DELAY_MS, remainingMs),
    ));
  } while (Date.now() - startedAt < YOUTUBE_TRANSCRIPT_EXPORT_RETRY_WINDOW_MS);
  return lastFailure
    ?? { ok: false, error: "transcript_export_unavailable" } as const;
}

async function extractVideoInTemporaryTab(
  videoId: string,
  output: YoutubeTranscriptExportOutput,
  api = getChromeExtensionApi(),
): Promise<YoutubeTranscriptExportResult> {
  const tabs = api?.tabs;
  const create = tabs?.create;
  if (!api || !tabs || !create || !tabs.remove) {
    return { ok: false, error: "tabs_unavailable" };
  }

  let tabId: number | null = null;
  try {
    const tab = await new Promise<{ id?: number; status?: string }>(
      (resolve, reject) => {
        Reflect.apply(create, tabs, [
          {
            active: false,
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&${YOUTUBE_TRANSCRIPT_EXPORT_QUERY}=1`,
          },
          (createdTab: { id?: number; status?: string }) => {
            const error = runtimeError(api);
            if (error) reject(new Error(error));
            else resolve(createdTab ?? {});
          },
        ]);
      },
    );
    tabId = typeof tab.id === "number" ? tab.id : null;
    if (tabId === null) {
      return { ok: false, error: "tab_create_failed" };
    }
    if (tab.status !== "complete") {
      await waitForTabComplete(api, tabId);
    }
    return await sendYoutubeTranscriptExportRequest(
      api,
      tabId,
      videoId,
      output,
    );
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "tab_extract_failed",
    };
  } finally {
    if (tabId !== null) {
      try {
        Reflect.apply(tabs.remove, tabs, [tabId, () => {
          void api.runtime?.lastError;
        }]);
      } catch {
        // A closed or crashed temporary tab needs no further cleanup.
      }
    }
  }
}

export function createYoutubeTranscriptExtractionMessageHandler(
  dependencies: ExtractionDependencies = {
    extractVideo: (videoId, output) => extractVideoInTemporaryTab(
      videoId,
      output,
    ),
  },
) {
  return (
    message: unknown,
    sender: unknown,
    sendResponse: (response: YoutubeTranscriptExportResult) => void,
  ) => {
    if (
      !isRecord(message)
      || message.type !== YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE
    ) {
      return false;
    }
    if (!isYoutubeSender(sender)) {
      sendResponse({ ok: false, error: "sender_forbidden" });
      return false;
    }
    if (!isVideoId(message.videoId)) {
      sendResponse({ ok: false, error: "invalid_video_id" });
      return false;
    }

    const output = message.output === undefined || message.output === "markdown"
      ? "markdown"
      : message.output === "copy"
        ? "copy"
        : null;
    if (!output) {
      sendResponse({ ok: false, error: "invalid_output" });
      return false;
    }

    void dependencies.extractVideo(message.videoId, output)
      .then((result) => {
        sendResponse(
          isYoutubeTranscriptExportResult(result)
            && (
              output !== "copy"
              || result.ok === false
              || typeof result.copyText === "string"
            )
            ? result
            : { ok: false, error: "invalid_export_response" },
        );
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "extract_failed",
        });
      });
    return true;
  };
}
