import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const LOCKFILE_PATH = path.join(ROOT_DIR, "package-lock.json");
const OUTPUT_PATH = path.join(ROOT_DIR, "public", "licenses.json");
const NOTICES_PATH = path.join(ROOT_DIR, "public", "THIRD_PARTY_NOTICES.txt");
const LICENSE_FILE_PATTERN = /^(?:licen[cs]e|copying)(?:[._-].*)?$/i;
const NOTICE_FILE_PATTERN = /^notice(?:[._-].*)?$/i;
const LICENSE_OVERRIDES = new Map([
  [
    "pretendard",
    path.join(
      ROOT_DIR,
      "third-party-licenses",
      "pretendard",
      "LICENSE.txt",
    ),
  ],
]);

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function packagePath(packageName) {
  return `node_modules/${packageName}`;
}

function readInstalledPackageJson(packageName) {
  try {
    return readJson(path.join(ROOT_DIR, "node_modules", packageName, "package.json"));
  } catch {
    return null;
  }
}

function readInstalledPackageFiles(packageName) {
  const packageDirectory = path.join(ROOT_DIR, "node_modules", packageName);
  const names = readdirSync(packageDirectory).sort((left, right) => (
    left.localeCompare(right)
  ));
  const licenseFile = names.find((name) => LICENSE_FILE_PATTERN.test(name));
  const overridePath = LICENSE_OVERRIDES.get(packageName);

  if (!licenseFile && !overridePath) {
    throw new Error(
      `${packageName} does not include a license file; add an explicit reviewed override before release`,
    );
  }

  const noticeFile = names.find((name) => NOTICE_FILE_PATTERN.test(name));
  return {
    licenseFile: licenseFile ?? path.relative(ROOT_DIR, overridePath),
    licenseText: readFileSync(
      licenseFile ? path.join(packageDirectory, licenseFile) : overridePath,
      "utf8",
    ).trim(),
    ...(noticeFile
      ? {
          noticeFile,
          noticeText: readFileSync(
            path.join(packageDirectory, noticeFile),
            "utf8",
          ).trim(),
        }
      : {}),
  };
}

function extractCopyrightNotices(...texts) {
  return Array.from(new Set(
    texts
      .flatMap((text) => String(text ?? "").split(/\r?\n/))
      .map((line) => line.trim())
      .filter((line) => /copyright|©|\(c\)/i.test(line)),
  ));
}

function normalizeLicense(value) {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value.map(normalizeLicense).filter(Boolean).join(" OR ");
  }

  if (value && typeof value === "object") {
    const typed = value;
    if (typeof typed.type === "string" && typed.type.trim()) {
      return typed.type.trim();
    }
  }

  return "UNKNOWN";
}

