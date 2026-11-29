import {
  youtubeVideoIdFromUrl,
  type YoutubeRuntimeLanguage,
} from "./model";
import {
  applyYoutubePlayerTooltip,
  findYoutubePlayerControlGroup,
  insertYoutubePlayerButton,
} from "./player-controls";
import {
  collectShortsActionButtons,
  findShortsActionList,
  findShortsActionWrapper,
  findShortsShareWrapper,
  insertShortsAction,
  removeShortsAction,
  syncShortsActionTheme,
} from "./shorts-actions";

const BUTTON_ID = "iruda-youtube-screenshot-button";
const STYLE_ID = "iruda-youtube-screenshot-style";
const TOAST_ID = "iruda-youtube-screenshot-toast";
const CLEANUP_KEY = "__irudaYoutubeScreenshotCleanup";
const SHORTS_TO_WATCH_BUTTON_ID = "iruda-youtube-shorts-to-watch-button";

type ScreenshotCopy = {
  action: string;
  shortLabel: string;
  noVideo: string;
  notReady: string;
  saved: string;
  failed: string;
};

const COPY: Record<YoutubeRuntimeLanguage, ScreenshotCopy> = {
  ko: {
    action: "현재 프레임을 PNG로 저장",
    shortLabel: "스크린샷",
    noVideo: "재생 중인 영상을 찾지 못했습니다.",
    notReady: "영상 프레임이 아직 준비되지 않았습니다.",
    saved: "현재 프레임을 PNG로 저장했습니다.",
    failed: "영상 프레임을 저장하지 못했습니다.",
  },
  en: {
    action: "Save the current frame as PNG",
    shortLabel: "Capture",
    noVideo: "No active video was found.",
    notReady: "The video frame is not ready yet.",
    saved: "The current frame was saved as a PNG.",
    failed: "The video frame could not be saved.",
  },
};

function createStyle() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    #${BUTTON_ID}.ytp-button svg {
      display: block;
      fill: none;
      height: 20px;
      margin: auto;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 20px;
    }
    #${BUTTON_ID}.iruda-youtube-screenshot-shorts-button {
      align-items: center;
      cursor: pointer;
      display: inline-flex;
      justify-content: center;
    }
    #${BUTTON_ID}.iruda-youtube-screenshot-shorts-button svg {
      display: block;
      fill: none;
      height: 24px;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2;
      width: 24px;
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
    #${BUTTON_ID}.iruda-youtube-screenshot-shorts-fallback {
      background: rgba(0, 0, 0, .55);
      border: 0;
      border-radius: 999px;
      color: #fff;
      height: 48px;
      margin: 0;
      padding: 0;
      width: 48px;
    }
    #${TOAST_ID} {
      background: rgba(15, 15, 15, .94);
      border: 1px solid rgba(255, 255, 255, .2);
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
      color: #fff;
      font-family: Roboto, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.4;
      max-width: min(420px, 78vw);
      padding: 9px 12px;
      pointer-events: none;
      position: fixed;
      right: 16px;
      top: 16px;
      z-index: 2147483647;
    }
  `;
  (document.head ?? document.documentElement).appendChild(style);
}

function cameraIconSvg() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h3l2-2h6l2 2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/>
      <circle cx="12" cy="13" r="3.5"/>
    </svg>
  `;
}

function createShortsButton(
  copy: ScreenshotCopy,
  template: HTMLButtonElement | null,
  capture: () => void,
) {
  const button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.dataset.irudaYoutubeScreenshot = "true";
  button.setAttribute("aria-label", copy.action);
  button.title = copy.action;

  const templateClasses = String(template?.className ?? "")
    .split(/\s+/)
    .filter((className) => /^(?:ytSpec|yt-spec-)/.test(className));
  button.className = templateClasses.length > 0
    ? `${templateClasses.join(" ")} iruda-youtube-screenshot-shorts-button`
    : "iruda-youtube-screenshot-shorts-button iruda-youtube-screenshot-shorts-fallback";

  const modern = templateClasses.some((className) => (
    className.startsWith("ytSpecButtonShapeNext")
  ));
  const icon = document.createElement("div");
  icon.className = modern
    ? "ytSpecButtonShapeNextIcon ytSpecButtonShapeNextElevatedContent"
    : "yt-spec-button-shape-next__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = cameraIconSvg();

  const feedback = document.createElement("yt-touch-feedback-shape");
  feedback.className = modern
    ? "ytSpecTouchFeedbackShapeHost ytSpecTouchFeedbackShapeTouchResponse"
    : "yt-spec-touch-feedback-shape yt-spec-touch-feedback-shape--touch-response";
  button.append(icon, feedback);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    capture();
  });
  return button;
}

