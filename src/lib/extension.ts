declare const chrome: ChromeLike;

export type ChromeStorageChange = {
  newValue?: unknown;
  oldValue?: unknown;
};

type ChromeStorageArea = {
  QUOTA_BYTES?: number;
  get?: (
    keys: string | string[] | Record<string, unknown> | null,
    callback: (items: Record<string, unknown>) => void,
  ) => void;
  set?: (
    items: Record<string, unknown>,
    callback?: () => void,
  ) => void;
  remove?: (
    keys: string | string[],
    callback?: () => void,
  ) => void;
  getBytesInUse?: (
    keys: string | string[] | null,
    callback: (bytesInUse: number) => void,
  ) => void;
};

export type ChromeLike = {
  runtime?: {
    id?: string;
    getManifest?: () => {
      icons?: Record<string, string>;
    };
    getURL?: (path: string) => string;
    lastError?: { message?: string };
    sendMessage?: (
      message: unknown,
      callback: (response: unknown) => void,
    ) => void;
    // Present only after the optional `nativeMessaging` permission is granted.
    sendNativeMessage?: (
      host: string,
      message: unknown,
      callback: (response: unknown) => void,
    ) => void;
  };
  permissions?: Partial<Record<
    "contains" | "request" | "remove",
    (permissions: { permissions: string[] }, callback: (granted: boolean) => void) => void
  >>;
  tabs?: {
    create?: (
      createProperties: { active?: boolean; url?: string },
      callback: (tab: { id?: number; status?: string }) => void,
    ) => void;
    get?: (
      tabId: number,
      callback: (tab: { id?: number; status?: string }) => void,
    ) => void;
    remove?: (tabId: number, callback?: () => void) => void;
    query?: (
      queryInfo: { active?: boolean; currentWindow?: boolean },
      callback: (tabs: Array<{ id?: number; url?: string }>) => void,
    ) => void;
    sendMessage?: (
      tabId: number,
      message: unknown,
      callback: (response: unknown) => void,
    ) => void;
    onUpdated?: {
      addListener?: (listener: (
        tabId: number,
        changeInfo: { status?: string },
        tab: { id?: number; status?: string },
      ) => void) => void;
      removeListener?: (listener: (
        tabId: number,
        changeInfo: { status?: string },
        tab: { id?: number; status?: string },
      ) => void) => void;
    };
    onRemoved?: {
      addListener?: (listener: (tabId: number) => void) => void;
      removeListener?: (listener: (tabId: number) => void) => void;
    };
  };
  storage?: {
    local?: ChromeStorageArea;
    session?: ChromeStorageArea;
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

export type ExtensionStorageReadResult =
  | { available: false }
  | { available: true; value: unknown };

function chromeStorageError(operation: "get" | "set", message?: string) {
  const detail = message?.trim();
  return new Error(
    detail
      ? `chrome_storage_${operation}_failed: ${detail}`
      : `chrome_storage_${operation}_failed`,
  );
}

export async function readExtensionStorageValue(
  key: string,
): Promise<ExtensionStorageReadResult> {
  const chromeApi = getChromeExtensionApi();
  const storageArea = chromeApi?.storage?.local;
  const get = storageArea?.get;

  if (!storageArea || typeof get !== "function") {
    return { available: false };
  }

  return await new Promise<ExtensionStorageReadResult>((resolve, reject) => {
    callChromeMethod(
      storageArea,
      get,
      key,
      (items: Record<string, unknown>) => {
        const errorMessage = chromeApi.runtime?.lastError?.message;
        if (errorMessage) {
          reject(chromeStorageError("get", errorMessage));
          return;
        }
        resolve({ available: true, value: items[key] });
      },
    );
  });
}

export async function writeExtensionStorageValue(
  key: string,
  value: unknown,
) {
  const chromeApi = getChromeExtensionApi();
  const storageArea = chromeApi?.storage?.local;
  const set = storageArea?.set;

  if (!storageArea || typeof set !== "function") {
    return false;
  }

  await new Promise<void>((resolve, reject) => {
    callChromeMethod(
      storageArea,
      set,
      { [key]: value },
      () => {
        const errorMessage = chromeApi.runtime?.lastError?.message;
        if (errorMessage) {
          reject(chromeStorageError("set", errorMessage));
          return;
        }
        resolve();
      },
    );
  });
  return true;
}

export function getExtensionIconUrl(size = 128) {
  const runtime = getChromeExtensionApi()?.runtime;
  const fallbackPath = `icons/icon${size}.png`;
  const iconPath = runtime?.getManifest?.().icons?.[String(size)] ?? fallbackPath;

  return runtime?.getURL?.(iconPath) ?? iconPath;
}

const DEFAULT_LOCAL_STORAGE_QUOTA_BYTES = 10 * 1024 * 1024;

export async function getExtensionStorageUsage() {
  const chromeApi = getChromeExtensionApi();
  const storageArea = chromeApi?.storage?.local;
  const getBytesInUse = storageArea?.getBytesInUse;
  const quotaBytes = Number(storageArea?.QUOTA_BYTES)
    || DEFAULT_LOCAL_STORAGE_QUOTA_BYTES;

  if (!storageArea || typeof getBytesInUse !== "function") {
    return { usedBytes: 0, quotaBytes };
  }

  const usedBytes = await new Promise<number>((resolve) => {
    callChromeMethod(storageArea, getBytesInUse, null, (value: number) => {
      if (chromeApi.runtime?.lastError) {
        resolve(0);
        return;
      }
      resolve(Number.isFinite(value) && value > 0 ? value : 0);
    });
  });

  return { usedBytes, quotaBytes };
}

export function subscribeExtensionStorage(
  listener: (
    changes: Record<string, ChromeStorageChange>,
    areaName: string,
  ) => void,
) {
  const storageChanges = getChromeExtensionApi()?.storage?.onChanged;
  storageChanges?.addListener?.(listener);
  return () => storageChanges?.removeListener?.(listener);
}

export type ActiveTabMessageResult<Response> =
  | { ok: true; response: Response }
  | {
    ok: false;
    reason: "tabs_unavailable" | "no_active_tab" | "message_failed";
    message?: string;
  };

export async function sendExtensionMessageToActiveTab<Response>(
  message: unknown,
): Promise<ActiveTabMessageResult<Response>> {
  const chromeApi = getChromeExtensionApi();
  const tabs = chromeApi?.tabs;
  const query = tabs?.query;
  const sendMessage = tabs?.sendMessage;

  if (!tabs || typeof query !== "function" || typeof sendMessage !== "function") {
    return { ok: false, reason: "tabs_unavailable" };
  }

  const activeTab = await new Promise<{ id?: number } | null>((resolve) => {
    callChromeMethod(
      tabs,
      query,
      { active: true, currentWindow: true },
      (tabItems: Array<{ id?: number }>) => {
        void chromeApi?.runtime?.lastError;
        resolve(tabItems.find((tab) => typeof tab.id === "number") ?? null);
      },
    );
  });

  if (typeof activeTab?.id !== "number") {
    return { ok: false, reason: "no_active_tab" };
  }

  return await new Promise<ActiveTabMessageResult<Response>>((resolve) => {
    try {
      callChromeMethod(
        tabs,
        sendMessage,
        activeTab.id,
        message,
        (response: Response) => {
          const errorMessage = chromeApi?.runtime?.lastError?.message;
          if (errorMessage) {
            resolve({
              ok: false,
              reason: "message_failed",
              message: errorMessage,
            });
            return;
          }
          resolve({ ok: true, response });
        },
      );
    } catch (error) {
      resolve({
        ok: false,
        reason: "message_failed",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
}
