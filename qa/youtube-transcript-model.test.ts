import assert from "node:assert/strict";
import test from "node:test";
import {
  buildYoutubeTranscriptMarkdown,
  extractYoutubeChannelHandle,
  extractYoutubeConfigValue,
  extractYoutubeJsonObject,
  findYoutubeChannelHandleForChannel,
  formatYoutubeTranscriptItems,
  formatYoutubeTranscriptOutput,
  normalizeYoutubeTranscriptUrl,
  parseYoutubeCaptionJson,
  parseYoutubeCaptionXml,
  parseYoutubeTranscriptSegments,
} from "../src/plugins/youtube/runtime/transcript-model.ts";

import { normalizeYoutubeTranscriptSettings } from "../src/plugins/youtube/transcript-settings-model.ts";

const videoId = "abcdefghijk";

test("YouTube Transcript parses player data and caption formats", () => {
  const html = `<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"${videoId}","title":"Demo {video}"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=${videoId}","languageCode":"en"}]}}};</script>`;
  const playerResponse = extractYoutubeJsonObject(
    html,
    "ytInitialPlayerResponse",
  );

  assert.equal(playerResponse?.videoDetails?.videoId, videoId);
  assert.equal(playerResponse?.videoDetails?.title, "Demo {video}");
  assert.deepEqual(
    parseYoutubeCaptionJson({
      events: [
        { tStartMs: 1200, segs: [{ utf8: "Hello" }, { utf8: " world" }] },
        { tStartMs: 62000, segs: [{ utf8: "Second line" }] },
      ],
    }),
    [
      { startMs: 1200, text: "Hello world" },
      { startMs: 62000, text: "Second line" },
    ],
  );
  assert.deepEqual(
    parseYoutubeTranscriptSegments([
      {
        transcriptSegmentRenderer: {
          startMs: "3500",
          snippet: { runs: [{ text: "API " }, { text: "transcript" }] },
        },
      },
    ]),
    [{ startMs: 3500, text: "API transcript" }],
  );
  assert.equal(
    extractYoutubeConfigValue(
      'ytcfg.set({"INNERTUBE_API_KEY":"demo-key","INNERTUBE_CLIENT_VERSION":"2.0"});',
      "INNERTUBE_API_KEY",
    ),
    "demo-key",
  );
  assert.equal(
    extractYoutubeChannelHandle("https://www.youtube.com/@jocoding"),
    "jocoding",
  );
  assert.equal(extractYoutubeChannelHandle("/@조코딩"), "조코딩");
  assert.equal(
    extractYoutubeChannelHandle("https://www.youtube.com/channel/UCdemo"),
    "",
  );
  assert.equal(
    findYoutubeChannelHandleForChannel(
      {
        navigationEndpoint: {
          browseEndpoint: {
            browseId: "UCdemo",
            canonicalBaseUrl: "/@jocoding",
          },
        },
      },
      "UCdemo",
    ),
    "jocoding",
  );
  assert.equal(
    findYoutubeChannelHandleForChannel(
      {
        navigationEndpoint: {
          browseEndpoint: {
            browseId: "UCother",
            canonicalBaseUrl: "/@wrong-owner",
          },
        },
      },
      "UCdemo",
    ),
    "",
  );
  assert.deepEqual(
    parseYoutubeCaptionXml(
      '<transcript><text start="1.2">Hello &amp; world</text></transcript>',
    ),
    [{ startMs: 1200, text: "Hello & world" }],
  );
});

const input = {
  title: "Demo video", videoId, channel: "Maker Evan", date: "2026-08-16",
  items: [{ startMs: 1200, text: "Hello world" }, { startMs: 62000, text: "Second line" }],
};

test("transcript output defaults are identical for copying and Markdown", () => {
  const expected = ["---", 'date: "2026-08-16"', 'title: "Demo video"', 'channel: "Maker Evan"',
    "---", "", "Hello world", "", "Second line"].join("\n");
  assert.equal(formatYoutubeTranscriptOutput(input), expected);
  assert.equal(buildYoutubeTranscriptMarkdown(input), expected + "\n");
  assert.equal(formatYoutubeTranscriptItems(input.items, true), "(00:01) Hello world\n\n(01:02) Second line");
  assert.equal(normalizeYoutubeTranscriptUrl(`https://www.youtube.com/api/timedtext?v=${videoId}`)?.hostname, "www.youtube.com");
  assert.equal(normalizeYoutubeTranscriptUrl("https://example.com/captions"), null);
});

test("every metadata, timestamp and prompt choice applies to both transcript outputs", () => {
  for (let fields = 0; fields < 16; fields++) {
    for (const showTimestamps of [false, true]) {
      for (const promptPosition of ["top", "bottom"] as const) {
        const settings = normalizeYoutubeTranscriptSettings({
          showTitle: Boolean(fields & 1), showUrl: Boolean(fields & 2),
          showDate: Boolean(fields & 4), showChannel: Boolean(fields & 8),
          showTimestamps, promptEnabled: true, promptPosition,
          prompts: ["Summarize this transcript."], selectedPromptIndex: 0,
        });
        const copied = formatYoutubeTranscriptOutput(input, settings);
        const markdown = buildYoutubeTranscriptMarkdown(input, settings);
        assert.equal(markdown, copied + "\n");
        for (const [label, bit] of [["title", 1], ["url", 2], ["date", 4], ["channel", 8]] as const) {
          assert.equal(new RegExp(`^${label}:`, "m").test(copied), Boolean(fields & bit));
        }
        assert.equal(copied.includes("(00:01)"), showTimestamps);
        assert.equal(copied.includes("(01:02)"), showTimestamps);
        assert.equal(copied.indexOf("Summarize this transcript.") < copied.indexOf("Hello world"), promptPosition === "top");
        if (fields) assert.ok(copied.startsWith("---\n"), "YAML remains valid front matter before a top prompt");
      }
    }
  }
});

test("disabled metadata and prompts do not leak into Markdown", () => {
  const settings = normalizeYoutubeTranscriptSettings({ showTitle: false, showUrl: false,
    showDate: false, showChannel: false, promptEnabled: false, prompts: ["Hidden prompt"] });
  assert.equal(buildYoutubeTranscriptMarkdown(input, settings), "Hello world\n\nSecond line\n");
  assert.equal(buildYoutubeTranscriptMarkdown({ ...input, channel: "", date: "" },
    { ...settings, showChannel: true, showDate: true }), "Hello world\n\nSecond line\n",
  "unavailable optional metadata does not leave an empty YAML header");
});