function sanitizeFilename(value: string) {
  return value.replace(/[\\/:*?"<>|]+/g, "_").trim() || "youtube_frame";
}

function currentVideoTitle() {
  const metadataTitle = document
    .querySelector("h1.ytd-watch-metadata yt-formatted-string")
    ?.textContent
    ?.trim();
  if (metadataTitle) {
    return metadataTitle;
  }
  return document.title.replace(/\s*-\s*YouTube\s*$/i, "").trim()
    || "youtube_frame";
}

function secondsToTag(seconds: number) {
  const total = Math.max(0, Math.floor(seconds || 0));
  return [
    Math.floor(total / 3600),
    Math.floor((total % 3600) / 60),
    total % 60,
  ].map((part) => String(part).padStart(2, "0")).join("-");
}

function timestampTag(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
    "_",
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
    String(date.getSeconds()).padStart(2, "0"),
  ].join("");
}

function canvasToPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("empty-png"));
      }
    }, "image/png");
  });
}

function hasCurrentVideoFrame(video: HTMLVideoElement) {
  return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
    && video.videoWidth > 0
    && video.videoHeight > 0;
}

function visibleViewportArea(video: HTMLVideoElement) {
  const style = getComputedStyle(video);
  if (
    style.display === "none"
    || style.visibility === "hidden"
    || Number.parseFloat(style.opacity || "1") <= 0
  ) {
    return 0;
  }

  const rect = video.getBoundingClientRect();
  const viewportWidth = Math.max(
    document.documentElement.clientWidth,
    window.innerWidth || 0,
  );
  const viewportHeight = Math.max(
    document.documentElement.clientHeight,
    window.innerHeight || 0,
  );
  const width = Math.max(
    0,
    Math.min(rect.right, viewportWidth) - Math.max(rect.left, 0),
  );
  const height = Math.max(
    0,
    Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0),
  );
  return width * height;
}

function screenshotVideoScore(
  video: HTMLVideoElement,
  shortsPage: boolean,
) {
  const visibleArea = visibleViewportArea(video);
  let score = Math.min(visibleArea / 1000, 1000);

  if (visibleArea > 0) {
    score += 5000;
  }
  if (hasCurrentVideoFrame(video)) {
    score += 1000;
  }
  if (!video.paused && !video.ended) {
    score += 500;
  }
  if (video.classList.contains("html5-main-video")) {
    score += 100;
  }

  if (shortsPage) {
    if (video.closest("ytd-reel-video-renderer[is-active]")) {
      score += 20000;
    } else {
      const shorts = video.closest("ytd-shorts");
      if (shorts && shorts.getAttribute("aria-hidden") !== "true") {
        score += 10000;
      }
    }
  } else if (video.closest(".html5-video-player")) {
    score += 10000;
  }

  return score;
}

export function findYoutubeScreenshotVideo() {
  const videos = Array.from(
    document.querySelectorAll<HTMLVideoElement>("video"),
  );
  const shortsPage = location.pathname.startsWith("/shorts/");
  let selected: HTMLVideoElement | null = null;
  let selectedScore = Number.NEGATIVE_INFINITY;

  for (const video of videos) {
    const score = screenshotVideoScore(video, shortsPage);
    if (score > selectedScore) {
      selected = video;
      selectedScore = score;
    }
  }
  return selected;
}

async function waitForYoutubeScreenshotVideo(timeoutMs = 1800) {
  const deadline = Date.now() + timeoutMs;
  let video = findYoutubeScreenshotVideo();
  while ((!video || !hasCurrentVideoFrame(video)) && Date.now() < deadline) {
    await new Promise((resolve) => window.setTimeout(resolve, 80));
    video = findYoutubeScreenshotVideo();
  }
  return video;
}

