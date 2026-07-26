import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { DEFAULT_THEME_APPEARANCE } from "../src/theme/defaultAppearance.ts";
import {
  applyThemeAppearance,
  buildThemeCssVariables,
} from "../src/theme/runtime.ts";

type RGB = [number, number, number];

function hslToRgb(value: string): RGB {
  const match = value.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  assert.ok(match, `Expected an HSL triplet, received: ${value}`);
  const hue = Number(match[1]) / 360;
  const saturation = Number(match[2]) / 100;
  const lightness = Number(match[3]) / 100;

  if (saturation === 0) {
    return [lightness, lightness, lightness];
  }

  const hueToRgb = (p: number, q: number, t: number) => {
    const wrapped = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (wrapped < 1 / 6) return p + (q - p) * 6 * wrapped;
    if (wrapped < 1 / 2) return q;
    if (wrapped < 2 / 3) return p + (q - p) * (2 / 3 - wrapped) * 6;
    return p;
  };
  const q = lightness < 0.5
    ? lightness * (1 + saturation)
    : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;

  return [
    hueToRgb(p, q, hue + 1 / 3),
    hueToRgb(p, q, hue),
    hueToRgb(p, q, hue - 1 / 3),
  ];
}

function contrastRatio(foreground: string, background: string) {
  return contrastRatioRgb(hslToRgb(foreground), hslToRgb(background));
}

function contrastRatioRgb(foreground: RGB, background: RGB) {
  const luminance = (rgb: RGB) => {
    const [red, green, blue] = rgb.map((channel) => (
      channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    )) as RGB;
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function blend(foreground: RGB, background: RGB, alpha: number): RGB {
  return foreground.map(
    (channel, index) => channel * alpha + background[index] * (1 - alpha),
  ) as RGB;
}

test("light mode exposes the Electron semantic theme contract", () => {
  const variables = buildThemeCssVariables("light", DEFAULT_THEME_APPEARANCE);

  assert.deepEqual(
    {
      background: variables["--background"],
      foreground: variables["--foreground"],
      surface1: variables["--surface-1"],
      surface2: variables["--surface-2"],
      surface3: variables["--surface-3"],
      surfaceFloating: variables["--surface-floating"],
      border: variables["--border"],
      muted: variables["--muted"],
      mutedForeground: variables["--muted-foreground"],
      primary: variables["--primary"],
      destructive: variables["--destructive"],
      ring: variables["--ring"],
      stateHover: variables["--state-hover"],
      stateSelected: variables["--state-selected"],
      statusNeutral: variables["--status-neutral"],
      statusBusy: variables["--status-busy"],
      statusDisabled: variables["--status-disabled"],
      statusError: variables["--status-error"],
      statusPending: variables["--status-pending"],
      statusReady: variables["--status-ready"],
      elevation1: variables["--elevation-1"],
    },
    {
      background: "0 0% 100%",
      foreground: "240 10% 3.9%",
      surface1: "0 0% 100%",
      surface2: "240 4.8% 95.9%",
      surface3: "240 5.9% 90%",
      surfaceFloating: "0 0% 100%",
      border: "240 5.9% 90%",
      muted: "240 4.8% 95.9%",
      mutedForeground: "240 3.8% 46.1%",
      primary: "221.2 83.2% 53.3%",
      destructive: "0 84.2% 60.2%",
      ring: "217.2 91.2% 59.8%",
      stateHover: "240 4.8% 95.9%",
      stateSelected: "240 5.9% 90%",
      statusNeutral: "240 5% 64.9%",
      statusBusy: "221.2 83.2% 53.3%",
      statusDisabled: "240 3.8% 46.1%",
      statusError: "0 72.2% 50.6%",
      statusPending: "32.1 94.6% 43.7%",
      statusReady: "142.1 76.2% 36.3%",
      elevation1:
        "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)",
    },
  );
});

test("dark mode exposes the Electron semantic theme contract", () => {
  const variables = buildThemeCssVariables("dark", DEFAULT_THEME_APPEARANCE);

  assert.deepEqual(
    {
      background: variables["--background"],
      foreground: variables["--foreground"],
      surface1: variables["--surface-1"],
      surface2: variables["--surface-2"],
      surface3: variables["--surface-3"],
      surfaceFloating: variables["--surface-floating"],
      border: variables["--border"],
      muted: variables["--muted"],
      mutedForeground: variables["--muted-foreground"],
      primary: variables["--primary"],
      destructive: variables["--destructive"],
      ring: variables["--ring"],
      stateHover: variables["--state-hover"],
      stateSelected: variables["--state-selected"],
      statusNeutral: variables["--status-neutral"],
      statusBusy: variables["--status-busy"],
      statusDisabled: variables["--status-disabled"],
      statusError: variables["--status-error"],
      statusPending: variables["--status-pending"],
      statusReady: variables["--status-ready"],
      elevation1: variables["--elevation-1"],
    },
    {
      background: "240 10% 3.9%",
      foreground: "0 0% 98%",
      surface1: "240 10% 3.9%",
      surface2: "240 5.9% 10%",
      surface3: "240 5.9% 20%",
      surfaceFloating: "240 5.9% 10%",
      border: "240 3.7% 15.9%",
      muted: "240 3.7% 15.9%",
      mutedForeground: "240 5% 64.9%",
      primary: "217.2 91.2% 59.8%",
      destructive: "0 62.8% 30.6%",
      ring: "217.2 91.2% 59.8%",
      stateHover: "240 3.7% 15.9%",
      stateSelected: "240 3.7% 15.9%",
      statusNeutral: "240 5% 64.9%",
      statusBusy: "221.2 83.2% 53.3%",
      statusDisabled: "240 3.8% 46.1%",
      statusError: "0 72.2% 50.6%",
      statusPending: "32.1 94.6% 43.7%",
      statusReady: "142.1 76.2% 36.3%",
      elevation1:
        "0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px -1px rgba(0, 0, 0, 0.3)",
    },
  );
});

test("applying a theme publishes semantic tokens and compatibility aliases", () => {
  const applied = new Map<string, string>();
  const dataset: Record<string, string> = {};
  const classState = new Map<string, boolean>();
  const root = {
    classList: {
      toggle(name: string, force: boolean) {
        classState.set(name, force);
      },
    },
    dataset,
    style: {
      colorScheme: "",
      setProperty(name: string, value: string) {
        applied.set(name, value);
      },
    },
  };

  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { documentElement: root },
  });

  try {
    applyThemeAppearance("dark", DEFAULT_THEME_APPEARANCE);
  } finally {
    Reflect.deleteProperty(globalThis, "document");
  }

  assert.equal(applied.get("--surface-floating"), "240 5.9% 10%");
  assert.equal(applied.get("--state-selected"), "240 3.7% 15.9%");
  assert.equal(applied.get("--status-ready"), "142.1 76.2% 36.3%");
  assert.equal(applied.get("--card"), applied.get("--surface-floating"));
  assert.equal(applied.get("--state-active"), applied.get("--state-selected"));
  assert.equal(applied.get("--shell-sidebar-active"), applied.get("--state-selected"));
  assert.equal(dataset.resolvedThemeMode, "dark");
  assert.equal(root.style.colorScheme, "dark");
  assert.equal(classState.get("dark"), true);
});

