type ResolvedThemeMode = "light" | "dark";

const SHARED_STATUS_TOKENS = {
  "--status-neutral": "240 5% 64.9%",
  "--status-busy": "221.2 83.2% 53.3%",
  "--status-disabled": "240 3.8% 46.1%",
  "--status-error": "0 72.2% 50.6%",
  "--status-pending": "32.1 94.6% 43.7%",
  "--status-ready": "142.1 76.2% 36.3%",
} as const;

const STATUS_FOREGROUND_TOKENS = {
  light: {
    "--status-error-foreground": "0 70% 35.3%",
    "--status-pending-foreground": "20.9 90.2% 32%",
    "--status-ready-foreground": "142.8 64.2% 24.1%",
  },
  dark: {
    "--status-error-foreground": "0 90.6% 70.8%",
    "--status-pending-foreground": "42.9 96.4% 56.3%",
    "--status-ready-foreground": "141.9 69.2% 58%",
  },
} as const;

const DESIGN_THEME_TOKENS = {
  light: {
    "--background": "0 0% 100%",
    "--foreground": "240 10% 3.9%",
    "--surface-1": "0 0% 100%",
    "--surface-2": "240 4.8% 95.9%",
    "--surface-3": "240 5.9% 90%",
    "--surface-floating": "0 0% 100%",
    "--border": "240 5.9% 90%",
    "--muted": "240 4.8% 95.9%",
    "--muted-foreground": "240 3.8% 46.1%",
    "--primary": "221.2 83.2% 53.3%",
    "--destructive": "0 84.2% 60.2%",
    "--ring": "217.2 91.2% 59.8%",
    "--state-hover": "240 4.8% 95.9%",
    "--state-selected": "240 5.9% 90%",
    ...SHARED_STATUS_TOKENS,
    ...STATUS_FOREGROUND_TOKENS.light,
    "--elevation-1":
      "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)",
  },
  dark: {
    "--background": "240 10% 3.9%",
    "--foreground": "0 0% 98%",
    "--surface-1": "240 10% 3.9%",
    "--surface-2": "240 5.9% 10%",
    "--surface-3": "240 5.9% 20%",
    "--surface-floating": "240 5.9% 10%",
    "--border": "240 3.7% 15.9%",
    "--muted": "240 3.7% 15.9%",
    "--muted-foreground": "240 5% 64.9%",
    "--primary": "217.2 91.2% 59.8%",
    "--destructive": "0 62.8% 30.6%",
    "--ring": "217.2 91.2% 59.8%",
    "--state-hover": "240 3.7% 15.9%",
    "--state-selected": "240 3.7% 15.9%",
    ...SHARED_STATUS_TOKENS,
    ...STATUS_FOREGROUND_TOKENS.dark,
    "--elevation-1":
      "0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px -1px rgba(0, 0, 0, 0.3)",
  },
} as const;

export function buildDesignThemeCssVariables(
  mode: ResolvedThemeMode,
): Record<string, string> {
  const tokens = DESIGN_THEME_TOKENS[mode];
  const lightForeground = "0 0% 100%";
  const primaryForeground = mode === "dark" ? tokens["--background"] : lightForeground;

  return {
    ...tokens,
    "--card": tokens["--surface-floating"],
    "--card-foreground": tokens["--foreground"],
    "--popover": tokens["--surface-floating"],
    "--popover-foreground": tokens["--foreground"],
    "--primary-foreground": primaryForeground,
    "--secondary": tokens["--muted"],
    "--secondary-foreground": tokens["--foreground"],
    "--accent": tokens["--primary"],
    "--accent-foreground": primaryForeground,
    "--accent-soft": `${tokens["--primary"]} / ${mode === "dark" ? "0.16" : "0.1"}`,
    "--destructive-foreground": lightForeground,
    "--input": tokens["--border"],
    "--stroke-weak": tokens["--border"],
    "--stroke-strong": tokens["--surface-3"],
    "--state-active": tokens["--state-selected"],
    "--state-focus": tokens["--ring"],
    "--border-strong": tokens["--surface-3"],
    "--divider-strong": tokens["--border"],
    "--button-border-strong": tokens["--surface-3"],
    "--elevation-2": mode === "dark"
      ? "0 24px 54px -28px rgba(0, 0, 0, 0.84)"
      : "0 14px 32px -20px rgba(15, 23, 42, 0.24)",
    "--shell-main": tokens["--background"],
    "--shell-canvas": tokens[mode === "dark" ? "--surface-1" : "--surface-2"],
    "--shell-sidebar": tokens[mode === "dark" ? "--surface-2" : "--surface-1"],
    "--shell-header": tokens["--surface-2"],
    "--shell-sidebar-hover": tokens["--state-hover"],
    "--shell-sidebar-active": tokens["--state-selected"],
    "--shell-sidebar-foreground": tokens["--muted-foreground"],
    "--shell-sidebar-foreground-strong": tokens["--foreground"],
  };
}
