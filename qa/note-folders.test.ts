import assert from "node:assert/strict";
import test from "node:test";
import {
  NOTE_FOLDERS_REFRESH,
  NOTE_SAVE,
  createNoteFoldersMessageHandler,
  createNoteSaveMessageHandler,
  extractYoutubeVideoIds,
  readNoteFolder,
  safeName,
  videoNote,
  type NoteSaveResult,
} from "../src/lib/note-folders.ts";

test("every common YouTube link form in Markdown marks its video once", () => {
  const note = `---
url: "https://www.youtube.com/watch?v=abcdefghi11"
---
- https://www.youtube.com/watch?v=dQw4w9WgXcQ
- [shared](https://youtube.com/watch?feature=share&v=abcdefghij1)
- <a href="https://www.youtube.com/watch?list=PL1&amp;v=abcdefghij2">html</a>
- https://youtu.be/abcdefghij3.
- https://www.youtube.com/shorts/abcdefghij4?feature=share
- https://www.youtube.com/live/abcdefghij5
- ![embed](https://www.youtube.com/embed/abcdefghij6)
- https://www.youtube-nocookie.com/embed/abcdefghij7
- https://music.youtube.com/watch?v=abcdefghij8
- https://m.youtube.com/watch?v=abcdefghij9
- youtube.com/watch?v=abcdefghi10
- https://youtu.be/abcdefghi12?t=42
- https://www.youtube.com/watch?v=abcdefghi13&t=10s
- again https://www.youtube.com/watch?v=dQw4w9WgXcQ
- https://notyoutube.com/watch?v=zzzzzzzzzz1
- https://www.youtube.com/watch?v=toolongvideoid1
- https://www.youtube.com/playlist?list=PLzzzzzzzzzz
- https://www.youtube.com/@channel
`;
  assert.deepEqual(extractYoutubeVideoIds(note).sort(), [
    "abcdefghi10", "abcdefghi11", "abcdefghi12", "abcdefghi13",
    "abcdefghij1", "abcdefghij2", "abcdefghij3", "abcdefghij4", "abcdefghij5",
    "abcdefghij6", "abcdefghij7", "abcdefghij8", "abcdefghij9", "dQw4w9WgXcQ",
  ]);
});

const file = (name: string, text: string) => ({ kind: "file", name, getFile: async () => ({ text: async () => text }) });
const folder = (name: string, entries: unknown[]) => ({ kind: "directory", name, async *values() { yield* entries; } });

test("a note folder reads only Markdown notes and skips app data folders", async () => {
  const vault = folder("vault", [
    file("a.md", "https://youtu.be/abcdefghij1"),
    file("B.MD", "https://www.youtube.com/watch?v=abcdefghij2"),
    file("c.txt", "https://youtu.be/abcdefghij3"),
    folder(".obsidian", [file("workspace.md", "https://youtu.be/abcdefghij4")]),
    folder(".trash", [file("old.md", "https://youtu.be/abcdefghij5")]),
    folder("node_modules", [file("readme.md", "https://youtu.be/abcdefghij6")]),
    folder("sub", [file("d.md", "https://youtu.be/abcdefghij1 https://youtu.be/abcdefghij7"), file("e.md", "no links")]),
  ]);
  assert.deepEqual(await readNoteFolder(vault as unknown as FileSystemDirectoryHandle), {
    videoIds: ["abcdefghij1", "abcdefghij2", "abcdefghij7"],
    notes: 4,
  });
});

test("only this extension's pages and YouTube tabs can ask for a refresh, at most every 15 seconds", async () => {
  let clock = 100_000, runs = 0, release = () => {};
  const handler = createNoteFoldersMessageHandler(() => {
    runs++;
    return new Promise<void>(resolve => { release = resolve; });
  }, () => clock);
  const responses: unknown[] = [];
  const send = (sender: unknown, type = NOTE_FOLDERS_REFRESH) => handler({ type }, sender, response => responses.push(response));
  const youtube = { frameId: 0, url: "https://www.youtube.com/watch?v=abcdefghij1" };
  const settle = async () => { release(); await new Promise(resolve => setTimeout(resolve, 0)); };

  assert.equal(send(youtube), false);
  assert.equal(runs, 1);
  clock += 20_000;
  send(youtube);
  assert.equal(runs, 1, "a running refresh is not started twice");
  await settle();
  send(youtube);
  assert.equal(runs, 2);
  await settle();
  clock += 5_000;
  send(youtube);
  assert.equal(runs, 2, "refreshes are throttled");
  assert.equal(responses.length, 4);

  clock += 15_000;
  send({ frameId: 2, url: "https://www.youtube.com/embed/abcdefghij1" });
  send({ frameId: 0, url: "https://example.com/" });
  send(youtube, "other");
  assert.equal(runs, 2);
  assert.equal(responses.length, 4, "ignored senders get no answer");
  send({ url: "chrome-extension://pbdkolibcjmadoecjcpedhkbfndaokjf/popup.html" });
  assert.equal(runs, 3);
  await settle();
});