function normalizeRepository(value) {
  let repositoryUrl = "";

  if (typeof value === "string" && value.trim()) {
    repositoryUrl = value.trim();
  } else if (value && typeof value === "object" && typeof value.url === "string") {
    repositoryUrl = value.url.trim();
  }

  if (!repositoryUrl) {
    return "";
  }

  repositoryUrl = repositoryUrl
    .replace(/^git\+/, "")
    .replace(/^git:\/\//, "https://")
    .replace(/^github:/, "");

  const gitHubSshMatch = repositoryUrl.match(/^git@github\.com:(.+)$/);
  if (gitHubSshMatch) {
    repositoryUrl = `https://github.com/${gitHubSshMatch[1]}`;
  }

  const gitHubSshUrlMatch = repositoryUrl.match(/^ssh:\/\/git@github\.com\/(.+)$/);
  if (gitHubSshUrlMatch) {
    repositoryUrl = `https://github.com/${gitHubSshUrlMatch[1]}`;
  }

  if (/^[\w.-]+\/[\w.-]+(?:#.+)?$/.test(repositoryUrl)) {
    repositoryUrl = `https://github.com/${repositoryUrl}`;
  }

  return repositoryUrl.replace(/\.git(?:#.*)?$/, "");
}

function collectRuntimePackageNames(lockfile) {
  const packages = lockfile.packages ?? {};
  const root = packages[""] ?? {};
  const pending = Object.keys(root.dependencies ?? {});
  const seen = new Set();

  while (pending.length) {
    const name = pending.shift();
    if (!name || seen.has(name)) {
      continue;
    }

    const entry = packages[packagePath(name)];
    if (!entry) {
      continue;
    }

    seen.add(name);

    for (const dependencyName of Object.keys(entry.dependencies ?? {})) {
      if (!seen.has(dependencyName)) {
        pending.push(dependencyName);
      }
    }

    for (const dependencyName of Object.keys(entry.optionalDependencies ?? {})) {
      if (!seen.has(dependencyName) && packages[packagePath(dependencyName)]) {
        pending.push(dependencyName);
      }
    }
  }

  return Array.from(seen).sort((left, right) => left.localeCompare(right));
}

function buildLicenseNotice(lockfile, packageName) {
  const lockEntry = lockfile.packages?.[packagePath(packageName)] ?? {};
  const packageJson = readInstalledPackageJson(packageName) ?? {};
  const repository = normalizeRepository(packageJson.repository);
  const homepage = typeof packageJson.homepage === "string" ? packageJson.homepage.trim() : "";
  const packageFiles = readInstalledPackageFiles(packageName);
  const copyrightNotices = extractCopyrightNotices(
    packageFiles.licenseText,
    packageFiles.noticeText,
  );

  return {
    packageName,
    version: String(lockEntry.version ?? packageJson.version ?? ""),
    license: normalizeLicense(lockEntry.license ?? packageJson.license ?? packageJson.licenses),
    copyrightNotices,
    ...packageFiles,
    ...(repository ? { repository } : {}),
    ...(homepage ? { homepage } : {}),
  };
}

function readCurrentPayload() {
  try {
    return readJson(OUTPUT_PATH);
  } catch {
    return null;
  }
}

function writeTextIfChanged(filePath, content) {
  const current = existsSync(filePath)
    ? readFileSync(filePath, "utf8")
    : null;

  if (current === content) {
    return false;
  }

  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, content);
  return true;
}

function buildThirdPartyNotices(packages) {
  const sections = packages.map((entry) => {
    const source = entry.repository || entry.homepage || "Source URL unavailable";
    const copyright = entry.copyrightNotices.length > 0
      ? entry.copyrightNotices.join("\n")
      : "No separate copyright notice was included in the installed package.";
    const notice = entry.noticeText
      ? `\nNOTICE (${entry.noticeFile})\n${entry.noticeText}\n`
      : "";

    return [
      "================================================================================",
      `${entry.packageName} ${entry.version}`,
      `License: ${entry.license}`,
      `Source: ${source}`,
      "",
      "Copyright and attribution notices",
      copyright,
      notice,
      `License text (${entry.licenseFile})`,
      entry.licenseText,
    ].join("\n");
  });

  return [
    "Iruda Extension",
    "Third-Party Notices",
    "",
    "This file is generated from package-lock.json and the license files shipped",
    "with installed runtime dependencies. Do not edit it manually.",
    "",
    ...sections,
    "",
  ].join("\n");
}

function main() {
  const lockfile = readJson(LOCKFILE_PATH);
  const packages = collectRuntimePackageNames(lockfile).map((packageName) => (
    buildLicenseNotice(lockfile, packageName)
  ));
  const currentPayload = readCurrentPayload();
  const unchanged = (
    currentPayload
    && currentPayload.source === "package-lock.json"
    && JSON.stringify(currentPayload.packages ?? []) === JSON.stringify(packages)
  );
  const payload = {
    generatedAt: unchanged
      ? currentPayload.generatedAt
      : new Date().toISOString(),
    source: "package-lock.json",
    packages,
  };
  const jsonChanged = writeTextIfChanged(
    OUTPUT_PATH,
    `${JSON.stringify(payload, null, 2)}\n`,
  );
  const noticesChanged = writeTextIfChanged(
    NOTICES_PATH,
    buildThirdPartyNotices(packages),
  );

  console.log(
    jsonChanged || noticesChanged
      ? `Generated ${packages.length} runtime license notice(s) and THIRD_PARTY_NOTICES.txt`
      : `License notices already up to date (${packages.length} package(s))`,
  );
}

main();
