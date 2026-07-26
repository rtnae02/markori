import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appSource = readFileSync("src/App.tsx", "utf8");
const mainPanelSource = readFileSync("src/components/main-panel.tsx", "utf8");
const mainPanelCss = readFileSync("src/components/main-panel.css", "utf8");
const sidebarSource = readFileSync("src/components/sidebar.tsx", "utf8");
const sidebarCss = readFileSync("src/components/sidebar.css", "utf8");

test("sidepanel shell presents a flat main surface and a compact right rail", () => {
  assert.doesNotMatch(
    mainPanelSource,
    /\b(?:my-2|ml-2|rounded-\[var\(--radius-lg\)\])\b/,
    "The main view must not retain the old inset rounded shell.",
  );
  assert.match(
    mainPanelSource,
    /<header[^>]*className="main-panel-header"[^>]*data-testid="main-panel-header"/,
    "The main view should expose its flat shell header as a semantic region.",
  );
  assert.match(
    mainPanelCss,
    /\.main-panel-header\s*{[^}]*min-height:\s*52px;[^}]*border-bottom:\s*1px solid hsl\(var\(--border\)\);[^}]*background:\s*hsl\(var\(--background\)\);/s,
    "The shell header should use the shared 52px flat hairline contract.",
  );
  assert.match(
    appSource,
    /bg-\[hsl\(var\(--background\)\)\]/,
    "The sidepanel root should use the flat main-view surface behind its children.",
  );
  assert.doesNotMatch(mainPanelSource, /calendar|planner|usage-report/);

  assert.match(sidebarCss, /--rail-width:\s*40px;/, "The extension rail must remain 40px wide.");
  assert.match(
    sidebarCss,
    /\.side-rail\s*{[^}]*border-left:\s*1px solid hsl\(var\(--border\)\);/s,
    "The right rail should be separated by a zinc hairline.",
  );
  assert.match(
    sidebarCss,
    /\.side-rail-btn\s*{[^}]*width:\s*32px;[^}]*height:\s*32px;/s,
    "Rail controls must remain 32px square.",
  );
  assert.match(
    sidebarCss,
    /\.side-rail-btn\.is-active\s*{[^}]*color:\s*hsl\(var\(--primary\)\);[^}]*background:\s*color-mix\(/s,
    "The selected rail control should use the blue interaction accent without becoming a solid tile.",
  );
  assert.match(
    sidebarCss,
    /\.side-rail-btn\.is-active::after\s*{[^}]*right:\s*-4px;[^}]*width:\s*3px;[^}]*background:\s*hsl\(var\(--primary\)\);/s,
    "The selected control should mark the outer right edge with a 3px blue indicator.",
  );
  assert.match(
    sidebarCss,
    /\.side-rail-btn:not\(\.is-active\):hover\s*{[^}]*background:\s*hsl\(var\(--shell-sidebar-hover\)\);/s,
    "Unselected rail hover should remain neutral.",
  );
  assert.doesNotMatch(
    sidebarCss,
    /\.side-rail-btn:focus-visible\s*{[^}]*background:/s,
    "The shared focus ring must not replace the blue selected background.",
  );
  assert.match(
    sidebarCss,
    /\.side-rail-btn:not\(\.is-active\):focus-visible\s*{[^}]*background:\s*hsl\(var\(--shell-sidebar-hover\)\);/s,
    "Keyboard focus should use the neutral hover surface only for unselected controls.",
  );
  assert.match(
    sidebarCss,
    /transition:[^;]*150ms ease/,
    "Shell interaction motion should stay within the 120-200ms contract.",
  );

  assert.match(sidebarSource, /aria-current={selected \? "page" : undefined}/);
  assert.doesNotMatch(sidebarSource, /startPendingDrag|sidebar-user-trigger|AuthDialog/);
  assert.match(sidebarSource, /group-hover\/tooltip:opacity-100/);
});
