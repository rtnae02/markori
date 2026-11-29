import type { YoutubeTranscriptItem } from './transcript-model';
import {
  activeTranscriptRow, transcriptTimestamp,
  type TranscriptTrackOption,
} from './transcript-reader-model';

export function createTranscriptReader(options: {
  videoId: string;
  language: 'ko' | 'en';
  preview: HTMLTextAreaElement;
  changeTrack: (id: string) => void;
}) {
  const ko = options.language === 'ko';
  const controller = new AbortController(), signal = controller.signal;
  const copy = ko ? {
    read: '자막 읽기', preview: '복사 미리보기',
    tracks: '자막 언어', native: 'YouTube 기본 자막', auto: '자동 생성', manual: '제공 자막',
    follow: '재생 따라가기', paused: '따라가기 재개',
    empty: '자막을 불러오면 여기에 표시됩니다.', jump: '부터 재생 위치 이동',
  } : {
    read: 'Read transcript', preview: 'Copy preview',
    tracks: 'Caption language', native: 'YouTube default transcript', auto: 'Auto-generated', manual: 'Provided captions',
    follow: 'Follow playback', paused: 'Resume following',
    empty: 'Captions will appear here after loading.', jump: 'Seek to',
  };

  const root = document.createElement('div');
  root.className = 'iruda-transcript-reader';
  const toolbar = document.createElement('div');
  toolbar.className = 'iruda-transcript-reader-toolbar';
  function button(text: string) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    return element;
  }
  const read = button(copy.read), previewButton = button(copy.preview);
  const modes = document.createElement('div');
  modes.className = 'iruda-transcript-reader-modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', ko ? '자막 보기 방식' : 'Transcript view');
  modes.append(read, previewButton);
  const select = document.createElement('select');
  select.setAttribute('aria-label', copy.tracks);
  select.className = 'iruda-transcript-language';
  toolbar.append(modes);
  const follow = button(copy.follow);
  follow.className = 'iruda-transcript-follow';
  follow.setAttribute('aria-pressed', 'true');
  toolbar.append(follow);
  const list = document.createElement('div');
  list.className = 'iruda-transcript-lines';
  list.setAttribute('role', 'list');
  list.setAttribute('aria-label', copy.read);
  list.tabIndex = 0;
  const empty = document.createElement('p');
  empty.textContent = copy.empty;
  list.append(empty);
  options.preview.id = 'iruda-transcript-copy-preview';
  options.preview.hidden = true;
  options.preview.setAttribute('aria-label', copy.preview);
  list.id = 'iruda-transcript-reader-lines';
  read.setAttribute('aria-controls', list.id);
  previewButton.setAttribute('aria-controls', options.preview.id);
  root.append(toolbar, list, options.preview);
  let items: readonly YoutubeTranscriptItem[] = [], rows: HTMLElement[] = [];
  let active = -1, following = true, busy = true;
  function setMode(isPreview: boolean) {
    list.hidden = isPreview;
    follow.hidden = isPreview;
    options.preview.hidden = !isPreview;
    read.setAttribute('aria-pressed', String(!isPreview));
    previewButton.setAttribute('aria-pressed', String(isPreview));
    if (!isPreview && following && !busy) scrollRow(rows[active]);
  }
  read.addEventListener('click', () => setMode(false), { signal });
  previewButton.addEventListener('click', () => setMode(true), { signal });
  setMode(false);
  function pauseFollowing() {
    following = false;
    follow.textContent = copy.paused;
    follow.setAttribute('aria-pressed', 'false');
  }
  function scrollRow(row: HTMLElement | undefined) {
    if (!row || list.hidden)
      return;
    const box = row.getBoundingClientRect(), viewport = list.getBoundingClientRect();
    if (box.top < viewport.top || box.bottom > viewport.bottom)
      list.scrollTop += box.top - viewport.top - Math.max(0, (list.clientHeight - box.height) / 2);
  }
  function video() {
    if (new URL(location.href).searchParams.get('v') !== options.videoId)
      return null;
    return document.querySelector<HTMLVideoElement>('#movie_player video, ytd-player video, video.html5-main-video') ?? document.querySelector<HTMLVideoElement>('video');
  }
  function updateTime() {
    const player = video(), index = player ? activeTranscriptRow(items, player.currentTime * 1000) : -1;
    if (index !== active) {
      rows[active]?.removeAttribute('aria-current');
      rows[active]?.classList.remove('is-current');
      active = index;
      rows[active]?.setAttribute('aria-current', 'true');
      rows[active]?.classList.add('is-current');
      if (following && !busy && !document.getSelection()?.toString())
        scrollRow(rows[active]);
    }
  }
  follow.addEventListener('click', () => {
    if (following) {
      pauseFollowing();
    } else {
      following = true;
      follow.textContent = copy.follow;
      follow.setAttribute('aria-pressed', 'true');
      scrollRow(rows[active]);
    }
  }, { signal });
  for (const event of ['wheel', 'touchstart', 'pointerdown']) {
    list.addEventListener(event, pauseFollowing, { signal, passive: true });
  }
  list.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) {
      pauseFollowing();
    }
  }, { signal });
  const onTime = (event: Event) => {
    if (event.target === video()) updateTime();
  };
  for (const event of ['timeupdate', 'seeked', 'loadedmetadata']) {
    document.addEventListener(event, onTime, { capture: true, signal });
  }

  select.addEventListener('change', () => options.changeTrack(select.value), { signal });
  function setTracks(tracks: TranscriptTrackOption[], id: string | null) {
    const values = [{ id: '', label: copy.native }, ...tracks.map(track => ({ id: track.id, label: `${track.label || track.languageCode} · ${track.automatic ? copy.auto : copy.manual}` }))];
    const signature = JSON.stringify(values);
    if (select.dataset.options !== signature) {
      select.replaceChildren(...values.map(value => { const option = document.createElement('option'); option.value = value.id; option.textContent = value.label; return option; }));
      select.dataset.options = signature;
    }
    select.value = id ?? '';
    select.disabled = tracks.length === 0;
  }
  function setBusy(value: boolean) {
    busy = value;
    root.setAttribute('aria-busy', String(value));
    follow.disabled = value || !items.length;
    list.querySelectorAll<HTMLButtonElement>('button').forEach(button => { button.disabled = value; });
    if (!value && following && !document.getSelection()?.toString())
      scrollRow(rows[active]);
  }
  function setItems(nextItems: readonly YoutubeTranscriptItem[]) {
    if (items === nextItems)
      return;
    items = nextItems;
    active = -1;
    rows = [];
    const fragment = document.createDocumentFragment();
    items.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'iruda-transcript-line';
      row.setAttribute('role', 'listitem');
      row.dataset.index = String(index);
      const time = button(transcriptTimestamp(item.startMs));
      time.className = 'iruda-transcript-time';
      time.setAttribute('aria-label', ko ? `${time.textContent}${copy.jump}` : `${copy.jump} ${time.textContent}`);
      time.addEventListener('click', () => { const player = video(); if (!busy && player) {
        player.currentTime = item.startMs / 1000;
        updateTime();
      } });
      const text = document.createElement('span');
      text.className = 'iruda-transcript-line-text';
      text.textContent = item.text;
      row.append(time, text);
      rows.push(row);
      fragment.append(row);
    });
    if (!items.length)
      fragment.append(empty);
    list.replaceChildren(fragment);
    list.scrollTop = 0;
    setBusy(busy);
    updateTime();
  }
  setTracks([], null);
  setBusy(true);
  return { root, languageSelect: select, setItems, setTracks, setBusy, dispose() { controller.abort(); select.remove(); root.remove(); rows = []; items = []; } };
}
export const TRANSCRIPT_READER_CSS = `
  #iruda-youtube-transcript-panel .iruda-transcript-reader { font:13px/1.55 "Pretendard Variable",Pretendard,Roboto,Arial,sans-serif; color:var(--iruda-transcript-text); min-width:0; padding-bottom:10px; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader [hidden] { display:none !important; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader-toolbar { display:flex; align-items:center; flex-wrap:wrap; padding:12px 0 10px; gap:8px; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader-modes { display:flex; gap:2px; padding:3px; border:1px solid var(--iruda-transcript-border); border-radius:10px; background:var(--iruda-transcript-raised); max-width:100%; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader button, #iruda-youtube-transcript-panel .iruda-transcript-language { font:inherit; color:inherit; background:var(--iruda-transcript-surface); border:1px solid var(--iruda-transcript-border); border-radius:7px; min-height:32px; padding:5px 9px; box-sizing:border-box; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader button { cursor:pointer; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader button:hover:not(:disabled) { background:var(--iruda-transcript-hover); }
  #iruda-youtube-transcript-panel .iruda-transcript-reader-modes button { background:transparent; border-color:transparent; min-height:30px; font-size:12px; font-weight:600; padding:4px 11px; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader-modes button[aria-pressed="true"] { background:var(--iruda-transcript-accent); color:var(--iruda-transcript-on-accent); box-shadow:0 1px 3px #0001; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader .iruda-transcript-follow { display:flex; align-items:center; gap:6px; margin-inline-start:auto; border-color:transparent; font-size:11px; padding-inline:4px; background:transparent; color:var(--iruda-transcript-muted); }
  #iruda-youtube-transcript-panel .iruda-transcript-follow::before { content:''; width:7px; height:7px; border:1px solid var(--iruda-transcript-muted); border-radius:50%; flex-shrink:0; }
  #iruda-youtube-transcript-panel .iruda-transcript-follow[aria-pressed="true"]::before { border-color:var(--iruda-transcript-accent); background:var(--iruda-transcript-accent); }
  #iruda-youtube-transcript-panel .iruda-transcript-reader button:disabled, #iruda-youtube-transcript-panel .iruda-transcript-language:disabled { opacity:.5; cursor:default; }
  #iruda-youtube-transcript-panel .iruda-transcript-reader button:focus-visible, #iruda-youtube-transcript-panel .iruda-transcript-language:focus-visible, #iruda-youtube-transcript-panel .iruda-transcript-lines:focus-visible { outline:2px solid var(--iruda-transcript-accent); outline-offset:2px; }
  #iruda-youtube-transcript-panel .iruda-transcript-language { margin-inline-start:auto; max-width:100%; width:190px; min-width:0; min-height:36px; font:12px/1.4 "Pretendard Variable",Pretendard,Roboto,Arial,sans-serif; color:var(--iruda-transcript-text); text-overflow:ellipsis; cursor:pointer; }
  #iruda-youtube-transcript-panel .iruda-transcript-lines { height:320px; min-height:160px; max-height:60vh; overflow:auto; resize:vertical; border:1px solid var(--iruda-transcript-border); border-radius:9px; background:var(--iruda-transcript-surface); overscroll-behavior:contain; scrollbar-color:var(--iruda-transcript-border) transparent; scrollbar-width:thin; }
  #iruda-youtube-transcript-panel .iruda-transcript-lines > p { padding:12px; color:var(--iruda-transcript-muted); }
  #iruda-youtube-transcript-panel .iruda-transcript-line { display:grid; grid-template-columns:max-content minmax(0,1fr); align-items:start; gap:10px; padding:5px 10px 5px 8px; min-height:42px; border-inline-start:3px solid transparent; border-bottom:1px solid var(--iruda-transcript-border); }
  #iruda-youtube-transcript-panel .iruda-transcript-line:last-child { border-bottom:0; }
  #iruda-youtube-transcript-panel .iruda-transcript-line:hover { background:var(--iruda-transcript-raised); }
  #iruda-youtube-transcript-panel .iruda-transcript-line .iruda-transcript-time { background:var(--iruda-transcript-raised); border-color:transparent; color:var(--iruda-transcript-muted); font-variant-numeric:tabular-nums; font-size:11px; font-weight:500; min-height:30px; min-width:52px; padding:5px 7px; }
  #iruda-youtube-transcript-panel .iruda-transcript-line-text { padding-block:3px; font-size:15px; line-height:1.6; overflow-wrap:anywhere; user-select:text; }
  #iruda-youtube-transcript-panel .iruda-transcript-line.is-current { border-inline-start-color:var(--iruda-transcript-current); background:var(--iruda-transcript-raised); }
  #iruda-youtube-transcript-panel .iruda-transcript-line.is-current .iruda-transcript-time { background:var(--iruda-transcript-accent); color:var(--iruda-transcript-on-accent); }
  @container iruda-transcript (max-width: 380px) {
    #iruda-youtube-transcript-panel .iruda-transcript-reader-toolbar { gap:4px; }
    #iruda-youtube-transcript-panel .iruda-transcript-reader-modes button { padding-inline:8px; font-size:11px; }
    #iruda-youtube-transcript-panel .iruda-transcript-line { gap:7px; padding-inline:6px; }
    #iruda-youtube-transcript-panel .iruda-transcript-line-text { font-size:14px; }
  }
  @media (pointer: coarse) {
    #iruda-youtube-transcript-panel .iruda-transcript-reader button, #iruda-youtube-transcript-panel .iruda-transcript-line .iruda-transcript-time, #iruda-youtube-transcript-panel .iruda-transcript-language { min-height:44px; }
  }
`;
