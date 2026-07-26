export type YoutubeStorageChange = {
  newValue?: unknown;
  oldValue?: unknown;
};

type YoutubeStorageArea = {
  get?: (
    keys: string | string[] | Record<string, unknown> | null,
    callback: (items: Record<string, unknown>) => void,
  ) => void;
  set?: (
    items: Record<string, unknown>,
    callback?: () => void,
  ) => void;
};

type YoutubeChromeApi = {
  runtime?: {
    lastError?: {
      message?: string;
    };
  };
  storage?: {
    local?: YoutubeStorageArea;
    onChanged?: {
      addListener?: (
        listener: (
          changes: Record<string, YoutubeStorageChange>,
          areaName: string,
        ) => void,
      ) => void;
      removeListener?: (
        listener: (
          changes: Record<string, YoutubeStorageChange>,
          areaName: string,
        ) => void,
      ) => void;
    };
  };
};

declare const chrome: YoutubeChromeApi;

function getYoutubeChromeApi() {
  try {
    if (typeof chrome !== "undefined") {
      return chrome;
    }
  } catch {
    // The content runtime also gets imported by Node-based contract tests.
  }

  return undefined;
}

function getYoutubeStorageArea() {
  const api = getYoutubeChromeApi();
  return api ? chrome.storage?.local : undefined;
}

export async function readYoutubeStorage(keys: string | string[]) {
  const api = getYoutubeChromeApi();
  const storage = getYoutubeStorageArea();

  if (!storage?.get) {
    return {};
  }

  return await new Promise<Record<string, unknown>>((resolve) => {
    storage.get?.(keys, (items) => {
      void api?.runtime?.lastError;
      resolve(items ?? {});
    });
  });
}

export async function writeYoutubeStorage(items: Record<string, unknown>) {
  const api = getYoutubeChromeApi();
  const storage = getYoutubeStorageArea();

  if (!storage?.set) {
    return;
  }

  await new Promise<void>((resolve) => {
    storage.set?.(items, () => {
      void api?.runtime?.lastError;
      resolve();
    });
  });
}

export function subscribeYoutubeStorage(
  listener: (
    changes: Record<string, YoutubeStorageChange>,
    areaName: string,
  ) => void,
) {
  const storageChanges = getYoutubeChromeApi()?.storage?.onChanged;

  if (!storageChanges?.addListener) {
    return () => {};
  }

  storageChanges.addListener(listener);
  return () => storageChanges.removeListener?.(listener);
}
