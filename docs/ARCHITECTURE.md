# Iruda Extension Architecture

> 현재 구현 기준: 2026년 9월 1일

## 1. 범위

Iruda Extension은 `Vite + React + TypeScript`로 빌드하는 Chrome/Edge Manifest V3 Toolbar Popup 셸이다.
현재 제품은 재사용 가능한 셸, 선택형 노트 북마크·
Shorts To Watch·Clean·Screenshot·Transcript 기능을 제공한다. 노트 북마크는 사용자가 연결한
Markdown 노트 폴더(Obsidian 보관함, 이루다 노트 앱 보관함)의 YouTube URL을 읽어 썸네일에 표시한다.
과거 캘린더·플래너·사용 리포트 기능과 Desktop Native Host 기반 앱 등록·Noted 연동은 포함하지 않는다.

배포 권한은 `storage` 하나로 제한한다.

- `storage`: Toolbar Popup·YouTube content runtime이 표시 설정과 기능 데이터를 공유

노트 폴더 접근은 Manifest 권한이 아니라 File System Access API의 폴더 선택으로 사용자가 폴더마다 허용한다.
`optional_permissions`는 유튜브_노트 앱 연결용 `nativeMessaging` 하나다. `host_permissions`, `optional_host_permissions`, `identity`, `scripting`은 선언하지 않으며 `web_accessible_resources`는 없다. 정적 content script는 YouTube만 주입한다.

일반 웹페이지 URL 등록(URL to Iruda)은 제거했다.

## 2. Runtime과 배포 surface

| Surface | Entry | Owner | 책임 |
| --- | --- | --- | --- |
| Service Worker | `src/background.ts` | background runtime | YouTube 탭의 노트 폴더 refresh 요청 처리와 단건 Transcript 임시 탭 조정 |
| Toolbar Popup | `popup.html` → `src/main.tsx` | React Toolbar Popup | 노트 폴더 상태, 영상 선택 action, 다섯 YouTube 기능의 on/off, 노트 북마크 세부 설정, 설정 메뉴 진입; width 360px, max-height 580px |
| Settings Menu | Toolbar Popup 안의 `src/components/settings-popover.tsx` | `src/extension-settings.tsx` | 노트 북마크·Clean 세부 옵션, 테마·언어·지원 링크와 라이선스 새 탭 진입 |
| Note Folders | `note-folders.html` → `src/note-folders-main.tsx` | `src/note-folders-page.tsx` | 노트 폴더 연결·접근 재허용·연결 해제를 별도 탭에서 제공 |
| Open-source Licenses | `licenses.html` → `src/licenses-main.tsx` | `src/licenses-page.tsx` | 생성된 라이선스 고지·전문을 별도 탭에 표시 |
| YouTube Content Runtime | `src/plugins/youtube/content-script.ts` → `content-scripts/youtube.js` | YouTube host integration | 다섯 toggle 기능, transcript message bridge와 YouTube top-frame DOM 통합 |
| Manifest source | `public/manifest.json` | build source | 권한, entry point, icon과 locale 선언 |
| Web Store package | `dist` → ZIP | release scripts | 검증된 root-level Chrome Web Store 배포물 |

Toolbar Popup은 하나의 React root다. 기능별 설정과 셸 설정은 같은 root의 버튼에 정렬한 non-modal popover로 표시하고 `ExtensionOptions`, theme runtime, UI language, Pretendard font와 전역 CSS 계약을 공유한다. `options.html`과 별도 Options entry는 제거했다.

이전 Home·Side Rail component는 현재 entry에 mount하지 않는다. 팝업은 로그인이나 권한 요청을 시작하지 않는다. 열릴 때 연결한 노트 폴더를 한 번 다시 읽고 상단에 상태를 표시한다. 노트 북마크 설정에서 폴더 목록·연결 해제·앱 연결을 하고, 폴더 연결·재허용만 `note-folders.html` 탭으로 보낸다.

## 3. Module owner

| 영역 | Owner |
| --- | --- |
| Manifest와 최소 권한 | `public/manifest.json` |
| Service Worker lifecycle | `src/background.ts` |
| Toolbar Popup 조합 | `src/App.tsx`, `src/popup.css` |
| Settings Menu 조합과 화면 상태 | `src/extension-settings.tsx` |
| Chrome UI capability Adapter | `src/lib/extension.ts` |
| 제거된 로그인 session 정리 | `src/lib/retired-auth-cleanup.ts` |
| 노트 폴더 연결·읽기·URL 추출·index 발행·refresh message | `src/lib/note-folders.ts` |
| 노트 폴더 탭·Popup 상태 | `src/note-folders-page.tsx`, `src/components/note-folder-status.tsx` |
| YouTube 임시 탭 transcript 추출 | `src/lib/youtube-transcript-extraction.ts` |
| 과거 자막 복사 기록 일회성 정리 | `src/lib/youtube-transcript-history-cleanup.ts` |
| YouTube Plugins surface | `src/pages/youtube-page.tsx` |
| YouTube 기능 설정 | `src/plugins/youtube/preferences.ts`, `preferences-model.ts` |
| YouTube content lifecycle | `src/plugins/youtube/content-script.ts` |
| 제거된 YouTube Watch 데이터 정리 | `src/lib/youtube-watched-cleanup.ts` |
| YouTube Shorts To Watch | `src/plugins/youtube/runtime/shorts-to-watch.ts` |
| YouTube Clean | `src/plugins/youtube/runtime/clean.ts` |
| YouTube Screenshot | `src/plugins/youtube/runtime/screenshot.ts` |
| YouTube Transcript | `src/plugins/youtube/runtime/transcript.ts`, `transcript-reader.ts`, `transcript-reader-model.ts`, `transcript-model.ts`, `transcript-settings-model.ts`, `transcript-filename.ts` |
| YouTube transcript export bridge | `src/plugins/youtube/runtime/transcript-bridge.ts` |
| YouTube content storage·normalization | `src/plugins/youtube/runtime/chrome.ts`, `model.ts` |
| 저장 옵션과 동기화 | `src/theme/preferences.ts` |
| theme mode 투영과 system listener | `src/theme/runtime.ts` |
| 실제 light/dark CSS 변수 값 | `src/theme/design-tokens.ts` |
| 초기 렌더 전 theme CSS 생성 | `scripts/generate-theme-css.mjs`, `src/theme/generated-startup-theme.css` |
| 공용 typography와 Tailwind source 경계 | `src/index.css` |
| React UI language messages | `src/i18n/messages.ts` |
| Manifest locale source | `public/_locales/<locale>/messages.json` |
| 공용 primitive | `src/components/ui` |
| Overlay scroll behavior | `src/components/overlay-scroll-area.tsx`, `.css` |
| 라이선스 runtime 데이터 로드 | `src/licenses.ts` |
| 라이선스 생성 | `scripts/generate-licenses.mjs` |
| icon 생성 | `scripts/generate-icons.mjs` |
| build entry와 output shape | `vite.config.ts` |
| root loader mirror | `scripts/sync-root-loader.mjs` |
| Web Store ZIP 검증·생성 | `scripts/package-web-store.mjs` |

