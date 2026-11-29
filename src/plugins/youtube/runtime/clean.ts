import {
  YOUTUBE_CLEAN_HIDE_COMMENTS_KEY,
  YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY,
  YOUTUBE_CLEAN_HIDE_RELATED_KEY,
  YOUTUBE_CLEAN_HIDE_SHORTS_KEY,
  normalizeBoolean,
} from "./model";
import {
  readYoutubeStorage,
  subscribeYoutubeStorage,
} from "./chrome";

const STYLE_ID = "iruda-youtube-clean-style";
const CLEANUP_KEY = "__irudaYoutubeCleanCleanup";
const CLEAN_OPTION_KEYS = [
  YOUTUBE_CLEAN_HIDE_SHORTS_KEY,
  YOUTUBE_CLEAN_HIDE_COMMENTS_KEY,
  YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY,
  YOUTUBE_CLEAN_HIDE_RELATED_KEY,
] as const;

const ROOT_ATTRIBUTES = {
  hideShorts: "data-iruda-youtube-clean-hide-shorts",
  hideComments: "data-iruda-youtube-clean-hide-comments",
  hideHomeFeed: "data-iruda-youtube-clean-hide-home-feed",
  hideRelated: "data-iruda-youtube-clean-hide-related",
} as const;

type YoutubeCleanOptions = {
  hideShorts: boolean;
  hideComments: boolean;
  hideHomeFeed: boolean;
  hideRelated: boolean;
};

function createStyle() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    html[${ROOT_ATTRIBUTES.hideComments}="true"] #comment-teaser,
    html[${ROOT_ATTRIBUTES.hideComments}="true"] #comments,
    html[${ROOT_ATTRIBUTES.hideComments}="true"] #comments-button {
      display: none !important;
    }

    html[${ROOT_ATTRIBUTES.hideHomeFeed}="true"]
      ytd-page-manager ytd-browse[page-subtype="home"],
    html[${ROOT_ATTRIBUTES.hideHomeFeed}="true"]
      ytd-browse[page-subtype="home"] {
      display: none !important;
    }

    html[${ROOT_ATTRIBUTES.hideRelated}="true"] ytd-watch-flexy #related,
    html[${ROOT_ATTRIBUTES.hideRelated}="true"]
      ytd-watch-next-secondary-results-renderer {
      display: none !important;
    }

    html[${ROOT_ATTRIBUTES.hideShorts}="true"] a[href^="/shorts"],
    html[${ROOT_ATTRIBUTES.hideShorts}="true"]
      ytd-guide-entry-renderer a[href^="/shorts"],
    html[${ROOT_ATTRIBUTES.hideShorts}="true"]
      ytd-mini-guide-entry-renderer a[href^="/shorts"],
    html[${ROOT_ATTRIBUTES.hideShorts}="true"]
      .yt-simple-endpoint[title="Shorts"] {
      display: none !important;
    }

    html[${ROOT_ATTRIBUTES.hideShorts}="true"] ytd-reel-shelf-renderer,
    html[${ROOT_ATTRIBUTES.hideShorts}="true"] ytd-rich-shelf-renderer[is-shorts],
    html[${ROOT_ATTRIBUTES.hideShorts}="true"] #shorts-container,
    html[${ROOT_ATTRIBUTES.hideShorts}="true"]
      ytd-rich-section-renderer:has(a[href^="/shorts/"]),
    html[${ROOT_ATTRIBUTES.hideShorts}="true"]
      grid-shelf-view-model:has(a[href^="/shorts/"]) {
      display: none !important;
    }
  `;
  (document.head ?? document.documentElement).appendChild(style);
}

function optionsFromStorage(items: Record<string, unknown>): YoutubeCleanOptions {
  return {
    hideShorts: normalizeBoolean(
      items[YOUTUBE_CLEAN_HIDE_SHORTS_KEY],
      false,
    ),
    hideComments: normalizeBoolean(
      items[YOUTUBE_CLEAN_HIDE_COMMENTS_KEY],
      false,
    ),
    hideHomeFeed: normalizeBoolean(
      items[YOUTUBE_CLEAN_HIDE_HOME_FEED_KEY],
      false,
    ),
    hideRelated: normalizeBoolean(
      items[YOUTUBE_CLEAN_HIDE_RELATED_KEY],
      false,
    ),
  };
}

function applyOptions(options: YoutubeCleanOptions) {
  const root = document.documentElement;
  for (const [key, attribute] of Object.entries(ROOT_ATTRIBUTES)) {
    if (options[key as keyof YoutubeCleanOptions]) {
      root.setAttribute(attribute, "true");
    } else {
      root.removeAttribute(attribute);
    }
  }
}

function clearOptions() {
  for (const attribute of Object.values(ROOT_ATTRIBUTES)) {
    document.documentElement.removeAttribute(attribute);
  }
}

export async function mountYoutubeClean() {
  const runtimeGlobal = globalThis as typeof globalThis & {
    __irudaYoutubeCleanCleanup?: () => void;
  };
  runtimeGlobal.__irudaYoutubeCleanCleanup?.();

  let destroyed = false;
  let readGeneration = 0;
  createStyle();

  const refresh = async () => {
    const generation = ++readGeneration;
    const stored = await readYoutubeStorage([...CLEAN_OPTION_KEYS]);
    if (destroyed || generation !== readGeneration) {
      return;
    }
    applyOptions(optionsFromStorage(stored));
  };

  const unsubscribeStorage = subscribeYoutubeStorage((changes, areaName) => {
    if (
      areaName === "local"
      && CLEAN_OPTION_KEYS.some((key) => changes[key])
    ) {
      void refresh();
    }
  });

  const handleYoutubeNavigation = () => {
    createStyle();
    void refresh();
  };
  document.addEventListener(
    "yt-navigate-finish",
    handleYoutubeNavigation,
    true,
  );

  const cleanup = () => {
    if (destroyed) {
      return;
    }
    destroyed = true;
    readGeneration += 1;
    unsubscribeStorage();
    document.removeEventListener(
      "yt-navigate-finish",
      handleYoutubeNavigation,
      true,
    );
    clearOptions();
    document.getElementById(STYLE_ID)?.remove();
    delete runtimeGlobal[CLEANUP_KEY];
  };

  runtimeGlobal[CLEANUP_KEY] = cleanup;
  await refresh();
  return cleanup;
}