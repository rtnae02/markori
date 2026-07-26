import {
  YOUTUBE_WATCHED_IDS_KEY,
  YOUTUBE_WATCHED_OVERLAY_KEY,
  normalizeWatchedIds,
  normalizeWatchedOverlayMode,
  youtubeVideoIdFromUrl,
  type YoutubeRuntimeLanguage,
  type YoutubeWatchedOverlayMode,
} from "./model";
import {
  readYoutubeStorage,
  subscribeYoutubeStorage,
  writeYoutubeStorage,
} from "./chrome";

const WATCHED_STYLE_ID = "iruda-youtube-watched-style";
const PLAYER_BUTTON_ID = "iruda-youtube-watched-player-button";
const SHORTS_BUTTON_ID = "iruda-youtube-watched-shorts-button";
const THUMBNAIL_SELECTOR = [
  'a#thumbnail[href*="/watch"]',
  'a#thumbnail[href^="/shorts/"]',
  'a.yt-lockup-view-model__content-image[href*="/watch"]',
  'a[href^="/shorts/"]:has(img)',
].join(",");

type WatchedCopy = {
  watched: string;
  mark: string;
  unmark: string;
};

const COPY: Record<YoutubeRuntimeLanguage, WatchedCopy> = {
  ko: {
    watched: "시청함",
    mark: "시청 완료로 표시",
    unmark: "시청 완료 표시 해제",
  },
  en: {
    watched: "Watched",
    mark: "Mark as watched",
    unmark: "Remove watched mark",
  },
};

function currentVideoId() {
  const fromUrl = youtubeVideoIdFromUrl(location.href);
  if (fromUrl) {
    return fromUrl;
  }

  const flexyVideoId = document
    .querySelector("ytd-watch-flexy[video-id]")
    ?.getAttribute("video-id");
  return /^[A-Za-z0-9_-]{11}$/.test(flexyVideoId ?? "")
    ? flexyVideoId
    : null;
}