## 4. 허용되는 의존 방향

```text
HTML entry
  → React bootstrap
    → Toolbar Popup App → SettingsDialog / ExtensionSettings
      → shared UI / messages / theme preferences
        → Chrome Adapter

Note Folders 탭 / Toolbar Popup / Service Worker
  → src/lib/note-folders.ts (Web Lock `iruda-note-folders`)
    → IndexedDB `iruda-note-folders`의 폴더 handle → 사용자가 고른 Markdown 폴더(기존 파일 읽기, 새 노트 쓰기)
    → Chrome storage `yt_iruda_note_index_v1` 발행

YouTube Content Runtime
  → `yt_iruda_note_index_v1` 읽기·구독 → 썸네일 노트 북마크
  → `iruda.noteFolders.refresh` message → Service Worker (15초 throttle)
  → `노트에 저장` → `iruda.noteFolders.save` message → Service Worker가 새 노트 작성

Manifest YouTube match
  → fixed classic content script
    → Note Bookmarks / Shorts To Watch / Clean / Screenshot / Transcript lifecycle
      → YouTube DOM + Chrome storage

Shorts Transcript copy
  → Service Worker message
    → inactive YouTube watch tab
      → Transcript copy output export
        → original Shorts clipboard write + temporary tab cleanup

Service Worker 시작
  → retired-auth-cleanup
    → 이전 로그인 전용 IndexedDB 삭제

theme runtime
  → design tokens

build scripts
  → source manifest / source icons / package lock
  → generated files / dist / release ZIP
```

- React component는 `chrome.*`를 직접 호출하지 않고 `src/lib/extension.ts` 또는 capability owner를
  사용한다.
- 로그인·OAuth·Supabase 통신을 제공하지 않는다. 이전 private auth database 삭제는 Service Worker가 소유한다.

- Service Worker는 renderer lifecycle과 분리된 runtime이므로 `src/background.ts`가 필요한
  `chrome.runtime` message listener를 직접 소유한다. 툴바 팝업 진입은 Manifest의 `action.default_popup`이 선언하며 Side Panel API를 호출하지 않는다.
- 폴더 handle·IndexedDB·index 발행은 `src/lib/note-folders.ts`가 소유한다. YouTube content runtime은
  발행한 index만 읽으며 폴더 handle에 접근하지 않는다.
- Theme preference는 Chrome storage와 local fallback의 차이를 숨기고 UI에는 정규화된
  `ExtensionOptions`만 제공한다.
- UI module은 build script, source Manifest 또는 Service Worker를 import하지 않는다.
- Toolbar Popup과 Settings Menu가 실제로 공유하는 표현 정책만 공용 primitive 또는 theme owner로 올린다.
- YouTube React surface는 기능 설정 owner만 호출한다. 실제 host-page DOM과 same-origin 요청은
  YouTube content runtime에 머문다.
- YouTube content runtime은 `www.youtube.com` top frame만 허용하고 broad host access,
  `chrome.scripting` 또는 web-accessible resource를 사용하지 않는다. 썸네일의 자막 작업 버튼은 제거했다. Shorts 복사만 기존 export bridge와 same-origin 추출 경로를 사용한다.

## 5. 주요 데이터 흐름

### 5.1 시작과 옵션 복원

1. `src/main.tsx`는 Toolbar Popup component를 선택하고,
   `src/bootstrap.tsx`가 root 확인·옵션 복원·pre-mount theme·React mount를 공통 소유한다.
2. Chrome 환경에서는 `chrome.storage.local["options"]`를 우선 읽는다.
3. Chrome storage를 사용할 수 없는 개발 환경에서는 `localStorage["iruda-shell-options"]`를 사용한다.
4. 읽은 값은 `themeMode`, `railTooltips`, `lang`의 허용 범위로 정규화한다.
5. React mount 전에 `applyThemeMode()`가 root theme class, data attribute와 CSS 변수를 투영한다.
6. 각 React root는 storage 변경을 구독하여 다른 surface의 변경을 반영한다.

Chrome storage가 있는 환경에서는 이것이 공유 저장소이고 localStorage는 fallback 겸 local mirror다.

### 5.2 옵션 변경

Settings Menu는 저장 완료 후 화면 상태를 갱신하며 `saveExtensionOptions()`에 변경 patch를 전달한다. 저장 owner는
현재 값을 다시 읽고 정규화한 전체 옵션을 Chrome storage와 local mirror에 쓴다. Toolbar Popup과 Settings Menu
Page의 subscription이 변경된 옵션을 수신한다.

