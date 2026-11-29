import type { YoutubeRuntimeLanguage } from "./model";
import { isYoutubeChannelPage } from "./selection-cards";

const BUTTON_ID = "iruda-youtube-channel-register";
const STYLE_ID = "iruda-youtube-channel-register-style";
const HOST_CLASS = "iruda-youtube-channel-tabs";
const HIDE_ID = "iruda-youtube-hide-registered";

// This is an action beside the native tab list, not a new YouTube navigation tab.
export function mountYoutubeChannelRegistrationEntry(language: YoutubeRuntimeLanguage, onActivate: () => void,
  onHideChange: (enabled: boolean) => Promise<boolean>) {
  const actions = document.createElement("div");
  actions.id = "iruda-youtube-channel-actions";
  const hideLabel = document.createElement("label"), hide = document.createElement("input");
  hide.type = "checkbox"; hide.id = HIDE_ID;
  hideLabel.htmlFor = HIDE_ID;
  hideLabel.append(hide, document.createTextNode(language === "ko" ? "노트에 있는 영상 숨기기" : "Hide noted videos"));
  const feedback = document.createElement("span");
  feedback.setAttribute("role", "alert"); feedback.hidden = true;
  let hideEnabled = false, saving = false, busy = false;
  hide.addEventListener("change", async () => {
    const requested = hide.checked;
    saving = true; hide.disabled = true; feedback.hidden = true;
    const success = await onHideChange(requested);
    saving = false; hide.disabled = busy;
    hide.checked = hideEnabled;
    if (!success) {
      feedback.textContent = language === "ko" ? "저장하지 못했습니다. 다시 시도해 주세요." : "Could not save. Please retry.";
      feedback.hidden = false;
    }
  });
  const button = document.createElement("button");
  button.id = BUTTON_ID;
  button.type = "button";
  button.className = "ytTabShapeTab";
  button.textContent = language === "ko" ? "영상 선택" : "Select videos";
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    onActivate();
  });
  actions.append(hideLabel, button, feedback);

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .${HOST_CLASS} { display:flex !important; align-items:stretch; }
    /* paper-tabs absolutely positions its content; put it in the row to reserve action space. */
    .${HOST_CLASS} > #tabsContent { position:relative !important; flex:1 1 auto; min-width:0; }
    #iruda-youtube-channel-actions { display:flex; flex:0 0 auto; align-items:center; }
    #iruda-youtube-channel-actions label { display:flex; align-items:center; gap:6px; cursor:pointer; color:var(--yt-spec-text-secondary,#606060); font:400 13px/18px Roboto,Arial,sans-serif; white-space:nowrap; }
    html[dark] #iruda-youtube-channel-actions label { color:var(--yt-spec-text-secondary,#aaa); }
    #${HIDE_ID} { flex:none; width:16px; height:16px; margin:0; cursor:pointer; accent-color:var(--yt-spec-call-to-action,#065fd4); }
    #${HIDE_ID}:focus-visible { outline:2px solid var(--yt-spec-text-primary,currentColor); outline-offset:2px; }
    #iruda-youtube-channel-actions [role="alert"] { position:fixed; top:60px; right:16px; z-index:2147483647; max-width:calc(100vw - 64px); padding:12px; border-radius:8px; background:var(--yt-spec-base-background,#fff); color:var(--yt-spec-text-primary,#0f0f0f); font:400 14px/20px Roboto,Arial,sans-serif; }
    #iruda-youtube-channel-actions [hidden] { display:none; }
    #${BUTTON_ID} {
      appearance:none; position:relative; display:flex; align-items:center; justify-content:center;
      flex:0 0 auto; align-self:stretch; box-sizing:border-box; min-height:48px;
      margin:0 24px; padding:0; border:0; border-radius:0; background:transparent;
      color:var(--yt-spec-text-secondary, #606060); font-family:Roboto, Arial, sans-serif;
      font-size:16px; font-weight:500; line-height:22px; white-space:nowrap; cursor:pointer;
    }
    html[dark] #${BUTTON_ID} { color:var(--yt-spec-text-secondary, #aaa); }
    #${BUTTON_ID}:hover, #${BUTTON_ID}[aria-pressed="true"] { color:var(--yt-spec-text-primary, #0f0f0f); }
    html[dark] #${BUTTON_ID}:hover, html[dark] #${BUTTON_ID}[aria-pressed="true"] { color:var(--yt-spec-text-primary, #f1f1f1); }
    #${BUTTON_ID}::after { content:""; position:absolute; inset-inline:0; bottom:0; height:2px; background:currentColor; opacity:0; }
    #${BUTTON_ID}[aria-pressed="true"]::after { opacity:1; }
    #${BUTTON_ID}:focus-visible { outline:2px solid var(--yt-spec-text-primary, currentColor); outline-offset:-2px; }
    @media (max-width:600px) {
      .${HOST_CLASS} { flex-wrap:wrap; height:auto !important; }
      .${HOST_CLASS} > #tabsContent { flex-basis:100%; height:48px; }
      #iruda-youtube-channel-actions { margin-inline-start:auto; }
      #${BUTTON_ID} { margin-inline:12px; }
    }
  `;

  let host: HTMLElement | null = null;
  let timer = 0;

  function detach() {
    actions.remove();
    style.remove();
    host?.classList.remove(HOST_CLASS);
    host = null;
  }

  function sync() {
    timer = 0;
    const next = isYoutubeChannelPage() ? [...document.querySelectorAll<HTMLElement>("tp-yt-paper-tabs #tabsContainer")]
      .find(element => element.querySelector(":scope > #tabsContent")
        && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden") ?? null : null;
    if (next !== host) detach();
    if (!next) return;
    host = next;
    if (!style.isConnected) document.head.appendChild(style);
    if (!host.classList.contains(HOST_CLASS)) host.classList.add(HOST_CLASS);
    if (actions.parentElement !== host) host.appendChild(actions);
  }

  function schedule() {
    if (!timer) timer = window.setTimeout(sync, 80);
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList:true, subtree:true, attributes:true, attributeFilter:["hidden"] });
  window.addEventListener("yt-navigate-finish", schedule, true);
  window.addEventListener("popstate", schedule, true);
  window.addEventListener("pageshow", schedule, true);
  sync();

  return {
    setSelecting(selecting: boolean) { button.setAttribute("aria-pressed", String(selecting)); },
    setHiding(enabled: boolean) { hideEnabled = enabled; hide.checked = enabled; },
    setBusy(value: boolean) { busy = value; hide.disabled = busy || saving; },
    destroy() {
      observer.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("yt-navigate-finish", schedule, true);
      window.removeEventListener("popstate", schedule, true);
      window.removeEventListener("pageshow", schedule, true);
      detach();
    },
  };
}
