import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/pages/youtube-page.tsx", "utf8");
const styles = readFileSync("src/pages/youtube-page.css", "utf8");
const registrationSettings = readFileSync("src/plugins/youtube/registration-settings.tsx", "utf8");
const cleanSettings = readFileSync("src/plugins/youtube/clean-settings.tsx", "utf8");
const controls = readFileSync("src/plugins/youtube/settings-controls.tsx", "utf8");
const controlStyles = readFileSync("src/plugins/youtube/settings-controls.css", "utf8");

test("YouTube plugins use the compact 0.1.5 renderer contract", () => {
  assert.match(source, /plugin-renderer plugin-renderer--youtube/);
  assert.match(source, /plugin-renderer__card/);
  assert.match(source, /plugin-renderer__divider/);
  assert.match(source, /plugin-renderer__title-row/);
  assert.match(source, /plugin-renderer__description/);
  assert.match(source, /plugin-renderer__controls/);
  assert.match(controls, /type="checkbox"/);
  assert.doesNotMatch(source, /role="switch"|rounded-xl/);

  assert.match(styles, /max-width:\s*768px/);
  assert.match(
    styles,
    /grid-template-columns:\s*minmax\(0, 1fr\) auto/,
  );
  assert.match(styles, /\.plugin-renderer__divider/);
  assert.match(controlStyles, /\.plugin-renderer__checkbox input:checked/);
  assert.match(
    styles,
    /\.plugin-renderer__title\s*\{[\s\S]*?overflow:\s*visible[\s\S]*?text-overflow:\s*clip[\s\S]*?white-space:\s*normal/,
  );
  assert.doesNotMatch(
    styles,
    /\.plugin-renderer__title\s*\{[\s\S]*?text-overflow:\s*ellipsis/,
  );
});

test("compact rows keep help, detailed settings, and current capabilities", () => {
  assert.match(source, /aria-controls=\{id\}/);
  assert.match(source, /aria-expanded=\{open\}/);
  assert.match(source, /role="dialog"/);
  assert.match(source, /SettingsPopover/);
  assert.match(source, /<YoutubeRegistrationSettings/);
  assert.match(readFileSync("src/App.tsx", "utf8"), /<YoutubeRegistrationSettings/);
  assert.doesNotMatch(registrationSettings, /watchedOverlayMode/);
  assert.doesNotMatch(registrationSettings, /watchedDefaultState/);
  assert.doesNotMatch(source, /id="youtube-watched"|watchedEnabled/);
  assert.match(registrationSettings, /<NoteSources [^>]*inPopup/);
  assert.doesNotMatch(registrationSettings, /notedAutoSyncEnabled/);
  assert.match(source, /<YoutubeCleanSettings/);
  assert.match(readFileSync("src/App.tsx", "utf8"), /<YoutubeCleanSettings/);
  assert.match(cleanSettings, /cleanHideShorts/);
  assert.match(cleanSettings, /cleanHideComments/);
  assert.match(cleanSettings, /cleanHideHomeFeed/);
  assert.match(cleanSettings, /cleanHideRelated/);
  assert.doesNotMatch(source, /transcriptBadgesEnabled/);
  assert.doesNotMatch(source, /transcriptOverlayMode/);
  assert.doesNotMatch(source, /nativeTranscriptEnabled|youtube-native-transcript-card/);
  assert.doesNotMatch(registrationSettings, /overlayDim75|type="radio"/);
  assert.doesNotMatch(source, /name="youtube-transcript-overlay"/);
  assert.doesNotMatch(source, /transcriptActionsEnabled/);
  assert.doesNotMatch(source, /<Captions\s*\/>/);
  assert.doesNotMatch(source, /openYoutubeUrlSelector|<FileDown\s*\/>/);
  assert.doesNotMatch(source, /youtube-url-selector-card/);
  assert.doesNotMatch(source, /plugin-renderer__info-settings/);
  assert.doesNotMatch(source, /UrlSelectorFeedbackKey|urlSelectorFeedback/);
});

test("plugin dialogs stay inside the main-panel viewport", () => {
  assert.match(source, /usePluginPopoverPosition/);
  assert.match(source, /trigger\.closest<HTMLElement>\("\.main-panel"\)/);
  assert.match(source, /const boundary = mainPanel\?\.getBoundingClientRect\(\)/);
  assert.match(source, /popover\.scrollHeight \+ borderHeight/);
  assert.match(source, /data-floating-placement=\{placement\}/);
  assert.match(source, /window\.addEventListener\("resize", updatePosition\)/);
  assert.match(source, /window\.addEventListener\("scroll", updatePosition, true\)/);
  assert.match(styles, /\.plugin-renderer__menu\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(styles, /\.plugin-renderer__info-popover\s*\{[\s\S]*?position:\s*fixed/);
  assert.doesNotMatch(styles, /calc\(100vw - (?:60|72)px\)/);
});