### 5.3 Theme

`themeMode`는 `light | dark | system`이다. `system`은
`prefers-color-scheme`을 관찰한다. Theme runtime은 document root의 `.dark`, `color-scheme`,
`data-theme-mode`, `data-resolved-theme-mode`와 CSS 변수를 함께 갱신한다.

`src/theme/design-tokens.ts`가 light·dark semantic token의 유일한 값 source다.
`scripts/generate-theme-css.mjs`가 같은 builder로 `generated-startup-theme.css`를 만들고
`src/index.css`가 이를 import하므로 React 실행 전에도 같은 token이 존재한다. 생성 파일은 직접 편집하지
않으며 `theme-css:check`와 QA가 stale asset을 거부한다.

### 5.4 UI language와 Manifest locale

- `src/i18n/messages.ts`: 저장된 `lang`에 따라 Toolbar Popup·설정 메뉴의 React 문구를 선택한다.
- `src/lib/app-language.ts`: 같은 `options.lang`을 페이지 기능과 Worker에서 읽고 변경을 구독한다. 기본값은 한국어이며 지원하지 않는 값은 한국어로 정규화한다.
- `public/_locales`: Chrome이 Manifest의 이름, 설명과 액션 제목을 번역한다.

두 체계는 같은 언어 코드를 사용하지만 runtime과 소비자가 다르다.

### 5.5 라이선스

1. `scripts/generate-licenses.mjs`가 `package-lock.json`에서 runtime dependency graph를 계산한다.
2. 설치된 패키지의 LICENSE·COPYING·NOTICE를 읽고, 검토된 Pretendard override를 적용한다.
3. `public/licenses.json`과 `public/THIRD_PARTY_NOTICES.txt`를 생성한다.
4. Vite가 이를 `dist`에 복사한다.
5. `licenses.html` → `src/licenses-main.tsx` → `src/licenses-page.tsx`는 `src/licenses.ts`를 통해 JSON을 검증하고 전문을 표시한다. root loader에서도 같은 dist 폴더의 JSON을 읽는다.

### 5.6 YouTube 기능 설정과 lifecycle

아래 다섯 기능은 로그인 없이 동작한다. 확장에 Account 상태는 없다. 자막 복사·Markdown 저장 역시 계정이 필요 없다.

1. Toolbar Popup의 `src/App.tsx`는 기존 설정 owner를 읽고 다섯 기능을 켜고 끈다. 노트 북마크 세부 설정은 `src/plugins/youtube/registration-settings.tsx`가 소유하며 노트에 있는 영상 수, 노트 폴더 탭과 같은 `src/components/note-sources.tsx`(폴더 목록·연결 해제·앱 연결, 폴더 연결은 탭을 엶)와 오버레이 선택을 보여 준다. 저장은 기존 preference patch 경로를 사용한다. 상단 노트 폴더 상태는 `src/components/note-folder-status.tsx`가 소유한다. 팝업을 닫아도 content runtime과 저장 값은 유지된다.
2. `src/plugins/youtube/preferences.ts`는 다섯 기능 toggle, 노트 북마크의 썸네일 overlay mode, Clean 세부 옵션을 소유한다. `registrationOverlayMode`는 `yt_iruda_registration_overlay_mode`에 `none | dim | black`으로 저장하며 기본값은 `black`이다. `runtime/registration.ts`가 노트 index와 이 설정을 구독해 노트에 있는 영상의 썸네일·미리보기 영상 영역에만 검정 오버레이를 표시한다. 끄면 DOM을 정리하고 설정과 index를 보존한다.
   명시적 patch에 포함된 key만 정규화해 저장하며 Transcript toggle을 바꿀 때만 호환 mirror도 함께 쓴다. 완료 후 Chrome 값을 다시 읽어 다른 surface의 변경을 반환값에 반영한다. Chrome API 없는 개발 환경은 최신 local mirror에 patch를 병합한다.
   Transcript 출력 설정은 이 adapter의 읽기·쓰기·구독 범위에서 제외한다. 다섯 toggle 기능과 Clean 세부 옵션의 기본값은 꺼짐이다.
3. `content-scripts/youtube.js`는 모든 `www.youtube.com` top frame에 정적으로 로드되지만, 저장
   toggle이 켜진 기능만 mount한다.
4. storage change를 받으면 같은 페이지에서 기능을 mount 또는 cleanup한다. 새 권한·reload는 필요하지
   않다.
5. UI language가 바뀌면 활성 YouTube runtime을 새 언어로 다시 mount한다.
6. `yt_transcript_enabled`는 watch·Shorts Transcript UI를 mount한다. 과거 `yt_transcript_actions_enabled`는 활성화 상태를 흡수하는 호환 mirror이며, 썸네일 버튼은 어떤 값에서도 생성하지 않는다.
7. 썸네일 자막 작업 버튼·tooltip·추출 배지·overlay와 설정 메뉴의 배지 표시 설정은 제거됐다. 복사 성공 시 배지 이력을 새로 기록하지 않으며 content runtime은 과거 이력·표시 설정을 읽거나 갱신하지 않는다. `transcript-bridge.ts`는 Shorts의 export와 출력 설정 동기화만 유지한다.
8. Service Worker 시작 시 `youtube-transcript-history-cleanup.ts`가 미완료 정리를 실행한다. 삭제 대상은 `yt_transcript_extracted_ids`, `yt_transcript_badge_actions_v1`, 정확한 11자리 영상 ID를 가진 `yt_transcript_shorts_copied_v1:<videoId>`뿐이다. 삭제가 성공한 뒤 `iruda_youtube_transcript_history_cleanup_v1`을 기록해 반복 실행을 막고, 실패하면 다음 worker 시작 시 재시도한다. 기능 toggle·로그인과 무관하게 실행하며 노트 index, 수동 시청 기록, 자막 출력·기능·표시 설정과 나머지 저장값은 보존한다.
9. 팝업 상단 상태는 발행한 노트 index로 판단한다. 폴더가 없으면 `노트 폴더 연결`, 모든 폴더를 읽을 수 있으면 초록 점과 `노트 영상 N개`, 다시 허용이 필요하거나 찾을 수 없는 폴더가 있으면 주황 점과 `노트 폴더 확인 필요`를 표시하며 어느 상태든 누르면 노트 북마크 설정을 연다.