test("the startup stylesheet exposes the same semantic roles before JavaScript runs", () => {
  const stylesheet = readFileSync(
    new URL("../src/index.css", import.meta.url),
    "utf8",
  );
  const rootBlock = stylesheet.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const darkBlock = stylesheet.match(/\.dark\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

  assert.match(rootBlock, /--surface-floating:\s*0 0% 100%;/);
  assert.match(rootBlock, /--state-selected:\s*240 5\.9% 90%;/);
  assert.match(rootBlock, /--status-busy:\s*221\.2 83\.2% 53\.3%;/);
  assert.match(rootBlock, /--status-error:\s*0 72\.2% 50\.6%;/);
  assert.match(rootBlock, /--status-pending:\s*32\.1 94\.6% 43\.7%;/);
  assert.match(rootBlock, /--status-ready:\s*142\.1 76\.2% 36\.3%;/);
  assert.match(rootBlock, /--status-error-foreground:\s*0 70% 35\.3%;/);
  assert.match(rootBlock, /--status-pending-foreground:\s*20\.9 90\.2% 32%;/);
  assert.match(rootBlock, /--status-ready-foreground:\s*142\.8 64\.2% 24\.1%;/);
  assert.match(
    rootBlock,
    /--elevation-1:\s*0 1px 3px 0 rgba\(0, 0, 0, 0\.05\), 0 1px 2px -1px rgba\(0, 0, 0, 0\.05\);/,
  );

  assert.match(darkBlock, /--surface-floating:\s*240 5\.9% 10%;/);
  assert.match(darkBlock, /--state-selected:\s*240 3\.7% 15\.9%;/);
  assert.match(darkBlock, /--primary-foreground:\s*var\(--background\);/);
  assert.match(darkBlock, /--accent-foreground:\s*var\(--background\);/);
  assert.match(darkBlock, /--status-error-foreground:\s*0 90\.6% 70\.8%;/);
  assert.match(darkBlock, /--status-pending-foreground:\s*42\.9 96\.4% 56\.3%;/);
  assert.match(darkBlock, /--status-ready-foreground:\s*141\.9 69\.2% 58%;/);
  assert.match(
    darkBlock,
    /--elevation-1:\s*0 1px 3px 0 rgba\(0, 0, 0, 0\.3\), 0 1px 2px -1px rgba\(0, 0, 0, 0\.3\);/,
  );
});

test("legacy extension variables remain aliases of the semantic roles", () => {
  for (const mode of ["light", "dark"] as const) {
    const variables = buildThemeCssVariables(mode, DEFAULT_THEME_APPEARANCE);

    assert.equal(variables["--card"], variables["--surface-floating"], `${mode}:card`);
    assert.equal(variables["--popover"], variables["--surface-floating"], `${mode}:popover`);
    assert.equal(variables["--card-foreground"], variables["--foreground"], `${mode}:card-fg`);
    assert.equal(variables["--popover-foreground"], variables["--foreground"], `${mode}:popover-fg`);
    assert.equal(variables["--secondary"], variables["--muted"], `${mode}:secondary`);
    assert.equal(variables["--secondary-foreground"], variables["--foreground"], `${mode}:secondary-fg`);
    assert.equal(variables["--accent"], variables["--primary"], `${mode}:accent`);
    assert.equal(variables["--input"], variables["--border"], `${mode}:input`);
    assert.equal(variables["--stroke-weak"], variables["--border"], `${mode}:stroke-weak`);
    assert.equal(variables["--stroke-strong"], variables["--surface-3"], `${mode}:stroke-strong`);
    assert.equal(variables["--state-active"], variables["--state-selected"], `${mode}:state-active`);
    assert.equal(variables["--state-focus"], variables["--ring"], `${mode}:state-focus`);
    assert.equal(variables["--border-strong"], variables["--surface-3"], `${mode}:border-strong`);
    assert.equal(variables["--divider-strong"], variables["--border"], `${mode}:divider`);
    assert.equal(variables["--button-border-strong"], variables["--surface-3"], `${mode}:button-border`);
    assert.equal(variables["--shell-main"], variables["--background"], `${mode}:shell-main`);
    assert.equal(variables["--shell-header"], variables["--surface-2"], `${mode}:shell-header`);
    assert.equal(variables["--shell-sidebar-hover"], variables["--state-hover"], `${mode}:shell-hover`);
    assert.equal(variables["--shell-sidebar-active"], variables["--state-selected"], `${mode}:shell-active`);
    assert.equal(
      variables["--shell-sidebar-foreground"],
      variables["--muted-foreground"],
      `${mode}:shell-fg`,
    );
    assert.equal(
      variables["--shell-sidebar-foreground-strong"],
      variables["--foreground"],
      `${mode}:shell-strong-fg`,
    );

    if (mode === "dark") {
      assert.equal(variables["--shell-canvas"], variables["--surface-1"]);
      assert.equal(variables["--shell-sidebar"], variables["--surface-2"]);
    } else {
      assert.equal(variables["--shell-canvas"], variables["--surface-2"]);
      assert.equal(variables["--shell-sidebar"], variables["--surface-1"]);
    }
  }
});

test("the default appearance uses stock zinc and blue palette values", () => {
  assert.deepEqual(DEFAULT_THEME_APPEARANCE.light, {
    background: "#FFFFFF",
    foreground: "#09090B",
    accent: "#2563EB",
  });
  assert.deepEqual(DEFAULT_THEME_APPEARANCE.dark, {
    background: "#09090B",
    foreground: "#FAFAFA",
    accent: "#3B82F6",
  });
});

test("dark primary controls meet AA text contrast", () => {
  const variables = buildThemeCssVariables("dark", DEFAULT_THEME_APPEARANCE);
  const ratio = contrastRatio(
    variables["--primary-foreground"],
    variables["--primary"],
  );

  assert.ok(ratio >= 4.5, `Expected at least 4.5:1 contrast, received ${ratio.toFixed(2)}:1`);
});

test("status text tokens meet AA contrast on tinted status surfaces", () => {
  for (const mode of ["light", "dark"] as const) {
    const variables = buildThemeCssVariables(mode, DEFAULT_THEME_APPEARANCE);

    for (const status of ["error", "pending", "ready"] as const) {
      const foreground = variables[`--status-${status}-foreground`];
      assert.ok(foreground, `${mode}:${status} should expose a foreground token`);
      const tintedBackground = blend(
        hslToRgb(variables[`--status-${status}`]),
        hslToRgb(variables["--surface-2"]),
        0.12,
      );
      const ratio = contrastRatioRgb(hslToRgb(foreground), tintedBackground);

      assert.ok(
        ratio >= 4.5,
        `${mode}:${status} expected at least 4.5:1 contrast, received ${ratio.toFixed(2)}:1`,
      );
    }
  }
});
