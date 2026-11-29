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
    onMessage?: {
      addListener?: (listener: YoutubeRuntimeMessageListener) => void;
      removeListener?: (listener: YoutubeRuntimeMessageListener) => void;
    };
    sendMessage?: (
      message: unknown,
      callback: (response: unknown) => void,
    ) => void;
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

const YOUTUBE_STORAGE_READ_RETRY_DELAYS = [0, 100, 400] as const;

export type YoutubeRuntimeMessageListener = (
  message: unknown,
  sender: unknown,
  sendResponse: (response: unknown) => void,
) => boolean | void;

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
  const get = storage?.get;

  if (!storage || !get) {
    return {};
  }

  for (const delay of YOUTUBE_STORAGE_READ_RETRY_DELAYS) {
    if (delay > 0) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, delay));
    }
    const result = await new Promise<Record<string, unknown> | null>(
      (resolve) => {
        try {
          Reflect.apply(get, storage, [keys, (items: Record<string, unknown>) => {
            const error = api?.runtime?.lastError?.message?.trim() ?? "";
            resolve(error ? null : items ?? {});
          }]);
        } catch {
          resolve(null);
        }
      },
    );
    if (result) return result;
  }
  return {};
}

export async function writeYoutubeStorage(items: Record<string, unknown>) {
  const api = getYoutubeChromeApi();
  const storage = getYoutubeStorageArea();

  if (!storage?.set) {
    return false;
  }

  return new Promise<boolean>((resolve) => {
    try {
      storage.set?.(items, () => resolve(!api?.runtime?.lastError));
    } catch {
      resolve(false);
    }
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

export function subscribeYoutubeRuntimeMessages(
  listener: YoutubeRuntimeMessageListener,
) {
  const messages = getYoutubeChromeApi()?.runtime?.onMessage;
  if (!messages?.addListener) {
    return () => {};
  }
  messages.addListener(listener);
  return () => messages.removeListener?.(listener);
}

export async function sendYoutubeRuntimeMessage(message: unknown) {
  const api = getYoutubeChromeApi();
  const runtime = api?.runtime;
  const sendMessage = runtime?.sendMessage;
  if (!runtime || !sendMessage) {
    return undefined;
  }

  return await new Promise<unknown>((resolve) => {
    try {
      Reflect.apply(sendMessage, runtime, [message, (response: unknown) => {
        void runtime.lastError;
        resolve(response);
      }]);
    } catch {
      resolve(undefined);
    }
  });
}
