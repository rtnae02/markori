# AGENTS.md

Markori(저장소 이름 Iruda Extension)는 `Vite + React + TypeScript` 기반 Chrome Manifest V3 Toolbar Popup 셸과 선택형
YouTube 기능 runtime이다. 이
파일에는 매 작업에 필요한 프로젝트 불변식만 둔다. 구조 이유는 `docs/ARCHITECTURE.md`, 용어는
`UBIQUITOUS_LANGUAGE.md`, 시각 계약은 `DESIGN.md`가 소유한다.

## 작업 권한

- 답변·설명·리뷰·진단·계획 요청은 관련 source와 계약을 읽고 결과만 보고한다.
- 변경·구현·수정 요청은 범위 안의 로컬 파일을 수정하고 관련 비파괴 검증을 실행한다.
- 외부 쓰기, 배포, 파괴적 작업, 새 의존성, Manifest 권한 추가와 실질적 범위 확장은 먼저 확인한다.
- 기존 dirty worktree는 사용자 작업으로 간주하고 보존한다.
- 기능 구현을 요청하지 않은 아키텍처 리뷰에서는 후보만 보고하고 코드·설정·문서를 수정하지 않는다.

## 현재 제품 계약

- 사용자에게 보이는 제품 이름은 `Markori`다(Manifest `appName`·`actionTitle`, `brandName`, 페이지 title). 코드의 `iruda` 식별자(Chrome storage 키, DOM id·class, message type, Native Host `com.iruda.youtube_note`)와 `iruda.app` 링크는 이름 변경 대상이 아니며 바꾸지 않는다.

- 다섯 YouTube 기능의 활성화·실행에는 로그인이 필요하지 않다. 확장 프로그램은 로그인·계정·OAuth 기능을 제공하지 않는다.
- 제거된 Script 2의 `yt_native_transcript_enabled` 저장값은 읽거나 실행하지 않는다.

- 현재 제품은 재사용 가능한 Extension Shell, 노트 북마크·Shorts To Watch·Clean·Screenshot·Transcript를
  포함한다. 과거 데스크톱 앱 연동의 등록 버튼·앱 연결 점·저장 영상 메뉴는 제거했으며 복원하지 않는다.
