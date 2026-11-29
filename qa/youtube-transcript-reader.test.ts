import assert from "node:assert/strict";
import test from "node:test";
import {
  activeTranscriptRow,
  transcriptTimestamp,
  transcriptTimeLink,
} from "../src/plugins/youtube/runtime/transcript-reader-model.ts";

test("playback locates exact boundaries and handles empty or unavailable media", () => {
  const items = [{ startMs: 1000, text: "a" }, { startMs: 5000, text: "b" }, { startMs: 5000, text: "c" }, { startMs: 9000, text: "d" }];
  assert.equal(activeTranscriptRow(items, 999), -1);
  assert.equal(activeTranscriptRow(items, 1000), 0);
  assert.equal(activeTranscriptRow(items, 4999), 0);
  assert.equal(activeTranscriptRow(items, 5000), 2);
  assert.equal(activeTranscriptRow(items, 9500), 3);
  assert.equal(activeTranscriptRow([], 1000), -1);
  assert.equal(activeTranscriptRow(items, NaN), -1);
});

test("caption links seek to the start second without skipping fractional captions", () => {
  assert.equal(transcriptTimestamp(61500), "01:01");
  assert.equal(transcriptTimestamp(3661999), "1:01:01");
  assert.equal(transcriptTimeLink("abcdefghijk", 61500), "https://www.youtube.com/watch?v=abcdefghijk&t=61s");
  assert.equal(transcriptTimeLink("abcdefghijk", -1), "https://www.youtube.com/watch?v=abcdefghijk&t=0s");
});
