import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");
const distDir = path.join(rootDir, "dist");

function prefixDistPath(value) {
  if (typeof value !== "string" || !value || value.startsWith("_locales/")) {
    return value;
  }

  return value.startsWith("dist/") ? value : `dist/${value}`;
}

async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function copyDirectory(sourceDir, targetDir) {
  await ensureDirectory(targetDir);
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, targetPath);
      continue;
    }

    await fs.copyFile(sourcePath, targetPath);
  }
}

async function createRootManifest() {
  const publicManifestPath = path.join(publicDir, "manifest.json");
  const rootManifestPath = path.join(rootDir, "manifest.json");
  const manifest = JSON.parse(await fs.readFile(publicManifestPath, "utf8"));

  if (manifest.action?.default_icon) {
    for (const size of Object.keys(manifest.action.default_icon)) {
      manifest.action.default_icon[size] = prefixDistPath(manifest.action.default_icon[size]);
    }
  }

  if (manifest.background?.service_worker) {
    manifest.background.service_worker = prefixDistPath(manifest.background.service_worker);
  }

  if (manifest.icons) {
    for (const size of Object.keys(manifest.icons)) {
      manifest.icons[size] = prefixDistPath(manifest.icons[size]);
    }
  }

  if (typeof manifest.options_page === "string") {
    manifest.options_page = prefixDistPath(manifest.options_page);
  }

  if (manifest.side_panel?.default_path) {
    manifest.side_panel.default_path = prefixDistPath(manifest.side_panel.default_path);
  }

  if (Array.isArray(manifest.content_scripts)) {
    manifest.content_scripts = manifest.content_scripts.map((script) => ({
      ...script,
      js: Array.isArray(script.js) ? script.js.map(prefixDistPath) : script.js,
      css: Array.isArray(script.css) ? script.css.map(prefixDistPath) : script.css,
    }));
  }

  if (Array.isArray(manifest.web_accessible_resources)) {
    manifest.web_accessible_resources = manifest.web_accessible_resources.map((entry) => ({
      ...entry,
      resources: Array.isArray(entry.resources)
        ? entry.resources.map(prefixDistPath)
        : entry.resources,
    }));
  }

  await fs.writeFile(rootManifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function syncRootLocales() {
  const sourceLocalesDir = path.join(publicDir, "_locales");
  const targetLocalesDir = path.join(rootDir, "_locales");
  await copyDirectory(sourceLocalesDir, targetLocalesDir);
}

async function main() {
  await createRootManifest();
  await syncRootLocales();
}

await main();
