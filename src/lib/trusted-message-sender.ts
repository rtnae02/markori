/**
 * `chrome.runtime.onMessage` 로 들어온 발신자를 가른다.
 *
 * manifest 에 `externally_connectable` 이 없어 이 창구에는 남의 페이지가 못 붙는다. 그래도
 * **사용자의 노트 폴더를 다시 읽게 하는 창구는 발신자를 확인한다** — content script 주입 대상이
 * 늘거나 프레임이 끼어드는 날에도 문이 좁은 채로 남아야 한다.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function senderUrl(sender: unknown): URL | null {
  if (!isRecord(sender) || typeof sender.url !== "string") return null;
  try {
    return new URL(sender.url);
  } catch {
    return null;
  }
}

/**
 * YouTube 최상위 프레임의 content script 인가.
 *
 * `frameId` 와 `url` 은 페이지가 아니라 **브라우저가** 채우므로 페이지 스크립트가 위조할 수
 * 없다. content script 는 `all_frames: false` 라 최상위 프레임에만 사는데, 그 사실을 여기서
 * 다시 재는 것은 매치가 넓어지는 날 이 문이 함께 넓어지지 않게 하기 위해서다.
 */
export function isYoutubeTopFrameSender(sender: unknown): boolean {
  if (!isRecord(sender) || sender.frameId !== 0) return false;
  const url = senderUrl(sender);
  return url?.protocol === "https:" && url.hostname === "www.youtube.com";
}

/**
 * 확장 제 페이지(사이드패널·옵션)인가.
 *
 * `externally_connectable` 이 없으면 이 창구에 닿는 `chrome-extension:` 발신자는 우리 자신
 * 뿐이다 — 남의 확장이 보내는 것은 `onMessageExternal` 로 가지 여기로 오지 않는다. 그래서
 * 확장 ID 까지 대조하지 않고, 대신 그 전제를 이 자리에 적어 둔다.
 */
export function isExtensionPageSender(sender: unknown): boolean {
  return senderUrl(sender)?.protocol === "chrome-extension:";
}

/**
 * 노트 폴더를 다시 읽게 하는 창구가 받아 주는 발신자다. 보내는 자리는 둘뿐이다 —
 * YouTube 최상위 프레임의 content script 와 확장 제 페이지.
 */
export function isTrustedIrudaMessageSender(sender: unknown): boolean {
  return isYoutubeTopFrameSender(sender) || isExtensionPageSender(sender);
}
