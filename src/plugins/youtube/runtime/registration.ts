import { readYoutubeStorage, sendYoutubeRuntimeMessage, subscribeYoutubeStorage } from "./chrome";
import { youtubeVideoIdFromUrl, type YoutubeRuntimeLanguage } from "./model";
import { YOUTUBE_NOTED_BADGE_CSS } from "./noted-badge";
import { isYoutubeTextLink } from "./thumbnail-link";
import type { YoutubeRegistrationOverlayMode } from "../preferences-model";

// Keep wire constants here so the injected script remains a single classic bundle.
const INDEX = "yt_iruda_note_index_v1";
const OVERLAY = "yt_iruda_registration_overlay_mode";
const OVERLAY_HOST = "iruda-youtube-registration-overlay-host";
const REFRESH = "iruda.noteFolders.refresh";
const SAVE = "iruda.noteFolders.save";
const SAVE_BUTTON = "iruda-youtube-note-save";
// The like/share row under the player, in the layouts YouTube has shipped.
const WATCH_ACTIONS = "ytd-watch-metadata #top-level-buttons-computed, #above-the-fold #actions #top-level-buttons-computed, #watch-actions";
const STYLE = "iruda-youtube-register-style";
// Inline playback lives in a floating renderer outside the original thumbnail.
// Match its media link only, never the separate title/channel links.
const PREVIEW_LINKS = [
  'ytd-video-preview a.ytdVideoPreviewMediaContainerLink[href*="/watch"]',
  'ytd-video-preview a#media-container[href*="/watch"]',
  ':is(ytd-video-preview, #video-preview) a[href*="/watch"]:has(ytd-player, #inline-preview-player)',
].join(",");
const THUMBNAILS = [
  'a#thumbnail[href*="/watch"]', 'a#thumbnail[href^="/shorts/"]',
  'a.yt-lockup-view-model__content-image[href*="/watch"]', 'a.ytLockupViewModelContentImage[href*="/watch"]',
  'a[href*="/watch"]:has(yt-thumbnail-view-model)', 'a[href^="/shorts/"]:has(yt-thumbnail-view-model)',
  'a[href^="/shorts/"]:has(img)', 'a.reel-item-endpoint[href^="/shorts/"]',
  PREVIEW_LINKS,
].join(",");
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>';
const BOOKMARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.5-6 4.5z"/></svg>';
type SaveState = "idle" | "saving" | "saved" | "folder" | "failed";

function record(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }
function idsFromIndex(value: unknown) {
  return new Set(record(value) && Array.isArray(value.videoIds)
    ? value.videoIds.filter((id): id is string => typeof id === "string" && /^[\w-]{11}$/.test(id)) : []);
}
// Keep this tiny validator local too: sharing emitted code with the popup would
// split the fixed classic content script into an unsupported ESM import.
function normalizeOverlayMode(value: unknown): YoutubeRegistrationOverlayMode {
  return value === "none" || value === "dim" ? value : "black";
}

type Mark = { host: HTMLElement; ribbon: HTMLSpanElement; overlay: HTMLSpanElement | null; overlayHost: HTMLElement | null };

// Title and channel from YouTube's same-origin oEmbed; the tab title when that fails, as for a private video.
async function describeVideo(id: string) {
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
    const data: unknown = response.ok ? await response.json() : null;
    if (record(data) && typeof data.title === "string") {
      return { id, title: data.title, channel: typeof data.author_name === "string" ? data.author_name : "" };
    }
  } catch { /* fall back to the tab title */ }
  return { id, title: document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/, ""), channel: "" };
}

/**
 * Bookmarks the thumbnails of videos whose URL appears in a connected note folder, and puts a
 * `노트에 저장` button on the watch page that has the service worker write the video's note.
 */