- 유튜브_노트 앱 연결은 선택 기능이다. Popup 노트 북마크 설정(또는 `note-folders.html`)의 `앱 연결`이 선택 권한 `nativeMessaging`을 요청하고, 허용되면 Native Host `com.iruda.youtube_note`에 `getYoutubeNotedIndex`로 앱의 영상 ID를 받아 노트 index에 합친다. 마지막 응답은 Chrome storage `yt_iruda_app_index_v1`에 두어 앱이 꺼져 있어도 북마크를 유지한다. `노트에 저장`은 앱이 응답하면 `registerYoutubeVideo`로 앱에 등록하고, 응답하지 않으면 연결한 폴더에 쓴다. 앱 열기·삭제 같은 다른 Native Host 요청은 보내지 않는다.
- 제품 surface는 다섯 YouTube 기능의 on/off를 제공하는 Toolbar Popup과 그 안의 Settings Menu, 노트 폴더를 연결하는 `note-folders.html` 탭이다. Side Panel·Side Rail·Home은 현재 진입점에서 사용하지 않는다.
- 노트 북마크는 사용자가 연결한 노트 폴더(Obsidian 보관함 같은 Markdown 폴더)의 `.md` 파일에서 YouTube 영상 URL을 찾아 그 영상의 썸네일에 북마크를 표시한다. YouTube 영상 페이지의 `노트에 저장` 버튼은 그 영상의 노트를 연결한 폴더에 새로 만든다. Obsidian이나 노트 앱 쪽 설정은 요구하지 않는다. `yt_registration_enabled`로 켜고 끄며 기본값은 꺼짐이고, 폴더를 연결하면 켠다. 끌 때 DOM과 구독·타이머를 정리하고 노트 index는 유지한다.
- 썸네일 북마크는 표시만 한다. 클릭은 썸네일 링크로 그대로 가며 hover tooltip·메뉴·길게 누르기 진입을 두지 않는다. 노트 저장 진입은 영상 페이지의 `노트에 저장` 버튼 하나다. 썸네일 오버레이는 `yt_iruda_registration_overlay_mode`의 `none | dim | black`을 사용하며 기본값은 `black`이다. 노트 index의 영상에만 적용하고 기능을 끄면 제거한다. YouTube Watch의 시청 상태·썸네일 오버레이·설정은 제거했다. `src/lib/youtube-watched-cleanup.ts`가 Service Worker 시작 시 `yt_watched_enabled`·`ytwl_watched_ids`·`ytwl_default_state`·`ytwl_overlay_mode`만 일회성으로 삭제하며 실패하면 다음 worker 시작에 재시도한다.
- 노트 폴더는 File System Access API로 읽기·쓰기(`readwrite`) 접근을 한 번에 받아 연결한다. 폴더 handle은 확장 IndexedDB `iruda-note-folders`에, 발행한 index는 Chrome storage `yt_iruda_note_index_v1`(`{ version: 1, videoIds, folders }`)에 둔다. 점(`.`)으로 시작하는 폴더(`.obsidian`·`.trash`·`.git` 등)와 `node_modules`는 읽지 않는다. 과거 데스크톱 연동의 `yt_iruda_noted_index_v1`·`yt_iruda_noted_auto_sync` 값은 읽지 않는다.
- Popup의 `영상 선택`은 toggle과 독립된 명시적 action이다. URL Selector는 페이지 메모리의 선택 목록으로 URL 복사만 실행한다.
- Settings Menu는 Toolbar Popup의 설정 버튼 옆에서 YouTube 세부 옵션, theme mode, UI language를 제공한다. 라이선스는 `licenses.html`, 별도 options.html entry는 없다. 노트 폴더 목록·연결 해제·앱 연결은 Popup의 노트 북마크 설정(`src/components/note-sources.tsx`)에 두고, 헤더의 노트 폴더 상태를 누르면 그 설정을 연다. `폴더 연결`·`접근 다시 허용`만 `note-folders.html` 새 탭을 연다.
- Manifest 필수 `permissions`는 `storage`만 허용한다. `optional_permissions`는 앱 연결용 `nativeMessaging` 하나만 두고 `optional_host_permissions`는 두지 않는다.
- Manifest Source의 공개 `key`는 unpacked 개발 ID `pbdkolibcjmadoecjcpedhkbfndaokjf`를 소유하며
  Root Loader와 개발용 `dist`가 같은 값을 유지한다. Web Store release ZIP은 `key`를 제거하고 운영 item
  ID `ikngcpnodngjldjlcnnikobgbilnadon`을 사용한다.
- `host_permissions`와 `optional_host_permissions`는 선언하지 않는다.
- 정적 host-page 주입은 YouTube의 `https://www.youtube.com/*`만 허용한다. 일반 웹페이지 URL 등록(URL to Iruda FAB·동적 주입)은 제거했으며 복원하지 않는다.
- 캘린더, 플래너, 사용 리포트와 Google·Supabase 인증은 현재 제품으로 복원하지 않는다.
- 보이는 YouTube 탭은 mount·포커스·표시 전환과 60초마다 `iruda.noteFolders.refresh`를 보낸다. Service Worker는 15초에 한 번만 폴더를 다시 읽는다. Popup과 `note-folders.html`은 열 때 다시 읽는다. 첫 설치(`onInstalled`의 `install`) 때 Service Worker가 `note-folders.html` 탭을 연다.
- Pretendard Variable `1.3.9`를 로컬 번들하고 외부 font CDN을 사용하지 않는다.


## Owner routing

