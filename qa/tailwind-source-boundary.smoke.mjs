import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

// Tailwind must not discover this QA-only utility. Its presence in this file is
// the sentinel that proves non-UI repository text stays outside the CSS build.
const qaOnlyUtility = "skew-y-12";

test("Tailwind only emits utilities from production UI sources", async () => {
  const assetsDirectory = path.resolve("dist", "assets");
  const cssFiles = (await readdir(assetsDirectory))
    .filter((entry) => entry.endsWith(".css"));
  const productionCss = (
    await Promise.all(
      cssFiles.map((entry) =>
        readFile(path.join(assetsDirectory, entry), "utf8")),
    )
  ).join("\n");

  assert.match(
    productionCss,
    /\.flex\{/,
    "A utility used by the React UI must remain in the production CSS.",
  );
  assert.doesNotMatch(
    productionCss,
    new RegExp(`\\.${qaOnlyUtility}\\{`),
    "QA and documentation utilities must not enter the production CSS.",
  );
});
