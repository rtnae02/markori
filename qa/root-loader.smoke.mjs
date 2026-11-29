import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

test("the project root loads as a supported unpacked extension", async () => {
  const userDataDir = await mkdtemp(
    path.join(os.tmpdir(), "iruda-root-loader-"),
  );
  const extensionPath = path.resolve(".");
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    const serviceWorker = context.serviceWorkers()[0]
      ?? await context.waitForEvent("serviceworker");
    assert.match(serviceWorker.url(), /\/dist\/background\.js$/);
    const extensionId = new URL(serviceWorker.url()).host;
    const manifest = await serviceWorker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.action.default_popup, "dist/popup.html");
    assert.equal(manifest.options_page, undefined);

    const popup = await context.newPage();
    const popupErrors = [];
    popup.on("console", (message) => {
      if (message.type() === "error") {
        popupErrors.push(message.text());
      }
    });
    popup.on("pageerror", (error) => {
      popupErrors.push(error.message);
    });
    await popup.goto(
      `chrome-extension://${extensionId}/dist/popup.html`,
    );
    await popup.getByRole("heading", { name: "Markori", exact: true }).waitFor({
      timeout: 10_000,
    }).catch(async (error) => {
      throw new Error(
        `${error.message}\npage=${await popup.locator("body").innerText()}\nerrors=${popupErrors.join(" | ")}`,
      );
    });

    const options = await context.newPage();
    await options.goto(
      `chrome-extension://${extensionId}/dist/popup.html`,
    );
    await options.getByRole("button", { name: "확장 셸 설정", exact: true }).click();
    await options.getByRole("heading", { name: "테마" }).waitFor();
    const newTab = context.waitForEvent("page");
    await options.locator('a[href="licenses.html"]').click();
    const licenses = await newTab;
    assert.ok(licenses.url().endsWith('/dist/licenses.html'));
    await licenses.locator('[data-license-package="react"]').waitFor();
    await licenses.locator('[data-license-package="pretendard"]').waitFor();
  } finally {
    await context.close();
    await rm(userDataDir, { recursive: true, force: true });
  }
});
