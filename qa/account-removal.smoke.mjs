import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";

test("updating removes old account tokens while preserving local features and exposing no login", async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-account-removal-"));
  const extension = path.resolve("dist");
  const launch = () => chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  let context = await launch();
  try {
    let worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await worker.evaluate(async () => {
      // Queue behind startup cleanup before simulating data from an older install.
      await new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase("iruda-extension-private-auth");
        request.onsuccess = resolve; request.onerror = () => reject(request.error);
      });
      for (const name of ["iruda-extension-private-auth", "unrelated-user-data"]) {
        await new Promise((resolve, reject) => {
          const request = indexedDB.open(name, 1);
          request.onupgradeneeded = () => request.result.createObjectStore("records");
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const db = request.result;
            const tx = db.transaction("records", "readwrite");
            tx.objectStore("records").put("fixture-preserved", "record");
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); reject(tx.error); };
          };
        });
      }
      await chrome.storage.local.set({
        yt_registration_enabled: true,
        options: { lang: "en", themeMode: "dark" },
        yt_iruda_noted_index_v1: { videoIds: ["abcdefghijk"] },
      });
    });
    await context.close();
    context = await launch();
    const authRequests = [];
    context.on("request", request => {
      if (/supabase\.co|accounts\.google\.com/.test(request.url())) authRequests.push(request.url());
    });
    worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await worker.evaluate(async () => {
      const deadline = Date.now() + 5000;
      while ((await indexedDB.databases()).some(db => db.name === "iruda-extension-private-auth")) {
        if (Date.now() > deadline) throw Error("Old account data was not removed");
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    });
    const databases = await worker.evaluate(async () => (await indexedDB.databases()).map(db => db.name));
    assert.ok(databases.includes("unrelated-user-data"));
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.yt_registration_enabled, true);
    assert.deepEqual(stored.yt_iruda_noted_index_v1, { videoIds: ["abcdefghijk"] });
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.deepEqual(manifest.permissions, ["storage"]);
    assert.equal(manifest.host_permissions, undefined);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);
    await page.getByRole("button", { name: "Extension shell settings", exact: true }).click();
    assert.equal(await page.getByRole("button", { name: /Sign in|Sign out|Google/ }).count(), 0);
    assert.equal(await page.locator("#iruda-login-dialog,.quick-account-row").count(), 0);
    assert.deepEqual(authRequests, []);

    const scripts = ["dist/background.js", "dist/content-scripts/youtube.js",
      ...(await readdir("dist/assets")).filter(file => file.endsWith(".js")).map(file => `dist/assets/${file}`)];
    for (const file of scripts) {
      assert.doesNotMatch(await readFile(file, "utf8"), /launchWebAuthFlow|supabase\.co|iruda\.account\.signInWithGoogle|com\.iruda\.desktop/,
        `${file} must not ship retired account or native integration code`);
    }
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-account-removal-"));
    await rm(profile, { recursive: true, force: true });
  }
});
