import { callChromeMethod, getChromeExtensionApi, readExtensionStorageValue, subscribeExtensionStorage, writeExtensionStorageValue } from "./extension.ts";
import { isTrustedIrudaMessageSender } from "./trusted-message-sender.ts";
import { readAppState, registerAppVideo, syncAppIndex } from "./youtube-note-app.ts";

/*
 * Note folders: Markdown folders the user picked (an Obsidian vault, a notes app's vault). Every YouTube
 * URL in a `.md` file marks that video as noted. Existing files are only read. The one write is a new note
 * for a video the user saves from YouTube, named and laid out the way Onyx registers a video, so Obsidian
 * and Onyx pick it up as an ordinary note. The folder handles live in this extension's IndexedDB; the
 * published index in Chrome storage is what YouTube pages read. A connected 유튜브_노트 app
 * (youtube-note-app.ts) adds its videos to that index and takes saved videos while it is running.
 */
export const NOTE_INDEX_KEY = "yt_iruda_note_index_v1";
export const NOTE_FOLDERS_REFRESH = "iruda.noteFolders.refresh";
export const NOTE_SAVE = "iruda.noteFolders.save";

export type NoteFolderAccess = "granted" | "prompt" | "missing" | "error";
export type NoteFolderSummary = { id: number; name: string; videos: number; notes: number; access: NoteFolderAccess };
// `app` is there only while the 유튜브_노트 app is connected; `found` is false until the app has answered once.
export type NoteIndex = { version: 1; videoIds: string[]; folders: NoteFolderSummary[]; app?: { videos: number; found: boolean } };
export type SavedVideo = { id: string; title: string; channel: string };
export type NoteSaveResult = { ok: true; saved: boolean } | { ok: false; error: "no_folder" | "prompt" | "failed" };

// Read and write go together: one prompt when connecting covers saving notes later.
const ACCESS = { mode: "readwrite" } as const;
type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission?: (descriptor: typeof ACCESS) => Promise<PermissionState>;
  requestPermission?: (descriptor: typeof ACCESS) => Promise<PermissionState>;
};
type FolderRecord = { id: number; handle: PermissionHandle; name: string; videoIds: string[]; notes: number; access: NoteFolderAccess };

