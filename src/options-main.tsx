import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { OptionsApp } from "@/options-app";
import "@/index.css";
import { DEFAULT_THEME_APPEARANCE } from "@/theme/defaultAppearance";
import {
  getDefaultExtensionOptions,
  loadExtensionOptions,
  toThemeAppearance,
} from "@/theme/preferences";
import { applyThemeAppearance } from "@/theme/runtime";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element #root not found");
}

const mountNode = root;

async function bootstrap() {
  const initialOptions = await loadExtensionOptions().catch(() => getDefaultExtensionOptions());

  applyThemeAppearance(
    initialOptions.themeMode,
    toThemeAppearance(initialOptions, DEFAULT_THEME_APPEARANCE),
  );

  createRoot(mountNode).render(
    <StrictMode>
      <OptionsApp initialOptions={initialOptions} />
    </StrictMode>,
  );
}

void bootstrap();
