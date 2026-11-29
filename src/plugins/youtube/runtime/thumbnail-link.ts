// Rich-text video references can contain a YouTube favicon. That image does
// not make the link a thumbnail, even when its URL points to a Short.
export function isYoutubeTextLink(anchor: HTMLAnchorElement): boolean {
  return Boolean(
    anchor.closest(".ytAttributedStringLink, yt-attributed-string, yt-formatted-string")
    || anchor.querySelector("img.ytAttributedStringImageElement"),
  );
}