// watch?v=, youtu.be/, /shorts/, /live/, /embed/ and /v/ on any youtube.com host (www, m, music) or youtube-nocookie.com.
const YOUTUBE_URL = /(?<![\w-])(?:youtu\.be\/|(?:[\w-]+\.)?youtube(?:-nocookie)?\.com\/(?:(?:shorts|live|embed|v)\/|watch\/?\?(?:[^\s#"'<>]*?[&;])?v=))([\w-]{11})(?![\w-])/gi;
// .obsidian, .trash, .git, .onyx and other dot folders hold app data or deleted notes, not notes.
const SKIPPED = /^(?:\.|node_modules$)/;

export function extractYoutubeVideoIds(text: string) {
  return [...new Set(Array.from(text.matchAll(YOUTUBE_URL), match => match[1]))];
}

export async function readNoteFolder(root: FileSystemDirectoryHandle) {
  const ids = new Set<string>();
  let notes = 0;
  const walk = async (folder: FileSystemDirectoryHandle) => {
    for await (const entry of folder.values()) {
      if (SKIPPED.test(entry.name)) continue;
      if (entry.kind === "directory") await walk(entry as FileSystemDirectoryHandle);
      else if (/\.md$/i.test(entry.name)) {
        notes++;
        const text = await (await (entry as FileSystemFileHandle).getFile()).text();
        for (const id of extractYoutubeVideoIds(text)) ids.add(id);
      }
    }
  };
  await walk(root);
  return { videoIds: [...ids].sort(), notes };
}

const DATABASE = "iruda-note-folders", STORE = "folders";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void) {
  const database = await openDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request ? request.result : undefined);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

const readFolders = async () => await withStore<FolderRecord[]>("readonly", store => store.getAll()) ?? [];

// Popup, folder page and service worker share one origin, so one lock orders every read-modify-write.
async function locked<T>(work: () => Promise<T>): Promise<T> {
  return await navigator.locks.request("iruda-note-folders", work);
}

function normalizeNoteIndex(value: unknown): NoteIndex | null {
  if (!value || typeof value !== "object") return null;
  const index = value as Partial<NoteIndex>;
  return index.version === 1 && Array.isArray(index.videoIds) && Array.isArray(index.folders) ? index as NoteIndex : null;
}

export async function readNoteIndex() {
  const stored = await readExtensionStorageValue(NOTE_INDEX_KEY).catch(() => null);
  return stored?.available ? normalizeNoteIndex(stored.value) : null;
}

export function subscribeNoteIndex(listener: (index: NoteIndex | null) => void) {
  return subscribeExtensionStorage((changes, area) => {
    if (area === "local" && changes[NOTE_INDEX_KEY]) listener(normalizeNoteIndex(changes[NOTE_INDEX_KEY].newValue));
  });
}

async function publish(folders: FolderRecord[]) {
  const app = await readAppState();
  const index: NoteIndex = {
    version: 1,
    videoIds: [...new Set([...folders.flatMap(folder => folder.videoIds), ...(app?.videoIds ?? [])])].sort(),
    folders: folders.map(({ id, name, videoIds, notes, access }) => ({ id, name, videos: videoIds.length, notes, access })),
    ...(app ? { app: { videos: app.videoIds.length, found: app.found } } : {}),
  };
  // Every write wakes each open YouTube tab, so an unchanged index is not rewritten. No index reads as an
  // empty one, so opening the folder tab before any folder is connected writes nothing.
  const current = await readNoteIndex() ?? { version: 1, videoIds: [], folders: [] };
  if (JSON.stringify(current) !== JSON.stringify(index)) await writeExtensionStorageValue(NOTE_INDEX_KEY, index);
  return index;
}

function failure(error: unknown): NoteFolderAccess {
  const name = error instanceof DOMException ? error.name : "";
  return name === "NotFoundError" ? "missing" : name === "NotAllowedError" || name === "SecurityError" ? "prompt" : "error";
}

/**
 * Re-read every folder. Extension pages own the access state; the service worker (`background`) only
 * refreshes folders it can still read and leaves the rest as they were, because Chrome may not lend it
 * a page's grant.
 */
export async function refreshNoteFolders({ background = false } = {}) {
  // Outside the lock: the app can take over a second to answer when it is not running.
  await syncAppIndex().catch(() => null);
  return await locked(async () => {
    const folders = await readFolders();
    for (const folder of folders) {
      try {
        const state = await folder.handle.queryPermission?.(ACCESS) ?? "granted";
        if (state !== "granted") {
          if (!background) folder.access = "prompt";
          continue;
        }
        Object.assign(folder, await readNoteFolder(folder.handle), { access: "granted" });
      } catch (error) {
        if (!background) folder.access = failure(error);
      }
    }
    await withStore("readwrite", store => { for (const folder of folders) store.put(folder); });
    return await publish(folders);
  });
}

/** Call straight from a click: Chrome shows its access prompt only while the click's activation lasts. */
export async function allowNoteFolders() {
  for (const { handle } of await readFolders()) {
    if (await handle.queryPermission?.(ACCESS) === "granted") continue;
    await handle.requestPermission?.(ACCESS).catch(() => undefined);
  }
  return await refreshNoteFolders();
}

export async function addNoteFolder(handle: FileSystemDirectoryHandle) {
  await locked(async () => {
    for (const folder of await readFolders()) {
      if (await folder.handle.isSameEntry(handle).catch(() => false)) return;
    }
    await withStore("readwrite", store => store.add({ handle, name: handle.name, videoIds: [], notes: 0, access: "granted" }));
  });
  return await refreshNoteFolders();
}

export function removeNoteFolder(id: number) {
  return locked(async () => {
    await withStore("readwrite", store => store.delete(id));
    return await publish(await readFolders());
  });
}

type DirectoryPicker = (options: typeof ACCESS & { id: string; startIn: "documents" }) => Promise<FileSystemDirectoryHandle>;

/** Opens Chrome's folder picker; rejects with an AbortError when the user cancels. */
export async function pickNoteFolder() {
  const picker = (window as Window & { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker;
  if (!picker) throw new Error("folder_picker_unavailable");
  // Onyx suggests `Documents\Onyx` for its vault, so starting in Documents puts it in view.
  return await addNoteFolder(await picker({ ...ACCESS, id: "iruda-note-folder", startIn: "documents" }));
}

// Onyx's `safeName`, `videoNote` and `uniquePath` (src/notes.js, src/vault.js), kept byte for byte so a note
// saved here is the note Onyx would have written.
const escapeHeading = (s: string) => s.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]<>#]/g, "\\$&");

/** A file name Windows accepts, cut to 80 characters. */
export function safeName(value: string) {
  const name = value.normalize("NFC").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").replace(/[. ]+$/g, "").slice(0, 80).replace(/[. ]+$/g, "") || "제목 없음";
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? "_" + name : name;
}

export function videoNote({ id, channel, title }: SavedVideo, created = new Date().toISOString()) {
  const props = { id: "youtube-" + id, url: `https://www.youtube.com/watch?v=${id}`, channel, tags: [], created };
  return `---\n${Object.entries(props).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n\n# ${escapeHeading(title)}\n\n## 요약\n\n\n\n## 내 메모\n\n\n`;
}

// `<base>.md`, then `<base> 1.md`, `<base> 2.md`… for the first name not taken.
async function newNoteFile(folder: FileSystemDirectoryHandle, base: string) {
  for (let i = 0; ; i++) {
    const name = `${base}${i ? ` ${i}` : ""}.md`;
    try {
      await folder.getFileHandle(name);
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") return await folder.getFileHandle(name, { create: true });
      throw error;
    }
  }
}

/**
 * Saves a video as `노트/미분류/<channel>/<title> [<id>].md` in the first connected folder it can write to.
 * A video already in a note is left alone, and no existing file is ever changed.
 * ponytail: always the 미분류 channel folder; Onyx files a new note next to that channel's existing notes.
 */
export function saveVideoNote(video: SavedVideo, created?: string): Promise<NoteSaveResult> {
  return locked(async () => {
    const folders = await readFolders();
    if (folders.some(folder => folder.videoIds.includes(video.id)) || (await readAppState())?.videoIds.includes(video.id)) return { ok: true, saved: false };
    // A running app registers the video itself; otherwise the note goes to a folder.
    const registered = await registerAppVideo(video.id);
    if (registered) {
      await publish(folders);
      return { ok: true, saved: registered.saved };
    }
    for (const folder of folders) {
      if (await folder.handle.queryPermission?.(ACCESS) !== "granted") continue;
      let target: FileSystemDirectoryHandle = folder.handle;
      for (const name of ["노트", "미분류", ...(video.channel ? [safeName(video.channel)] : [])]) {
        target = await target.getDirectoryHandle(name, { create: true });
      }
      const writable = await (await newNoteFile(target, `${safeName(video.title)} [${video.id}]`)).createWritable();
      await writable.write(videoNote(video, created));
      await writable.close();
      Object.assign(folder, { videoIds: [...folder.videoIds, video.id].sort(), notes: folder.notes + 1 });
      await withStore("readwrite", store => { store.put(folder); });
      await publish(folders);
      return { ok: true, saved: true };
    }
    return { ok: false, error: folders.length ? "prompt" : "no_folder" };
  });
}

/** Service worker: the tab where folders are connected and access is allowed again. */
export function openNoteFoldersTab(api = getChromeExtensionApi()) {
  const url = api?.runtime?.getURL?.("note-folders.html") ?? "note-folders.html";
  callChromeMethod(api?.tabs, api?.tabs?.create, { url }, () => void api?.runtime?.lastError);
}

function savedVideo(value: unknown): SavedVideo | null {
  if (!value || typeof value !== "object") return null;
  const { id, title, channel } = value as Record<string, unknown>;
  const text = (field: unknown) => typeof field === "string" ? field.trim().slice(0, 300) : "";
  return typeof id === "string" && /^[\w-]{11}$/.test(id) ? { id, title: text(title) || id, channel: text(channel) } : null;
}

/** Service worker: a YouTube tab saves its video as a note. Without a folder to write to, the folder tab opens. */
export function createNoteSaveMessageHandler(save = saveVideoNote, openFolders = openNoteFoldersTab) {
  return (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => {
    if (!message || typeof message !== "object" || (message as { type?: unknown }).type !== NOTE_SAVE) return false;
    if (!isTrustedIrudaMessageSender(sender)) return false;
    const video = savedVideo((message as { video?: unknown }).video);
    if (!video) {
      sendResponse({ ok: false, error: "failed" });
      return false;
    }
    void save(video)
      .catch((error): NoteSaveResult => ({ ok: false, error: failure(error) === "prompt" ? "prompt" : "failed" }))
      .then(result => {
        if (!result.ok && result.error !== "failed") openFolders();
        sendResponse(result);
      });
    return true;
  };
}

/** Service worker: YouTube tabs ask for a refresh; folders are re-read at most every 15 seconds. */
export function createNoteFoldersMessageHandler(refresh = () => refreshNoteFolders({ background: true }), now = Date.now) {
  let last = -Infinity, running = false;
  return (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => {
    if (!message || typeof message !== "object" || (message as { type?: unknown }).type !== NOTE_FOLDERS_REFRESH) return false;
    if (!isTrustedIrudaMessageSender(sender)) return false;
    if (!running && now() - last >= 15_000) {
      last = now();
      running = true;
      void refresh().catch(error => console.warn("[iruda] Note folder refresh failed.", error)).finally(() => { running = false; });
    }
    sendResponse({ ok: true });
    return false;
  };
}
