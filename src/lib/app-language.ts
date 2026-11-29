import { getChromeExtensionApi, type ChromeLike, type ChromeStorageChange } from "./extension.ts";

export type AppLanguage = "ko" | "en";
export function normalizeAppLanguage(options: unknown): AppLanguage {
  return options && typeof options === "object" && "lang" in options && options.lang === "en" ? "en" : "ko";
}

// Content surfaces read the same options.lang as the popup, without its localStorage mirror.
export function readAppLanguage(api: ChromeLike | undefined = getChromeExtensionApi()): Promise<AppLanguage> {
  return new Promise(resolve => {
    if (!api?.storage?.local?.get) { resolve("ko"); return; }
    try {
      api.storage.local.get("options", items => resolve(api.runtime?.lastError ? "ko" : normalizeAppLanguage(items.options)));
    } catch { resolve("ko"); }
  });
}

export function subscribeAppLanguage(listener: (language: AppLanguage) => void, api = getChromeExtensionApi()) {
  const changed = (changes: Record<string, ChromeStorageChange>, area: string) => {
    if (area === "local" && "options" in changes) listener(normalizeAppLanguage(changes.options.newValue));
  };
  api?.storage?.onChanged?.addListener?.(changed);
  return () => api?.storage?.onChanged?.removeListener?.(changed);
}
