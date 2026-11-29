import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

test("settings stay in anchored popup menus without an account surface", { timeout: 60000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-settings-modal-"));
  const extension = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    const popupUrl = `chrome-extension://${new URL(worker.url()).host}/popup.html`;
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().options_page), undefined);
    assert.equal(existsSync("dist/options.html"), false);

    // A real toolbar popup sizes itself differently from a normal browser tab.
    await worker.evaluate(() => chrome.action.openPopup());
    const cdp = await context.browser().newBrowserCDPSession();
    const target = (await cdp.send("Target.getTargets")).targetInfos.find(target => target.url === popupUrl);
    assert.ok(target);
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId: target.targetId, flatten: false });
    let requestId = 0;
    const evaluatePopup = async expression => {
      const id = ++requestId;
      const response = new Promise(resolve => {
        const listener = event => {
          const message = JSON.parse(event.message);
          if (event.sessionId === sessionId && message.id === id) {
            cdp.off("Target.receivedMessageFromTarget", listener);
            resolve(message.result.result.value);
          }
        };
        cdp.on("Target.receivedMessageFromTarget", listener);
      });
      await cdp.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({ id,
        method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true },
      }) });
      return response;
    };
    await evaluatePopup(`window.popupErrors = []; window.addEventListener('error', event => popupErrors.push(event.message))`);
    await evaluatePopup(`new Promise(resolve => {
      const timer = setInterval(() => {
        if (document.querySelector('.youtube-popup__base fieldset:not(:disabled)')) { clearInterval(timer); resolve(true); }
      }, 20);
    })`);
    const actualSize = await evaluatePopup(`({ width: innerWidth, height: innerHeight,
      contentWidth: document.querySelector('.youtube-popup').clientWidth,
      footerBottom: document.querySelector('footer').getBoundingClientRect().bottom })`);
    assert.equal(actualSize.contentWidth, 360);
    // Chrome reserves a scrollbar gutter when it caps the native popup's height.
    assert.ok(actualSize.width >= 360 && actualSize.width <= 375);
    assert.ok(actualSize.height >= 400 && actualSize.height <= 580, "content must not collapse while Chrome sizes the popup");
    assert.ok(actualSize.footerBottom <= actualSize.height, "the footer stays within the real popup");
    await evaluatePopup(`document.querySelector('.youtube-popup__base > header .youtube-popup__settings').click()`);
    const actualDialog = await evaluatePopup(`new Promise(resolve => setTimeout(() => {
      const dialog = document.querySelector('[popover]');
      const rect = dialog.getBoundingClientRect();
      resolve({ open: dialog.matches(':popover-open'), height: rect.height, fits: rect.bottom <= innerHeight - 7 });
    }, 100))`);
    assert.equal(actualDialog.open, true);
    assert.ok(actualDialog.height > 300 && actualDialog.fits);
    // ResizeObserver loop errors arrive as window error events, including in a
    // toolbar popup that Playwright does not expose as a normal Page.
    for (const settings of ['shell', 'registration', 'clean']) {
      await evaluatePopup(`(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 30));
        const trigger = document.querySelector('[aria-controls="youtube-${settings}-settings"]');
        trigger.scrollIntoView({ block: 'nearest' });
        trigger.click();
        await new Promise(resolve => setTimeout(resolve, 100));
        for (const options of [{ lang: 'en', themeMode: 'dark' }, { lang: 'ko', themeMode: 'light' }]) {
          await chrome.storage.local.set({ options });
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      })()`);
    }
    assert.deepEqual(await evaluatePopup(`popupErrors`), [], 'native popup resizing must not emit browser errors');
    await cdp.send("Target.closeTarget", { targetId: target.targetId });
    await cdp.detach();

    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width: 360, height: 580 });
    await mkdir("output/popup-settings", { recursive: true });
    for (const lang of ["ko", "en"]) {
      for (const themeMode of ["light", "dark"]) {
        await worker.evaluate(options => chrome.storage.local.set({ options }), { lang, themeMode });
        await page.goto(popupUrl);
        const trigger = page.locator(".youtube-popup__base > header .youtube-popup__settings");
        const pages = context.pages().length;
        await trigger.click();
        const modal = page.locator("#youtube-shell-settings");
        assert.equal(await modal.evaluate(el => el.matches(":popover-open")), true);
        assert.equal(context.pages().length, pages);
        assert.equal(await page.locator(".youtube-popup__base").getAttribute("inert"), null);
        assert.equal(await modal.evaluate(el => el.contains(document.activeElement)), true);
        const language = page.getByTestId("settings-language");
        await language.click();
        await page.getByRole("listbox").waitFor();
        await page.keyboard.press("Escape");
        assert.equal(await page.getByRole("listbox").count(), 0);
        assert.equal(await modal.evaluate(el => el.matches(":popover-open")), true, "Escape dismisses the language menu first");
        assert.equal(await language.evaluate(el => el === document.activeElement), true);
        assert.equal(await modal.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 11 && rect.right <= innerWidth - 11 && rect.top >= 11 && rect.bottom <= innerHeight - 7
            && el.scrollWidth <= el.clientWidth;
        }), true);
        const selectedTheme = modal.locator('.quick-theme-choices [aria-pressed="true"]');
        assert.equal(await selectedTheme.evaluate(el => {
          const probe = document.createElement('span');
          probe.style.color = 'hsl(var(--primary))';
          el.append(probe);
          const equal = getComputedStyle(el).backgroundColor === getComputedStyle(probe).color;
          probe.remove(); return equal;
        }), true);
        assert.equal(await modal.locator('.overlay-scroll-wrapper').evaluate(el => el.clientWidth === el.offsetWidth), true);
        await page.screenshot({ path: `output/popup-settings/${lang}-${themeMode}.png` });
        await page.mouse.click(2, 2);
        await modal.waitFor({ state: "detached" });
        await trigger.click();
        assert.equal(await modal.getByRole("button", { name: /로그인|Sign in/ }).count(), 0);
        await page.keyboard.press("Escape");
        await modal.waitFor({ state: "detached" });
      }
    }

    // Constrained popup: internal native scrolling plus a draggable overlay thumb, no layout gutter.
    await page.setViewportSize({ width: 360, height: 340 });
    const shellTrigger = page.locator('.youtube-popup__base > header .youtube-popup__settings');
    await shellTrigger.click();
    const menu = page.locator('#youtube-shell-settings');
    const viewport = menu.locator('.overlay-scroll-wrapper');
    await page.waitForFunction(() => document.querySelector('#youtube-shell-settings .overlay-scroll-area').dataset.overflow === 'true');
    assert.equal(await viewport.evaluate(el => el.clientWidth === el.offsetWidth), true);
    const headerTop = (await menu.locator('header').boundingBox()).y;
    await viewport.hover();
    await page.mouse.wheel(0, 240);
    await page.waitForFunction(() => document.querySelector('#youtube-shell-settings .overlay-scroll-wrapper').scrollTop > 0);
    assert.equal((await menu.locator('header').boundingBox()).y, headerTop);
    await viewport.focus();
    await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('#youtube-shell-settings .overlay-scroll-wrapper').scrollTop === 0);
    const thumb = menu.locator('.overlay-scrollbar-thumb');
    const thumbBox = await thumb.boundingBox();
    await page.mouse.move(thumbBox.x + thumbBox.width / 2, thumbBox.y + 8);
    await page.mouse.down();
    await page.mouse.move(thumbBox.x + thumbBox.width / 2, thumbBox.y + 48, { steps: 4 });
    await page.mouse.up();
    assert.ok(await viewport.evaluate(el => el.scrollTop > 0));
    await page.screenshot({ path: 'output/popup-settings/en-dark-overlay-scroll.png' });
    await page.locator('.youtube-popup__header h1').hover();
    await page.waitForFunction(() => document.querySelector('#youtube-shell-settings .overlay-scrollbar').dataset.visible === 'false');
    await page.keyboard.press('Escape');
    assert.equal(await shellTrigger.evaluate(el => el === document.activeElement), true);
    await shellTrigger.click();
    await shellTrigger.click();
    assert.equal(await menu.count(), 0, 'the same trigger toggles the menu closed');
    await page.setViewportSize({ width: 360, height: 580 });
    await shellTrigger.click();
    await menu.locator('a[href="licenses.html"]').focus();
    await page.keyboard.press('Tab');
    await menu.waitFor({ state: 'detached' });
    assert.equal(await shellTrigger.evaluate(el => el === document.activeElement), false, 'Tab leaves without stealing focus');

    await page.locator('.youtube-popup__base > header .youtube-popup__settings').click();
    const licenseTab = context.waitForEvent('page');
    await page.locator('a[href="licenses.html"]').click();
    const licenses = await licenseTab;
    await licenses.locator('[data-license-package="pretendard"]').waitFor();
    await licenses.locator('[data-license-package="react"]').waitFor();
    assert.ok(licenses.url().endsWith('/licenses.html'));
    await licenses.close();
    await page.setViewportSize({ width: 360, height: 580 });
    await page.keyboard.press('Escape');

    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-settings-modal-"));
    await rm(profile, { recursive: true, force: true });
  }
});
