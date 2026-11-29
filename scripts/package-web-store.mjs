import { createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const ZIP_UTF8_FLAG = 0x0800;
const ZIP_DEFLATE_METHOD = 8;
const ZIP_LOCAL_FILE_SIGNATURE = 0x04034b50;
const ZIP_CENTRAL_FILE_SIGNATURE = 0x02014b50;
const ZIP_END_SIGNATURE = 0x06054b50;
const FIXED_DOS_TIME = 0;
const FIXED_DOS_DATE = 33; // 1980-01-01

const ALLOWED_RELEASE_ROOT_ENTRIES = new Set([
  "_locales",
  "assets",
  "background.js",
  "content-scripts",
  "icons",
  "licenses.json",
  "licenses.html",
  "manifest.json",
  "note-folders.html",
  "popup.html",
  "THIRD_PARTY_NOTICES.txt",
]);
const FORBIDDEN_RELEASE_ENTRY = /(?:^|\/)(?:\.DS_Store|Thumbs\.db|\.env(?:\.[^/]*)?|[^/]+\.(?:map|log|pem|key|p12|pfx|crx|zip|ts|tsx))$/i;
const FORBIDDEN_CREDENTIAL_ENTRY = /(?:^|\/)(?:(?:client[_-]?secret|google[_-]?credentials|service[_-]?account|supabase[^/]*(?:secret|service[_-]?role))[^/]*\.json|credentials\.json|Cookies(?:-journal)?|History(?:-journal)?|Local State|Login Data(?:-journal)?|Secure Preferences|Web Data(?:-journal)?)$/i;
const FORBIDDEN_PROFILE_PATH = /(?:^|\/)(?:Default|Profile \d+)(?:\/|$)/i;
const FORBIDDEN_SECRET_CONTENT = [
  /-----BEGIN (?:EC |OPENSSH |RSA )?PRIVATE KEY-----/,
  /\bsb_secret_[A-Za-z\d_-]{16,}\b/,
  /\bGOCSPX-[A-Za-z\d_-]{16,}\b/,
  /\bSUPABASE_SERVICE_ROLE_KEY\s*[:=]/i,
  /"(?:client_secret|private_key|service_role_key)"\s*:/i,
  /"type"\s*:\s*"service_account"/i,
];

function compareUtf8(left, right) {
  return Buffer.compare(Buffer.from(left, "utf8"), Buffer.from(right, "utf8"));
}

function containsServiceRoleJwt(text) {
  const jwtPattern = /\beyJ[A-Za-z\d_-]*\.([A-Za-z\d_-]+)\.[A-Za-z\d_-]+\b/g;
  for (const match of text.matchAll(jwtPattern)) {
    try {
      const payload = JSON.parse(Buffer.from(match[1], "base64url").toString("utf8"));
      if (payload?.role === "service_role") {
        return true;
      }
    } catch {
      // Not every JWT-like string is a valid JSON Web Token.
    }
  }
  return false;
}

function createCrc32Table() {
  const table = new Uint32Array(256);
  for (let index = 0; index < table.length; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) !== 0
        ? 0xedb88320 ^ (value >>> 1)
        : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
}

const CRC32_TABLE = createCrc32Table();

function crc32(buffer) {
  let checksum = 0xffffffff;
  for (const byte of buffer) {
    checksum = CRC32_TABLE[(checksum ^ byte) & 0xff] ^ (checksum >>> 8);
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

function normalizeArchivePath(value) {
  return value.split(path.sep).join("/").replace(/^\/+/, "");
}

async function collectFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries.sort((left, right) => compareUtf8(left.name, right.name))) {
    const absolutePath = path.join(directory, entry.name);
    const archivePath = normalizeArchivePath(path.join(prefix, entry.name));

    if (entry.isSymbolicLink()) {
      throw new Error(`symbolic links are not allowed in release packages: ${archivePath}`);
    }
    if (entry.isDirectory()) {
      files.push(...await collectFiles(absolutePath, archivePath));
      continue;
    }
    if (!entry.isFile()) {
      throw new Error(`unsupported release entry: ${archivePath}`);
    }

    files.push({
      archivePath,
      data: await readFile(absolutePath),
    });
  }

  return files;
}

function validateReleaseEntries(entries) {
  if (entries.length === 0) {
    throw new Error("dist is empty; run the production build first");
  }

  const paths = new Set(entries.map((entry) => entry.archivePath));
  if (!paths.has("manifest.json")) {
    throw new Error("manifest.json must be at the Web Store package root");
  }

  for (const entry of entries) {
    if (entry.archivePath.startsWith("dist/")) {
      throw new Error(`nested dist directory is not allowed: ${entry.archivePath}`);
    }
    if (
      FORBIDDEN_RELEASE_ENTRY.test(entry.archivePath)
      || FORBIDDEN_CREDENTIAL_ENTRY.test(entry.archivePath)
      || FORBIDDEN_PROFILE_PATH.test(entry.archivePath)
    ) {
      throw new Error(`forbidden release entry: ${entry.archivePath}`);
    }
    const text = entry.data.toString("utf8");
    if (
      FORBIDDEN_SECRET_CONTENT.some((pattern) => pattern.test(text))
      || containsServiceRoleJwt(text)
    ) {
      throw new Error(`suspected secret content in release entry: ${entry.archivePath}`);
    }
    const [rootEntry] = entry.archivePath.split("/");
    if (!ALLOWED_RELEASE_ROOT_ENTRIES.has(rootEntry)) {
      throw new Error(`unexpected release root entry: ${rootEntry}`);
    }
  }
}

function normalizeReferencedPath(value) {
  const withoutQuery = value.split(/[?#]/, 1)[0].replace(/^\.\//, "");
  if (
    !withoutQuery
    || withoutQuery.startsWith("/")
    || withoutQuery.split("/").includes("..")
  ) {
    throw new Error(`manifest or HTML contains an unsafe release path: ${value}`);
  }
  return withoutQuery;
}

function wildcardMatches(pattern, entryPath) {
  const expression = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${expression}$`).test(entryPath);
}

function validateHtmlReferences(htmlPath, html, entryPaths) {
  const referencePattern = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  for (const match of html.matchAll(referencePattern)) {
    const value = match[1];
    if (value.startsWith("#")) {
      continue;
    }
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) {
      throw new Error(`${htmlPath} contains a remote or external release reference: ${value}`);
    }
    const referencedPath = normalizeReferencedPath(value);
    if (!entryPaths.has(referencedPath)) {
      throw new Error(`${htmlPath} references a missing release file: ${referencedPath}`);
    }
  }
}

function validateManifestReferences(manifest, entries) {
  const entryMap = new Map(entries.map((entry) => [entry.archivePath, entry]));
  const entryPaths = new Set(entryMap.keys());
  const required = new Set();
  const add = (value) => {
    if (typeof value === "string" && value) {
      required.add(normalizeReferencedPath(value));
    }
  };

  add(manifest.background?.service_worker);
  add(manifest.options_page);
  add(manifest.action?.default_popup);
  Object.values(manifest.icons ?? {}).forEach(add);
  Object.values(manifest.action?.default_icon ?? {}).forEach(add);
  Object.values(manifest.chrome_url_overrides ?? {}).forEach(add);
  for (const script of manifest.content_scripts ?? []) {
    (script.js ?? []).forEach(add);
    (script.css ?? []).forEach(add);
  }
  for (const resourceGroup of manifest.web_accessible_resources ?? []) {
    (resourceGroup.resources ?? []).forEach(add);
  }

  for (const requiredPath of required) {
    if (requiredPath.includes("*")) {
      if (![...entryPaths].some((entryPath) => wildcardMatches(requiredPath, entryPath))) {
        throw new Error(`manifest wildcard matches no release files: ${requiredPath}`);
      }
      continue;
    }
    if (!entryPaths.has(requiredPath)) {
      throw new Error(`manifest references a missing release file: ${requiredPath}`);
    }
  }

  if (manifest.default_locale) {
    const messagesPath = `_locales/${manifest.default_locale}/messages.json`;
    if (!entryPaths.has(messagesPath)) {
      throw new Error(`default locale messages are missing: ${messagesPath}`);
    }
  }

  for (const htmlPath of [
    "licenses.html",
    "note-folders.html",
    manifest.options_page,
    manifest.action?.default_popup,
    ...Object.values(manifest.chrome_url_overrides ?? {}),
  ]) {
    if (typeof htmlPath !== "string" || !htmlPath.endsWith(".html")) {
      continue;
    }
    const normalizedHtmlPath = normalizeReferencedPath(htmlPath);
    const htmlEntry = entryMap.get(normalizedHtmlPath);
    if (htmlEntry) {
      validateHtmlReferences(
        normalizedHtmlPath,
        htmlEntry.data.toString("utf8"),
        entryPaths,
      );
    }
  }
}

function createZipArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.archivePath, "utf8");
    const compressed = deflateRawSync(entry.data, { level: 9 });
    const checksum = crc32(entry.data);

    if (name.length > 0xffff || entry.data.length > 0xffffffff || compressed.length > 0xffffffff) {
      throw new Error(`release entry exceeds classic ZIP limits: ${entry.archivePath}`);
    }

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(ZIP_LOCAL_FILE_SIGNATURE, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(ZIP_UTF8_FLAG, 6);
    localHeader.writeUInt16LE(ZIP_DEFLATE_METHOD, 8);
    localHeader.writeUInt16LE(FIXED_DOS_TIME, 10);
    localHeader.writeUInt16LE(FIXED_DOS_DATE, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, name, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(ZIP_CENTRAL_FILE_SIGNATURE, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(ZIP_UTF8_FLAG, 8);
    centralHeader.writeUInt16LE(ZIP_DEFLATE_METHOD, 10);
    centralHeader.writeUInt16LE(FIXED_DOS_TIME, 12);
    centralHeader.writeUInt16LE(FIXED_DOS_DATE, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralParts.push(centralHeader, name);

    localOffset += localHeader.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(ZIP_END_SIGNATURE, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirectory, end]);
}

function findEndOfCentralDirectory(buffer) {
  const minimumOffset = Math.max(0, buffer.length - 0xffff - 22);
  for (let offset = buffer.length - 22; offset >= minimumOffset; offset -= 1) {
    if (buffer.readUInt32LE(offset) === ZIP_END_SIGNATURE) {
      return offset;
    }
  }
  throw new Error("invalid ZIP: end-of-central-directory record not found");
}

export function listZipEntries(buffer) {
  const endOffset = findEndOfCentralDirectory(buffer);
  const entryCount = buffer.readUInt16LE(endOffset + 10);
  let offset = buffer.readUInt32LE(endOffset + 16);
  const entries = [];

  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(offset) !== ZIP_CENTRAL_FILE_SIGNATURE) {
      throw new Error("invalid ZIP: central-directory entry not found");
    }
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    entries.push(buffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8"));
    offset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

export async function packageWebStore({
  rootDir = path.resolve(fileURLToPath(new URL("..", import.meta.url))),
  outputDir = path.join(rootDir, "output", "releases"),
} = {}) {
  const distDir = path.join(rootDir, "dist");
  const distStats = await stat(distDir).catch(() => null);
  if (!distStats?.isDirectory()) {
    throw new Error("dist directory is missing; run the production build first");
  }

  const entries = await collectFiles(distDir);
  validateReleaseEntries(entries);
  entries.sort((left, right) => compareUtf8(left.archivePath, right.archivePath));

  const manifestEntry = entries.find((entry) => entry.archivePath === "manifest.json");
  const manifest = JSON.parse(manifestEntry.data.toString("utf8"));
  delete manifest.key;
  manifestEntry.data = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const packageJson = JSON.parse(await readFile(path.join(rootDir, "package.json"), "utf8"));
  if (!manifest.version || manifest.version !== packageJson.version) {
    throw new Error(
      `release version mismatch: manifest=${manifest.version ?? "missing"}, package=${packageJson.version ?? "missing"}`,
    );
  }

  validateManifestReferences(manifest, entries);

  if (entries.length > 0xffff) {
    throw new Error("release package exceeds classic ZIP entry limits");
  }

  const archive = createZipArchive(entries);
  const archiveEntries = listZipEntries(archive);
  if (archiveEntries.join("\n") !== entries.map((entry) => entry.archivePath).join("\n")) {
    throw new Error("release ZIP verification failed");
  }

  await mkdir(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `iruda-extension-${manifest.version}.zip`);
  const existingArchive = await readFile(outputPath).catch((error) => {
    if (error?.code === "ENOENT") {
      return null;
    }
    throw error;
  });
  if (existingArchive && !existingArchive.equals(archive)) {
    throw new Error(
      `release artifact already exists with different contents: ${outputPath}; bump the extension version before packaging`,
    );
  }
  if (!existingArchive) {
    await writeFile(outputPath, archive, { flag: "wx" });
  }

  return {
    outputPath,
    version: manifest.version,
    files: archiveEntries,
    sha256: createHash("sha256").update(archive).digest("hex"),
    bytes: archive.length,
    manifest,
  };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const result = await packageWebStore();
  console.log(`Web Store package: ${result.outputPath}`);
  console.log(`Files: ${result.files.length}`);
  console.log(`Bytes: ${result.bytes}`);
  console.log(`SHA-256: ${result.sha256}`);
}