### 5.6.1 제거된 로그인과 로컬 session 정리

로그인 UI, 계정 메시지, OAuth API와 Supabase host 권한을 제거했다. `src/lib/retired-auth-cleanup.ts`는 Service Worker 시작마다 `iruda-extension-private-auth` IndexedDB만 삭제한다. 다른 확장 페이지가 DB를 점유하거나 삭제에 실패해도 다음 worker 시작에 재시도한다. 계정 요약·토큰을 읽거나 서버로 전송하지 않으며 기능 설정·노트 index·다른 DB(`iruda-note-folders` 포함)는 보존한다.

구형 계정 기반 `com.iruda.desktop` 자막 전송·Desktop capture와 그 뒤의 앱 등록 버튼·앱 연결 점·저장 영상 메뉴는 제거했다. 유튜브_노트 앱 연결은 선택 기능이다. `note-folders.html`의 `앱 연결`이 선택 권한 `nativeMessaging`을 요청하고, 허용되면 Native Host `com.iruda.youtube_note`에 `getYoutubeNotedIndex`로 앱의 영상 ID를 받아 노트 index에 합친다. 마지막 응답은 Chrome storage `yt_iruda_app_index_v1`에 두어 앱이 꺼져 있어도 북마크를 유지한다. `노트에 저장`은 앱이 응답하면 `registerYoutubeVideo`로 앱에 등록하고, 응답하지 않으면 연결한 폴더에 쓴다. 소유 module은 `src/lib/youtube-note-app.ts`이고 `note-folders.ts`의 refresh·publish·save가 호출한다. Shorts 자막 복사용 임시 탭은 유지한다.

### 5.7 YouTube Watch 제거

YouTube Watch의 runtime·시청 완료 버튼·썸네일 오버레이·시청 상태 설정은 제거했다. 노트 북마크는 시청 기록을 읽거나 저장하지 않는다. 썸네일에는 노트 index를 기준으로 북마크와 사용자가 선택한 오버레이를 표시한다.

`src/lib/youtube-watched-cleanup.ts`는 Service Worker 시작 시 `yt_watched_enabled`, `ytwl_watched_ids`, `ytwl_default_state`, `ytwl_overlay_mode` 네 키만 삭제한다. 성공한 뒤 `iruda_youtube_watched_cleanup_v1`을 기록하며 실패하면 다음 worker 시작에 재시도한다. 노트 index·다른 기능의 설정은 변경하지 않는다.

북마크는 표시만 한다(`pointer-events: none`). 클릭·키보드는 썸네일 링크로 그대로 가며 메뉴·hover tooltip·길게 누르기 진입은 없다.

### 5.8 YouTube Shorts To Watch

1. 기능을 켜면 Shorts action rail에 YouTube native button 형태를 따르는 `일반 영상으로 열기` 버튼을
   추가한다.
2. 버튼은 현재 Shorts video ID를 같은 origin의 `/watch?v=<id>` URL로 변환해 연다.
3. SPA navigation과 action rail 재생성을 관찰하며 기능을 끄면 button, observer와 style을 제거한다.

### 5.9 YouTube Clean

1. Popup과 설정 메뉴는 `src/plugins/youtube/clean-settings.tsx`에서 Shorts, 댓글, Home feed, 관련 영상 숨김 옵션을 공유한다. master toggle이 꺼져 있어도 옵션을 미리 저장할 수 있으며 실제 숨김은 Clean을 켰을 때 적용한다. 세부 설정 진입·저장만으로 master toggle을 변경하지 않는다.
2. runtime은 저장된 세부 옵션을 document root data attribute로 투영하고 CSS selector로만 가시성을
   제어한다. YouTube가 소유한 DOM node를 삭제하지 않는다.
3. storage change와 SPA navigation을 반영하며 기능을 끄면 attribute, listener와 style을 제거한다.

### 5.10 YouTube Screenshot

1. 기능을 켜면 watch page에서는 YouTube player tooltip 규약을 따르는 카메라 button을 player control에
   추가하고, Shorts에서는 네이티브 action bar의 계산색·label 구조를 따르는 `스크린샷` action을
   Shorts To Watch 다음 위치에 추가한다.
2. 현재 `video` frame을 같은 문서의 canvas에 그려 원본 영상 크기의 PNG로 저장한다.
3. `tabs`, `captureVisibleTab` 또는 추가 권한을 사용하는 fallback은 없다. 영상 frame이 준비되지
   않았거나 canvas가 차단되면 상태 메시지를 표시한다.
4. watch와 Shorts SPA navigation 사이에서 button을 현재 surface로 이동하며, 기능을 끄면 button wrapper,
   observer, 상태 메시지와 style을 제거한다.

### 5.11 YouTube Transcript

1. watch page와 현재 Shorts의 `ytInitialPlayerResponse`와 `ytInitialData` 또는 same-origin watch
   metadata에서 transcript params와 caption track을 찾는다.