| 변경 종류 | Owner |
| --- | --- |
| Manifest·권한·entry declaration | `public/manifest.json` |
| Service Worker lifecycle | `src/background.ts` |
| Toolbar Popup composition | `src/App.tsx`, `src/popup.css`, `popup.html` |
| Settings Menu composition·panel state | `src/extension-settings.tsx` |
| Chrome UI capability Adapter | `src/lib/extension.ts` |
| 제거된 로그인 session 정리 | `src/lib/retired-auth-cleanup.ts` |
| 노트 폴더 연결·읽기·URL 추출·index 발행·refresh message | `src/lib/note-folders.ts` |
| 유튜브_노트 앱 연결·Native Host 요청·앱 index 저장 | `src/lib/youtube-note-app.ts` |
| 노트 폴더 탭·Popup 상태 표시·폴더와 앱 목록 | `note-folders.html`, `src/note-folders-page.tsx`, `src/components/note-folder-status.tsx`, `src/components/note-sources.tsx` |
| 썸네일 노트 북마크·오버레이 | `src/plugins/youtube/runtime/registration.ts`, `noted-badge.ts` |
| 영상 선택 진입·선택 모드·URL 복사 | `src/plugins/youtube/url-selector.ts`, `src/plugins/youtube/runtime/url-selector.ts` |
| YouTube 기능 설정·정규화 | `src/plugins/youtube/preferences.ts`, `preferences-model.ts` |
| YouTube content lifecycle | `src/plugins/youtube/content-script.ts` |
| 제거된 YouTube Watch 데이터 정리 | `src/lib/youtube-watched-cleanup.ts` |
| YouTube Shorts To Watch runtime | `src/plugins/youtube/runtime/shorts-to-watch.ts` |
| YouTube Clean runtime | `src/plugins/youtube/runtime/clean.ts` |
| YouTube Screenshot runtime | `src/plugins/youtube/runtime/screenshot.ts` |
| YouTube Transcript runtime·reader·parser·출력 설정 | `src/plugins/youtube/runtime/transcript.ts`, `transcript-reader.ts`, `transcript-reader-model.ts`, `transcript-model.ts`, `transcript-settings-model.ts` |
| YouTube Transcript export bridge | `src/plugins/youtube/runtime/transcript-bridge.ts` |
| YouTube content storage Adapter·model | `src/plugins/youtube/runtime/chrome.ts`, `model.ts` |
| 저장 옵션·Chrome storage 동기화 | `src/theme/preferences.ts` |
| theme root projection·system listener | `src/theme/runtime.ts` |
| light/dark token 값 | `src/theme/design-tokens.ts` |
| startup token 생성 | `scripts/generate-theme-css.mjs`, `src/theme/generated-startup-theme.css` |
| 공용 CSS·Tailwind source 경계·typography | `src/index.css` |
| UI language messages | `src/i18n/messages.ts` |
| 공용 primitive | `src/components/ui` |
| icon·license 생성 | `scripts/generate-icons.mjs`, `scripts/generate-licenses.mjs` |
| build·output shape | `vite.config.ts` |
| Web Store package | `scripts/package-web-store.mjs` |

## 불변식

- React component에서 `chrome.*`를 직접 호출하지 않는다. Chrome UI capability는 Adapter 또는 해당
  capability owner 뒤에 둔다.
- 로그인 UI·OAuth 메시지·인증 네트워크 요청을 제공하지 않는다. `retired-auth-cleanup.ts`가 Service Worker 시작 시 이전 `iruda-extension-private-auth` IndexedDB만 삭제한다. 차단·실패하면 다음 시작에 재시도하며 설정·노트 index·다른 데이터베이스(`iruda-note-folders` 포함)는 보존한다.

- Service Worker 동작을 React component나 Toolbar Popup lifecycle로 이동하지 않는다.
- `src/background.ts`의 event listener는 module 평가 시 등록하며 worker 재시작에 안전해야 한다.
- 노트 폴더의 기존 파일은 읽기만 한다. 쓰기는 `노트에 저장`이 Onyx가 영상을 등록할 때와 같은 노트(`노트/미분류/<채널>/<제목> [<id>].md`, Onyx `safeName`·`videoNote`·`uniquePath`와 같은 결과)를 새로 만드는 것뿐이며, 이미 노트에 있는 영상은 다시 만들지 않는다. 파일을 덮어쓰거나 옮기거나 지우지 않는다.
- 폴더 선택과 접근 재허용은 `note-folders.html` 탭의 사용자 클릭에서만 요청한다. Popup은 picker나 폴더 권한
  prompt가 뜨면 닫히므로 이 두 버튼은 탭을 열고, 목록·연결 해제·앱 연결은 Popup에서 한다.
