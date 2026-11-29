export function findYoutubePlayerControlGroup(
  controls: HTMLElement | null = document.querySelector<HTMLElement>(
    ".ytp-right-controls",
  ),
) {
  if (!controls) {
    return null;
  }

  const leftGroup = controls.querySelector<HTMLElement>(
    ":scope > .ytp-right-controls-left",
  );
  if (leftGroup) {
    return leftGroup;
  }

  const subtitlesButton = controls.querySelector<HTMLElement>(
    ".ytp-subtitles-button",
  );
  return subtitlesButton?.parentElement ?? controls;
}

export function insertYoutubePlayerButton(button: HTMLButtonElement) {
  const group = findYoutubePlayerControlGroup();
  if (!group) {
    return null;
  }

  const subtitlesButton = group.querySelector<HTMLElement>(
    ":scope > .ytp-subtitles-button",
  );
  group.insertBefore(button, subtitlesButton ?? group.firstChild);
  return group;
}

export function applyYoutubePlayerTooltip(
  button: HTMLButtonElement,
  label: string,
) {
  button.setAttribute("aria-label", label);
  button.dataset.tooltipTargetId = button.id;
  button.dataset.tooltipTitle = label;
  button.removeAttribute("title");
}
