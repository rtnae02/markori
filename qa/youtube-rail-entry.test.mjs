import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sidebarSource = readFileSync("src/components/sidebar.tsx", "utf8");
const messagesSource = readFileSync("src/i18n/messages.ts", "utf8");

test("the YouTube plugin entry sits below Home and above the rail footer", () => {
  const homeButton = sidebarSource.indexOf("label={messages.sidebar.labels.home}");
  const youtubeButton = sidebarSource.indexOf("label={messages.sidebar.labels.youtube}");
  const railFooter = sidebarSource.indexOf('<div className="side-rail-bottom">');

  assert.ok(homeButton >= 0, "The Home rail button must remain present.");
  assert.ok(youtubeButton > homeButton, "The YouTube rail button must follow Home.");
  assert.ok(railFooter > youtubeButton, "The YouTube rail button must remain above the footer.");
  assert.match(
    sidebarSource,
    /label={messages\.sidebar\.labels\.home}[\s\S]*?<div className="side-rail-sep" aria-hidden="true" \/>[\s\S]*?icon={Youtube}/,
    "The YouTube plugin area should be separated from Home, as in the reference rail.",
  );
  assert.match(sidebarSource, /icon={Youtube}/);
});

test("the localized YouTube entry participates in Side Rail selection", () => {
  assert.match(
    sidebarSource,
    /icon={Youtube}[\s\S]*?label={messages\.sidebar\.labels\.youtube}[\s\S]*?selected={selectedMenu === "youtube"}[\s\S]*?showTooltip={showTooltips}[\s\S]*?onClick={\(\) => onSelectMenu\("youtube"\)}/,
  );
  assert.equal(
    messagesSource.match(/youtube:\s*"YouTube"/g)?.length,
    2,
    "Korean and English messages should both expose the YouTube brand label.",
  );
});
