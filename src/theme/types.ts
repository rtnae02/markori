export type ThemeMode = "light" | "dark" | "system";

export type ThemePalette = {
  background: string;
  foreground: string;
  accent: string;
};

export type ThemeAppearance = {
  presetId: "iruda";
  contrast: number;
  translucentSidebar: boolean;
  sidepanelAccentBg: boolean;
  light: ThemePalette;
  dark: ThemePalette;
};