2. `youtubei/v1/get_transcript`를 먼저 사용하고 실패하면 caption URL의 JSON3·XML을 재시도한다. 보호된
   caption 응답은 현재 player의 subtitle 요청에서 확인한 단기 POT를 붙여 다시 요청하고, 마지막으로
   사용자가 이미 열어 둔 YouTube native transcript DOM으로 fallback한다. 추출을 위해 기본 스크립트 패널을
   자동으로 열거나 닫지 않는다. 모든 요청은 현재 브라우저의 same-origin 세션으로 한정한다.
   현재 watch player의 광고가 재생 중이면 추출을 대기하고, 진행 중 광고가 시작되면 요청을 취소한다.
   광고 종료 후 같은 영상·선택 언어로 새 metadata부터 추출하며, player 전환 직후 실패는 한 번 더 재시도한다.
   기능 종료·영상 이동은 대기도 함께 취소하고, 이미 읽은 자막은 광고 때문에 지우지 않는다.
   재생 가능한 영상의 metadata에 자막 track과 transcript endpoint가 모두 없을 때만 자막 없음으로 표시한다.
   네트워크·응답 오류와 제공된 track의 추출 실패는 다시 시도할 수 있는 불러오기 오류로 구분한다.
3. watch page에서는 panel mount와 watch 영상 탐색 시 같은 extraction strategy를 자동으로 실행해 YouTube
   watch column의 panel에 timestamp와 함께 표시하며 이후 다시 추출,
   clipboard 복사와 Markdown 저장을 제공한다. Shorts에서는 native action rail의 `자막` button이 비활성 일반
   watch tab을 열어 같은 자막을 추출하고, 원래 Shorts tab의 clipboard에 Transcript Output Settings가
   반영된 결과를 복사한 뒤 임시 tab을 닫는다. 비동기 clipboard 쓰기가 거부된 환경에서만 light/dark
   대응 dialog를 열어 수동 복사와 Markdown 저장으로 복구한다. YouTube native Script panel이 펼쳐져 있으면
   복사·Markdown 저장·설정 button node를 native `#visibility-button` 바로 왼쪽으로 이동하고, panel을 닫거나
   header가 다시 생성되면 같은 node를 Iruda Transcript Panel 하단 도구로 복귀시킨다. 하단 도구의 순서는 새로고침·설정·Markdown 저장·전체 복사이며, 언어 선택은 제목·상태와 함께 상단에 둔다. 읽기 목록만 스크롤하므로 도구는 목록 아래에 유지된다.
4. watch panel의 설정 button은 URL·게시 날짜·제목·채널·타임스탬프 표시와 최대 5개 프롬프트의 선택·삽입 위치를 관리한다. `transcript-settings-model.ts`가 정규화된 `yt_transcript_settings_v1` record의 유일한 모델 owner다.
   패널의 복사 미리보기·전체 복사·Markdown 저장·Shorts·Desktop export는 `transcript-model.ts`의 같은 formatter와 모든 출력 옵션을 사용한다. 읽기 목록은 프롬프트와 메타데이터 없이 구간별 시간·자막만 표시한다. Markdown은 마지막 개행만 추가한다. YAML은 맨 앞에 두고 상단 프롬프트는 YAML 뒤, 자막 본문 앞에 둔다.
   과거 `yt_url_selector_settings_v1`과 filename mode는 더 이상 읽거나 적용하지 않으며 저장값은 삭제하지 않는다. 파일명은 영상 제목을 사용한다.
5. 결과 cache는 영상 ID와 요청한 caption track으로 구분하고 content runtime memory에만 최대 20개, 10분 동안 유지한다. 별도 서버와
   `storage.sync`는 사용하지 않는다. 두 surface는 같은 same-origin transcript extraction 전략을 사용한다.
6. watch·Shorts page를 떠나거나 기능을 끄면 요청을 abort하고 panel, Shorts action·fallback dialog,
   status toast, settings modal, observer와 style을 제거한다. Service Worker는 Shorts 복사 성공·실패와
   관계없이 임시 watch tab을 정리한다.
7. 일반 영상·Shorts의 복사 성공 여부는 각각 현재 Transcript runtime의 영상별 메모리에만 둔다. DOM 재생성·같은 페이지 영상 탐색과 native 스크립트 header로 버튼이 이동한 경우에는 체크를 유지하며, 새로고침·기능 종료 시 메모리가 사라진다. 복사 여부를 storage에 쓰거나 다른 탭에 공유하지 않는다. 과거 복사 기록은 §5.6의 일회성 정리에서 제거하며 content runtime은 읽기·쓰기·구독하지 않는다. 노트 index를 사용하지 않으며 체크는 자막 복사 버튼에만 표시한다.
8. `transcript-reader.ts`는 읽기·복사 미리보기 전환과 언어 선택을 소유한다. 읽기 목록은 시간 버튼과 자막 본문 두 열로 구성하며 구간 선택 체크박스·선택 복사·시간 링크 복사 도구를 생성하지 않는다. 따라가기·언어 선택은 storage에 저장하지 않는다.
9. 현재 watch player의 재생 시간으로 활성 구간을 강조한다. 시간 버튼은 `currentTime`만 변경하며 일시 정지된 영상을 재생하지 않는다. 따라가기는 목록 내부만 스크롤하고 수동 스크롤·선택 때 중단한다. 사용자가 재개할 수 있으며 panel 제거 시 player listener도 정리한다.
10. 언어 목록은 검증된 same-origin caption track만 사용하며 제공 자막·자동 생성 여부를 표시한다. 명시적인 언어 선택은 해당 track만 읽고 다른 언어의 Innertube·native DOM 결과로 fallback하지 않는다. 실패하면 이전 결과와 언어 표시를 복구하고 오류를 알린다. 기본 추출의 Innertube 결과처럼 언어를 확정할 수 없을 때는 `YouTube 기본 자막`으로 표시한다. 요청 취소·세대 검사를 통해 늦은 응답이 최신 선택을 덮어쓰지 못하게 한다.

