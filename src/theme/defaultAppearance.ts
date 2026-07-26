import type { ThemeAppearance } from "@/theme/types";

export const DEFAULT_THEME_APPEARANCE: ThemeAppearance = {
  presetId: "iruda",
  contrast: 44,
  translucentSidebar: false,
  sidepanelAccentBg: false,
  light: {
    background: "#FFFFFF",
    foreground: "#09090B",
    accent: "#2563EB",
  },
  dark: {
    background: "#09090B",
    foreground: "#FAFAFA",
    accent: "#3B82F6",
  },
};
