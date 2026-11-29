import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright";
import { waitForTranscriptHistoryCleanup, waitForWatchedCleanup } from "./extension-cleanup-fixture.mjs";

const videoId = "abcdefghijk";
const nextVideoId = "ZYXWVUTSRQ_";
const panelSelector = "#iruda-youtube-transcript-panel";
const waitingMessage = "광고가 끝나면 자막을 자동으로 불러옵니다.";
const failedMessage = "자막을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
const unavailableMessage = "이 영상에서 사용할 수 있는 트랜스크립트를 찾지 못했습니다.";

function watchHtml(id, { ad = false, captions = true, invalidMetadata = false } = {}) {
  const player = {
    playabilityStatus: { status: "OK" },
    videoDetails: { videoId: id, title: "Ad recovery fixture", author: "Test channel" },
    ...(captions ? { captions: { playerCaptionsTracklistRenderer: { captionTracks: ["ko", "en"].map(languageCode => ({
      languageCode, vssId: languageCode, name: { simpleText: languageCode },
      baseUrl: `https://www.youtube.com/api/timedtext?v=${id}&lang=${languageCode}`,
    })) } } } : {}),
  };
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
    <style>ytd-watch-flexy,ytd-engagement-panel-section-list-renderer,ytd-transcript-segment-renderer { display:block; } [hidden] { display:none !important; } #secondary-inner { width:480px; }</style>
    <script>var ytInitialPlayerResponse = ${JSON.stringify(invalidMetadata ? {} : player)};</script></head><body>
    <div id="movie_player" class="html5-video-player ${ad ? "ad-showing ad-interrupting" : ""}">
      <video class="html5-main-video"></video>
      <button class="ytp-subtitles-button" aria-pressed="false" onclick="window.captionClicks++; this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')!=='true')">CC</button>
    </div>
    <ytd-watch-flexy><div id="secondary-inner"></div></ytd-watch-flexy>
    <ytd-video-description-transcript-section-renderer><button id="show-transcript" aria-label="스크립트 표시">스크립트 표시</button></ytd-video-description-transcript-section-renderer>
    <ytd-engagement-panel-section-list-renderer target-id="engagement-panel-searchable-transcript" visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN" hidden>
      <ytd-engagement-panel-title-header-renderer><div id="visibility-button"><button aria-label="닫기">닫기</button></div></ytd-engagement-panel-title-header-renderer>
      <ytd-transcript-segment-renderer><span class="segment-timestamp">0:00</span><yt-formatted-string>Native caption</yt-formatted-string></ytd-transcript-segment-renderer>
    </ytd-engagement-panel-section-list-renderer>
    <script>
      window.nativeClicks = 0; window.captionClicks = 0;
      document.querySelector('#show-transcript').onclick = () => {
        window.nativeClicks++;
        const panel = document.querySelector('[target-id="engagement-panel-searchable-transcript"]');
        panel.hidden = false;
        panel.setAttribute('visibility','ENGAGEMENT_PANEL_VISIBILITY_EXPANDED');
      };
    </script></body></html>`;
}

test("transcript waits for ads, recovers without opening native UI, and cancels stale work", { timeout: 90_000 }, async t => {
  const profile = await mkdtemp(path.join(os.tmpdir(), "iruda-transcript-ads-"));
  const extensionPath = path.resolve("dist");
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  context.setDefaultTimeout(15_000);
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
    await waitForWatchedCleanup(worker);
    await waitForTranscriptHistoryCleanup(worker);
    const enable = value => worker.evaluate(enabled => chrome.storage.local.set({
      options: { lang: "ko" }, yt_transcript_enabled: enabled,
    }), value);
    await enable(true);

    async function fixture(options = {}) {
      const page = await context.newPage();
      const requests = [];
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("https://www.youtube.com/**", async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (!request.isNavigationRequest()) requests.push(url);
        if (url.pathname === "/api/timedtext") {
          if (options.captionResponse) return options.captionResponse(route, url);
          return route.fulfill({ contentType: "application/json", body: JSON.stringify({ events: [
            { tStartMs: 0, segs: [{ utf8: `${url.searchParams.get("lang")} caption ${url.searchParams.get("v")}` }] },
          ] }) }).catch(() => {});
        }
        const id = url.searchParams.get("v") ?? videoId;
        const body = !request.isNavigationRequest() && options.metadataResponse
          ? options.metadataResponse(id)
          : watchHtml(id, options);
        await route.fulfill({ contentType: "text/html", body }).catch(() => {});
      });
      await page.goto(`https://www.youtube.com/watch?v=${videoId}`);
      const panel = page.locator(panelSelector);
      await panel.waitFor();
      const status = panel.locator(".iruda-transcript-status");
      const endAd = () => page.evaluate(() => document.querySelector("#movie_player").classList.remove("ad-showing", "ad-interrupting"));
      const startAd = () => page.evaluate(() => document.querySelector("#movie_player").classList.add("ad-showing", "ad-interrupting"));
      const waitStatus = message => page.waitForFunction(({ selector, message }) => document.querySelector(`${selector} .iruda-transcript-status`)?.textContent === message, { selector: panelSelector, message }, { timeout: 15_000 });
      const waitCaption = text => panel.locator(".iruda-transcript-line-text").filter({ hasText: text }).waitFor();
      const close = async () => { assert.deepEqual(errors, []); await page.close(); };
      return { page, panel, status, requests, startAd, endAd, waitStatus, waitCaption, close };
    }

    await t.test("preroll delays extraction and retries incomplete post-ad metadata", async () => {
      let metadataRequests = 0;
      const f = await fixture({ ad: true, metadataResponse: id => watchHtml(id, { captions: ++metadataRequests > 1 }) });
      await f.waitStatus(waitingMessage);
      await f.page.evaluate(() => document.querySelector("#movie_player").classList.remove("ad-showing"));
      await f.page.waitForTimeout(700);
      assert.equal(f.requests.length, 0, "no watch or caption requests during ads");
      assert.deepEqual(await f.page.evaluate(() => [window.nativeClicks, window.captionClicks]), [0, 0]);
      await f.endAd();
      await f.waitCaption(`ko caption ${videoId}`);
      assert.equal(metadataRequests, 2, "fresh metadata is retried after the ad transition");
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 0);
      const count = f.requests.length;
      await f.startAd();
      await f.page.waitForTimeout(300);
      assert.match(await f.panel.locator("textarea").inputValue(), /ko caption/);
      await f.endAd();
      await f.page.waitForTimeout(700);
      assert.equal(f.requests.length, count, "an already loaded transcript survives midroll without reloading");
      await f.close();
    });

    await t.test("an ad interrupts an in-flight language request and resumes the same language", async () => {
      let release, started;
      const pending = new Promise(resolve => { started = resolve; });
      let englishRequests = 0;
      const f = await fixture({ captionResponse: async (route, url) => {
        const english = url.searchParams.get("lang") === "en";
        if (english && ++englishRequests === 1) {
          started();
          await new Promise(resolve => { release = resolve; });
        }
        await route.fulfill({ contentType: "application/json", body: JSON.stringify({ events: [
          { tStartMs: 0, segs: [{ utf8: english ? "English recovered" : "Korean ready" }] },
        ] }) }).catch(() => {});
      } });
      await f.waitCaption("Korean ready");
      await f.panel.getByRole("combobox").selectOption("en::en");
      await pending;
      await f.startAd();
      await f.waitStatus(waitingMessage);
      release();
      const count = f.requests.length;
      await f.page.waitForTimeout(500);
      assert.equal(f.requests.length, count);
      assert.equal(await f.panel.locator('[data-action="copy"]').isDisabled(), true);
      await f.endAd();
      await f.waitCaption("English recovered");
      assert.equal(await f.panel.getByRole("combobox").inputValue(), "en::en");
      assert.equal(englishRequests, 2);
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 0);
      await f.close();
    });

    await t.test("ad interruption restores the CC state used to obtain a caption token", async () => {
      let ready = false;
      const f = await fixture({ captionResponse: route => route.fulfill(ready
        ? { contentType: "application/json", body: JSON.stringify({ events: [
          { tStartMs: 0, segs: [{ utf8: "Recovered after token interruption" }] },
        ] }) }
        : { status: 503, body: "Unavailable" }).catch(() => {}) });
      await f.page.waitForFunction(() => document.querySelector(".ytp-subtitles-button")?.getAttribute("aria-pressed") === "true");
      await f.startAd();
      await f.waitStatus(waitingMessage);
      assert.equal(await f.page.locator(".ytp-subtitles-button").getAttribute("aria-pressed"), "false");
      ready = true;
      await f.endAd();
      await f.waitCaption("Recovered after token interruption");
      assert.equal(await f.page.locator(".ytp-subtitles-button").getAttribute("aria-pressed"), "false");
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 0);
      await f.close();
    });

    await t.test("network failure leaves native UI closed; user-opened captions remain readable", async () => {
      const f = await fixture({ captionResponse: route => route.fulfill({ status: 503, body: "Unavailable" }) });
      await f.waitStatus(failedMessage);
      assert.equal(await f.status.getAttribute("data-state"), "error");
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 0);
      assert.equal(await f.page.locator('[target-id="engagement-panel-searchable-transcript"]').isVisible(), false);
      await f.page.locator("#show-transcript").click();
      await f.panel.locator('[data-action="refresh"]').click();
      await f.waitCaption("Native caption");
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 1, "only the user's click opens the native panel");
      assert.equal(await f.page.locator("#iruda-youtube-native-transcript-actions [data-action=copy]").isEnabled(), true);
      await f.close();
    });

    await t.test("known missing captions and failed metadata have distinct messages", async () => {
      const f = await fixture({ captions: false });
      await f.waitStatus(unavailableMessage);
      assert.equal(await f.page.evaluate(() => window.nativeClicks), 0);
      await f.close();
      const broken = await fixture({ invalidMetadata: true, metadataResponse: () => "<html>Incomplete metadata</html>" });
      await broken.waitStatus(failedMessage);
      assert.equal(await broken.page.evaluate(() => window.nativeClicks), 0);
      await broken.close();
    });

    await t.test("disabling during an ad cancels deferred extraction", async () => {
      const f = await fixture({ ad: true });
      await f.waitStatus(waitingMessage);
      await enable(false);
      await f.panel.waitFor({ state: "detached" });
      await f.endAd();
      await f.page.waitForTimeout(1000);
      assert.equal(f.requests.length, 0);
      await enable(true);
      await f.waitCaption(`ko caption ${videoId}`);
      await f.close();
    });

    await t.test("SPA navigation cancels the old video's ad wait", async () => {
      const f = await fixture({ ad: true });
      await f.waitStatus(waitingMessage);
      await f.page.evaluate(id => {
        history.pushState({}, "", `/watch?v=${id}`);
        document.querySelector("#movie_player").classList.remove("ad-showing", "ad-interrupting");
        document.dispatchEvent(new CustomEvent("yt-navigate-finish"));
      }, nextVideoId);
      await f.waitCaption(`ko caption ${nextVideoId}`);
      assert.ok(f.requests.length > 0);
      assert.ok(f.requests.every(url => url.searchParams.get("v") === nextVideoId));
      assert.equal(await f.panel.getAttribute("data-video-id"), nextVideoId);
      await f.close();
    });
  } finally {
    await context.close();
    assert.equal(path.dirname(profile), os.tmpdir());
    assert.ok(path.basename(profile).startsWith("iruda-transcript-ads-"));
    await rm(profile, { recursive: true, force: true });
  }
});