### 5.12 제거된 기본 스크립트 자동 열기

Script 2의 UI·설정 모델·runtime은 제거했다. 이전 설치의 `yt_native_transcript_enabled` 값이 남아 있어도 읽거나 구독하지 않으므로 자동 열기를 복원하지 않는다. YouTube 자체 스크립트 버튼과 기존 Transcript 기능은 유지한다.

### 5.13 노트 폴더

1. 노트 폴더는 사용자가 `note-folders.html` 탭에서 고른 Markdown 폴더다(Obsidian 보관함, 이루다 노트 앱 보관함 등). Obsidian·노트 앱 쪽 설정이나 plugin은 필요 없다. Popup은 Chrome의 폴더 picker·권한 prompt가 뜨면 닫히므로 연결은 탭에서만 한다.
2. `src/lib/note-folders.ts`의 `pickNoteFolder`가 `showDirectoryPicker({ mode: "readwrite", startIn: "documents" })`를 호출한다. 읽기·쓰기를 한 prompt로 받고, Onyx가 보관함 위치로 문서 폴더의 `Onyx`를 제안하므로 문서 폴더에서 연다. 같은 폴더는 `isSameEntry`로 한 번만 저장한다. 폴더 handle은 확장 IndexedDB `iruda-note-folders`의 `folders` store에 이름·영상 ID·노트 수·접근 상태와 함께 둔다. 폴더를 연결하면 `yt_registration_enabled`도 켠다.
3. 읽기는 폴더를 재귀로 돌며 `.md` 파일만 연다. 점(`.`)으로 시작하는 폴더·파일(`.obsidian`·`.trash`·`.git`·`.onyx`)과 `node_modules`는 건너뛴다. 기존 파일은 읽기만 한다. 쓰기는 5.14의 `노트에 저장`이 새 노트를 만드는 것뿐이며 덮어쓰기·이동·삭제는 없다.
4. `extractYoutubeVideoIds`는 본문·frontmatter의 `watch?v=`(다른 parameter 뒤·`&amp;` 포함), `youtu.be/`, `/shorts/`, `/live/`, `/embed/`, `/v/` 링크를 `www`·`m`·`music` youtube.com과 youtube-nocookie.com에서 찾는다. scheme 없는 링크도 받고 11자가 아닌 ID·다른 도메인·재생목록 링크는 버린다.
5. 모든 폴더를 읽은 뒤 `yt_iruda_note_index_v1` = `{ version: 1, videoIds, folders: [{ id, name, videos, notes, access }] }`를 발행한다. 값이 바뀌었을 때만 쓴다(쓰기마다 열린 YouTube 탭이 깨어나기 때문이다). 읽기·쓰기는 Web Lock `iruda-note-folders`로 Popup·탭·Service Worker 사이에서 직렬화한다.
6. 접근 상태: `granted`, `prompt`(Chrome이 다시 물어야 함), `missing`(폴더를 찾을 수 없음), `error`. 확장 page(Popup·노트 폴더 탭)의 refresh만 상태를 정한다. Service Worker의 refresh는 지금 읽을 수 있는 폴더만 다시 읽고 상태를 바꾸지 않는다. Chrome이 page의 허용을 worker에 빌려주지 않는 경우에도 상태가 흔들리지 않게 하기 위해서다. 다시 읽지 못한 폴더도 마지막으로 읽은 영상 ID는 index에 남는다.
7. Chrome 122+는 권한 prompt에 `방문할 때마다 허용`을 준다. 고르면 브라우저를 다시 시작해도 다시 묻지 않는다. 고르지 않았다면 `접근 다시 허용` 버튼이 클릭 activation 안에서 `requestPermission({ mode: "readwrite" })`을 부른다.
8. 갱신: 노트 폴더 탭은 열 때와 focus 때, Popup은 열 때 다시 읽는다. 보이는 YouTube 탭은 mount·focus·표시 전환과 60초마다 `iruda.noteFolders.refresh`를 보내고, Service Worker는 `isTrustedIrudaMessageSender`를 통과한 요청만 받아 15초에 한 번만 다시 읽는다. 첫 설치 때 Service Worker의 `onInstalled`가 `note-folders.html` 탭을 연다.
9. 폴더는 읽기 순서대로 하나씩 읽는다. 큰 보관함의 증분 읽기(수정 시각 비교)는 없다.
10. 과거 데스크톱 연동의 `yt_iruda_noted_index_v1`·`yt_iruda_noted_auto_sync`·`yt_iruda_youtube_note_connected` 값은 읽거나 지우지 않는다.

### 5.14 노트 북마크

