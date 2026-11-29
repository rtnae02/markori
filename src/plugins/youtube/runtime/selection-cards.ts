import { isYoutubeTextLink } from "./thumbnail-link";

// A real community post is identified by the link on its publish time, not by links in its body or comments.
export function youtubePostId(card: Element) {
  if (card.closest("ytd-comment-renderer, ytd-comment-thread-renderer, ytd-comment-view-model")) return null;
  const href = card.querySelector<HTMLAnchorElement>("#published-time-text a[href]")?.href;
  try {
    const url = new URL(href ?? "");
    return url.origin === "https://www.youtube.com" ? /^\/post\/(Ug[\w-]{10,126})\/?$/.exec(url.pathname)?.[1] ?? null : null;
  } catch { return null; }
}

const ANCHORS = 'a[href*="/watch?"], a[href*="/shorts/"]';
const CARDS = ["ytd-grid-video-renderer", "ytd-rich-item-renderer", "ytd-video-renderer",
  "ytd-compact-video-renderer", "ytd-rich-grid-media", "ytd-playlist-video-renderer",
  "ytd-playlist-panel-video-renderer", "ytd-radio-renderer", "ytd-compact-radio-renderer",
  "yt-lockup-view-model", "ytm-shorts-lockup-view-model-v2", "ytm-shorts-lockup-view-model",
  "ytd-reel-item-renderer"].join(",");
const COMMENTS = "ytd-comment-renderer, ytd-comment-thread-renderer, ytd-comment-view-model";

export type YoutubeSelectionCard = {
  kind: "video" | "post"; card: HTMLElement; host: HTMLElement; id: string; url: string; title: string;
};

export const isYoutubeChannelPage = () => /^\/(?:@[^/]+|(?:channel|c|user)\/[^/]+)(?:\/|$)/.test(location.pathname);

function resolveVideo(anchor: HTMLAnchorElement): YoutubeSelectionCard | null {
  if (isYoutubeTextLink(anchor) || anchor.closest(`${COMMENTS}, ytd-backstage-post-renderer`)) return null;
  const url = new URL(anchor.href);
  if (url.origin !== "https://www.youtube.com") return null;
  const shorts = /^\/shorts\/([\w-]{11})\/?$/.exec(url.pathname);
  const id = url.pathname === "/watch" ? url.searchParams.get("v") : shorts?.[1];
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const card = anchor.closest<HTMLElement>(CARDS);
  if (!card && !anchor.matches('#thumbnail, .yt-lockup-view-model__content-image')
    && !anchor.querySelector("img, yt-thumbnail-view-model")) return null;
  const root = card ?? anchor;
  const host = root.querySelector<HTMLElement>("ytd-thumbnail, yt-thumbnail-view-model")
    ?? root.querySelector<HTMLAnchorElement>('a#thumbnail, a:has(img)') ?? anchor;
  return { kind: "video", card: root, host, id,
    url: shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
    title: root.querySelector('#video-title, h3, [role="heading"]')?.textContent?.trim()
      || anchor.getAttribute("title") || anchor.querySelector("img")?.alt || id };
}

// Hidden cards remain discoverable for cache updates and recycled DOM nodes.
export function collectYoutubeSelectionCards(includeHidden = false) {
  const found = new Map<HTMLElement, YoutubeSelectionCard>();
  const add = (item: YoutubeSelectionCard | null) => {
    if (!item || found.has(item.card) || (!includeHidden && (!item.host.getClientRects().length
      || getComputedStyle(item.host).visibility === "hidden"))) return;
    found.set(item.card, item);
  };
  for (const anchor of document.querySelectorAll<HTMLAnchorElement>(ANCHORS)) add(resolveVideo(anchor));
  for (const card of document.querySelectorAll<HTMLElement>("ytd-backstage-post-renderer")) {
    const id = youtubePostId(card);
    if (id) add({ kind: "post", card, host: card, id, url: `https://www.youtube.com/post/${id}`,
      title: card.querySelector("#content-text")?.textContent?.trim().slice(0, 100) || id });
  }
  return found;
}
