import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const licensesJson = JSON.parse(readFileSync("public/licenses.json", "utf8"));
const thirdPartyNotices = readFileSync("public/THIRD_PARTY_NOTICES.txt", "utf8");

assert.equal(
  packageJson.scripts?.licenses,
  "node scripts/generate-licenses.mjs",
  "package.json should expose a licenses generation script.",
);

assert.match(
  packageJson.scripts?.build ?? "",
  /npm run licenses/,
  "The production build should regenerate public/licenses.json.",
);

assert.ok(
  existsSync("scripts/generate-licenses.mjs"),
  "The licenses generator script should exist.",
);

assert.ok(
  Array.isArray(licensesJson.packages) && licensesJson.packages.length > 0,
  "The generated licenses file should include package notices.",
);

for (const packageName of ["lucide-react", "pretendard", "react", "react-dom"]) {
  assert.ok(
    licensesJson.packages.some((entry) => entry.packageName === packageName),
    `The generated licenses file should include ${packageName}.`,
  );
}

const pretendard = licensesJson.packages.find(
  (entry) => entry.packageName === "pretendard",
);
assert.equal(pretendard?.version, "1.3.9");
assert.equal(pretendard?.license, "OFL-1.1");
assert.match(
  pretendard?.licenseText ?? "",
  /SIL OPEN FONT LICENSE Version 1\.1/,
);

for (const entry of licensesJson.packages) {
  assert.ok(
    Array.isArray(entry.copyrightNotices),
    `${entry.packageName} should expose copyright notices.`,
  );
  assert.ok(
    typeof entry.licenseText === "string" && entry.licenseText.trim(),
    `${entry.packageName} should include its full license text.`,
  );
  assert.ok(
    typeof entry.licenseFile === "string" && entry.licenseFile.trim(),
    `${entry.packageName} should identify the source license file.`,
  );
  assert.match(
    thirdPartyNotices,
    new RegExp(`${entry.packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} ${entry.version}`),
    `${entry.packageName} should be included in THIRD_PARTY_NOTICES.txt.`,
  );
  if (entry.repository) {
    assert.match(
      entry.repository,
      /^https?:\/\//,
      `${entry.packageName} should expose an absolute repository URL.`,
    );
  }
}

console.log("licenses generation guard passed");
