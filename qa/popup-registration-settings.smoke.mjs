import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import { connectNoteFolder, videoNote, writeNotes } from "./note-folder-fixture.mjs";

test("popup note bookmark settings show the note index, share overlay state and keep records", { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-popup-settings-"));
  const extension = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: "ko", themeMode: "light" }, popup_settings_unrelated: { keep: true } }));
    const notes = await connectNoteFolder(context, origin, { "videos.md": videoNote(["abcdefghijk"]) });
    await worker.evaluate(() => chrome.storage.local.set({ yt_registration_enabled: false }));
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 360, height: 580 });
    const errors = [];
    popup.on("pageerror", error => errors.push(error.message));
    await popup.goto(`${origin}/popup.html`);
    const trigger = popup.getByRole("button", { name: "노트 북마크 설정", exact: true });
    await trigger.click();
    const dialog = popup.getByRole("dialog");
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(el => el.matches(":popover-open") && el.contains(document.activeElement)), true);
    assert.equal(await dialog.getByRole("radio").count(), 0, "retired Watch controls stay removed");
    assert.equal(await dialog.getByRole("switch").count(), 0, "the index needs no sync switch");
    await dialog.getByText("1개", { exact: true }).waitFor();
    // Folders and the app connection sit in the popup; only the folder picker opens the tab.
    await dialog.locator('[data-note-folder="vault"]').getByText("vault", { exact: true }).waitFor();
    await dialog.locator('[data-note-app="none"]').getByRole("button", { name: "앱 연결" }).waitFor();
    const [folderTab] = await Promise.all([context.waitForEvent("page"), dialog.getByRole("button", { name: "폴더 연결" }).click()]);
    await folderTab.waitForURL(`${origin}/note-folders.html`);
    await folderTab.close();
    const overlay = dialog.getByRole("combobox", { name: "썸네일 오버레이", exact: true });
    assert.equal(await overlay.inputValue(), "black");
    await overlay.selectOption("dim");
    await popup.waitForFunction(async () => (await chrome.storage.local.get("yt_iruda_registration_overlay_mode")).yt_iruda_registration_overlay_mode === "dim");

    // Failed writes keep the stored selection; pending writes disable duplicate input.
    await popup.evaluate(() => {
      window.originalSettingsSet = chrome.storage.local.set;
      chrome.storage.local.set = () => { throw Error("test save rejected"); };
    });
    await overlay.selectOption("black");
    await dialog.getByRole("alert").waitFor();
    assert.equal(await overlay.inputValue(), "dim", "failed overlay saves retain the confirmed option");
    await popup.evaluate(() => {
      chrome.storage.local.set = (values, callback) => {
        window.finishSettingsWrite = () => window.originalSettingsSet.call(chrome.storage.local, values, callback);
      };
    });
    await overlay.selectOption("none");
    await popup.waitForFunction(() => typeof window.finishSettingsWrite === "function");
    assert.equal(await overlay.isDisabled(), true);
    await popup.evaluate(() => {
      chrome.storage.local.set = window.originalSettingsSet;
      window.finishSettingsWrite();
      delete window.finishSettingsWrite;
    });
    await popup.waitForFunction(async () => (await chrome.storage.local.get("yt_iruda_registration_overlay_mode")).yt_iruda_registration_overlay_mode === "none");
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.yt_registration_enabled, false, "settings never switch the feature itself");
    assert.deepEqual(stored.yt_iruda_note_index_v1.videoIds, ["abcdefghijk"]);
    assert.deepEqual(stored.popup_settings_unrelated, { keep: true });

    // A second popup reads the same settings and broadcasts changes back into the open popup.
    const options = await context.newPage();
    await options.setViewportSize({ width: 1000, height: 850 });
    await options.goto(`${origin}/popup.html`);
    await options.getByRole("button", { name: "노트 북마크 설정", exact: true }).click();
    const optionsDialog = options.getByRole("dialog", { name: "노트 북마크", exact: true });
    await optionsDialog.waitFor();
    const otherOverlay = optionsDialog.getByRole("combobox", { name: "썸네일 오버레이", exact: true });
    assert.equal(await otherOverlay.inputValue(), "none");
    await otherOverlay.selectOption("black");
    await popup.waitForFunction(() => document.querySelector("#registration-overlay-mode")?.value === "black");
    await popup.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    assert.equal(await popup.getByRole("switch", { name: "노트 북마크", exact: true }).isChecked(), false);
    await popup.reload();
    await trigger.click();
    assert.equal(await overlay.inputValue(), "black", "the overlay choice survives reopening the popup");

    // The open dialog follows the note index; a vanished folder keeps its videos and asks for attention.
    await writeNotes(notes, { "more.md": "https://youtu.be/12345678901" });
    await notes.reload();
    await dialog.getByText("2개", { exact: true }).waitFor();
    await notes.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry("vault", { recursive: true }));
    await popup.reload();
    const status = popup.locator('.youtube-popup__notes[data-state="attention"]');
    await status.getByText("노트 폴더 확인 필요", { exact: true }).waitFor();
    // The header status opens the same settings instead of a separate page.
    await status.click();
    await dialog.getByRole("status").getByText("노트 폴더 확인 필요", { exact: true }).waitFor();
    await dialog.locator('[data-note-folder="vault"]').getByText("폴더를 찾을 수 없습니다", { exact: false }).waitFor();
    await dialog.getByText("2개", { exact: true }).waitFor();

    await mkdir("output/popup-settings", { recursive: true });
    for (const [lang, themeMode] of [["ko", "light"], ["ko", "dark"], ["en", "light"], ["en", "dark"]]) {
      await worker.evaluate(options => chrome.storage.local.set({ options }), { lang, themeMode });
      await popup.waitForFunction(({ lang, themeMode }) => document.documentElement.lang === lang
        && document.documentElement.dataset.resolvedThemeMode === themeMode, { lang, themeMode });
      const body = dialog.locator(".overlay-scroll-wrapper");
      await body.evaluate(el => { el.scrollTop = 0; });
      const geometry = await popup.locator("main").evaluate(el => ({ width: el.clientWidth,
        height: el.getBoundingClientRect().height, overflow: el.scrollWidth > el.clientWidth }));
      assert.equal(geometry.width, 360);
      assert.ok(geometry.height <= 580);
      assert.equal(geometry.overflow, false);
      assert.equal(await body.evaluate(el => el.scrollWidth > el.clientWidth), false);
      await popup.screenshot({ path: `output/popup-settings/${lang}-${themeMode}-top.png` });
      await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
      const last = await dialog.locator(".registration-settings__row").last().boundingBox();
      const bodyBox = await body.boundingBox();
      // One pixel for subpixel text heights: the row and the scroll body end together.
      assert.ok(last.y + last.height <= bodyBox.y + bodyBox.height + 1, `all settings can scroll into the modal body (${lang}-${themeMode}: ${last.y + last.height} > ${bodyBox.y + bodyBox.height})`);
      await popup.screenshot({ path: `output/popup-settings/${lang}-${themeMode}-bottom.png` });
      await options.getByRole("dialog").screenshot({ path: `output/popup-settings/options-${lang}-${themeMode}.png` });
    }
    await popup.keyboard.press("Escape");
    assert.equal(await popup.getByRole("button", { name: "Note bookmarks settings", exact: true }).evaluate(el => el === document.activeElement), true);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-popup-settings-"));
    await rm(profile, { recursive: true, force: true });
  }
});