- Service Worker의 refresh는 지금 읽을 수 있는 폴더만 다시 읽고 접근 상태(`prompt`·`missing`·`error`)를
  바꾸지 않는다. 접근 상태는 확장 page의 refresh가 정한다. 모든 index 읽기·쓰기는 Web Lock
  `iruda-note-folders` 안에서 하고, 바뀐 index만 storage에 쓴다.
- YouTube Content Runtime은 발행한 index(`yt_iruda_note_index_v1`)만 읽고 IndexedDB·폴더 handle에 접근하지
  않는다. 노트 저장은 same-origin oEmbed로 제목·채널을 읽어 `iruda.noteFolders.save` message로 Service Worker에 맡긴다. refresh·저장 요청은
  `isTrustedIrudaMessageSender`를 통과한 발신자만 받고, 쓸 폴더가 없거나 접근이 풀렸으면 Service Worker가 `note-folders.html` 탭을 연다.

- 새 capability는 최소 Manifest 권한으로 시작하고 host access 필요성을 별도로 검토한다.
- Web Store item ID, unpacked 개발 ID나 공개 `key`를 변경하면 연결한 노트 폴더(IndexedDB handle)와
  Chrome storage가 새 origin으로 옮겨지지 않는다. 별도 승인 작업으로 처리한다.
- YouTube runtime은 `www.youtube.com` top frame에서만 실행하고 다른 host로 범위를 넓히지 않는다.
- YouTube Transcript의 network access는 현재 watch·Shorts에서 요청된 영상의 same-origin watch metadata와
  caption endpoint 읽기에 한정한다. 다른 host나 별도 동기화 서버를 사용하지 않는다.
- YouTube Transcript Markdown의 YAML `channel`은 영상 소유자의 `@handle`에서 `@`를
  제거한 값을 우선 사용하고, owner handle을 검증할 수 없을 때만 표시 채널명을 사용한다.
- YouTube Transcript의 제목·URL·타임스탬프·프롬프트 설정은 정규화된
  `yt_transcript_settings_v1` record로 Chrome Storage에 저장한다. 패널·Shorts·export bridge가 같은
  설정으로 복사·Markdown 저장·출력의 메타데이터와 프롬프트를 함께 구성한다. YAML은 맨 앞에 두고 상단 프롬프트는 YAML 다음, 자막 본문 앞에 둔다. Content Script의 classic 단일 bundle 경계를 깨는 공용 ESM chunk를 만들지 않는다.
- 과거 `yt_url_selector_settings_v1` 출력 옵션은 보존하되 읽거나 적용하지 않는다. 파일명은 영상 제목을 사용하며 자막 설정의 owner는 `transcript-settings-model.ts`다.
- Transcript Extracted Badge와 자막 추출 오버레이·표시 설정은 제거됐다. Transcript Panel·Shorts의
  복사는 배지용 ID·마지막 동작을 새로 기록하지 않는다. Service Worker 시작 시 완료되지 않은 일회성 정리로 과거 자막 추출 ID·동작 이력·영상별 복사 체크만 제거한다. 노트 index와 설정은 보존한다. Watch 데이터는 별도 일회성 정리에서 삭제한다. 과거 표시 설정으로 썸네일 표시를 복원하지 않는다.
- 일반 영상·Shorts의 자막 복사 여부는 저장하지 않고 현재 runtime 메모리에만 두며 자막 복사 버튼에만 체크를 표시한다. 새로고침·기능 종료 시 메모리가 사라지며 content runtime은 이전 복사 기록·썸네일 배지 이력을 읽거나 갱신하지 않는다. 일반 영상 버튼은 native 스크립트 header로 이동한 뒤에도 같은 페이지의 체크 상태를 유지한다.
- YouTube Transcript의 master toggle은 watch·Shorts 자막 UI를 활성화한다. 썸네일의 복사·Markdown 다운로드·앱 전송 버튼과 tooltip은 생성하지 않는다.
  과거 `yt_transcript_actions_enabled`는 `yt_transcript_enabled`의 하위 호환 mirror이며 제거한 버튼을 복원하지 않는다.
  `transcript-bridge.ts`는 Shorts에 필요한 export와 출력 설정 동기화를 담당한다.