test("a saved video's note is the note Onyx writes when it registers that video", () => {
  assert.equal(videoNote({ id: "dQw4w9WgXcQ", title: "Never *Gonna* [Give]\nYou #1", channel: "Rick \"Astley\"" }, "2026-11-27T00:00:00.000Z"), [
    "---",
    'id: "youtube-dQw4w9WgXcQ"',
    'url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"',
    'channel: "Rick \\"Astley\\""',
    "tags: []",
    'created: "2026-11-27T00:00:00.000Z"',
    "---",
    "",
    "# Never \\*Gonna\\* \\[Give\\] You \\#1",
    "",
    "## 요약",
    "",
    "",
    "",
    "## 내 메모",
    "",
    "",
    "",
  ].join("\n"));
  assert.equal(safeName('a/b:c*?"<>|d'), "a_b_c______d");
  assert.equal(safeName("Ends with dots. . "), "Ends with dots");
  assert.equal(safeName("CON"), "_CON");
  assert.equal(safeName("lpt1.txt"), "_lpt1.txt");
  assert.equal(safeName(""), "제목 없음");
  assert.equal(safeName("가".repeat(100)), "가".repeat(80));
});

test("YouTube tabs save their video as a note; with no folder to write to, the folder tab opens", async () => {
  let result: NoteSaveResult = { ok: true, saved: true }, thrown: unknown = null, opened = 0;
  const saved: unknown[] = [], responses: unknown[] = [];
  const handler = createNoteSaveMessageHandler(async video => {
    saved.push(video);
    if (thrown) throw thrown;
    return result;
  }, () => { opened++; });
  const youtube = { frameId: 0, url: "https://www.youtube.com/watch?v=abcdefghij1" };
  const send = (video: unknown, sender: unknown = youtube, type = NOTE_SAVE) => handler({ type, video }, sender, response => responses.push(response));
  const flush = () => new Promise(resolve => setTimeout(resolve, 0));

  assert.equal(send({ id: "abcdefghij1", title: "  A title  ", channel: "A channel" }), true, "the answer comes after the write");
  await flush();
  assert.deepEqual(saved, [{ id: "abcdefghij1", title: "A title", channel: "A channel" }]);
  assert.deepEqual(responses, [{ ok: true, saved: true }]);
  assert.equal(opened, 0);

  result = { ok: false, error: "no_folder" };
  send({ id: "abcdefghij2", title: 42 });
  await flush();
  assert.deepEqual(saved.at(-1), { id: "abcdefghij2", title: "abcdefghij2", channel: "" }, "a missing title falls back to the id");
  assert.equal(opened, 1);
  result = { ok: false, error: "prompt" };
  send({ id: "abcdefghij2" });
  await flush();
  assert.equal(opened, 2);
  result = { ok: false, error: "failed" };
  send({ id: "abcdefghij2" });
  await flush();
  assert.equal(opened, 2, "a failed write does not send the user to the folder tab");
  thrown = new DOMException("Lost access", "NotAllowedError");
  send({ id: "abcdefghij2" });
  await flush();
  assert.deepEqual(responses.at(-1), { ok: false, error: "prompt" });
  assert.equal(opened, 3);

  const count = saved.length;
  assert.equal(send({ id: "not-an-id" }), false);
  assert.deepEqual(responses.at(-1), { ok: false, error: "failed" });
  send({ id: "abcdefghij3" }, { frameId: 0, url: "https://example.com/" });
  send({ id: "abcdefghij3" }, { frameId: 1, url: "https://www.youtube.com/embed/abcdefghij3" });
  send({ id: "abcdefghij3" }, youtube, NOTE_FOLDERS_REFRESH);
  await flush();
  assert.equal(saved.length, count, "only valid videos from trusted senders are saved");
});