- 제품 이름은 **노트 북마크**다. 저장 key는 이전과 같은 `registrationEnabled` / `yt_registration_enabled`이며 키가 없거나 boolean이 아니면 꺼짐이다. 노트 index만으로 자동으로 켜지 않는다.
- `runtime/registration.ts`는 기능이 켜져 있을 때 `yt_iruda_note_index_v1`의 `videoIds`에 있는 영상의 썸네일·미리보기에 북마크(`runtime/noted-badge.ts`)와 선택한 오버레이를 붙인다. index와 오버레이 설정을 구독하고 SPA 탐색·DOM 재활용·무한 스크롤을 따라간다. 임시 Transcript export 탭에서는 mount하지 않는다.
- 썸네일 북마크는 `role="img"`·`노트에 있는 영상` label의 표시 요소이며 `pointer-events: none`이다. 썸네일에는 버튼·메뉴·등록 동작이 없다.
- 영상 페이지(`/watch`)의 좋아요·공유 줄(`ytd-watch-metadata #top-level-buttons-computed` 등) 끝에 `노트에 저장` 버튼(`#iruda-youtube-note-save`)을 둔다. 누르면 same-origin oEmbed(실패하면 탭 제목)로 제목·채널을 읽어 `iruda.noteFolders.save`를 보낸다. Service Worker의 `saveVideoNote`는 Web Lock 안에서 쓸 수 있는 첫 폴더에 `노트/미분류/<safeName(채널)>/<safeName(제목)> [<id>].md`를 Onyx `videoNote` 형식으로 만들고(이름이 있으면 ` 1`·` 2`를 붙인다) index를 발행한다. 이미 노트에 있는 영상은 쓰지 않는다. 폴더가 없거나(`no_folder`) 접근이 풀렸으면(`prompt`) `note-folders.html` 탭을 연다. 버튼은 `노트에 저장`·`저장 중…`·`노트에 있음`·`노트 폴더 확인 필요`·`저장하지 못했어요`를 표시하며 앞의 두 문제 표시는 4초 뒤 기본 상태로 돌아간다. Onyx처럼 채널의 기존 폴더를 찾아 넣지는 않는다.
- 끄면 북마크·오버레이·observer·구독·타이머를 정리하고 index는 보존한다. 다른 YouTube 기능의 설정은 바꾸지 않는다.
- 회귀 검증: `qa/note-folders.test.ts`(URL 추출·폴더 읽기·refresh 발신자와 throttle·Onyx 노트 형식·저장 message), `qa/note-folders.smoke.mjs`(실제 extension에서 폴더 연결 → index 발행 → YouTube fixture의 북마크 → 새 노트 반영 → 연결 해제, 첫 설치 탭 → 폴더 없이 저장하면 탭 열기 → 영상 페이지 저장 → Onyx 형식 노트·북마크·중복 없음). 자동화 브라우저는 실제 로컬 폴더를 picker에 줄 수 없어 smoke는 picker 자리에 origin-private file system 폴더를 넣는다. 실제 로컬 폴더와 Service Worker의 handle 사용은 실제 Chrome에서 확인한다. Service Worker가 실제 로컬 폴더의 `방문할 때마다 허용`을 쓰지 못하면 읽기·쓰기를 offscreen document로 옮긴다(`offscreen` 권한은 그때 별도 승인).

### 5.15 URL Selector

- `src/plugins/youtube/url-selector.ts`는 Popup의 명시적 클릭을 기존 active-tab adapter의 `IRUDA_YT_URL_SELECTOR_SET_MODE` 메시지로 전달한다. 별도 toggle·Manifest 권한은 추가하지 않는다.
- `runtime/url-selector.ts`는 일반 YouTube top frame에서 선택 모드 메시지와 채널 상단 진입 버튼을 제공한다. 임시 Transcript export 탭에서는 mount하지 않는다. 모드를 열 때만 선택 체크·도구 모음을 만든다. `runtime/channel-registration-entry.ts`가 네이티브 채널 탭 옆의 `영상 선택`과 그 왼쪽 `노트에 있는 영상 숨기기` 체크박스를 소유한다. 좁은 화면에서는 두 컨트롤을 탭 아래 같은 줄에 배치한다.
- 복사본의 URL Selector에서 영상 카드 탐색·선택 방식을 가져왔다. 현재 구현은 URL 복사만 제공하며 과거의 자막 ZIP·계정/Pro 기반 Transcript App Link·앱 등록을 복원하지 않는다.
- 노트 북마크·영상 선택은 `runtime/thumbnail-link.ts`의 rich-text 링크 제외 기준을 공유한다. 설명란·댓글의 아이콘 링크는 영상 카드로 취급하지 않으며 DOM 재활용으로 링크가 본문에 들어가면 주입한 UI를 정리한다.
- `runtime/selection-cards.ts`는 같은 YouTube origin의 watch·Shorts 영상과 실제 게시물 카드를 탐색하고 추적 parameter를 제거한다. 게시물 ID는 작성 시각 링크로만 판별하며 첨부 영상·댓글·본문 링크를 별도 항목으로 선택하지 않는다. 선택은 영상·게시물 ID 기준 합계 최대 50개이며 페이지 메모리에만 존재한다. 중복 카드·무한 스크롤·DOM 재활용 시 선택을 다시 표시한다.
- URL 복사는 Clipboard API를 사용하고 실패하면 수동 복사 필드를 표시한다.
- `runtime/registered-visibility.ts`는 기본 false인 `yt_iruda_hide_registered`를 Chrome Storage에 저장하고 노트 index의 `videoIds`를 구독한다. 체크하면 채널 목록에서 노트에 있는 영상의 그리드 칸을 숨기고 선택에서 제외한다. index 변경·무한 스크롤·DOM 재활용에 반응하며 체크 해제·다른 페이지 이동·runtime 종료 시 가시성을 복원한다. 저장 실패는 체크를 원복하고 오류를 알린다.
- 닫기·SPA 이동·언어 변경 시 선택 모드를 닫고 DOM·observer·이벤트를 정리한다.
- `qa/youtube-url-selector.smoke.mjs`는 production extension의 Popup 진입, 카드 선택, 복사와 navigation cleanup을 검증한다.

## 6. Source와 generated file

| Source of truth | Generated output | 생성 명령 |
| --- | --- | --- |
| `public/manifest.json` | `manifest.json`, `dist/manifest.json` | `npm run build` |
| `public/_locales` | `_locales`, `dist/_locales` | `npm run build` |
| `src/icons/icon_iruda.svg` | `public/icons/*.png`, `dist/icons/*.png` | `npm run icons` |
| `package-lock.json` + 설치 패키지 원문 + `third-party-licenses` | `public/licenses.json`, `public/THIRD_PARTY_NOTICES.txt`, `dist` 사본 | `npm run licenses` |
| TypeScript·CSS·HTML source | `dist` | `npm run build` |

