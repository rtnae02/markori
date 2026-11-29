import { readYoutubeStorage, subscribeYoutubeStorage, writeYoutubeStorage } from "./chrome";
import { collectYoutubeSelectionCards, isYoutubeChannelPage } from "./selection-cards";

const SETTING = "yt_iruda_hide_registered", INDEX = "yt_iruda_note_index_v1";
const HIDDEN = "iruda-youtube-registered-hidden";

function notedIds(value: unknown) {
  const videoIds = value && typeof value === "object" ? (value as Record<string, unknown>).videoIds : null;
  return new Set<string>(Array.isArray(videoIds) ? videoIds.filter(id => typeof id === "string" && /^[\w-]{11}$/.test(id)) : []);
}

export async function mountYoutubeRegisteredVisibility(onChange: () => void) {
  let enabled = false, ids = new Set<string>(), timer = 0, destroyed = false;
  let initialChanges: Record<string, unknown> | null = {};
  const hidden = new Set<HTMLElement>();
  const style = document.createElement("style");
  style.id = "iruda-youtube-registered-visibility-style";
  style.textContent = `.${HIDDEN} { display:none !important; }`;
  const isHidden = (id: string) => enabled && isYoutubeChannelPage() && ids.has(id);
  function scan() {
    window.clearTimeout(timer);
    timer = 0;
    if (destroyed) return;
    const next = new Set<HTMLElement>();
    if (enabled && isYoutubeChannelPage()) {
      for (const item of collectYoutubeSelectionCards(true).values()) {
        if (!ids.has(item.id)) continue;
        // Hide the grid slot too, so a noted video does not leave a blank cell.
        next.add(item.card.closest<HTMLElement>("ytd-rich-item-renderer, ytd-backstage-post-thread-renderer") ?? item.card);
      }
    }
    for (const element of hidden) if (!next.has(element)) { element.classList.remove(HIDDEN); hidden.delete(element); }
    for (const element of next) { element.classList.add(HIDDEN); hidden.add(element); }
    onChange();
  }
  const schedule = () => { if (!timer) timer = window.setTimeout(scan, 80); };
  const unsubscribe = subscribeYoutubeStorage((changes, area) => {
    if (area !== "local" || (!changes[SETTING] && !changes[INDEX])) return;
    if (initialChanges) for (const key of [SETTING, INDEX]) if (changes[key]) initialChanges[key] = changes[key].newValue;
    if (changes[SETTING]) enabled = changes[SETTING].newValue === true;
    if (changes[INDEX]) ids = notedIds(changes[INDEX].newValue);
    scan();
  });
  const initial = await readYoutubeStorage([SETTING, INDEX]);
  const latest = { ...initial, ...initialChanges };
  initialChanges = null;
  enabled = latest[SETTING] === true; ids = notedIds(latest[INDEX]);
  document.head.appendChild(style);
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
  window.addEventListener("yt-navigate-finish", schedule, true);
  window.addEventListener("popstate", schedule, true);
  window.addEventListener("pageshow", schedule, true);
  // The caller installs its header before the first scan calls back.
  schedule();
  return {
    get enabled() { return enabled; },
    isHidden,
    async setEnabled(value: boolean) {
      if (!await writeYoutubeStorage({ [SETTING]: value })) return false;
      const latest = await readYoutubeStorage(SETTING);
      if (destroyed) return true;
      enabled = latest[SETTING] === true;
      scan();
      return true;
    },
    destroy() {
      destroyed = true; observer.disconnect(); unsubscribe(); window.clearTimeout(timer);
      window.removeEventListener("yt-navigate-finish", schedule, true);
      window.removeEventListener("popstate", schedule, true);
      window.removeEventListener("pageshow", schedule, true);
      for (const element of hidden) element.classList.remove(HIDDEN);
      hidden.clear(); style.remove();
    },
  };
}
