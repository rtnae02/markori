import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  listZipEntries,
  packageWebStore,
} from "../scripts/package-web-store.mjs";

const ROOT_DIR = fileURLToPath(new URL("../", import.meta.url));
const DIST_DIR = path.join(ROOT_DIR, "dist");

function compareUtf8(left, right) {
  return Buffer.compare(Buffer.from(left, "utf8"), Buffer.from(right, "utf8"));
}

async function collectRelativeFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const relativePath = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectRelativeFiles(
        path.join(directory, entry.name),
        relativePath,
      ));
    } else if (entry.isFile()) {
      files.push(relativePath);
    }
  }

  return files.sort(compareUtf8);
}

test("the real production dist becomes a complete root-level Web Store ZIP", async () => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), "iruda-real-web-store-"));

  try {
    const result = await packageWebStore({ rootDir: ROOT_DIR, outputDir });
    const archive = await readFile(result.outputPath);
    const zipEntries = listZipEntries(archive);
    const distEntries = await collectRelativeFiles(DIST_DIR);
    const manifest = JSON.parse(
      await readFile(path.join(DIST_DIR, "manifest.json"), "utf8"),
    );
    const sourceManifest = JSON.parse(
      await readFile(path.join(ROOT_DIR, "public", "manifest.json"), "utf8"),
    );
    const youtubeContentScript = await readFile(
      path.join(DIST_DIR, "content-scripts", "youtube.js"),
      "utf8",
    );
    const packagedJavaScript = (
      await Promise.all(
        distEntries
          .filter((entry) => entry.endsWith(".js"))
          .map((entry) => readFile(path.join(DIST_DIR, entry), "utf8")),
      )
    ).join("\n");

    assert.deepEqual(
      zipEntries,
      distEntries,
      "The release ZIP must contain every production file exactly once at the archive root.",
    );
    assert.equal(zipEntries.some((entry) => entry.startsWith("dist/")), false);
    assert.ok(zipEntries.includes("manifest.json"));
    assert.ok(!zipEntries.includes("options.html"));
    assert.ok(zipEntries.includes("popup.html"));
    assert.ok(zipEntries.includes("note-folders.html"));
    assert.ok(zipEntries.includes("licenses.json"));
    assert.ok(zipEntries.includes("THIRD_PARTY_NOTICES.txt"));
    assert.equal(zipEntries.some((entry) => entry.startsWith("src/")), false);
    assert.equal(
      manifest.key,
      sourceManifest.key,
      "the unpacked production Manifest must preserve the stable local extension ID",
    );
    assert.equal(
      Object.hasOwn(result.manifest, "key"),
      false,
      "the Web Store Manifest must omit the development-only key field",
    );
    assert.deepEqual(manifest.permissions, [

      "storage",
    ]);
    assert.deepEqual(manifest.optional_permissions, ["nativeMessaging"]);
    assert.deepEqual(
      manifest.host_permissions,
      undefined,
    );
    assert.deepEqual(
      manifest.content_scripts?.flatMap((entry) => entry.matches ?? []),
      ["https://www.youtube.com/*"],
    );
    assert.ok(zipEntries.includes("content-scripts/youtube.js"));
    assert.doesNotMatch(
      youtubeContentScript,
      /^\s*(?:import|export)\b/m,
      "the classic content script must not depend on ESM loading",
    );
    assert.doesNotMatch(
      packagedJavaScript,
      /chrome\.(?:tabs|alarms|scripting)|connectNative/,
      "the packaged shell must not contain unrelated privileged integrations",
    );
    assert.match(result.sha256, /^[a-f0-9]{64}$/);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});