- YouTube native Script panel이 펼쳐져 있으면 YouTube Transcript의 복사·Markdown 저장·설정 button은
  native 닫기 button 바로 왼쪽으로 이동한다. native panel을 닫거나 header가 재생성되면 같은 button node를
  기존 Transcript Panel 하단 도구로 복귀시키며 중복 action을 만들지 않는다.
- YouTube Screenshot은 현재 video element의 canvas frame만 저장하며 `tabs`나 화면 캡처 권한을
  요구하는 fallback을 추가하지 않는다.
- YouTube content script는 fixed classic bundle 하나로 빌드하며 ESM import나
  `web_accessible_resources`에 의존하지 않는다.
- Toolbar Popup과 Settings Menu가 실제로 공유하는 정책만 공용으로 올린다. 한 소비자만 있는 wrapper를
  이유 없이 만들지 않는다.
- Chrome storage가 Extension options 공유 저장소다. 저장 값은 읽고 쓸 때 정규화한다. YouTube 기능 설정은 명시적으로 변경한 key만 저장하고 완료 후 최신 값을 읽는다. 기능 toggle 저장은 Transcript 출력 설정을 읽거나 다시 쓰지 않는다.
- Theme root class·data attribute·system listener는 `src/theme/runtime.ts`가 소유한다.
- Theme token은 `src/theme/design-tokens.ts`에서만 수정한다. 변경 후 `npm run theme-css`를 실행하고
  생성된 startup CSS를 직접 편집하지 않는다.
- Tailwind utility는 `src`, `popup.html`에서만 생성한다. 문서·QA·script를
  production source로 다시 포함하지 않는다.
- React UI language와 Manifest locale은 별도 owner를 유지한다.
- 배포물은 remote executable resource, secret, credential, source file과 불필요한 권한을 포함하지 않는다.
- root `manifest.json`, root `_locales`, `public/icons`, 라이선스 JSON·고지문과 `dist`를 직접 편집하지
  않는다.

## Source와 generated file

- Manifest source: `public/manifest.json`
- Manifest locale source: `public/_locales`
- icon source: `src/icons/icon_iruda.svg`
- license source: `package-lock.json`, 설치 패키지 원문, `third-party-licenses`
- generated output: root `manifest.json`, root `_locales`, `public/icons`, `public/licenses.json`,
  `public/THIRD_PARTY_NOTICES.txt`, `dist`, release ZIP

Generated output의 변경은 source 또는 generator를 수정한 뒤 명령으로 다시 만든다.

## 검증 interface

- 집중 단위 검증: 관련 `qa/*.test.*`
- 타입 검사: `npm run typecheck`
- entry·asset·Manifest·build 변경: `npm run build`
- 실제 Chrome runtime 변경: `npm run test:extension`
- 기본 전체 gate: `npm run verify`
- audit와 Web Store package 생성: 사용자가 출시를 요청했을 때만 `npm run release:web-store`

검증하지 못한 항목은 최종 응답에 이유를 적는다.

## 조건부 workflow

- architecture review·책임·의존 방향 개선: `.agents/skills/improve-codebase-architecture`
- 제품·플랫폼 용어 정의: `.agents/skills/ubiquitous-language`
- 공용 token·theme·layout·primitive 변경: `.agents/skills/ui-contract-change`
- 새 Chrome capability·Manifest 권한·message/storage seam:
  `.agents/skills/extension-capability-change`
- 전체 검증·커밋·배포 준비: 사용자가 요청한 경우에만 `.agents/skills/ship`

## 문서

- Architecture: `docs/ARCHITECTURE.md`
- UI contract: `DESIGN.md`
- Canonical language: `UBIQUITOUS_LANGUAGE.md`
- 문서 lifecycle: `docs/AGENTS.md`
- 폰트 상태: `docs/폰트/폰트 적용 현황.md`
- 라이선스 정책: `docs/라이선스/오픈소스 라이선스 정책.md`
