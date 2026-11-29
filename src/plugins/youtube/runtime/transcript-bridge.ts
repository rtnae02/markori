import {
  buildYoutubeTranscriptMarkdown,
  formatYoutubeTranscriptOutput,
} from "./transcript-model";
import {
  extractYoutubeTranscriptForVideo,
} from "./transcript";
import {
  YOUTUBE_TRANSCRIPT_SETTINGS_KEY,
  normalizeYoutubeTranscriptSettings,
} from "../transcript-settings-model";
import {
  youtubeVideoIdFromUrl,
  type YoutubeRuntimeLanguage,
} from "./model";
import {
  readYoutubeStorage,
  subscribeYoutubeRuntimeMessages,
  subscribeYoutubeStorage,
} from "./chrome";

const YOUTUBE_TRANSCRIPT_EXPORT_CURRENT_MESSAGE =
  "IRUDA_YT_TRANSCRIPT_EXPORT_CURRENT";

export async function mountYoutubeTranscriptBridge(
  language: YoutubeRuntimeLanguage,
) {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeTranscriptBridgeCleanup?: () => void;
  };
  runtimeGlobal.__irudaYoutubeTranscriptBridgeCleanup?.();

  const stored = await readYoutubeStorage([
    YOUTUBE_TRANSCRIPT_SETTINGS_KEY,
  ]);
  let transcriptSettings = normalizeYoutubeTranscriptSettings(
    stored[YOUTUBE_TRANSCRIPT_SETTINGS_KEY],
  );
  let destroyed = false;
  const exportControllers = new Set<AbortController>();

  const handleRuntimeMessage = (
    message: unknown,
    _sender: unknown,
    sendResponse: (response: unknown) => void,
  ) => {
    if (typeof message !== "object" || message === null) return;
    const candidate = message as Record<string, unknown>;

    if (candidate.type === YOUTUBE_TRANSCRIPT_EXPORT_CURRENT_MESSAGE) {
      const expectedVideoId = typeof candidate.videoId === "string"
        ? candidate.videoId
        : "";
      const currentVideoId = youtubeVideoIdFromUrl(location.href);
      if (!currentVideoId || currentVideoId !== expectedVideoId) {
        sendResponse({ ok: false, error: "video_mismatch" });
        return false;
      }
      const output = candidate.output === undefined
        || candidate.output === "markdown"
        ? "markdown"
        : candidate.output === "copy"
          ? "copy"
          : null;
      if (!output) {
        sendResponse({ ok: false, error: "invalid_output" });
        return false;
      }

      const controller = new AbortController();
      exportControllers.add(controller);
      void extractYoutubeTranscriptForVideo(
        currentVideoId,
        language,
        controller.signal,
        true,
      ).then((result) => {
        const copyText = output === "copy"
          ? formatYoutubeTranscriptOutput(result, transcriptSettings)
          : "";
        sendResponse({
          ...(copyText ? { copyText } : {}),
          channelHandle: result.channelHandle,
          channelId: result.channelId,
          channelTitle: result.channelTitle,
          channelUrl: result.channelUrl,
          markdown: buildYoutubeTranscriptMarkdown(
            result,
            transcriptSettings,
          ),
          ok: true,
          title: result.title,
          videoId: currentVideoId,
        });
      }).catch((error) => {
        sendResponse({
          error: error instanceof Error ? error.message : "extract_failed",
          ok: false,
        });
      }).finally(() => exportControllers.delete(controller));
      return true;
    }
  };

  const unsubscribeMessages = subscribeYoutubeRuntimeMessages(
    handleRuntimeMessage,
  );
  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes[YOUTUBE_TRANSCRIPT_SETTINGS_KEY]) {
      transcriptSettings = normalizeYoutubeTranscriptSettings(
        changes[YOUTUBE_TRANSCRIPT_SETTINGS_KEY].newValue,
      );
    }
  });

  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    for (const controller of exportControllers) controller.abort();
    exportControllers.clear();
    unsubscribeMessages();
    unsubscribeStorage();
    delete runtimeGlobal.__irudaYoutubeTranscriptBridgeCleanup;
  };

  runtimeGlobal.__irudaYoutubeTranscriptBridgeCleanup = cleanup;
  return cleanup;
}
