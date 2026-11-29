import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  listZipEntries,
  packageWebStore,
} from "../scripts/package-web-store.mjs";

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "iruda-web-store-package-"));

try {
  const distDir = path.join(tempRoot, "dist");
  await mkdir(path.join(distDir, "_locales", "ko"), { recursive: true });
  await mkdir(path.join(distDir, "assets"), { recursive: true });
  await mkdir(path.join(distDir, "content-scripts"), { recursive: true });
  await writeFile(path.join(tempRoot, "package.json"), JSON.stringify({ version: "1.2.3" }));
  await writeFile(path.join(distDir, "manifest.json"), JSON.stringify({
    manifest_version: 3,
    key: "development-public-key",
    default_locale: "ko",
    version: "1.2.3",
    background: { service_worker: "background.js" },
    action: { default_popup: "popup.html" },
    content_scripts: [{
      matches: ["https://www.youtube.com/*"],
      js: ["content-scripts/youtube.js"],
    }],
    web_accessible_resources: [{
      resources: ["assets/*"],
      matches: ["https://*/*"],
    }],
  }));
  await writeFile(path.join(distDir, "background.js"), "console.log('release');\n");
  await writeFile(
    path.join(distDir, "content-scripts", "youtube.js"),
    "console.log('youtube');\n",
  );
  await writeFile(path.join(distDir, "assets", "app.js"), "export {};\n");
  await writeFile(path.join(distDir, "assets", "style.css"), "body {}\n");
  await writeFile(
    path.join(distDir, "popup.html"),
    '<script type="module" src="./assets/app.js"></script>\n',
  );
  await writeFile(
    path.join(distDir, "_locales", "ko", "messages.json"),
    JSON.stringify({ appName: { message: "Iruda" } }),
  );

  await writeFile(path.join(distDir, "licenses.html"), '<script type="module" src="./assets/app.js"></script>');
  const first = await packageWebStore({ rootDir: tempRoot });
  const firstBytes = await readFile(first.outputPath);
  const firstEntries = listZipEntries(firstBytes);

  assert.deepEqual(firstEntries, [
    "_locales/ko/messages.json",
    "assets/app.js",
    "assets/style.css",
    "background.js",
    "content-scripts/youtube.js",
    "licenses.html",
    "manifest.json",
    "popup.html",
  ]);
  assert.equal(firstEntries.some((entry) => entry.startsWith("dist/")), false);
  assert.equal(first.version, "1.2.3");
  assert.equal(Object.hasOwn(first.manifest, "key"), false);
  assert.match(path.basename(first.outputPath), /^iruda-extension-1\.2\.3\.zip$/);
  assert.match(first.sha256, /^[a-f0-9]{64}$/);

  const second = await packageWebStore({ rootDir: tempRoot });
  const secondBytes = await readFile(second.outputPath);
  assert.deepEqual(
    secondBytes,
    firstBytes,
    "Identical dist inputs must produce a deterministic Web Store package.",
  );

  await writeFile(path.join(distDir, "background.js"), "console.log('changed release');\n");
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /release artifact already exists with different contents.*bump the extension version/,
    "A verified same-version artifact must never be silently replaced.",
  );
  await writeFile(path.join(distDir, "background.js"), "console.log('release');\n");

  await writeFile(
    path.join(distDir, "popup.html"),
    '<script type="module" src="./assets/missing.js"></script>\n',
  );
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /popup\.html references a missing release file: assets\/missing\.js/,
  );
  await writeFile(
    path.join(distDir, "popup.html"),
    '<script type="module" src="./assets/app.js"></script>\n',
  );

  await writeFile(path.join(distDir, "debug.log"), "must not ship");
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /forbidden release entry: debug\.log/,
  );
  await unlink(path.join(distDir, "debug.log"));

  const forbiddenFixtures = [
    [".env", "SUPABASE_SERVICE_ROLE_KEY=must-not-ship"],
    ["signing.p12", "private signing key"],
    [path.join("assets", "google-credentials.json"), "{}"],
  ];
  for (const [relativePath, contents] of forbiddenFixtures) {
    const absolutePath = path.join(distDir, relativePath);
    await writeFile(absolutePath, contents);
    await assert.rejects(
      packageWebStore({ rootDir: tempRoot }),
      /forbidden release entry:/,
      `${relativePath} must never enter a release ZIP.`,
    );
    await unlink(absolutePath);
  }

  const leakedSecretPath = path.join(distDir, "assets", "runtime-config.txt");
  await writeFile(
    leakedSecretPath,
    "SUPABASE_SECRET=sb_secret_abcdefghijklmnopqrstuv",
  );
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /suspected secret content in release entry: assets\/runtime-config\.txt/,
  );
  await unlink(leakedSecretPath);

  const leakedLegacyJwtPath = path.join(distDir, "assets", "legacy-config.txt");
  await writeFile(
    leakedLegacyJwtPath,
    "TOKEN=eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.signature",
  );
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /suspected secret content in release entry: assets\/legacy-config\.txt/,
  );
  await unlink(leakedLegacyJwtPath);

  const leakedServiceRoleNamePath = path.join(distDir, "assets", "named-secret.txt");
  await writeFile(
    leakedServiceRoleNamePath,
    "SUPABASE_SERVICE_ROLE_KEY=legacy-secret-value",
  );
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /suspected secret content in release entry: assets\/named-secret\.txt/,
  );
  await unlink(leakedServiceRoleNamePath);

  await writeFile(
    path.join(distDir, "popup.html"),
    '<script src="https://cdn.example.test/remote.js"></script>\n',
  );
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /popup\.html contains a remote or external release reference:/,
    "Remote executable code is not eligible for Chrome Web Store distribution.",
  );
  await writeFile(
    path.join(distDir, "popup.html"),
    '<script type="module" src="./assets/app.js"></script>\n',
  );

  await mkdir(path.join(distDir, "src"), { recursive: true });
  await writeFile(path.join(distDir, "src", "theme.css"), "/* source-only */");
  await assert.rejects(
    packageWebStore({ rootDir: tempRoot }),
    /unexpected release root entry: src/,
    "Repository-source trees are not valid Web Store package roots.",
  );
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}

console.log("Web Store package tests passed");