function watchedIconSvg() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="3.5" width="19" height="13" rx="2"/>
      <path d="m8.5 10 2 2 4.5-4.5M12 16.5v4M8 20.5h8"/>
    </svg>
  `;
}

function createWatchedStyle() {
  if (document.getElementById(WATCHED_STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = WATCHED_STYLE_ID;
  style.textContent = `
    #${PLAYER_BUTTON_ID} svg {
      display: block;
      fill: none;
      height: 24px;
      margin: auto;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
    }
    #${PLAYER_BUTTON_ID} {
      opacity: .68;
    }
    #${PLAYER_BUTTON_ID}[aria-pressed="true"],
    #${PLAYER_BUTTON_ID}:hover {
      opacity: 1;
    }
    #${SHORTS_BUTTON_ID} {
      align-items: center;
      background: rgba(0, 0, 0, .55);
      border: 0;
      border-radius: 999px;
      color: #fff;
      cursor: pointer;
      display: flex;
      height: 48px;
      justify-content: center;
      margin: 8px auto;
      width: 48px;
    }
    #${SHORTS_BUTTON_ID} svg {
      fill: none;
      height: 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
    }
    #${SHORTS_BUTTON_ID}[aria-pressed="true"] {
      background: #065fd4;
    }
    .iruda-youtube-watched-thumbnail {
      position: relative !important;
    }
    .iruda-youtube-watched-overlay {
      background: rgba(0, 0, 0, .5);
      border-radius: inherit;
      inset: 0;
      pointer-events: none;
      position: absolute;
      z-index: 4;
    }
    .iruda-youtube-watched-overlay[data-mode="full"] {
      background: #000;
    }
    .iruda-youtube-watched-badge {
      align-items: center;
      background: rgba(15, 15, 15, .9);
      border: 1px solid rgba(255, 255, 255, .25);
      border-radius: 999px;
      color: #fff;
      display: inline-flex;
      font: 700 11px/1 Arial, sans-serif;
      gap: 4px;
      padding: 4px 7px;
      pointer-events: none;
      position: absolute;
      right: 6px;
      top: 6px;
      z-index: 5;
    }
  `;
  document.head.appendChild(style);
}

function getThumbnailHost(anchor: HTMLAnchorElement) {
  const thumbnail = anchor.closest<HTMLElement>("ytd-thumbnail");
  if (thumbnail) {
    return thumbnail;
  }

  return anchor;
}

export async function mountYoutubeWatched(language: YoutubeRuntimeLanguage) {
  const previousCleanup = (
    globalThis as typeof globalThis & {
      __irudaYoutubeWatchedCleanup?: () => void;
    }
  ).__irudaYoutubeWatchedCleanup;
  previousCleanup?.();

  const copy = COPY[language];
  const stored = await readYoutubeStorage([
    YOUTUBE_WATCHED_IDS_KEY,
    YOUTUBE_WATCHED_OVERLAY_KEY,
  ]);
  let watchedIds = new Set(
    normalizeWatchedIds(stored[YOUTUBE_WATCHED_IDS_KEY]),
  );
  let overlayMode: YoutubeWatchedOverlayMode = normalizeWatchedOverlayMode(
    stored[YOUTUBE_WATCHED_OVERLAY_KEY],
  );
  let destroyed = false;
  let scanTimer: number | undefined;
  const taggedHosts = new Set<HTMLElement>();

  createWatchedStyle();

  const saveWatchedIds = async () => {
    await writeYoutubeStorage({
      [YOUTUBE_WATCHED_IDS_KEY]: Array.from(watchedIds),
    });
  };

  const updateActionButton = (button: HTMLButtonElement | null) => {
    if (!button) {
      return;
    }

    const videoId = currentVideoId();
    const pressed = Boolean(videoId && watchedIds.has(videoId));
    button.setAttribute("aria-pressed", String(pressed));
    button.setAttribute("aria-label", pressed ? copy.unmark : copy.mark);
    button.title = pressed ? copy.unmark : copy.mark;
  };

  const updateActionButtons = () => {
    updateActionButton(
      document.getElementById(PLAYER_BUTTON_ID) as HTMLButtonElement | null,
    );
    updateActionButton(
      document.getElementById(SHORTS_BUTTON_ID) as HTMLButtonElement | null,
    );
  };

  const toggleCurrent = async () => {
    const videoId = currentVideoId();
    if (!videoId) {
      return;
    }

    if (watchedIds.has(videoId)) {
      watchedIds.delete(videoId);
    } else {
      watchedIds.add(videoId);
    }

    updateActionButtons();
    scanThumbnails();
    await saveWatchedIds();
  };

  const createActionButton = (id: string, className: string) => {
    const button = document.createElement("button");
    button.id = id;
    button.type = "button";
    button.className = className;
    button.innerHTML = watchedIconSvg();
    button.addEventListener("click", () => {
      void toggleCurrent();
    });
    updateActionButton(button);
    return button;
  };

  const ensurePlayerButton = () => {
    if (document.getElementById(PLAYER_BUTTON_ID)) {
      updateActionButtons();
      return;
    }

    const controls = document.querySelector<HTMLElement>(".ytp-right-controls");
    if (!controls || !currentVideoId()) {
      return;
    }

    controls.prepend(
      createActionButton(
        PLAYER_BUTTON_ID,
        "ytp-button iruda-youtube-watched-player-button",
      ),
    );
  };

  const ensureShortsButton = () => {
    if (!location.pathname.startsWith("/shorts/")) {
      document.getElementById(SHORTS_BUTTON_ID)?.remove();
      return;
    }
    if (document.getElementById(SHORTS_BUTTON_ID)) {
      updateActionButtons();
      return;
    }

    const actions = document.querySelector<HTMLElement>(
      "ytd-reel-video-renderer[is-active] #actions",
    );
    if (!actions) {
      return;
    }

    actions.prepend(
      createActionButton(
        SHORTS_BUTTON_ID,
        "iruda-youtube-watched-shorts-button",
      ),
    );
  };

  const clearThumbnail = (host: HTMLElement) => {
    host
      .querySelectorAll(
        ":scope > .iruda-youtube-watched-overlay, :scope > .iruda-youtube-watched-badge",
      )
      .forEach((node) => node.remove());
    host.classList.remove("iruda-youtube-watched-thumbnail");
    host.removeAttribute("data-iruda-youtube-watched-id");
    taggedHosts.delete(host);
  };

  const tagThumbnail = (
    anchor: HTMLAnchorElement,
    videoId: string,
  ) => {
    const host = getThumbnailHost(anchor);
    const watched = watchedIds.has(videoId);

    if (!watched) {
      clearThumbnail(host);
      return;
    }

    host.classList.add("iruda-youtube-watched-thumbnail");
    host.dataset.irudaYoutubeWatchedId = videoId;
    taggedHosts.add(host);

    let badge = host.querySelector<HTMLElement>(
      ":scope > .iruda-youtube-watched-badge",
    );
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "iruda-youtube-watched-badge";
      badge.innerHTML = `<span aria-hidden="true">✓</span><span>${copy.watched}</span>`;
      host.appendChild(badge);
    }

    let overlay = host.querySelector<HTMLElement>(
      ":scope > .iruda-youtube-watched-overlay",
    );
    if (overlayMode === "none") {
      overlay?.remove();
      return;
    }

    if (!overlay) {
      overlay = document.createElement("span");
      overlay.className = "iruda-youtube-watched-overlay";
      host.prepend(overlay);
    }
    overlay.dataset.mode = overlayMode;
  };

  function scanThumbnails() {
    if (destroyed) {
      return;
    }

    const currentHosts = new Set<HTMLElement>();
    const anchors = document.querySelectorAll<HTMLAnchorElement>(
      THUMBNAIL_SELECTOR,
    );

    for (const anchor of anchors) {
      const videoId = youtubeVideoIdFromUrl(anchor.getAttribute("href") ?? "");
      if (!videoId) {
        continue;
      }
      const host = getThumbnailHost(anchor);
      currentHosts.add(host);
      tagThumbnail(anchor, videoId);
    }

    for (const host of taggedHosts) {
      if (!host.isConnected || !currentHosts.has(host)) {
        clearThumbnail(host);
      }
    }

    ensurePlayerButton();
    ensureShortsButton();
    updateActionButtons();
  }

  const scheduleScan = () => {
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(scanThumbnails, 100);
  };

  const mutationObserver = new MutationObserver(scheduleScan);
  mutationObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const handleYoutubeNavigation = () => {
    window.setTimeout(scanThumbnails, 50);
  };
  document.addEventListener(
    "yt-navigate-finish",
    handleYoutubeNavigation,
    true,
  );
  document.addEventListener(
    "yt-page-data-updated",
    handleYoutubeNavigation,
    true,
  );

  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    if (changes[YOUTUBE_WATCHED_IDS_KEY]) {
      watchedIds = new Set(
        normalizeWatchedIds(changes[YOUTUBE_WATCHED_IDS_KEY].newValue),
      );
    }
    if (changes[YOUTUBE_WATCHED_OVERLAY_KEY]) {
      overlayMode = normalizeWatchedOverlayMode(
        changes[YOUTUBE_WATCHED_OVERLAY_KEY].newValue,
      );
    }
    scanThumbnails();
  });

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    window.clearTimeout(scanTimer);
    mutationObserver.disconnect();
    unsubscribeStorage();
    document.removeEventListener(
      "yt-navigate-finish",
      handleYoutubeNavigation,
      true,
    );
    document.removeEventListener(
      "yt-page-data-updated",
      handleYoutubeNavigation,
      true,
    );
    document.getElementById(PLAYER_BUTTON_ID)?.remove();
    document.getElementById(SHORTS_BUTTON_ID)?.remove();
    for (const host of Array.from(taggedHosts)) {
      clearThumbnail(host);
    }
    document.getElementById(WATCHED_STYLE_ID)?.remove();
    delete (
      globalThis as typeof globalThis & {
        __irudaYoutubeWatchedCleanup?: () => void;
      }
    ).__irudaYoutubeWatchedCleanup;
  };

  (
    globalThis as typeof globalThis & {
      __irudaYoutubeWatchedCleanup?: () => void;
    }
  ).__irudaYoutubeWatchedCleanup = cleanup;

  scanThumbnails();
  return cleanup;
}
