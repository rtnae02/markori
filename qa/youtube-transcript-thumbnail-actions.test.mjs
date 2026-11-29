import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("YouTube thumbnails no longer mount transcript actions while the reader remains", () => {
  const source = readFileSync(
    "src/plugins/youtube/content-script.ts",
    "utf8",
  );
  assert.equal(existsSync("src/plugins/youtube/runtime/transcript-actions.ts"), false);
  assert.doesNotMatch(source, /mountYoutubeTranscriptActions|features\.transcriptActions/);
  assert.match(source, /mountYoutubeTranscript[, }]/);
  assert.match(source, /mountYoutubeTranscriptBridge/);
});
