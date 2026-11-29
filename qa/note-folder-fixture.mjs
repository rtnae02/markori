// Automation cannot pick a real local folder, so the folder page's picker returns an origin-private
// folder. Everything after the picker is the shipped path, so the service worker can re-read it too.
export async function connectNoteFolder(context, origin, notes) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
  });
  await page.goto(`${origin}/note-folders.html`);
  await writeNotes(page, notes);
  await page.getByRole('button', { name: /^(폴더 연결|Connect folder)$/ }).click();
  await page.locator('[data-note-folder="vault"]').waitFor();
  // Connecting also turns the bookmarks on; wait so a test's own setting is not overwritten.
  await page.waitForFunction(async () => (await chrome.storage.local.get('yt_registration_enabled')).yt_registration_enabled === true);
  return page;
}

/** Writes (or with `null`, deletes) notes in the connected folder; reload the folder page to re-read it. */
export async function writeNotes(page, notes) {
  await page.evaluate(async notes => {
    const vault = await (await navigator.storage.getDirectory()).getDirectoryHandle('vault', { create: true });
    for (const [name, text] of Object.entries(notes)) {
      if (text === null) { await vault.removeEntry(name); continue; }
      const writable = await (await vault.getFileHandle(name, { create: true })).createWritable();
      await writable.write(text);
      await writable.close();
    }
  }, notes);
}

export const videoNote = ids => ids.map(id => `- https://www.youtube.com/watch?v=${id}`).join('\n');
