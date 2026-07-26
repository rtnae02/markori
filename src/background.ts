declare const chrome: {
  runtime?: {
    onInstalled?: { addListener?: (listener: () => void) => void };
    onStartup?: { addListener?: (listener: () => void) => void };
  };
  sidePanel?: {
    setPanelBehavior?: (options: {
      openPanelOnActionClick: boolean;
    }) => Promise<void> | void;
  };
};

function configureSidePanel() {
  try {
    void Promise.resolve(
      chrome.sidePanel?.setPanelBehavior?.({
        openPanelOnActionClick: true,
      }),
    ).catch(() => {
      // Chrome versions without this behavior can still expose the side panel
      // through the extension context menu.
    });
  } catch {
    // Keep the service worker inert when the sidePanel API is unavailable.
  }
}

chrome.runtime?.onInstalled?.addListener?.(configureSidePanel);
chrome.runtime?.onStartup?.addListener?.(configureSidePanel);
configureSidePanel();
