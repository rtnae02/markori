import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

test("popup Clean settings persist independently, sync with shell settings and update an open YouTube tab", { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-popup-clean-"));
  const extension = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await waitForWatchedCleanup(worker);
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({
      options: { lang: "ko", themeMode: "light" }, plugin_youtube_clean_enabled: false,
      hideShorts: false, hideComments: false, hideHomePage: false, hideRelated: false,
      ytwl_watched_ids: ["abcdefghijk"], ytwl_overlay_mode: "full", yt_iruda_noted_auto_sync: false,
      popup_clean_unrelated: { keep: true },
    }));
    await context.route("https://www.youtube.com/**", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><style>ytd-browse,ytd-watch-flexy{display:block}</style>
        <a id="shorts" href="/shorts/abcdefghijk">Shorts</a><div id="comments">Comments</div>
        <ytd-browse id="home" page-subtype="home">Home feed</ytd-browse>
        <ytd-watch-flexy><div id="related">Related videos</div></ytd-watch-flexy>`,
    }));
    const youtube = await context.newPage();
    await youtube.goto("https://www.youtube.com/watch?v=12345678901");
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 360, height: 580 });
    const errors = [];
    popup.on("pageerror", error => errors.push(error.message));
    await popup.goto(`${origin}/popup.html`);
    const trigger = popup.getByRole("button", { name: "YouTube Clean 설정", exact: true });
    await trigger.click();
    const dialog = popup.getByRole("dialog", { name: "YouTube Clean 설정", exact: true });
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(el => el.matches(":popover-open") && el.contains(document.activeElement)), true);
    assert.equal(await dialog.getByRole("checkbox").count(), 4);
    await dialog.getByText("YouTube Clean을 켜면 선택한 숨김 옵션이 적용됩니다.", { exact: true }).waitFor();
    const items = [["Shorts", "hideShorts", "#shorts"], ["댓글", "hideComments", "#comments"],
      ["홈 피드", "hideHomePage", "#home"], ["관련 영상", "hideRelated", "#related"]];
    for (const [label, key, selector] of items) {
      await dialog.getByRole("checkbox", { name: label, exact: true }).click();
      await popup.waitForFunction(async key => (await chrome.storage.local.get(key))[key] === true, key);
      assert.equal(await youtube.locator(selector).isVisible(), true, "choosing an option does not activate Clean");
    }
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.plugin_youtube_clean_enabled, false);
    assert.deepEqual(stored.ytwl_watched_ids, ["abcdefghijk"]);
    assert.equal(stored.ytwl_overlay_mode, "full");
    assert.equal(stored.yt_iruda_noted_auto_sync, false);
    assert.deepEqual(stored.popup_clean_unrelated, { keep: true });
    await popup.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true, "focus returns to Clean, not registration");
    await popup.reload();
    await trigger.click();
    assert.equal(await dialog.getByRole("checkbox").evaluateAll(inputs => inputs.every(input => input.checked)), true);
    await popup.keyboard.press("Escape");
    await popup.getByRole("switch", { name: "YouTube Clean", exact: true }).click();
    for (const [, , selector] of items) await youtube.locator(selector).waitFor({ state: "hidden" });
    await trigger.click();
    assert.equal(await dialog.getByText("YouTube Clean을 켜면 선택한 숨김 옵션이 적용됩니다.", { exact: true }).count(), 0);

    const options = await context.newPage();
    await options.setViewportSize({ width: 1000, height: 850 });
    await options.goto(`${origin}/popup.html`);
    await options.getByRole("button", { name: "YouTube Clean 설정", exact: true }).click();
    const optionsDialog = options.getByRole("dialog", { name: "YouTube Clean 설정", exact: true });
    assert.equal(await optionsDialog.getByRole("checkbox").evaluateAll(inputs => inputs.every(input => input.checked)), true);
    await optionsDialog.getByRole("checkbox", { name: "홈 피드", exact: true }).click();
    await popup.waitForFunction(() => document.querySelector('input[aria-label="홈 피드"]')?.checked === false);
    await youtube.locator("#home").waitFor({ state: "visible" });

    // A rejected save cannot change the visible checkbox or the YouTube page.
    await popup.evaluate(() => {
      window.originalCleanSet = chrome.storage.local.set;
      chrome.storage.local.set = () => { throw Error("test save denied"); };
    });
    await dialog.getByRole("checkbox", { name: "댓글", exact: true }).click();
    await popup.getByRole("alert").waitFor();
    assert.equal(await dialog.getByRole("checkbox", { name: "댓글", exact: true }).isChecked(), true);
    assert.equal(await youtube.locator("#comments").isVisible(), false);
    await popup.evaluate(() => { chrome.storage.local.set = window.originalCleanSet; });
    await dialog.getByRole("checkbox", { name: "홈 피드", exact: true }).click();
    await options.waitForFunction(() => document.querySelector('input[aria-label="홈 피드"]')?.checked);
    await youtube.locator("#home").waitFor({ state: "hidden" });
    await popup.keyboard.press("Escape");
    await popup.getByRole("switch", { name: "YouTube Clean", exact: true }).click();
    for (const [, , selector] of items) await youtube.locator(selector).waitFor({ state: "visible" });
    await trigger.click();
    assert.equal(await dialog.getByRole("checkbox").evaluateAll(inputs => inputs.every(input => input.checked && !input.disabled)), true);

    await mkdir("output/popup-clean", { recursive: true });
    for (const [lang, themeMode] of [["ko", "light"], ["ko", "dark"], ["en", "light"], ["en", "dark"]]) {
      await worker.evaluate(options => chrome.storage.local.set({ options }), { lang, themeMode });
      await popup.waitForFunction(({ lang, themeMode }) => document.documentElement.lang === lang
        && document.documentElement.dataset.resolvedThemeMode === themeMode, { lang, themeMode });
      assert.equal(await popup.locator(".youtube-popup__settings-body").evaluate(el =>
        el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth), true);
      assert.ok((await popup.locator("main").boundingBox()).height <= 580);
      await popup.screenshot({ path: `output/popup-clean/${lang}-${themeMode}.png` });
      await options.locator("#youtube-clean-settings").screenshot({ path: `output/popup-clean/options-${lang}-${themeMode}.png` });
    }
    await popup.keyboard.press("Escape");
    assert.equal(await popup.getByRole("button", { name: "YouTube Clean settings", exact: true }).evaluate(el => el === document.activeElement), true);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-popup-clean-"));
    await rm(profile, { recursive: true, force: true });
  }
});
