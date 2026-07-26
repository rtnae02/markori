import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);

async function loadTsxModule(relativePath) {
  const result = await build({
    absWorkingDir: process.cwd(),
    alias: {
      "@": path.resolve("src"),
    },
    bundle: true,
    entryPoints: [path.resolve(relativePath)],
    format: "cjs",
    jsx: "automatic",
    loader: {
      ".css": "empty",
    },
    platform: "node",
    write: false,
    external: ["react", "react/jsx-runtime"],
  });
  const output = result.outputFiles.find(
    (file) => file.path.endsWith(".js") || file.path.endsWith("<stdout>"),
  );

  assert.ok(output, `Expected JavaScript output for ${relativePath}`);

  const loadedModule = { exports: {} };
  const evaluate = new Function("require", "module", "exports", output.text);
  evaluate(require, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

test("Button preserves native attributes while applying the requested variant and size", async () => {
  const { Button } = await loadTsxModule("src/components/ui/button.tsx");
  const markup = renderToStaticMarkup(
    createElement(
      Button,
      {
        "aria-label": "보조 작업",
        disabled: true,
        size: "sm",
        variant: "ghost",
      },
      "작업",
    ),
  );

  assert.match(markup, /type="button"/);
  assert.match(markup, /aria-label="보조 작업"/);
  assert.match(markup, /disabled=""/);
  assert.match(markup, /h-8/);
  assert.match(markup, /text-xs/);
  assert.match(markup, /state-hover/);
  assert.match(markup, /focus-visible:ring-2/);
});

test("Button exposes the primary, ghost, outline, and square icon variants", async () => {
  const { Button } = await loadTsxModule("src/components/ui/button.tsx");
  const renderButton = (props) =>
    renderToStaticMarkup(createElement(Button, props, "작업"));

  assert.match(renderButton({ variant: "primary" }), /var\(--primary\)/);
  assert.match(renderButton({ variant: "ghost" }), /var\(--state-hover\)/);
  assert.match(renderButton({ variant: "outline" }), /border-\[hsl\(var\(--button-border-strong/);

  const iconMarkup = renderButton({ size: "lg", variant: "icon" });
  assert.match(iconMarkup, /size-12/);
  assert.match(iconMarkup, /p-0/);
  assert.doesNotMatch(iconMarkup, /px-6/);
});

test("EmptyState renders its required icon and optional content at the requested heading level", async () => {
  const { EmptyState } = await loadTsxModule("src/components/ui/empty-state.tsx");
  const markup = renderToStaticMarkup(
    createElement(EmptyState, {
      action: createElement("button", { type: "button" }, "새로 만들기"),
      "data-testid": "empty-example",
      description: "항목을 추가하면 여기에 표시됩니다.",
      headingLevel: 1,
      icon: createElement("svg", { "aria-hidden": "true" }),
      title: "아직 항목이 없습니다",
    }),
  );

  assert.match(markup, /data-testid="empty-example"/);
  assert.match(markup, /data-slot="empty-state-icon"/);
  assert.match(markup, /size-12/);
  assert.match(markup, /rounded-full/);
  assert.match(markup, /var\(--surface-2\)/);
  assert.match(markup, /<h1 class="[^"]*text-base[^"]*font-semibold/);
  assert.match(markup, /항목을 추가하면 여기에 표시됩니다\./);
  assert.match(markup, /<button type="button">새로 만들기<\/button>/);
});

test("OverlayScrollArea preserves its class interface and renders stable observable state", async () => {
  const { OverlayScrollArea } = await loadTsxModule(
    "src/components/overlay-scroll-area.tsx",
  );
  const markup = renderToStaticMarkup(
    createElement(
      OverlayScrollArea,
      {
        className: "root-contract",
        contentClassName: "content-contract",
        viewportClassName: "viewport-contract",
      },
      createElement("p", null, "스크롤 콘텐츠"),
    ),
  );

  assert.match(markup, /class="overlay-scroll-area root-contract"/);
  assert.match(markup, /class="overlay-scroll-wrapper viewport-contract"/);
  assert.match(markup, /role="region"/);
  assert.match(markup, /aria-label="Scrollable content"/);
  assert.match(markup, /tabindex="0"/);
  assert.match(markup, /class="overlay-scroll-content content-contract"/);
  assert.match(
    markup,
    /class="overlay-scrollbar"[^>]*data-visible="false"[^>]*data-interactive="false"/,
  );
  assert.match(markup, /class="overlay-scrollbar-thumb"[^>]*data-dragging="false"/);
});

test("OverlayScrollArea keeps drag ownership local and updates observable state", () => {
  const source = readFileSync("src/components/overlay-scroll-area.tsx", "utf8");

  assert.doesNotMatch(
    source,
    /document\.body\.style/,
    "Overlay dragging must not mutate global body styles.",
  );
  assert.match(source, /setPointerCapture/);
  assert.match(source, /releasePointerCapture/);
  assert.match(source, /dataset\.visible/);
  assert.match(source, /dataset\.interactive/);
  assert.match(source, /dataset\.dragging/);
  assert.match(source, /attributeFilter:\s*\["class", "style", "hidden"\]/);
});

test("OverlayScrollArea styles visibility and interaction from its observable state", () => {
  const styles = readFileSync("src/components/overlay-scroll-area.css", "utf8");

  assert.match(
    styles,
    /\.overlay-scroll-wrapper:focus-visible\s*\{[^}]*outline:\s*2px solid hsl\(var\(--ring\)\)/s,
  );
  assert.match(styles, /\.overlay-scrollbar\[data-visible=["']true["']\]/);
  assert.match(styles, /\.overlay-scrollbar\[data-interactive=["']true["']\]/);
  assert.doesNotMatch(
    styles,
    /\.overlay-scrollbar\[data-interactive=["']true["']\]\s*\{[^}]*pointer-events:\s*auto/s,
  );
  assert.match(
    styles,
    /\.overlay-scrollbar\[data-interactive=["']true["']\]\s+\.overlay-scrollbar-thumb\s*\{[^}]*pointer-events:\s*auto/s,
  );
  assert.match(styles, /\.overlay-scrollbar-thumb\[data-dragging=["']true["']\]/);
  assert.match(styles, /touch-action:\s*none/);
  assert.match(styles, /user-select:\s*none/);
});
