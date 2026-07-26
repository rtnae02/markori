import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("public/manifest.json", "utf8"));

assert.deepEqual(
  manifest.permissions,
  ["sidePanel", "storage"],
  "YouTube Folder and Watched reuse storage without broad Chrome permissions",
);
assert.equal(
  Object.hasOwn(manifest, "host_permissions"),
  false,
  "YouTube access is constrained by the static content-script match",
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
  "host-page injection must stay limited to desktop YouTube",
);
assert.equal(
  Object.hasOwn(manifest, "optional_host_permissions"),
  false,
  "an empty optional permission declaration should not ship",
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
