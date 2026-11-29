import { callChromeMethod, getChromeExtensionApi, readExtensionStorageValue, writeExtensionStorageValue } from "./extension.ts";

/*
 * The 유튜브_노트 desktop app, reached through its Native Messaging host. The app is asked for the videos it
 * holds and to register a new one; it stays the only writer of its library. `nativeMessaging` is an optional
 * permission the user grants by connecting the app, so nothing here runs for people who only use note folders.
 * The last answer is kept in Chrome storage, so bookmarks stay while the app is closed.
 */
export const APP_HOST = "com.iruda.youtube_note";
export const APP_INDEX_KEY = "yt_iruda_app_index_v1";
const PERMISSION = { permissions: ["nativeMessaging"] };

export type AppIndex = { version: 1; profileId: string; revision: string; videoIds: string[] };
type AppResponse = Record<string, unknown> | null;

function normalizeAppIndex(value: unknown): AppIndex | null {
  if (!value || typeof value !== "object") return null;
  const index = value as Partial<AppIndex>;
  return index.version === 1 && typeof index.profileId === "string" && typeof index.revision === "string" && Array.isArray(index.videoIds)
    ? index as AppIndex : null;
}

/** The app's answer folded into the stored index. Anything but a changed, valid index keeps what was stored. */
export function mergeAppIndex(stored: AppIndex | null, response: unknown): AppIndex | null {
  if (!response || typeof response !== "object") return stored;
  const { type, profileId, revision, videoIds, notModified } = response as Record<string, unknown>;
  if (type !== "youtubeNotedIndex" || notModified || typeof profileId !== "string" || typeof revision !== "string" || !Array.isArray(videoIds)) return stored;
  return { version: 1, profileId, revision, videoIds: videoIds.filter((id): id is string => typeof id === "string" && /^[\w-]{11}$/.test(id)) };
}

async function readAppIndex() {
  const stored = await readExtensionStorageValue(APP_INDEX_KEY).catch(() => null);
  return stored?.available ? normalizeAppIndex(stored.value) : null;
}

// Resolves null when the permission is not granted, the host is not installed or the app does not answer.
function ask(request: Record<string, unknown>): Promise<AppResponse> {
  const api = getChromeExtensionApi(), send = api?.runtime?.sendNativeMessage;
  if (typeof send !== "function") return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      callChromeMethod(api?.runtime, send, APP_HOST, { protocolVersion: 2, requestId: crypto.randomUUID(), ...request }, (response: unknown) => {
        void api?.runtime?.lastError;
        resolve(response && typeof response === "object" ? response as AppResponse : null);
      });
    } catch {
      resolve(null);
    }
  });
}

async function store(stored: AppIndex | null, response: unknown) {
  const next = mergeAppIndex(stored, response);
  if (next && next !== stored) await writeExtensionStorageValue(APP_INDEX_KEY, next);
  return next;
}

function permission(method: "contains" | "request" | "remove") {
  const api = getChromeExtensionApi(), call = api?.permissions?.[method];
  if (typeof call !== "function") return Promise.resolve(false);
  return new Promise<boolean>(resolve => {
    try {
      callChromeMethod(api?.permissions, call, PERMISSION, (granted: boolean) => {
        void api?.runtime?.lastError;
        resolve(!!granted);
      });
    } catch {
      resolve(false);
    }
  });
}

/** Call straight from a click: Chrome shows the permission prompt only while the click's activation lasts. */
export const connectApp = () => permission("request");

export async function disconnectApp() {
  await permission("remove");
  await writeExtensionStorageValue(APP_INDEX_KEY, null);
}

/** What the published note index needs: null while the app is not connected. `found` is false until the app has answered once. */
export async function readAppState() {
  if (!await permission("contains")) return null;
  const index = await readAppIndex();
  return { videoIds: index?.videoIds ?? [], found: !!index };
}

/**
 * Asks the app for its videos. An unchanged library answers without the list.
 * ponytail: every refresh starts the host process once; a long-lived port if that ever costs too much.
 */
export async function syncAppIndex() {
  const stored = await readAppIndex();
  let response = await ask({ type: "getYoutubeNotedIndex", ...(stored ? { knownRevision: stored.revision } : {}) });
  // The same revision number in another library is not the same list.
  if (response?.notModified && response.profileId !== stored?.profileId) response = await ask({ type: "getYoutubeNotedIndex" });
  return await store(stored, response);
}

/** Registers a video in the app. Null when the app did not take it, so the caller can save to a folder instead. */
export async function registerAppVideo(id: string) {
  const response = await ask({ type: "registerYoutubeVideo", url: `https://www.youtube.com/watch?v=${id}` });
  if (response?.type !== "youtubeVideoRegistered") return null;
  await store(await readAppIndex(), response.index);
  return { saved: !response.duplicate };
}
