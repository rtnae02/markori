import assert from "node:assert/strict";
import test from "node:test";
import {
  createYoutubeTranscriptExtractionMessageHandler,
  isRetryableYoutubeTranscriptExportError,
  sendYoutubeTranscriptExportRequest,
  YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
} from "../src/lib/youtube-transcript-extraction.ts";
import type { ChromeLike } from "../src/lib/extension.ts";

const videoId = "zy653HF5HG0";
const sender = {
  frameId: 0,
  url: `https://www.youtube.com/watch?v=${videoId}`,
};

test("transcript extraction accepts a validated top-frame YouTube request", async () => {
  let requestedOutput = "";
  const handler = createYoutubeTranscriptExtractionMessageHandler({
    extractVideo: async (requestedVideoId, output) => {
      requestedOutput = output;
      return {
        markdown: "# Example\n\n[00:00] Transcript",
        ok: true,
        title: "Example video",
        videoId: requestedVideoId,
      };
    },
  });
  const response = new Promise<unknown>((resolve) => {
    assert.equal(handler({
      type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
      videoId,
    }, sender, resolve), true);
  });

  assert.deepEqual(await response, {
    markdown: "# Example\n\n[00:00] Transcript",
    ok: true,
    title: "Example video",
    videoId,
  });
  assert.equal(requestedOutput, "markdown");
});

test("transcript extraction forwards copy output for Shorts", async () => {
  let requestedOutput = "";
  const handler = createYoutubeTranscriptExtractionMessageHandler({
    extractVideo: async (requestedVideoId, output) => {
      requestedOutput = output;
      return {
        copyText: "Example video\n\nTranscript",
        markdown: "---\ntitle: Example video\n---\n\nTranscript",
        ok: true,
        title: "Example video",
        videoId: requestedVideoId,
      };
    },
  });
  const response = new Promise<unknown>((resolve) => {
    assert.equal(handler({
      type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
      videoId,
      output: "copy",
    }, sender, resolve), true);
  });

  assert.deepEqual(await response, {
    copyText: "Example video\n\nTranscript",
    markdown: "---\ntitle: Example video\n---\n\nTranscript",
    ok: true,
    title: "Example video",
    videoId,
  });
  assert.equal(requestedOutput, "copy");
});

test("copy output rejects an export without copy text", async () => {
  const handler = createYoutubeTranscriptExtractionMessageHandler({
    extractVideo: async (requestedVideoId) => ({
      markdown: "# Example\n\nTranscript",
      ok: true,
      title: "Example video",
      videoId: requestedVideoId,
    }),
  });
  const response = new Promise<unknown>((resolve) => {
    assert.equal(handler({
      type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
      videoId,
      output: "copy",
    }, sender, resolve), true);
  });

  assert.deepEqual(await response, {
    ok: false,
    error: "invalid_export_response",
  });
});

test("transcript extraction rejects non-YouTube senders", () => {
  const handler = createYoutubeTranscriptExtractionMessageHandler({
    extractVideo: async () => ({
      markdown: "# Never called",
      ok: true,
      title: "Never called",
      videoId,
    }),
  });
  let response: unknown;

  assert.equal(handler({
    type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
    videoId,
  }, {
    frameId: 0,
    url: "https://example.com/",
  }, (value) => void (response = value)), false);
  assert.deepEqual(response, { ok: false, error: "sender_forbidden" });
});

test("transcript extraction rejects malformed video IDs", () => {
  const handler = createYoutubeTranscriptExtractionMessageHandler({
    extractVideo: async () => ({
      markdown: "# Never called",
      ok: true,
      title: "Never called",
      videoId,
    }),
  });
  let response: unknown;

  assert.equal(handler({
    type: YOUTUBE_TRANSCRIPT_EXTRACT_VIDEO_MESSAGE,
    videoId: "not-a-video-id",
  }, sender, (value) => void (response = value)), false);
  assert.deepEqual(response, { ok: false, error: "invalid_video_id" });
});

for (const error of ["transcript-unavailable", "transcript-load-failed"]) {
  test(`temporary transcript export retries ${error}`, async () => {
    let requests = 0;
    const api: ChromeLike = {
      runtime: {},
      tabs: {
        sendMessage: (_tabId, _message, callback) => {
          requests += 1;
          callback(requests === 1
            ? { ok: false, error }
            : {
              markdown: "# Ready after retry\n\n[00:00] Transcript",
              ok: true,
              title: "Ready after retry",
              videoId,
            });
        },
      },
    };

    assert.deepEqual(
      await sendYoutubeTranscriptExportRequest(api, 7, videoId),
      {
        markdown: "# Ready after retry\n\n[00:00] Transcript",
        ok: true,
        title: "Ready after retry",
        videoId,
      },
    );
    assert.equal(requests, 2);
  });
}

test("temporary transcript export does not retry terminal failures", async () => {
  let requests = 0;
  const api: ChromeLike = {
    runtime: {},
    tabs: {
      sendMessage: (_tabId, _message, callback) => {
        requests += 1;
        callback({ ok: false, error: "caption-url-rejected" });
      },
    },
  };

  assert.deepEqual(
    await sendYoutubeTranscriptExportRequest(api, 7, videoId),
    { ok: false, error: "caption-url-rejected" },
  );
  assert.equal(requests, 1);
  assert.equal(
    isRetryableYoutubeTranscriptExportError("transcript-unavailable"),
    true,
  );
  assert.equal(
    isRetryableYoutubeTranscriptExportError("caption-url-rejected"),
    false,
  );
});