async function captureVideoFrame(video: HTMLVideoElement) {
  const width = video.videoWidth;
  const height = video.videoHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error("canvas-context-unavailable");
  }
  context.drawImage(video, 0, 0, width, height);
  return await canvasToPng(canvas);
}

function downloadBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.hidden = true;
  (document.body ?? document.documentElement).appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

function showToast(message: string) {
  document.getElementById(TOAST_ID)?.remove();
  const toast = document.createElement("div");
  toast.id = TOAST_ID;
  toast.role = "status";
  toast.setAttribute("aria-live", "polite");
  toast.textContent = message;
  (document.body ?? document.documentElement).appendChild(toast);
  window.setTimeout(() => toast.remove(), 2000);
}

export async function mountYoutubeScreenshot(
  language: YoutubeRuntimeLanguage,
) {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeScreenshotCleanup?: () => void;
  };
  runtimeGlobal.__irudaYoutubeScreenshotCleanup?.();

  const copy = COPY[language];
  let destroyed = false;
  let ensureTimer = 0;

  createStyle();

  const handleCapture = async () => {
    const video = await waitForYoutubeScreenshotVideo();
    if (!video) {
      showToast(copy.noVideo);
      return;
    }
    if (!hasCurrentVideoFrame(video)) {
      showToast(copy.notReady);
      return;
    }

    try {
      const blob = await captureVideoFrame(video);
      const filename = [
        sanitizeFilename(currentVideoTitle()),
        secondsToTag(video.currentTime),
        timestampTag(new Date()),
      ].join("_") + ".png";
      downloadBlob(blob, filename);
      showToast(copy.saved);
    } catch {
      showToast(copy.failed);
    }
  };

  const ensurePlayerButton = () => {
    const controls = document.querySelector<HTMLElement>(".ytp-right-controls");
    const controlGroup = findYoutubePlayerControlGroup(controls);
    if (!controlGroup) {
      removeShortsAction(BUTTON_ID);
      return;
    }

    const existingButton = document.getElementById(BUTTON_ID);
    if (
      existingButton instanceof HTMLButtonElement
      && existingButton.parentElement === controlGroup
    ) {
      applyYoutubePlayerTooltip(existingButton, copy.action);
      return;
    }
    removeShortsAction(BUTTON_ID);

    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.className = "ytp-button";
    button.dataset.irudaYoutubeScreenshot = "true";
    applyYoutubePlayerTooltip(button, copy.action);
    button.innerHTML = cameraIconSvg();
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void handleCapture();
    });
    insertYoutubePlayerButton(button);
  };

  const ensureShortsButton = () => {
    const videoId = youtubeVideoIdFromUrl(location.href);
    const list = findShortsActionList();
    if (!videoId || !list) {
      removeShortsAction(BUTTON_ID);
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
    const button = createShortsButton(
      copy,
      template,
      () => void handleCapture(),
    );
    button.dataset.videoId = videoId;
    const toWatchWrapper = findShortsActionWrapper(
      SHORTS_TO_WATCH_BUTTON_ID,
    );
    insertShortsAction({
      list,
      after: toWatchWrapper?.parentElement === list
        ? toWatchWrapper
        : shareWrapper,
      button,
      label: copy.shortLabel,
      templateWrapper: shareWrapper,
    });
  };

  const ensureButton = () => {
    if (destroyed) {
      return;
    }
    if (location.pathname.startsWith("/shorts/")) {
      ensureShortsButton();
      return;
    }
    if (location.pathname.startsWith("/watch")) {
      ensurePlayerButton();
      return;
    }
    removeShortsAction(BUTTON_ID);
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

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    window.clearTimeout(ensureTimer);
    mutationObserver.disconnect();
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
    removeShortsAction(BUTTON_ID);
    document.getElementById(TOAST_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
    delete runtimeGlobal[CLEANUP_KEY];
  };

  runtimeGlobal[CLEANUP_KEY] = cleanup;
  ensureButton();
  scheduleEnsure(300);
  return cleanup;
}
