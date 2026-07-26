declare const chrome: ChromeLike;

export type ChromeStorageChange = {
  newValue?: unknown;
  oldValue?: unknown;
};

type ChromeStorageArea = {
  get?: (
    keys: string | string[] | Record<string, unknown> | null,
    callback: (items: Record<string, unknown>) => void,
  ) => void;
  set?: (
    items: Record<string, unknown>,
    callback?: () => void,
  ) => void;
};

export type ChromeLike = {
  runtime?: {
    getManifest?: () => {
      icons?: Record<string, string>;
      options_page?: string;
    };
    getURL?: (path: string) => string;
    lastError?: { message?: string };
    openOptionsPage?: () => void;
  };
  storage?: {
    local?: ChromeStorageArea;
    onChanged?: {
      addListener?: (
        listener: (
          changes: Record<string, ChromeStorageChange>,
          areaName: string,
        ) => void,
      ) => void;
      removeListener?: (
        listener: (
          changes: Record<string, ChromeStorageChange>,
          areaName: string,
        ) => void,
      ) => void;
    };
  };
};

export function getChromeExtensionApi() {
  if (typeof chrome !== "undefined") {
    return chrome;
  }

  return (globalThis as typeof globalThis & { chrome?: ChromeLike }).chrome;
}

export function callChromeMethod<Result>(
  owner: unknown,
  method: ((...args: any[]) => Result) | undefined,
  ...args: unknown[]
) {
  if (typeof method !== "function") {
    return undefined;
  }

  return Reflect.apply(method, owner, args) as Result;
}

export function getExtensionAssetUrl(path: string) {
  return getChromeExtensionApi()?.runtime?.getURL?.(path) ?? path;
}

export function openExtensionOptionsPage() {
  const runtime = getChromeExtensionApi()?.runtime;

  if (runtime?.openOptionsPage) {
    runtime.openOptionsPage();
    return;
  }

  if (typeof window === "undefined") {
    return;
  }

  const optionsPath = runtime?.getManifest?.().options_page ?? "options.html";
  const fallbackUrl = runtime?.getURL?.(optionsPath)
    ?? new URL(optionsPath, window.location.href).toString();
  window.open(fallbackUrl, "_blank", "noopener,noreferrer");
}
