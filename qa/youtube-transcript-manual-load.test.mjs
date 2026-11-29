import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const transcriptSource = readFileSync(
  "src/plugins/youtube/runtime/transcript.ts",
  "utf8",
);

test("the watch-page transcript loads automatically when the panel mounts", () => {
  assert.match(transcriptSource, /extract:\s*"자막 가져오기"/);
  assert.match(transcriptSource, /idle:\s*"트랜스크립트를 준비하고 있습니다\."/);
  assert.match(
    transcriptSource,
    /refreshButton\.addEventListener\("click",[\s\S]{0,120}loadTranscript\(Boolean\(activeResult\)\)/,
  );
  assert.match(
    transcriptSource,
    /host\.prepend\(panelElements\.panel\);\s*syncNativePanelActions\(panelElements, copy\);\s*void loadTranscript\(\);/,
  );
});
