import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("public/manifest.json", "utf8"));
const EXPECTED_UNPACKED_EXTENSION_ID = "pbdkolibcjmadoecjcpedhkbfndaokjf";

function extensionIdFromManifestKey(key) {
  const digest = createHash("sha256")
    .update(Buffer.from(key, "base64"))
    .digest()
    .subarray(0, 16);
  return Array.from(digest)
    .flatMap((byte) => [byte >> 4, byte & 0x0f])
    .map((nibble) => String.fromCharCode("a".charCodeAt(0) + nibble))
    .join("");
}

assert.equal(
  extensionIdFromManifestKey(manifest.key),
  EXPECTED_UNPACKED_EXTENSION_ID,
  "the Manifest public key must keep the unpacked development extension ID stable",
);

assert.deepEqual(
  manifest.permissions,
  ["storage"],
  "the install-time permission set stays limited to local storage",
);
assert.deepEqual(
  manifest.optional_permissions,
  ["nativeMessaging"],
  "the only optional permission is the one the user grants by connecting the desktop app",
);
assert.deepEqual(
  manifest.host_permissions,
  undefined,
  "the extension does not request cross-origin host permissions",
);
assert.deepEqual(
  manifest.content_scripts,
  [
    {
      matches: ["https://www.youtube.com/*"],
      js: ["content-scripts/youtube.js"],
      run_at: "document_idle",
      all_frames: false,
    },
  ],
  "only YouTube is injected statically",
);
assert.equal(
  Object.hasOwn(manifest, "optional_host_permissions"),
  false,
  "ordinary web pages never receive host access",
);
const webAccessibleResources = manifest.web_accessible_resources ?? [];
assert.deepEqual(
  webAccessibleResources,
  [],
  "the bundled content script must not expose additional host-page resources",
);
const exposedResources = webAccessibleResources.flatMap(
  (entry) => entry.resources ?? [],
);
for (const privateResourceGlob of ["assets/*", "icons/*", "_locales/*/*"]) {
  assert.equal(
    exposedResources.includes(privateResourceGlob),
    false,
    `${privateResourceGlob} is not loaded by host-page runtimes and must stay extension-private.`,
  );
}

console.log("manifest permission scope tests passed");
