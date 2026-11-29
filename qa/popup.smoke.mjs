import { waitForWatchedCleanup } from './extension-cleanup-fixture.mjs';
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

test("five popup switches work without sign-in, persist and control an open YouTube tab", async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-popup-"));
  const extensionPath = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  try {
    const authRequests = [];
    context.on("request", request => {
      if (/supabase\.co\/auth\/|accounts\.google\.com\/o\/oauth2/.test(request.url())) authRequests.push(request.url());
    });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await waitForWatchedCleanup(worker);
    const extensionId = new URL(worker.url()).host;
    const url = `chrome-extension://${extensionId}/popup.html`;
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.action.default_popup, "popup.html");
    assert.equal(manifest.side_panel, undefined);
    assert.ok(!manifest.permissions.includes("sidePanel"));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width: 360, height: 580 });
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector("fieldset")?.disabled === false);
    assert.equal(await page.getByRole("switch").count(), 5);
    assert.equal(await page.getByRole("heading", { name: "Markori", exact: true }).count(), 1);
    assert.equal(await page.locator(".youtube-popup__header img, .youtube-popup__header p").count(), 0);
    assert.equal(await page.locator(".side-rail,.main-panel,[role=dialog],nav").count(), 0);
    const features = [
      ["registrationEnabled", "yt_registration_enabled"],
      ["transcriptEnabled", "yt_transcript_enabled"],
      ["screenshotEnabled", "yt_screenshot_enabled"],
      ["shortsToWatchEnabled", "yt_shorts_to_watch_enabled"],
      ["cleanEnabled", "plugin_youtube_clean_enabled"],
    ];
    await worker.evaluate(() => chrome.storage.local.set({
      ytwl_overlay_mode: "full", hideComments: true, yt_iruda_noted_auto_sync: false,
      yt_transcript_settings_v1: { version: 1, showTimestamps: true, prompts: ["keep my prompt"], selectedPromptIndex: 0 },
      popup_unrelated: { keep: true },
    }));
    for (const [key, storageKey] of features) {
      const control = page.locator(`[data-feature="${key}"] input`);
      assert.equal(await control.isChecked(), false);
      await control.click();
      await page.waitForFunction(async key => (await chrome.storage.local.get(key))[key] === true, storageKey);
      await page.reload();
      await page.waitForFunction(() => document.querySelector("fieldset")?.disabled === false);
      assert.equal(await control.isChecked(), true);
      await control.click();
      await page.waitForFunction(async key => (await chrome.storage.local.get(key))[key] === false, storageKey);
    }
    const preserved = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(preserved.ytwl_overlay_mode, "full");
    assert.equal(preserved.hideComments, true);
    assert.equal(preserved.yt_iruda_noted_auto_sync, false);
    assert.equal(preserved.yt_transcript_settings_v1.prompts[0], "keep my prompt");
    assert.equal(preserved.yt_transcript_settings_v1.showTimestamps, true);
    assert.equal(preserved.yt_transcript_actions_enabled, false);
    assert.deepEqual(preserved.popup_unrelated, { keep: true });

    // Another extension surface updates a setting while this popup is open.
    await worker.evaluate(() => chrome.storage.local.set({ yt_shorts_to_watch_enabled: true }));
    await page.waitForFunction(() => document.querySelector('[data-feature="shortsToWatchEnabled"] input').checked);
    const watched = page.locator('[data-feature="shortsToWatchEnabled"] input');
    await watched.focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(async () => (await chrome.storage.local.get("yt_shorts_to_watch_enabled")).yt_shorts_to_watch_enabled === false);

    // Rejected writes cannot show a successful on-state.
    await page.evaluate(() => {
      window.originalPopupStorageSet = chrome.storage.local.set;
      chrome.storage.local.set = () => { throw Error("test write denied"); };
    });
    await page.locator('[data-feature="screenshotEnabled"] input').click();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.locator('[data-feature="screenshotEnabled"] input').isChecked(), false);
    await page.evaluate(() => { chrome.storage.local.set = window.originalPopupStorageSet; delete window.originalPopupStorageSet; });

    await context.route("https://www.youtube.com/**", route => route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html><body><div class="html5-video-player"><video class="html5-main-video"></video><div class="ytp-right-controls"><button class="ytp-subtitles-button"></button></div></div></body></html>',
    }));
    const youtube = await context.newPage();
    await youtube.goto("https://www.youtube.com/watch?v=abcdefghijk");
    await page.locator('[data-feature="screenshotEnabled"] input').click();
    await youtube.locator("#iruda-youtube-screenshot-button").waitFor();
    await page.close();
    await youtube.locator("#iruda-youtube-screenshot-button").waitFor();
    const reopened = await context.newPage();
    await reopened.setViewportSize({ width: 360, height: 580 });
    await reopened.goto(url);
    await reopened.waitForFunction(() => document.querySelector("fieldset")?.disabled === false);
    assert.equal(await reopened.locator('[data-feature="screenshotEnabled"] input').isChecked(), true);
    await reopened.locator('[data-feature="screenshotEnabled"] input').click();
    await youtube.locator("#iruda-youtube-screenshot-button").waitFor({ state: "detached" });

    await mkdir("output/popup", { recursive: true });
    for (const [lang, themeMode] of [["ko", "light"], ["ko", "dark"], ["en", "light"], ["en", "dark"]]) {
      await worker.evaluate(options => chrome.storage.local.set({ options }), { lang, themeMode });
      await reopened.waitForFunction(({ lang, themeMode }) => document.documentElement.lang === lang
        && document.documentElement.dataset.resolvedThemeMode === themeMode, { lang, themeMode });
      const geometry = await reopened.locator("[data-testid=youtube-popup]").evaluate(element => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height, overflow: element.scrollWidth > element.clientWidth };
      });
      assert.equal(geometry.width, 360);
      assert.ok(geometry.height <= 580);
      assert.equal(geometry.overflow, false);
      const support = reopened.getByRole("link", { name: lang === "ko" ? /개발 후원하기/ : /Support development/ });
      assert.equal(await support.getAttribute("href"), "https://github.com/sponsors/rtnae02");
      assert.equal(await support.getAttribute("target"), "_blank");
      const supportBounds = await support.boundingBox();
      assert.ok(supportBounds.y >= 0 && supportBounds.y + supportBounds.height <= 580, "support stays visible within the popup");
      await support.focus();
      await reopened.keyboard.press("Shift+Tab");
      await reopened.keyboard.press("Tab");
      assert.equal(await support.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle === "solid"), true);
      const list = reopened.locator('.youtube-popup__features-scroll .overlay-scroll-wrapper');
      await list.evaluate(element => { element.scrollTop = 0; });
      const firstFeature = await reopened.locator('.youtube-popup__feature').first().boundingBox();
      const listBounds = await list.boundingBox();
      const footer = await reopened.locator('.youtube-popup__footer').boundingBox();
      assert.ok(firstFeature.y >= listBounds.y, 'the first feature is fully visible');
      await reopened.locator('.youtube-popup__feature').last().scrollIntoViewIfNeeded();
      const lastFeature = await reopened.locator('.youtube-popup__feature').last().boundingBox();
      assert.ok(lastFeature.y + lastFeature.height <= footer.y + 1, 'all feature rows are reachable above the fixed footer');
      assert.equal(await reopened.locator('.youtube-popup__footer').evaluate(element => {
        const rect = element.getBoundingClientRect();
        return document.elementFromPoint(rect.x + 60, rect.y + 8)?.closest('fieldset') !== null;
      }), false, 'feature content cannot paint over the footer');
      await reopened.screenshot({ path: `output/popup/${lang}-${themeMode}.png` });
    }
    await context.route("https://github.com/sponsors/**", route => route.fulfill({ contentType: "text/html", body: "Support destination" }));
    const supportCreated = context.waitForEvent("page");
    await reopened.getByRole("link", { name: /Support development/ }).press("Enter");
    const supportPage = await supportCreated;
    await supportPage.waitForURL("https://github.com/sponsors/rtnae02");
    assert.equal(reopened.url(), url, "the support link keeps the extension popup on its own page");
    await supportPage.close();
    await reopened.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await reopened.locator(".youtube-popup__track").first().evaluate(element =>
      getComputedStyle(element, "::after").transitionDuration), "0s");
    const pageCount = context.pages().length;
    await reopened.getByRole("button", { name: "Extension shell settings" }).click();
    const options = reopened;
    await options.getByRole("dialog", { name: "Extension shell settings", exact: true }).waitFor();
    assert.equal(context.pages().length, pageCount, "settings stay in the popup");
    await options.keyboard.press("Escape");
    await options.getByRole("switch", { name: "Note bookmarks", exact: true }).click();
    await reopened.waitForFunction(() => document.querySelector('[data-feature="registrationEnabled"] input').checked);
    await worker.evaluate(() => chrome.storage.local.set({ yt_registration_enabled: false }));
    await options.waitForFunction(() => document.querySelector('[data-feature="registrationEnabled"] input')?.checked === false);
    assert.equal(await options.getByRole("switch", { name: "YouTube Script 2" }).count(), 0);
    await options.getByRole("button", { name: "Extension shell settings" }).click();
    assert.equal(await options.getByRole("button", { name: "Sign in", exact: true }).count(), 0);
    assert.deepEqual(authRequests, [], "no account network requests are made");
    assert.equal(await options.getByRole("dialog").count(), 1);
    await options.keyboard.press("Escape");
    assert.equal(await options.getByRole("dialog").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-popup-"));
    await rm(profile, { recursive: true, force: true });
  }
});
