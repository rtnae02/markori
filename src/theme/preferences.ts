import {
  getChromeExtensionApi,
  readExtensionStorageValue,
  writeExtensionStorageValue,
} from "@/lib/extension";
import type { ThemeMode } from "@/theme/types";

export type AppLanguage = "ko" | "en";

export type ExtensionOptions = {
  themeMode: ThemeMode;
  railTooltips: boolean;
  lang: AppLanguage;
};

const OPTIONS_STORAGE_KEY = "options";
const LOCAL_OPTIONS_STORAGE_KEY = "iruda-shell-options";
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeExtensionOptions(value: unknown): ExtensionOptions {
  const options = isRecord(value) ? value : {};

  return {
    themeMode:
      options.themeMode === "light"
      || options.themeMode === "dark"
      || options.themeMode === "system"
        ? options.themeMode
        : "system",
    railTooltips:
      typeof options.railTooltips === "boolean"
        ? options.railTooltips
        : true,
    lang: options.lang === "en" ? "en" : "ko",
  };
}

function readLocalOptions() {
  if (typeof window === "undefined") {
    return getDefaultExtensionOptions();
  }

  try {
    return normalizeExtensionOptions(
      JSON.parse(window.localStorage.getItem(LOCAL_OPTIONS_STORAGE_KEY) ?? "{}"),
    );
  } catch {
    return getDefaultExtensionOptions();
  }
}

function writeLocalOptions(options: ExtensionOptions) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      LOCAL_OPTIONS_STORAGE_KEY,
      JSON.stringify(options),
    );
  }
}

async function readChromeOptions() {
  const result = await readExtensionStorageValue(OPTIONS_STORAGE_KEY);
  return result.available
    ? normalizeExtensionOptions(result.value)
    : null;
}

async function writeChromeOptions(options: ExtensionOptions) {
  return await writeExtensionStorageValue(OPTIONS_STORAGE_KEY, options);
}

export function getDefaultExtensionOptions(): ExtensionOptions {
  return {
    themeMode: "system",
    railTooltips: true,
    lang: "ko",
  };
}

export async function loadExtensionOptions() {
  const options = (await readChromeOptions()) ?? readLocalOptions();
  writeLocalOptions(options);
  return options;
}

export async function saveExtensionOptions(
  patch: Partial<ExtensionOptions>,
) {
  const current = (await readChromeOptions()) ?? readLocalOptions();
  const next = normalizeExtensionOptions({
    ...current,
    ...patch,
  });

  await writeChromeOptions(next);
  writeLocalOptions(next);
  return next;
}

export function subscribeExtensionOptions(
  listener: (next: ExtensionOptions) => void,
) {
  const storageChanges = getChromeExtensionApi()?.storage?.onChanged;

  if (storageChanges?.addListener) {
    const handleStorageChange = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string,
    ) => {
      if (areaName !== "local" || !changes[OPTIONS_STORAGE_KEY]) {
        return;
      }

      const next = normalizeExtensionOptions(
        changes[OPTIONS_STORAGE_KEY].newValue,
      );
      writeLocalOptions(next);
      listener(next);
    };

    storageChanges.addListener(handleStorageChange);
    return () => storageChanges.removeListener?.(handleStorageChange);
  }

  if (typeof window !== "undefined") {
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === LOCAL_OPTIONS_STORAGE_KEY) {
        listener(readLocalOptions());
      }
    };

    window.addEventListener("storage", handleStorageEvent);
    return () => window.removeEventListener("storage", handleStorageEvent);
  }

  return () => {};
}
