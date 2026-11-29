import { subscribeYoutubeRuntimeMessages } from "./chrome";
import type { YoutubeRuntimeLanguage } from "./model";
import { mountYoutubeChannelRegistrationEntry } from "./channel-registration-entry";
import { collectYoutubeSelectionCards, type YoutubeSelectionCard as Card } from "./selection-cards";
import { mountYoutubeRegisteredVisibility } from "./registered-visibility";

// Adapted from the copy's URL Selector: card selection and a page-local toolbar that copies URLs.
const TOOLBAR_ID = "iruda-yt-url-selector-toast";
const STYLE_ID = "iruda-yt-url-selector-style";
const SELECTED = "iruda-yt-url-selector-selected";
const POSITIONED = "iruda-yt-url-selector-positioned";
const CHOICE = "iruda-url-selector-choice";
const LIMIT = 50;
const ACTION_ICONS = {
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
};
const actionIcon = (name: keyof typeof ACTION_ICONS) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ACTION_ICONS[name]}</svg>`;

type Control = Card & { button: HTMLButtonElement; positioned: boolean };

export async function mountYoutubeUrlSelector(language: YoutubeRuntimeLanguage) {
  const ko = language === "ko";
  const copy = {
    title: ko ? "영상·게시물 선택" : "Select videos and posts",
    hint: ko ? "카드를 클릭해 선택하세요" : "Click cards to select",
    scope: ko ? "최대 50개 · 현재 불러온 항목 기준" : "Up to 50 · Currently loaded items",
    all: ko ? "현재 목록 선택" : "Select loaded items",
    clear: ko ? "선택 해제" : "Clear selection",
    copy: ko ? "URL 복사" : "Copy URLs",
    close: ko ? "선택 모드 닫기" : "Close selection mode",
    limit: ko ? "한 번에 최대 50개까지 선택할 수 있습니다." : "Select up to 50 items at a time.",
    empty: ko ? "현재 목록에서 선택할 영상이나 게시물을 찾지 못했습니다." : "No video or post cards found in this list.",
    copyFailed: ko ? "복사하지 못했습니다. 아래 URL을 직접 복사해 주세요." : "Copy failed. Copy the URLs below manually.",
    fallbackLabel: ko ? "복사할 URL" : "URLs to copy",
  };
  const selected = new Map<string, Card>();
  const controls = new Map<HTMLElement, Control>();
  let destroyed = false, selecting = false, busy = false, generation = 0, scanTimer = 0;
  let toolbar: HTMLDivElement | null = null, style: HTMLStyleElement | null = null;
  let count: HTMLSpanElement, selectionDetail: HTMLSpanElement, status: HTMLParagraphElement, copyButton: HTMLButtonElement;
  let allButton: HTMLButtonElement, clearButton: HTMLButtonElement, fallback: HTMLTextAreaElement;
  let returnFocus: HTMLElement | null = null;
  let channelEntry: ReturnType<typeof mountYoutubeChannelRegistrationEntry> | null = null;

  const setStatus = (message: string) => {
    if (status) { status.textContent = message; status.hidden = !message; }
  };
  function update() {
    channelEntry?.setBusy(busy);
    if (!toolbar) return;
    const label = ko ? `${selected.size}개 선택` : `${selected.size} selected`;
    if (count.textContent !== label) count.textContent = label;
    const shorts = [...selected.values()].filter(item => item.url.includes("/shorts/")).length;
    const posts = [...selected.values()].filter(item => item.kind === "post").length;
    const detail = selected.size ? `${ko ? "영상" : "Videos"} ${selected.size - shorts - posts} · Shorts ${shorts}${posts ? ` · ${ko ? "게시물" : "Posts"} ${posts}` : ""}` : copy.hint;
    if (selectionDetail.textContent !== detail) selectionDetail.textContent = detail;
    toolbar.dataset.hasSelection = String(selected.size > 0);
    copyButton.disabled = busy || selected.size === 0;
    allButton.disabled = busy;
    clearButton.disabled = busy || selected.size === 0;
    toolbar.setAttribute("aria-busy", String(busy));
    for (const item of controls.values()) {
      const checked = selected.has(item.id);
      item.card.classList.toggle(SELECTED, checked);
      item.button.setAttribute("aria-checked", String(checked));
      item.button.disabled = busy;
    }
  }
  function toggle(item: Card) {
    if (busy) return;
    if (selected.has(item.id)) selected.delete(item.id);
    else if (selected.size < LIMIT) selected.set(item.id, item);
    else { setStatus(copy.limit); return; }
    clearResult();
    update();
  }
  function removeControl(item: Control) {
    item.button.remove();
    item.card.classList.remove(SELECTED);
    if (item.positioned) item.host.classList.remove(POSITIONED);
  }
  function scan() {
    if (!selecting || destroyed) return;
    const found = collectYoutubeSelectionCards();
    for (const [card, item] of controls) {
      const next = found.get(card);
      if (!next || next.id !== item.id || next.host !== item.host || !item.button.isConnected) {
        removeControl(item); controls.delete(card);
      }
    }
    for (const [card, item] of found) {
      if (selected.has(item.id)) selected.set(item.id, item);
      if (controls.has(card)) continue;
      const button = document.createElement("button");
      button.type = "button"; button.className = CHOICE;
      button.dataset.kind = item.kind;
      button.setAttribute("role", "checkbox");
      button.setAttribute("aria-label", `${copy.title}: ${item.title}`);
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
      button.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); toggle(item); });
      const positioned = getComputedStyle(item.host).position === "static";
      if (positioned) item.host.classList.add(POSITIONED);
      item.host.appendChild(button);
      controls.set(card, { ...item, button, positioned });
    }
    update();
  }
  const observer = new MutationObserver(() => {
    if (!selecting || scanTimer) return;
    scanTimer = window.setTimeout(() => { scanTimer = 0; scan(); }, 80);
  });
  function findCard(target: EventTarget | null) {
    if (!(target instanceof Element) || target.closest(`#${TOOLBAR_ID}`)) return;
    for (const item of controls.values()) if (item.card.contains(target)) return item;
  }
  function cardClick(event: MouseEvent) {
    const item = findCard(event.target);
    if (!item) return;
    // Window capture runs before YouTube's document delegates, even if they registered first.
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.type === "click") toggle(item);
  }
  function cardPointerDown(event: Event) {
    // Stop other thumbnail actions from starting long-press timers in selection mode.
    if (findCard(event.target)) event.stopImmediatePropagation();
  }
  function keyDown(event: KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close(); return; }
    if (event.key !== " " && event.key !== "Enter") return;
    const item = findCard(event.target);
    if (!item) return;
    event.preventDefault(); event.stopImmediatePropagation(); toggle(item);
  }
  function clearResult() {
    setStatus("");
    fallback.hidden = true;
  }
  async function copyUrls() {
    if (busy || !selected.size) return;
    const urls = [...selected.values()].map(item => item.url).join("\n"), size = selected.size, run = generation;
    clearResult(); busy = true; update();
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(urls);
      else {
        fallback.hidden = false; fallback.value = urls; fallback.focus(); fallback.select();
        if (!document.execCommand("copy")) throw Error("copy-failed");
      }
      if (run !== generation) return;
      fallback.hidden = true;
      setStatus(ko ? `${size}개 URL을 복사했습니다.` : `Copied ${size} URLs.`);
    } catch {
      if (run !== generation) return;
      fallback.hidden = false; fallback.value = urls; fallback.focus(); fallback.select();
      setStatus(copy.copyFailed);
    } finally {
      if (run === generation) { busy = false; update(); }
    }
  }
  function button(label: string, className: string, action: () => void, icon?: keyof typeof ACTION_ICONS) {
    const element = document.createElement("button");
    element.type = "button"; element.className = className;
    if (icon) element.innerHTML = actionIcon(icon);
    element.append(document.createTextNode(label));
    element.addEventListener("click", action); return element;
  }
  function open() {
    if (destroyed) return;
    if (selecting) { toolbar?.querySelector<HTMLButtonElement>("button")?.focus(); return; }
    selecting = true; generation++; returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    channelEntry?.setSelecting(true);
    style = document.createElement("style"); style.id = STYLE_ID;
    style.textContent = `
      /* YouTube mounts hover players outside the card; they must not steal thumbnail clicks. */
      ytd-video-preview, ytd-video-preview-loader, #video-preview, #inline-preview-player { display: none !important; }
      .${POSITIONED} { position: relative !important; }
      .${SELECTED} { outline: 3px solid var(--yt-spec-call-to-action, #3ea6ff) !important; outline-offset: 2px; border-radius: 10px; }
      .${CHOICE} { box-sizing: border-box; position: absolute; left: 8px; bottom: 8px; z-index: 20; width: 28px; height: 28px; padding: 3px; display: grid; place-items: center; border: 2px solid #fff; border-radius: 6px; background: #242424; color: #fff; cursor: pointer; }
      .${CHOICE}[data-kind="post"] { left:auto; right:8px; top:8px; bottom:auto; }
      .${CHOICE} svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.5; opacity: 0; }
      .${CHOICE}[aria-checked="true"] { background: #065fd4; }
      .${CHOICE}[aria-checked="true"] svg { opacity: 1; }
      .${CHOICE}:focus-visible { outline: 3px solid #3ea6ff; outline-offset: 3px; }
      #${TOOLBAR_ID} { --iruda-selector-surface:#fafafa; --iruda-selector-text:#111; --iruda-selector-muted:#60646c; --iruda-selector-border:#d5d7dc; --iruda-selector-secondary:#e5e6e9; --iruda-selector-disabled:#92969f; color-scheme:light; box-sizing:border-box; position:fixed; bottom:16px; left:50%; transform:translateX(-50%); z-index:2147483647; width:min(720px,calc(100vw - 32px)); max-height:calc(100dvh - 32px); overflow-y:auto; padding:10px 12px; border:1px solid var(--iruda-selector-border); border-radius:12px; background:var(--iruda-selector-surface); color:var(--iruda-selector-text); box-shadow:0 4px 18px #0003; font:400 13px/18px Roboto,Arial,sans-serif; }
      #${TOOLBAR_ID} * { box-sizing: border-box; }
      #${TOOLBAR_ID} svg { display:block; flex:none; width:16px; height:16px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
      #${TOOLBAR_ID} .iruda-url-selector-header { display:grid; grid-template-columns:minmax(0,1fr) auto auto; align-items:center; gap:8px; padding-bottom:6px; border-bottom:1px solid var(--iruda-selector-border); }
      #${TOOLBAR_ID} .iruda-url-selector-summary { display:flex; align-items:center; gap:10px; min-width:0; }
      #${TOOLBAR_ID} .iruda-url-selector-mark { display:grid; place-items:center; flex:none; width:22px; height:22px; border:2px solid var(--iruda-selector-text); border-radius:4px; }
      #${TOOLBAR_ID} .iruda-url-selector-mark svg { visibility:hidden; }
      #${TOOLBAR_ID}[data-has-selection="true"] .iruda-url-selector-mark { background:var(--iruda-selector-text); color:#fff; }
      #${TOOLBAR_ID}[data-has-selection="true"] .iruda-url-selector-mark svg { visibility:visible; }
      #${TOOLBAR_ID} .iruda-url-selector-count { flex:none; font-size:16px; line-height:24px; font-weight:700; white-space:nowrap; }
      #${TOOLBAR_ID} .iruda-url-selector-detail { min-width:0; padding-left:10px; border-left:1px solid var(--iruda-selector-border); color:var(--iruda-selector-muted); font-size:12px; overflow-wrap:anywhere; }
      #${TOOLBAR_ID} .iruda-url-selector-management,#${TOOLBAR_ID} .iruda-url-selector-actions { display:flex; align-items:center; flex-wrap:wrap; gap:4px; }
      #${TOOLBAR_ID} .iruda-url-selector-footer { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding-top:8px; }
      #${TOOLBAR_ID} .iruda-url-selector-scope { display:flex; flex:1 1 auto; align-items:center; gap:6px; color:var(--iruda-selector-muted); font-size:12px; }
      #${TOOLBAR_ID} .iruda-url-selector-actions { justify-content:flex-end; margin-left:auto; }
      #${TOOLBAR_ID} button { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:32px; padding:6px 8px; border:0; border-radius:6px; background:transparent; color:inherit; font:inherit; font-weight:500; cursor:pointer; }
      #${TOOLBAR_ID} button:focus-visible,#${TOOLBAR_ID} textarea:focus-visible { outline:2px solid var(--iruda-selector-text); outline-offset:2px; }
      #${TOOLBAR_ID} button:hover:not(:disabled) { background:#ededf0; }
      #${TOOLBAR_ID} button:disabled { color:var(--iruda-selector-disabled); cursor:default; }
      #${TOOLBAR_ID} .iruda-url-selector-close { width:32px; border-left:1px solid var(--iruda-selector-border); border-radius:0; }
      #${TOOLBAR_ID} .iruda-url-selector-copy { padding-inline:12px; background:var(--iruda-selector-text); color:#fff; white-space:nowrap; }
      #${TOOLBAR_ID} .iruda-url-selector-copy:hover:not(:disabled) { background:#303030; }
      #${TOOLBAR_ID} .iruda-url-selector-copy:disabled { background:var(--iruda-selector-secondary); color:var(--iruda-selector-disabled); }
      #${TOOLBAR_ID} .iruda-url-selector-status { margin:8px 0 0; padding-top:8px; border-top:1px solid var(--iruda-selector-border); color:var(--iruda-selector-muted); overflow-wrap:anywhere; }
      #${TOOLBAR_ID} textarea { display:block; width:100%; min-height:100px; margin-top:8px; padding:10px; border:1px solid var(--iruda-selector-border); border-radius:8px; background:#fff; color:inherit; font:inherit; }
      @media (max-width:640px) {
        #${TOOLBAR_ID} .iruda-url-selector-header { grid-template-columns:minmax(0,1fr) 32px; gap:6px; }
        #${TOOLBAR_ID} .iruda-url-selector-close { grid-column:2; grid-row:1; }
        #${TOOLBAR_ID} .iruda-url-selector-management { grid-column:1 / -1; }
        #${TOOLBAR_ID} .iruda-url-selector-summary { flex-wrap:wrap; gap:4px 8px; }
        #${TOOLBAR_ID} .iruda-url-selector-detail { flex-basis:100%; padding-left:0; border:0; }
        #${TOOLBAR_ID} .iruda-url-selector-actions { flex:1 1 100%; margin-left:0; }
        #${TOOLBAR_ID} .iruda-url-selector-copy { flex:1; }
      }
      @media (max-width:400px) {
        #${TOOLBAR_ID} { bottom:12px; width:calc(100vw - 24px); max-height:calc(100dvh - 24px); }
        #${TOOLBAR_ID} .iruda-url-selector-copy { padding-inline:10px; }
      }
      #${TOOLBAR_ID} [hidden] { display: none !important; }
    `;
    document.head.appendChild(style);
    toolbar = document.createElement("div"); toolbar.id = TOOLBAR_ID;
    toolbar.setAttribute("role", "region"); toolbar.setAttribute("aria-label", copy.title);
    const top = document.createElement("div"), footer = document.createElement("div"), actions = document.createElement("div");
    top.className = "iruda-url-selector-header"; footer.className = "iruda-url-selector-footer"; actions.className = "iruda-url-selector-actions";
    const selectionSummary = document.createElement("div"), management = document.createElement("div");
    selectionSummary.className = "iruda-url-selector-summary"; management.className = "iruda-url-selector-management";
    const mark = document.createElement("span"); mark.className = "iruda-url-selector-mark"; mark.setAttribute("aria-hidden", "true"); mark.innerHTML = actionIcon("check");
    count = document.createElement("span"); count.className = "iruda-url-selector-count"; count.setAttribute("aria-live", "polite");
    selectionDetail = document.createElement("span"); selectionDetail.className = "iruda-url-selector-detail";
    selectionSummary.append(mark, count, selectionDetail);
    const scope = document.createElement("div"); scope.className = "iruda-url-selector-scope"; scope.id = "iruda-url-selector-scope";
    scope.innerHTML = actionIcon("info"); scope.append(document.createTextNode(copy.scope));
    toolbar.setAttribute("aria-describedby", scope.id);
    const closeButton = button("", "iruda-url-selector-close", close, "close"); closeButton.setAttribute("aria-label", copy.close); closeButton.title = copy.close;
    allButton = button(copy.all, "iruda-url-selector-all", () => {
      clearResult(); scan(); let overflow = false;
      for (const item of controls.values()) {
        if (selected.has(item.id)) continue;
        if (selected.size >= LIMIT) { overflow = true; break; }
        selected.set(item.id, item);
      }
      update(); setStatus(overflow ? copy.limit : controls.size ? "" : copy.empty);
    }, "check");
    clearButton = button(copy.clear, "iruda-url-selector-clear", () => { selected.clear(); clearResult(); update(); }, "close");
    copyButton = button(copy.copy, "iruda-url-selector-copy", () => void copyUrls(), "copy");
    status = document.createElement("p"); status.className = "iruda-url-selector-status"; status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    fallback = document.createElement("textarea"); fallback.readOnly = true; fallback.setAttribute("aria-label", copy.fallbackLabel);
    management.append(allButton, clearButton); top.append(selectionSummary, management, closeButton);
    actions.append(copyButton);
    footer.append(scope, actions); toolbar.append(top, footer, status, fallback);
    document.body.appendChild(toolbar); clearResult(); scan();
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["href"] });
    window.addEventListener("click", cardClick, true);
    window.addEventListener("pointerdown", cardPointerDown, true);
    window.addEventListener("mousedown", cardPointerDown, true);
    window.addEventListener("auxclick", cardClick, true);
    window.addEventListener("keydown", keyDown, true);
    closeButton.focus();
  }
  function close() {
    if (!selecting) return;
    generation++; selecting = false; busy = false;
    channelEntry?.setSelecting(false);
    channelEntry?.setBusy(false);
    observer.disconnect(); window.clearTimeout(scanTimer); scanTimer = 0;
    window.removeEventListener("click", cardClick, true);
    window.removeEventListener("pointerdown", cardPointerDown, true);
    window.removeEventListener("mousedown", cardPointerDown, true);
    window.removeEventListener("auxclick", cardClick, true);
    window.removeEventListener("keydown", keyDown, true);
    for (const item of controls.values()) removeControl(item);
    controls.clear(); selected.clear(); toolbar?.remove(); style?.remove(); toolbar = null; style = null;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  }
  const visibility = await mountYoutubeRegisteredVisibility(() => {
    if (!channelEntry) return;
    channelEntry.setHiding(visibility.enabled);
    // A filter change must not leave an invisible item selected.
    if (!busy) for (const id of selected.keys()) if (visibility.isHidden(id)) selected.delete(id);
    scan();
  });
  channelEntry = mountYoutubeChannelRegistrationEntry(language, () => {
    if (selecting) close(); else open();
  }, enabled => visibility.setEnabled(enabled));
  channelEntry.setHiding(visibility.enabled);
  const unsubscribe = subscribeYoutubeRuntimeMessages((message, _sender, respond) => {
    if (!message || typeof message !== "object" || !("type" in message)) return;
    if (message.type === "IRUDA_YT_URL_SELECTOR_SET_MODE") {
      if (!("on" in message) || typeof message.on !== "boolean") return;
      if (message.on) open(); else close();
    } else if (message.type !== "IRUDA_YT_URL_SELECTOR_GET_STATE") return;
    respond({ ok: true, selecting, selectedCount: selected.size });
    return false;
  });
  // Navigating away closes selection mode and drops the page-local selection.
  const navigate = () => close();
  window.addEventListener("yt-navigate-start", navigate, true);
  window.addEventListener("popstate", navigate, true);
  window.addEventListener("pagehide", navigate, true);
  return () => {
    destroyed = true; close(); unsubscribe(); channelEntry?.destroy(); visibility.destroy();
    window.removeEventListener("yt-navigate-start", navigate, true);
    window.removeEventListener("popstate", navigate, true);
    window.removeEventListener("pagehide", navigate, true);
  };
}
