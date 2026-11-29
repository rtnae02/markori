import { createNoteFoldersMessageHandler, createNoteSaveMessageHandler, openNoteFoldersTab } from "./lib/note-folders";
import { createYoutubeTranscriptExtractionMessageHandler } from "./lib/youtube-transcript-extraction";
import { cleanupYoutubeWatched } from "./lib/youtube-watched-cleanup";
import { cleanupYoutubeTranscriptHistory } from "./lib/youtube-transcript-history-cleanup";
import { cleanupRetiredAuth } from "./lib/retired-auth-cleanup";

declare const chrome: {
  runtime?: {
    onInstalled?: { addListener?: (listener: (details: { reason?: string }) => void) => void };
    onMessage?: {
      addListener?: (listener: (
        message: unknown,
        sender: unknown,
        sendResponse: (response: unknown) => void,
      ) => boolean) => void;
    };
  };
};

// A first install opens where the note folder is connected, so nobody has to find it in the popup.
chrome.runtime?.onInstalled?.addListener?.(({ reason }) => { if (reason === "install") openNoteFoldersTab(); });
chrome.runtime?.onMessage?.addListener?.(createNoteFoldersMessageHandler());
chrome.runtime?.onMessage?.addListener?.(createNoteSaveMessageHandler());
chrome.runtime?.onMessage?.addListener?.(createYoutubeTranscriptExtractionMessageHandler());

// Runs after extension reload/update, without depending on any YouTube toggle.
void cleanupYoutubeTranscriptHistory().catch(error => {
  console.warn("[iruda] Retired transcript history cleanup will retry on worker restart.", error);
});

void cleanupYoutubeWatched().catch(error => {
  console.warn("[iruda] Retired Watch cleanup will retry on worker restart.", error);
});

void cleanupRetiredAuth().catch(error => {
  console.warn("[iruda] Retired account session cleanup will retry on worker restart.", error);
});
