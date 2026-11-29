import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

// An automated browser cannot hand a real local folder to the picker, so the page's picker returns a folder
// from the extension's origin-private file system. Everything after the picker is the shipped code path.
test('a connected note folder bookmarks the videos its Markdown notes link to', { timeout: 90000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-note-folders-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true,
    viewport: { width: 1100, height: 800 }, args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' } }));
    const card = (id, shorts = false) => `<ytd-video-renderer><ytd-thumbnail><a id="thumbnail" href="${shorts ? `/shorts/${id}` : `/watch?v=${id}`}"><img alt="${id}"></a></ytd-thumbnail><h3>${id}</h3></ytd-video-renderer>`;
    await context.route('https://www.youtube.com/**', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html><head><style>
      ytd-video-renderer, ytd-thumbnail, a#thumbnail { display:block; width:280px; height:158px; } img { width:100%; height:100%; }
      </style></head><body><main id="cards">${card('AAAAAAAAAAA')}${card('BBBBBBBBBBB', true)}${card('CCCCCCCCCCC')}${card('DDDDDDDDDDD')}</main></body></html>` }));

    const folders = await context.newPage();
    const errors = [];
    folders.on('pageerror', error => errors.push(error.message));
    await folders.addInitScript(() => {
      window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
    });
    await folders.goto(`${origin}/note-folders.html`);
    await folders.evaluate(async () => {
      const write = async (folder, name, text) => {
        const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
        await writable.write(text);
        await writable.close();
      };
      const vault = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
      await write(vault, 'Onyx note.md', '---\nurl: "https://www.youtube.com/watch?v=AAAAAAAAAAA"\n---\n# Onyx');
      await write(await vault.getDirectoryHandle('sub', { create: true }), 'short.md', 'See https://youtube.com/shorts/BBBBBBBBBBB');
      await write(await vault.getDirectoryHandle('.obsidian', { create: true }), 'workspace.md', 'https://youtu.be/CCCCCCCCCCC');
      await write(vault, 'links.txt', 'https://youtu.be/CCCCCCCCCCC');
    });
    await folders.getByText('아직 연결한 폴더가 없습니다.').waitFor();
    // The desktop app is opt-in: until its permission is granted the page only offers to connect it.
    await folders.locator('[data-note-app="none"]').getByRole('button', { name: '앱 연결', exact: true }).waitFor();
    await folders.getByRole('button', { name: '폴더 연결', exact: true }).click();
    await folders.locator('[data-note-folder="vault"]').getByText('영상 2개 · 노트 2개').waitFor();
    const stored = await worker.evaluate(() => chrome.storage.local.get(['yt_iruda_note_index_v1', 'yt_registration_enabled']));
    assert.deepEqual(stored.yt_iruda_note_index_v1.videoIds, ['AAAAAAAAAAA', 'BBBBBBBBBBB']);
    assert.equal(stored.yt_registration_enabled, true, 'connecting a folder turns the bookmarks on');

    const page = await context.newPage();
    await page.goto('https://www.youtube.com/results?search_query=notes');
    const ribbon = index => page.locator('#cards a#thumbnail').nth(index).locator('.iruda-youtube-register-ribbon');
    await ribbon(0).waitFor();
    await ribbon(1).waitFor();
    assert.equal(await ribbon(2).count(), 0, '.obsidian and non-Markdown files are not notes');
    assert.equal(await ribbon(3).count(), 0);
    assert.equal(await ribbon(0).getAttribute('aria-label'), '노트에 있는 영상');

    // A note written later shows up once an extension page re-reads the folders.
    await folders.evaluate(async () => {
      const vault = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault');
      const writable = await (await vault.getFileHandle('new.md', { create: true })).createWritable();
      await writable.write('[clip](https://youtu.be/DDDDDDDDDDD?t=3)');
      await writable.close();
    });
    const popup = await context.newPage();
    await popup.goto(`${origin}/popup.html`);
    await popup.locator('.youtube-popup__notes[data-state="ready"]').getByText('노트 영상 3개').waitFor();
    await ribbon(3).waitFor();

    await folders.getByRole('button', { name: '연결 해제: vault', exact: true }).click();
    await folders.getByText('아직 연결한 폴더가 없습니다.').waitFor();
    await page.waitForFunction(() => !document.querySelector('.iruda-youtube-register-ribbon'));
    await popup.locator('.youtube-popup__notes[data-state="none"]').getByText('노트 폴더 연결').waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});

test('a first install opens the folder tab, and the watch page saves its video as an Onyx note', { timeout: 90000 }, async () => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'iruda-note-save-'));
  const extension = path.resolve('dist');
  const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true,
    viewport: { width: 1100, height: 800 }, args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`] });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const origin = `chrome-extension://${new URL(worker.url()).host}`;
    const folderTabs = () => context.pages().filter(page => page.url() === `${origin}/note-folders.html`);
    const waitForFolderTabs = async count => {
      for (let i = 0; i < 100 && folderTabs().length < count; i++) await new Promise(resolve => setTimeout(resolve, 100));
      assert.equal(folderTabs().length, count);
    };
    await waitForFolderTabs(1);
    await worker.evaluate(() => chrome.storage.local.set({ options: { lang: 'ko' }, yt_registration_enabled: true }));

    const id = 'dQw4w9WgXcQ';
    const oembed = [];
    await context.route('https://www.youtube.com/**', route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/oembed') {
        oembed.push(url.searchParams.get('url'));
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ title: 'Never Gonna: Give *You* Up', author_name: 'Rick Astley' }) });
      }
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><html><head><title>Never - YouTube</title><style>
        a#thumbnail { display:block; width:280px; height:158px; }
        </style></head><body><ytd-watch-metadata><div id="top-level-buttons-computed"><button>좋아요</button></div></ytd-watch-metadata>
        <main id="cards"><ytd-video-renderer><a id="thumbnail" href="/watch?v=${id}"><img alt=""></a></ytd-video-renderer></main></body></html>` });
    });
    const watch = await context.newPage();
    const errors = [];
    watch.on('pageerror', error => errors.push(error.message));
    await watch.goto(`https://www.youtube.com/watch?v=${id}`);
    const save = watch.locator('#top-level-buttons-computed > #iruda-youtube-note-save');
    await save.getByText('노트에 저장').waitFor();

    // Nothing to write to yet: the folder tab opens again and the button says why.
    await save.click();
    await save.getByText('노트 폴더 확인 필요').waitFor();
    await waitForFolderTabs(2);
    const folders = folderTabs()[1];
    await folders.evaluate(() => {
      window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
    });
    await folders.getByRole('button', { name: '폴더 연결', exact: true }).click();
    await folders.locator('[data-note-folder="vault"]').getByText('영상 0개 · 노트 0개').waitFor();

    await watch.bringToFront();
    await save.click();
    await save.getByText('노트에 있음').waitFor();
    assert.equal(await save.getAttribute('aria-disabled'), 'true');
    assert.deepEqual(oembed, [`https://www.youtube.com/watch?v=${id}`, `https://www.youtube.com/watch?v=${id}`]);
    await watch.locator('#cards a#thumbnail .iruda-youtube-register-ribbon').waitFor();

    const readNotes = () => folders.evaluate(async () => {
      let folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault');
      for (const name of ['노트', '미분류', 'Rick Astley']) folder = await folder.getDirectoryHandle(name);
      const notes = {};
      for await (const [name, handle] of folder.entries()) notes[name] = await (await handle.getFile()).text();
      return notes;
    });
    const notes = await readNotes();
    assert.deepEqual(Object.keys(notes), ['Never Gonna_ Give _You_ Up [dQw4w9WgXcQ].md']);
    assert.match(Object.values(notes)[0], /^---\nid: "youtube-dQw4w9WgXcQ"\nurl: "https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ"\nchannel: "Rick Astley"\ntags: \[\]\ncreated: "\d{4}-\d\d-\d\dT[^"]+Z"\n---\n\n# Never Gonna: Give \\\*You\\\* Up\n\n## 요약\n\n\n\n## 내 메모\n\n\n$/);

    // A saved video stays one note.
    await save.dispatchEvent('click');
    await new Promise(resolve => setTimeout(resolve, 500));
    assert.deepEqual(Object.keys(await readNotes()), ['Never Gonna_ Give _You_ Up [dQw4w9WgXcQ].md']);
    const index = (await worker.evaluate(() => chrome.storage.local.get('yt_iruda_note_index_v1'))).yt_iruda_note_index_v1;
    assert.deepEqual(index.videoIds, [id]);
    assert.equal(index.folders[0].notes, 1);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
