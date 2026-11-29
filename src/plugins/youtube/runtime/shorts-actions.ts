const SHORTS_ACTION_ATTRIBUTE = "data-iruda-youtube-shorts-action-for";

const SHARE_LABELS = [
  "공유",
  "Share",
  "Compartir",
  "Partager",
  "Teilen",
  "Поделиться",
  "Condividi",
  "Compartilhar",
  "共有",
  "シェア",
  "แบ่งปัน",
  "Bagikan",
  "Paylaş",
];

export function collectShortsActionButtons(root: ParentNode, limit = 100) {
  const buttons: HTMLButtonElement[] = [];
  const visit = (scope: ParentNode) => {
    for (const element of scope.querySelectorAll<HTMLElement>("*")) {
      if (
        element instanceof HTMLButtonElement
        && /ytSpecButtonShapeNext|yt-spec-button-shape-next|icon[-_]?button/i
          .test(String(element.className ?? ""))
      ) {
        buttons.push(element);
        if (buttons.length >= limit) {
          return;
        }
      }
      if (element.shadowRoot) {
        visit(element.shadowRoot);
      }
    }
  };

  visit(root);
  return buttons.slice(0, limit);
}

export function findShortsActionList() {
  const selectors = [
    "ytd-reel-video-renderer[is-active] reel-action-bar-view-model.ytwReelActionBarViewModelHost",
    "ytd-reel-video-renderer[is-active] reel-action-bar-view-model",
    "ytd-reel-video-renderer[is-active] #actions",
    "reel-action-bar-view-model.ytwReelActionBarViewModelHost",
    "reel-action-bar-view-model",
    "ytd-reel-video-renderer #actions",
  ];
  const candidates = selectors.flatMap((selector) => (
    Array.from(document.querySelectorAll<HTMLElement>(selector))
  ));
  const host = candidates.find((candidate) => {
    const rect = candidate.getBoundingClientRect();
    return candidate.isConnected && rect.width > 0 && rect.height > 0;
  }) ?? candidates[0] ?? null;
  if (!host) {
    return null;
  }

  const buttons = collectShortsActionButtons(host, 40);
  const scores = new Map<HTMLElement, number>();
  for (const button of buttons) {
    let parent = button.parentElement;
    for (let depth = 0; depth < 5 && parent; depth += 1) {
      const display = getComputedStyle(parent).display;
      if (display.includes("flex") || display.includes("grid")) {
        scores.set(parent, (scores.get(parent) ?? 0) + 1);
      }
      parent = parent.parentElement;
    }
  }

  let list: HTMLElement = host;
  let bestScore = 0;
  for (const [candidate, score] of scores) {
    if (
      score > bestScore
      || (score === bestScore && candidate.contains(list))
    ) {
      list = candidate;
      bestScore = score;
    }
  }
  return list;
}

function directChildWrapper(
  list: HTMLElement,
  button: HTMLButtonElement,
) {
  let wrapper: HTMLElement | null = button;
  for (let depth = 0; depth < 7 && wrapper; depth += 1) {
    if (wrapper.parentElement === list) {
      return wrapper;
    }
    wrapper = wrapper.parentElement;
  }
  return null;
}

export function findShortsShareWrapper(list: HTMLElement) {
  const buttons = collectShortsActionButtons(list);
  const shareButton = buttons.find((button) => {
    const label = (button.getAttribute("aria-label") ?? button.title ?? "")
      .trim()
      .toLocaleLowerCase();
    return SHARE_LABELS.some((candidate) => (
      label.includes(candidate.toLocaleLowerCase())
    ));
  }) ?? buttons.at(-1);
  return shareButton ? directChildWrapper(list, shareButton) : null;
}

export function findShortsActionWrapper(buttonId: string) {
  const button = document.getElementById(buttonId);
  const wrapper = button?.closest<HTMLElement>(`[${SHORTS_ACTION_ATTRIBUTE}]`);
  return wrapper ?? null;
}

export function removeShortsAction(buttonId: string) {
  const button = document.getElementById(buttonId);
  const wrapper = button?.closest<HTMLElement>(`[${SHORTS_ACTION_ATTRIBUTE}]`);
  if (wrapper) {
    wrapper.remove();
  } else {
    button?.remove();
  }
}

export function syncShortsActionTheme(
  button: HTMLButtonElement,
  templateWrapper: HTMLElement | null,
) {
  const templateButton = templateWrapper
    ?.querySelector<HTMLButtonElement>("button") ?? null;
  const color = templateButton ? getComputedStyle(templateButton).color : "";
  const wrapper = button.closest<HTMLElement>(
    `[${SHORTS_ACTION_ATTRIBUTE}]`,
  );

  if (color) {
    button.style.color = color;
    wrapper?.style.setProperty("color", color);
  } else {
    button.style.removeProperty("color");
    wrapper?.style.removeProperty("color");
  }
}

function reusableClasses(
  element: Element | null,
  pattern: RegExp,
  fallback: string,
) {
  const classes = String((element as HTMLElement | null)?.className ?? "")
    .split(/\s+/)
    .filter((className) => pattern.test(className));
  return classes.length > 0 ? classes.join(" ") : fallback;
}

export function insertShortsAction(options: {
  list: HTMLElement;
  after: HTMLElement | null;
  button: HTMLButtonElement;
  label: string;
  templateWrapper: HTMLElement | null;
}) {
  const { list, after, button, label, templateWrapper } = options;
  const wrapper = document.createElement("div");
  wrapper.setAttribute(SHORTS_ACTION_ATTRIBUTE, button.id);
  wrapper.className = `${reusableClasses(
    templateWrapper,
    /^(?:ytSpecButtonViewModelHost|ytwReelActionBarViewModelHost.*ActionButton)$/,
    "ytSpecButtonViewModelHost ytwReelActionBarViewModelHostDesktopActionButton",
  )} iruda-youtube-shorts-action`;

  const templateLabel = templateWrapper?.querySelector<HTMLElement>(
    ".ytSpecButtonShapeWithLabelHost",
  ) ?? null;
  const labelHost = document.createElement("label");
  labelHost.className = reusableClasses(
    templateLabel,
    /^ytSpecButtonShapeWithLabelHost$/,
    "ytSpecButtonShapeWithLabelHost",
  );

  const visibleLabel = document.createElement("div");
  visibleLabel.className = "ytSpecButtonShapeWithLabelLabel";
  visibleLabel.setAttribute("aria-hidden", "true");
  const visibleText = document.createElement("span");
  visibleText.className = reusableClasses(
    templateLabel?.querySelector(".ytSpecButtonShapeWithLabelLabel span")
      ?? null,
    /^(?:ytAttributedStringHost|ytAttributedStringWhiteSpacePreWrap|ytAttributedStringTextAlignmentCenter|ytAttributedStringWordWrapping)$/,
    "ytAttributedStringHost ytAttributedStringWhiteSpacePreWrap ytAttributedStringTextAlignmentCenter ytAttributedStringWordWrapping",
  );
  visibleText.role = "text";
  visibleText.textContent = label;
  visibleLabel.appendChild(visibleText);
  labelHost.append(button, visibleLabel);
  wrapper.appendChild(labelHost);

  if (after?.parentElement === list) {
    after.after(wrapper);
  } else {
    list.appendChild(wrapper);
  }
  syncShortsActionTheme(button, templateWrapper);
  return wrapper;
}
