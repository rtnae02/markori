import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const sourceManifest = readJson("public/manifest.json");
const rootManifest = readJson("manifest.json");

const prefixed = (value) => value.startsWith("dist/") ? value : `dist/${value}`;

test("the generated root loader mirrors the canonical manifest through dist", () => {
  for (const field of [
    "manifest_version",
    "name",
    "short_name",
    "description",
    "version",
    "key",
  ]) {
    assert.equal(rootManifest[field], sourceManifest[field], field);
  }
  assert.deepEqual(rootManifest.permissions, sourceManifest.permissions);
  assert.deepEqual(rootManifest.host_permissions, sourceManifest.host_permissions);

  assert.equal(
    rootManifest.background.service_worker,
    prefixed(sourceManifest.background.service_worker),
  );
  assert.equal(sourceManifest.options_page, undefined);
  assert.equal(rootManifest.options_page, undefined);
  assert.equal(
    rootManifest.action.default_popup,
    prefixed(sourceManifest.action.default_popup),
  );
  for (const size of Object.keys(sourceManifest.icons)) {
    assert.equal(rootManifest.icons[size], prefixed(sourceManifest.icons[size]));
  }
  for (const size of Object.keys(sourceManifest.action.default_icon)) {
    assert.equal(
      rootManifest.action.default_icon[size],
      prefixed(sourceManifest.action.default_icon[size]),
    );
  }
  assert.deepEqual(
    rootManifest.content_scripts.map((entry) => entry.js),
    sourceManifest.content_scripts.map((entry) => entry.js.map(prefixed)),
  );
  assert.deepEqual(
    (rootManifest.web_accessible_resources ?? [])
      .map((entry) => entry.resources),
    (sourceManifest.web_accessible_resources ?? []).map(
      (entry) => entry.resources.map(prefixed),
    ),
  );

  for (const locale of ["ko", "en"]) {
    assert.deepEqual(
      readJson(`_locales/${locale}/messages.json`),
      readJson(`public/_locales/${locale}/messages.json`),
    );
  }
});