생성 파일을 직접 편집하지 않는다. Root `manifest.json`과 root `_locales`는
`scripts/sync-root-loader.mjs`가 project-root loader 형식으로 복제한다. 개발 환경에서는 project root와
`dist`를 모두 정식 unpacked load 경로로 지원한다. Root Loader Manifest는 `dist/` asset 경로를 사용하고,
Web Store ZIP은 독립적인 `dist` 내용만 입력으로 사용한다.

### 6.1 개발 ID와 Web Store 운영 ID

`public/manifest.json`의 공개 `key`가 Extension ID
`pbdkolibcjmadoecjcpedhkbfndaokjf`를 파생하는 unpacked 개발 canonical source다. `npm run build`는 이
공개키를 `dist/manifest.json`과 Root Loader Manifest에 그대로 보존한다. `npm run release:web-store`는
release ZIP의 Manifest에서 `key`를 제거하며, Chrome Web Store item이 운영 ID
`ikngcpnodngjldjlcnnikobgbilnadon`을 소유한다.

로그인 callback과 Supabase redirect 설정은 더 이상 확장에서 사용하지 않는다. 연결한 노트 폴더(IndexedDB handle)와 Chrome storage는 extension origin에 묶이므로 ID가 바뀌면 사용자가 폴더를 다시 연결해야 한다. Web Store item ID 변경은 별도 승인 작업으로 처리한다.

## 7. Build와 release

### 기본 build

```text
npm run icons
  → npm run licenses
  → npm run theme-css
  → tsc -b
  → vite build
  → sync-root-loader
```

Vite는 Toolbar Popup, 라이선스·노트 폴더 HTML, Service Worker와 YouTube content runtime을 하나의 `dist`에 만든다.
Service Worker는 고정 `background.js`, YouTube runtime은 import 없는 고정
`content-scripts/youtube.js`, UI chunk와 asset은 hash 이름을 사용한다. source-only `dist/src`는
build plugin이 제거한다.

Tailwind CSS는 자동 repository 탐색을 사용하지 않는다. `src/index.css`가 `source(none)`으로 자동
탐색을 끄고 `src`, `popup.html`만 production UI source로 등록한다. 따라서
`docs`, `qa`, `scripts`와 그 밖의 repository text에 있는 utility 문자열은 배포 CSS를 만들지 않는다.

### Web Store release

`npm run release:web-store`는 다음을 순서대로 실행한다.

1. high 이상 dependency audit
2. `npm run verify`
3. `scripts/package-web-store.mjs`

패키저는 허용 root entry만 받으며 source, secret, credential, remote HTML resource와 누락된 Manifest
참조를 차단한다. 같은 버전의 서로 다른 ZIP을 덮어쓰지 않으며 입력이 같으면 결정적인 ZIP을 만든다.

## 8. 검증 interface

| 명령 | 범위 |
| --- | --- |
| `npm test` | Manifest 최소 권한, 노트 폴더 URL 추출·읽기·refresh 계약, shell baseline, YouTube model·lifecycle 계약, theme, 공용 UI, 라이선스와 패키저 단위 계약 |
| `npm run typecheck` | React·runtime TypeScript |
| `npm run build` | icon·license 생성, TS build, Vite output과 root loader mirror |
| `npm run test:extension` | 실제 Chromium extension 로드, Tailwind source 경계와 실제 `dist` ZIP smoke. 실제 툴바 팝업 간 포커스 경쟁을 막기 위해 파일별 순차 실행 |
| `npm run verify` | test → typecheck → build → extension smoke 전체 gate |
| `npm run release:web-store` | audit → 전체 gate → release ZIP 생성 |

CI는 Node 24와 Chromium을 준비하고 high audit와 `npm run verify`를 실행한다.

## 9. 현재 결정과 알려진 제약

- 현재 제품은 재사용 가능한 Extension Shell과 승인된 다섯 YouTube 기능을 제공한다. 노트 북마크는
  사용자가 연결한 Markdown 폴더를 읽기만 한다.
- Manifest 권한은 `storage` 하나다. 선택 권한과 host permission은 선언하지 않는다.
- 노트 index는 폴더에서 YouTube 영상 ID만 뽑은 단방향 projection이며 마지막으로 읽은 값을 유지한다.
- Manifest host-page 범위는 `https://www.youtube.com/*` 정적 content script 하나로 제한한다.
- Toolbar Popup은 YouTube 기능 on/off와 Settings Menu 진입점을 제공한다. Side Panel manifest entry와 권한은 없다.
- Settings Menu는 표시 설정·지원 링크를 소유하고 라이선스와 노트 폴더 관리는 별도 HTML에서 연다.
- Chrome storage가 surface 간 설정 공유의 기준이고 localStorage는 개발 fallback·mirror다.
- Pretendard Variable 1.3.9를 모든 UI에 로컬 번들한다.
- Theme token 값은 `src/theme/design-tokens.ts` 하나가 소유하고 startup CSS는 build에서 생성한다.
- Theme runtime의 public contract는 실제 설정 surface와 같은 `ThemeMode` 하나이며, 무시되는 palette나
  appearance parameter를 노출하지 않는다.
- Toolbar Popup과 Settings Menu의 root 확인·옵션 fallback·pre-mount theme invariant는
  `src/bootstrap.tsx` 하나가 소유한다.
- Project root와 `dist`는 모두 개발용 unpacked load 경로이며 Web Store package input은 `dist` 하나다.
- Tailwind CSS utility는 `src`와 두 HTML entry에서만 생성한다. repository 문서와 QA는 build
  입력이 아니며 `qa/tailwind-source-boundary.smoke.mjs`가 이 경계를 검증한다.

## 10. 채택되지 않은 리뷰 후보

다음은 현재 계약이 아니라 후속 검토 대상이다.

현재 미채택 리뷰 후보는 이 문서에 남아 있지 않다.
