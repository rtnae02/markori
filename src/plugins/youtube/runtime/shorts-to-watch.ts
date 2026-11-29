import {
  youtubeVideoIdFromUrl,
  type YoutubeRuntimeLanguage,
} from "./model";
import {
  collectShortsActionButtons,
  findShortsActionList,
  findShortsActionWrapper,
  findShortsShareWrapper,
  insertShortsAction,
  removeShortsAction,
  syncShortsActionTheme,
} from "./shorts-actions";

const BUTTON_ID = "iruda-youtube-shorts-to-watch-button";
const STYLE_ID = "iruda-youtube-shorts-to-watch-style";
const CLEANUP_KEY = "__irudaYoutubeShortsToWatchCleanup";

const COPY: Record<YoutubeRuntimeLanguage, string> = {
  ko: "일반 영상으로 열기",
  en: "Open as a regular video",
};

const SHORT_LABEL: Record<YoutubeRuntimeLanguage, string> = {
  ko: "일반 영상",
  en: "Watch",
};

function createStyle() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    #${BUTTON_ID} {
      align-items: center;
      color: var(--yt-spec-text-primary, currentColor);
      cursor: pointer;
      display: inline-flex;
      justify-content: center;
    }
    [data-iruda-youtube-shorts-action-for="${BUTTON_ID}"] {
      align-items: center;
      display: flex;
      justify-content: center;
      width: 100%;
    }
    [data-iruda-youtube-shorts-action-for="${BUTTON_ID}"]
      > .ytSpecButtonShapeWithLabelHost {
      align-items: center;
      display: flex;
      flex-direction: column;
    }
    #${BUTTON_ID} svg {
      display: block;
      fill: none;
      height: 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
    }
    #${BUTTON_ID}.iruda-youtube-shorts-fallback {
      background: var(--yt-spec-10-percent-layer, rgba(0, 0, 0, .1));
      border: 0;
      border-radius: 999px;
      height: 48px;
      margin: 0;
      padding: 0;
      width: 48px;
    }
  `;
  (document.head ?? document.documentElement).appendChild(style);
}

function createButton(
  language: YoutubeRuntimeLanguage,
  template: HTMLButtonElement | null,
) {
  const button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.dataset.irudaYoutubeShortsToWatch = "true";
  button.setAttribute("aria-label", COPY[language]);
  button.title = COPY[language];

  const templateClasses = String(template?.className ?? "")
    .split(/\s+/)
    .filter((className) => /^(?:ytSpec|yt-spec-)/.test(className));
  if (templateClasses.length > 0) {
    button.className = `${templateClasses.join(" ")} iruda-youtube-shorts-to-watch-button`;
  } else {
    button.className = "iruda-youtube-shorts-to-watch-button iruda-youtube-shorts-fallback";
  }

  const usesModernClasses = templateClasses.some((className) => (
    className.startsWith("ytSpecButtonShapeNext")
  ));
  const icon = document.createElement("div");
  icon.className = usesModernClasses
    ? "ytSpecButtonShapeNextIcon ytSpecButtonShapeNextElevatedContent"
    : "yt-spec-button-shape-next__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = `
    <svg viewBox="0 0 24 24">
      <path d="m16 3 4 4-4 4"/>
      <path d="M20 7H4"/>
      <path d="m8 21-4-4 4-4"/>
      <path d="M4 17h16"/>
    </svg>`;
  button.appendChild(icon);

  const feedback = document.createElement("yt-touch-feedback-shape");
  feedback.className = usesModernClasses
    ? "ytSpecTouchFeedbackShapeHost ytSpecTouchFeedbackShapeTouchResponse"
    : "yt-spec-touch-feedback-shape yt-spec-touch-feedback-shape--touch-response";
  button.appendChild(feedback);

  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const videoId = youtubeVideoIdFromUrl(location.href);
    if (videoId) {
      location.assign(`/watch?v=${encodeURIComponent(videoId)}`);
    }
  });

  return button;
}

export async function mountYoutubeShortsToWatch(
  language: YoutubeRuntimeLanguage,
) {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeShortsToWatchCleanup?: () => void;
  };
  runtimeGlobal.__irudaYoutubeShortsToWatchCleanup?.();

  let destroyed = false;
  let ensureTimer = 0;
  let observedList: HTMLElement | null = null;
  let listResizeObserver: ResizeObserver | null = null;

  createStyle();

  const ensureButton = () => {
    if (destroyed) {
      return;
    }

    if (!location.pathname.startsWith("/shorts/")) {
      removeShortsAction(BUTTON_ID);
      return;
    }
    const videoId = youtubeVideoIdFromUrl(location.href);
    if (!videoId) {
      removeShortsAction(BUTTON_ID);
      return;
    }

    const list = findShortsActionList();
    if (!list) {
      return;
    }
    const shareWrapper = findShortsShareWrapper(list);
    const template = shareWrapper?.querySelector<HTMLButtonElement>("button")
      ?? collectShortsActionButtons(list, 1)[0]
      ?? null;
    const existingButton = document.getElementById(BUTTON_ID);
    const existingWrapper = findShortsActionWrapper(BUTTON_ID);
    if (
      existingButton instanceof HTMLButtonElement
      && existingButton.dataset.videoId === videoId
      && existingWrapper?.parentElement === list
    ) {
      syncShortsActionTheme(existingButton, shareWrapper);
      return;
    }
    removeShortsAction(BUTTON_ID);
    const button = createButton(language, template);
    button.dataset.videoId = videoId;
    insertShortsAction({
      list,
      after: shareWrapper,
      button,
      label: SHORT_LABEL[language],
      templateWrapper: shareWrapper,
    });

    if (observedList !== list && typeof ResizeObserver !== "undefined") {
      listResizeObserver?.disconnect();
      observedList = list;
      // Restoring a removed button changes this list's size. Run after the
      // observer delivery, using the same cancellable queue as DOM mutations.
      listResizeObserver = new ResizeObserver(() => scheduleEnsure());
      listResizeObserver.observe(list);
    }
  };

  const scheduleEnsure = (delay = 80) => {
    window.clearTimeout(ensureTimer);
    ensureTimer = window.setTimeout(ensureButton, delay);
  };

  const mutationObserver = new MutationObserver(() => scheduleEnsure());
  mutationObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["dark"],
    childList: true,
    subtree: true,
  });

  const handleYoutubeNavigation = () => scheduleEnsure(120);
  window.addEventListener("yt-navigate", handleYoutubeNavigation, true);
  window.addEventListener("yt-navigate-finish", handleYoutubeNavigation, true);
  document.addEventListener(
    "yt-page-data-updated",
    handleYoutubeNavigation,
    true,
  );

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    window.clearTimeout(ensureTimer);
    mutationObserver.disconnect();
    listResizeObserver?.disconnect();
    window.removeEventListener("yt-navigate", handleYoutubeNavigation, true);
    window.removeEventListener(
      "yt-navigate-finish",
      handleYoutubeNavigation,
      true,
    );
    document.removeEventListener(
      "yt-page-data-updated",
      handleYoutubeNavigation,
      true,
    );
    removeShortsAction(BUTTON_ID);
    document.getElementById(STYLE_ID)?.remove();
    delete runtimeGlobal[CLEANUP_KEY];
  };

  runtimeGlobal[CLEANUP_KEY] = cleanup;
  ensureButton();
  scheduleEnsure(300);
  return cleanup;
}
