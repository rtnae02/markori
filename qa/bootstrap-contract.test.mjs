import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const bootstrapSource = readFileSync("src/bootstrap.tsx", "utf8");
const sidepanelEntrySource = readFileSync("src/main.tsx", "utf8");


test("the shared bootstrap owns the popup React startup invariants", () => {
  assert.match(bootstrapSource, /document\.getElementById\("root"\)/);
  assert.match(bootstrapSource, /loadExtensionOptions\(\)/);
  assert.match(bootstrapSource, /catch\(\(\) => getDefaultExtensionOptions\(\)\)/);
  assert.match(bootstrapSource, /applyThemeMode\(initialOptions\.themeMode\)/);
  assert.match(bootstrapSource, /createRoot\(mountNode\)\.render/);
  assert.match(bootstrapSource, /<StrictMode>/);

  for (const source of [sidepanelEntrySource, readFileSync("src/licenses-main.tsx", "utf8")]) {
    assert.match(source, /bootstrapExtensionApp/);
    assert.doesNotMatch(source, /loadExtensionOptions|createRoot|applyThemeMode/);
  }
  assert.match(sidepanelEntrySource, /<App initialOptions=\{initialOptions\}/);

});
