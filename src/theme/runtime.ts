import { buildDesignThemeCssVariables } from "./design-tokens.ts";
import type { ThemeAppearance, ThemeMode } from "@/theme/types";

let activeRequestedMode: ThemeMode = "system";
let activeAppearance: ThemeAppearance | null = null;
let systemThemeCleanup: (() => void) | null = null;

function resolveSystemMode() {
  if (
    typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark" as const;
  }

  return "light" as const;
}

function resolveRequestedMode(mode: ThemeMode) {
  return mode === "system" ? resolveSystemMode() : mode;
}

function clearSystemThemeListener() {
  systemThemeCleanup?.();
  systemThemeCleanup = null;
}

export function buildThemeCssVariables(
  mode: ThemeMode,
  appearance: ThemeAppearance,
): Record<string, string> {
  void appearance;
  return buildDesignThemeCssVariables(resolveRequestedMode(mode));
}

function applyResolvedTheme(mode: ThemeMode, appearance: ThemeAppearance) {
  const root = document.documentElement;
  const variables = buildThemeCssVariables(mode, appearance);
  const resolvedMode = resolveRequestedMode(mode);

  for (const [name, value] of Object.entries(variables)) {
    root.style.setProperty(name, value);
  }

  root.dataset.themeMode = mode;
  root.dataset.resolvedThemeMode = resolvedMode;
  root.dataset.theme = resolvedMode;
  root.dataset.irudaTheme = resolvedMode;
  root.style.colorScheme = resolvedMode;
  root.classList.toggle("dark", resolvedMode === "dark");
}

export function applyThemeAppearance(mode: ThemeMode, appearance: ThemeAppearance) {
  activeRequestedMode = mode;
  activeAppearance = appearance;

  clearSystemThemeListener();
  applyResolvedTheme(mode, appearance);

  if (
    mode === "system"
    && typeof window !== "undefined"
    && typeof window.matchMedia === "function"
  ) {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (activeAppearance) {
        applyResolvedTheme(activeRequestedMode, activeAppearance);
      }
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      systemThemeCleanup = () => mediaQuery.removeEventListener("change", handleChange);
      return;
    }

    mediaQuery.addListener(handleChange);
    systemThemeCleanup = () => mediaQuery.removeListener(handleChange);
  }
}
