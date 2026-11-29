import { StrictMode, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import {
  getDefaultExtensionOptions,
  loadExtensionOptions,
  type ExtensionOptions,
} from "@/theme/preferences";
import { applyThemeMode } from "@/theme/runtime";

export async function bootstrapExtensionApp(
  renderApp: (initialOptions: ExtensionOptions) => ReactElement,
) {
  const mountNode = document.getElementById("root");
  if (!mountNode) {
    throw new Error("Root element #root not found");
  }

  const initialOptions = await loadExtensionOptions()
    .catch(() => getDefaultExtensionOptions());
  applyThemeMode(initialOptions.themeMode);

  createRoot(mountNode).render(
    <StrictMode>
      {renderApp(initialOptions)}
    </StrictMode>,
  );
}