export async function mountYoutubeRegistration(language: YoutubeRuntimeLanguage) {
  const label = language === "ko" ? "노트에 있는 영상" : "In your notes";
  const saveCopy: Record<SaveState, string> = language === "ko"
    ? { idle: "노트에 저장", saving: "저장 중…", saved: "노트에 있음", folder: "노트 폴더 확인 필요", failed: "저장하지 못했어요" }
    : { idle: "Save to notes", saving: "Saving…", saved: "In your notes", folder: "Check note folder", failed: "Couldn't save" };
  const stored = await readYoutubeStorage([INDEX, OVERLAY]);
  let ids = idsFromIndex(stored[INDEX]), overlayMode = normalizeOverlayMode(stored[OVERLAY]);
  let destroyed = false, timer: number | undefined;
  let saving: string | null = null, notice: { id: string; state: "folder" | "failed" } | null = null;
  const marks = new Map<HTMLAnchorElement, Mark>();
  const saveButton = document.createElement("button");
  saveButton.type = "button"; saveButton.id = SAVE_BUTTON;
  const saveIcon = document.createElement("span"); saveIcon.setAttribute("aria-hidden", "true");
  const saveText = document.createElement("span"); saveText.setAttribute("aria-live", "polite");
  saveButton.append(saveIcon, saveText);
  saveButton.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); void save(); });
  const style = document.createElement("style"); style.id = STYLE;
  style.textContent = `
    /* Fallback only: YouTube's absolute thumbnail link must stay over its ratio spacer. */
    :where(.iruda-youtube-register-host) { position: relative; }
    :where(.${OVERLAY_HOST}) { position:relative; }
    .iruda-youtube-registration-overlay { position:absolute; inset:0; z-index:4; border-radius:inherit; background:#000; opacity:.5; pointer-events:none; }
    .iruda-youtube-registration-overlay[data-mode="black"] { opacity:1; }
    ${YOUTUBE_NOTED_BADGE_CSS}
    #${SAVE_BUTTON} {
      box-sizing:border-box; display:inline-flex; align-items:center; gap:6px; flex:none; height:36px;
      margin-inline-start:8px; padding:0 16px 0 12px; border:0; border-radius:18px;
      background:rgba(0,0,0,.05); color:#0f0f0f; font:500 14px/20px Roboto, Arial, sans-serif; white-space:nowrap; cursor:pointer;
    }
    html[dark] #${SAVE_BUTTON} { background:rgba(255,255,255,.1); color:#f1f1f1; }
    #${SAVE_BUTTON}[aria-disabled="false"]:hover { background:rgba(0,0,0,.1); }
    html[dark] #${SAVE_BUTTON}[aria-disabled="false"]:hover { background:rgba(255,255,255,.2); }
    #${SAVE_BUTTON}[data-state="saving"] { cursor:progress; }
    #${SAVE_BUTTON}[data-state="saved"] { cursor:default; }
    #${SAVE_BUTTON}:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
    #${SAVE_BUTTON} > span:first-child, #${SAVE_BUTTON} svg { display:block; width:20px; height:20px; }
    #${SAVE_BUTTON} svg { fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
  `;
  document.head.appendChild(style);

  async function save() {
    const id = saveButton.dataset.videoId;
    if (!id || saving || ids.has(id)) return;
    saving = id; notice = null; scan();
    const result = await sendYoutubeRuntimeMessage({ type: SAVE, video: await describeVideo(id) });
    saving = null;
    if (destroyed) return;
    // The new index also arrives through storage; marking now keeps the button from flashing back.
    if (record(result) && result.ok === true) ids.add(id);
    else {
      // The service worker opened the note folder tab for these two.
      const current = notice = { id, state: record(result) && (result.error === "no_folder" || result.error === "prompt") ? "folder" : "failed" };
      window.setTimeout(() => { if (notice === current) { notice = null; scan(); } }, 4000);
    }
    scan();
  }

  function clear(anchor: HTMLAnchorElement) {
    const mark = marks.get(anchor);
    if (!mark) return;
    mark.ribbon.remove(); mark.overlay?.remove();
    mark.overlayHost?.classList.remove(OVERLAY_HOST);
    mark.host.classList.remove("iruda-youtube-register-host", "iruda-youtube-register-preview");
    marks.delete(anchor);
  }
  function scan() {
    if (destroyed) return;
    for (const anchor of marks.keys()) if (!anchor.isConnected || !anchor.matches(THUMBNAILS)) clear(anchor);
    for (const anchor of document.querySelectorAll<HTMLAnchorElement>(THUMBNAILS)) {
      const id = isYoutubeTextLink(anchor) ? null : youtubeVideoIdFromUrl(anchor.href);
      if (!id || !ids.has(id)) { clear(anchor); continue; }
      // Keep the native media link static: its absolutely positioned player uses
      // the preview renderer as its containing block.
      const host = anchor.closest<HTMLElement>("ytd-video-preview, #video-preview") ?? anchor;
      let mark = marks.get(anchor);
      if (mark && mark.host !== host) { clear(anchor); mark = undefined; }
      if (!mark) {
        const ribbon = document.createElement("span");
        ribbon.className = "iruda-youtube-register-ribbon";
        ribbon.setAttribute("role", "img"); ribbon.setAttribute("aria-label", label);
        ribbon.innerHTML = CHECK;
        mark = { host, ribbon, overlay: null, overlayHost: null }; marks.set(anchor, mark);
      }
      host.classList.add("iruda-youtube-register-host");
      host.classList.toggle("iruda-youtube-register-preview", host !== anchor);
      // YouTube can replace children without replacing the tracked link.
      if (mark.ribbon.parentElement !== host) host.appendChild(mark.ribbon);
      if (overlayMode !== "none") {
        // Modern links include spacing below the rounded thumbnail. Mask its
        // media wrapper so neither that spacing nor the title gets darkened.
        const overlayHost = host === anchor
          ? anchor.querySelector<HTMLElement>("yt-thumbnail-view-model, yt-image, yt-img-shadow") ?? host : host;
        if (mark.overlayHost !== overlayHost) {
          mark.overlayHost?.classList.remove(OVERLAY_HOST);
          mark.overlayHost = overlayHost;
        }
        overlayHost.classList.add(OVERLAY_HOST);
        if (!mark.overlay) {
          mark.overlay = document.createElement("span");
          mark.overlay.className = "iruda-youtube-registration-overlay";
          mark.overlay.setAttribute("aria-hidden", "true");
        }
        mark.overlay.dataset.mode = overlayMode;
        if (mark.overlay.parentElement !== overlayHost) overlayHost.appendChild(mark.overlay);
      } else {
        mark.overlay?.remove(); mark.overlay = null;
        mark.overlayHost?.classList.remove(OVERLAY_HOST); mark.overlayHost = null;
      }
      if (host !== anchor) {
        // The floating renderer has padding around the image; anchor the ribbon
        // to its content edge without changing the native player's containing block.
        const { paddingTop, paddingLeft } = getComputedStyle(host);
        mark.ribbon.style.top = paddingTop;
        mark.ribbon.style.marginLeft = paddingLeft;
        if (mark.overlay) {
          mark.overlay.style.top = paddingTop;
          mark.overlay.style.left = paddingLeft;
          mark.overlay.style.width = `${anchor.offsetWidth}px`;
          mark.overlay.style.height = `${anchor.offsetHeight}px`;
        }
      }
    }
    const watchId = location.pathname === "/watch" ? youtubeVideoIdFromUrl(location.href) : null;
    const actions = watchId ? document.querySelector<HTMLElement>(WATCH_ACTIONS) : null;
    if (watchId && actions) {
      if (saveButton.parentElement !== actions) actions.appendChild(saveButton);
      const state: SaveState = ids.has(watchId) ? "saved" : saving === watchId ? "saving" : notice?.id === watchId ? notice.state : "idle";
      // Touch the button only when it changes, or this observer would keep waking itself.
      if (saveButton.dataset.videoId !== watchId || saveButton.dataset.state !== state) {
        saveButton.dataset.videoId = watchId; saveButton.dataset.state = state;
        saveButton.setAttribute("aria-disabled", String(state === "saving" || state === "saved"));
        saveIcon.innerHTML = state === "saved" ? CHECK : BOOKMARK;
        saveText.textContent = saveCopy[state];
      }
    } else saveButton.remove();
  }
  function schedule() { if (timer !== undefined || destroyed) return; timer = window.setTimeout(() => { timer = undefined; scan(); }, 100); }
  // The service worker re-reads the note folders (at most every 15 s); a changed index arrives through storage.
  // Coming back from the notes app focuses this tab, which is when new notes appear.
  function refresh() { if (!destroyed && document.visibilityState === "visible") void sendYoutubeRuntimeMessage({ type: REFRESH }); }
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
  const unsubscribe = subscribeYoutubeStorage((changes, area) => {
    if (area !== "local" || (!changes[INDEX] && !changes[OVERLAY])) return;
    if (changes[INDEX]) ids = idsFromIndex(changes[INDEX].newValue);
    if (changes[OVERLAY]) overlayMode = normalizeOverlayMode(changes[OVERLAY].newValue);
    scan();
  });
  const onVisibility = () => { schedule(); refresh(); };
  document.addEventListener("yt-navigate-finish", schedule, true);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", refresh);
  window.addEventListener("resize", schedule);
  const interval = window.setInterval(refresh, 60_000);
  scan(); refresh();
  return () => {
    destroyed = true; observer.disconnect(); unsubscribe(); window.clearTimeout(timer); window.clearInterval(interval);
    document.removeEventListener("yt-navigate-finish", schedule, true); document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", refresh); window.removeEventListener("resize", schedule);
    for (const anchor of marks.keys()) clear(anchor);
    saveButton.remove(); style.remove();
  };
}
