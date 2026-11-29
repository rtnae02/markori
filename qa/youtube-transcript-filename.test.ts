import assert from "node:assert/strict";
import test from "node:test";
import { createTranscriptMarkdownFilenames } from
  "../src/plugins/youtube/runtime/transcript-filename.ts";

test("Transcript downloads use title-only collision-safe Markdown filenames", () => {
  assert.deepEqual(
    createTranscriptMarkdownFilenames([
      { title: "First / Video", videoId: "abcdefghijk" },
      { title: "First / Video", videoId: "ZYXWVUTSRQ_" },
    ]),
    ["First _ Video.md", "First _ Video (2).md"],
  );
  assert.deepEqual(
    createTranscriptMarkdownFilenames([
      { title: "First", videoId: "abcdefghijk" },
      { title: "Second", videoId: "ZYXWVUTSRQ_" },
    ], "generated", "2026-08-18"),
    [
      "youtube_transcripts_2026-08-18.md",
      "youtube_transcripts_2026-08-18 (2).md",
    ],
  );
  assert.deepEqual(
    createTranscriptMarkdownFilenames([
      { title: "", videoId: "abcdefghijk" },
    ]),
    ["YouTube Transcript.md"],
  );
});
