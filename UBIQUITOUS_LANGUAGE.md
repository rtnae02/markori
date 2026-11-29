# Iruda Extension Ubiquitous Language

> 현재 구현 기준: 2026년 9월 1일

이 문서는 Iruda Extension에서 같은 개념을 같은 이름으로 부르기 위한 canonical glossary다. 사용자에게
보이는 제품 개념과 Chrome 플랫폼 구현 용어를 구분한다.

## 제품 용어

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Extension Shell** | Toolbar Popup, Settings Menu와 공유 표시 설정을 제공하고 선택형 기능을 수용하는 Iruda Extension baseline. | 완성된 확장 프로그램, 플러그인 플랫폼 |
| **YouTube Plugins** | Toolbar Popup에서 승인된 다섯 기능을 on/off하고 설정 메뉴에서 세부 옵션·action을 관리하는 feature surface. | YouTube Page, 유튜브 설정 전체 |
| **YouTube URL Selector** | Popup의 `영상 선택` 또는 채널 상단 `영상 선택`으로 여는 일시적 선택 모드. 영상·Shorts·게시물을 합계 최대 50개 선택한 뒤 URL을 명시적으로 복사한다. toggle·로그인 없이 사용하며 선택값은 페이지 메모리에만 둔다. 상단의 `노트에 있는 영상 숨기기`는 Note Index를 기준으로 채널 목록을 가리는 저장형 표시 옵션이다. | 자막 일괄 추출, Transcript App Link, 앱 등록 |
| **YouTube Watch / Watched (제거됨)** | 과거 수동 시청 상태 기능. UI·시청 기록 처리·설정은 제거했으며 기존 네 개 저장 키는 Service Worker의 일회성 정리에서 삭제한다. | Note Index |
| **Note Folder** | 사용자가 `note-folders.html`에서 고른 Markdown 폴더(Obsidian 보관함, 이루다 노트 앱 보관함). 확장은 기존 `.md` 파일을 읽기만 하고 `노트에 저장`으로 새 노트만 만들며 폴더 handle은 확장 IndexedDB `iruda-note-folders`에 둔다. 점으로 시작하는 폴더와 `node_modules`는 읽지 않는다. | Obsidian 연동 plugin, 동기화 폴더 |
| **Noted Video** | Note Folder의 Markdown 본문·frontmatter에 YouTube URL이 있는 video. Note Bookmarks가 북마크와 선택한 썸네일 오버레이로 표시한다. | 자동 Watched, 다운로드 기록, 앱 등록 영상 |
| **Note Index** | 모든 Note Folder에서 뽑은 deduplicated video ID와 폴더 요약(`yt_iruda_note_index_v1`). 마지막으로 읽은 값을 유지하는 단방향 projection이다. | 시청 기록 정본, 양방향 DB, 과거 `yt_iruda_noted_index_v1` |
| **Note Bookmarks (노트 북마크)** | 기본 꺼짐인 독립 기능(`yt_registration_enabled`). 켜면 Noted Video의 썸네일에 북마크와 선택한 오버레이를 표시한다. 썸네일 북마크는 표시만 하며 클릭은 썸네일 링크로 간다. 영상 페이지의 `노트에 저장`은 그 영상의 노트를 Note Folder에 만든다. 끄면 북마크를 제거하고 Note Index는 유지한다. Note Folder를 연결하면 켠다. | YouTube to Iruda, 앱 등록, Transcript App Link |
| **App Link / YouTube Note Native Host** | 선택 권한 `nativeMessaging`으로 `com.iruda.youtube_note` Native Host에 연결해 유튜브_노트 앱의 등록 영상 목록을 노트 index에 합치고, `노트에 저장`을 앱 등록으로 보내는 연결. 과거의 등록 버튼·앱 연결 점·저장 영상 메뉴는 제거된 상태다. | Note Bookmarks |
| **YouTube Shorts To Watch** | 현재 Short를 같은 video ID의 일반 watch page로 여는 action을 제공하는 선택형 기능. | Shorts 변환, 나중에 볼 영상 |
| **YouTube Clean** | Shorts, 댓글, Home feed와 관련 영상을 항목별로 숨기는 선택형 focus 기능. | 광고 차단, DOM 제거 |
| **YouTube Screenshot** | watch player control 또는 Shorts action bar에서 현재 video element frame을 canvas로 캡처해 PNG로 저장하는 선택형 기능. | 화면 캡처, 탭 캡처 |
| **YouTube Transcript** | watch·Shorts의 same-origin caption을 확인·복사·Markdown 저장하는 선택형 기능. 썸네일에는 자막 작업 버튼을 제공하지 않는다. | YouTube URL Selector, 자동 자막 수집기, 외부 요약 서버 |
| **Transcript App Link (제거됨)** | 과거 계정 기반 `com.iruda.desktop` 자막 전송·Desktop capture 계약. 로그인 제거와 함께 실행 경로를 제거했다. | Shorts 자막 복사 |
| **Transcript Extracted Badge (제거됨)** | 과거 자막 복사·추출 이력을 나타내던 썸네일 배지. 배지·오버레이·설정 UI와 신규 이력 기록은 제거했으며 기존 자막 이력은 일회성 정리로 삭제한다. Note Index와 설정은 보존한다. | Watched badge, 서버 처리 상태 |
| **Clean Option** | YouTube Clean이 숨길 `Shorts | comments | Home feed | related videos` 항목별 boolean 설정. | Clean Mode, 필터 |
| **Transcript Panel** | YouTube watch column에 표시되며 현재 영상의 자막을 mount·watch 탐색 시 자동으로 불러오는 추출 상태·timestamp transcript·다시 추출·복사·저장 UI. Shorts는 one-click copy를 기본으로 하며 clipboard가 거부된 경우에만 fallback dialog를 표시한다. | YouTube native transcript, Side Panel |
| **Native Transcript Header Actions** | YouTube native Script panel이 펼쳐진 동안 Transcript Panel의 복사·Markdown 저장·설정 button을 native 닫기 button 왼쪽으로 이동하고, panel이 닫히면 원래 하단 도구로 복귀시키는 단일 action group. | 복제 버튼, 기본 스크립트 자동 열기 |
| **Transcript Output Settings** | Transcript Panel과 Shorts의 표시·복사 출력을 구성하는 제목·URL·게시 날짜·채널·타임스탬프와 선택 프롬프트 설정. YAML `channel`은 owner의 `@handle`에서 `@`를 제거한 값을 우선하며, 확인할 수 없을 때 표시 채널명을 사용한다. 복사·Markdown 저장·Shorts·export bridge에 모든 출력 옵션을 동일하게 적용한다. YAML은 항상 문서 맨 앞에 유지한다. | 자막 추출 설정, AI 실행 설정 |
| **Transcript Thumbnail Output Settings (제거됨)** | 과거 썸네일 출력 설정. `yt_url_selector_settings_v1` 값은 삭제하지 않고 사용을 중단했다. 현재 출력은 Transcript Output Settings만 따르며 파일명은 영상 제목이다. | 현재 자막 설정, URL Selector Output Settings |
| **Display Settings** | theme mode와 UI language처럼 제품 기능과 무관한 셸 표시 옵션 묶음. | 일반 설정, 환경 설정 전체 |
| **Theme Mode** | 사용자가 선택하는 `light`, `dark`, `system` 표시 방식. | Theme Appearance, palette |
| **UI Language** | `options.lang`에 저장하는 `ko | en` 선택. Toolbar Popup·Settings Menu·노트 폴더 탭·YouTube 기능에 적용하며 웹페이지의 언어와 독립적이다. | locale, Manifest locale |
| **Open-source Licenses** | 배포 dependency의 저작권 고지와 라이선스 전문을 보여 주는 독립 `licenses.html` 페이지. | 법적 고지 전체, 패키지 정보 |
| **Help and support** | Iruda website, 문의 mail, 후원 링크를 모은 Settings Menu 링크 영역. | 고객센터, 계정 설정 전체 |
| **Extension Options** | `themeMode`, `railTooltips`, `lang`으로 이루어진 정규화된 저장 설정 record. | Settings Menu, settings state |

## Chrome 플랫폼 용어

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Toolbar Popup** | 확장 아이콘 클릭 시 열리는 360px 폭의 노트 폴더 상태·영상 선택 action과 다섯 YouTube 기능 on/off surface. 닫아도 설정과 runtime은 유지된다. | Side Panel, Side Rail |
| **Settings Menu** | Toolbar Popup의 설정 버튼에 정렬해 여는 non-modal context popover. 테마·언어·지원 링크 또는 기능별 옵션을 표시하며 라이선스와 노트 폴더 관리는 별도 HTML로 연다. | Extension Options, 설정 객체 |
| **Service Worker** | module 평가 시 message listener를 등록하고 YouTube 탭의 Note Folder refresh 요청과 단건 Transcript 임시 탭을 조정하는 Manifest V3 background runtime. | background page, React background |
| **Chrome API Adapter** | UI가 Chrome runtime·storage 차이를 직접 알지 않도록 감싸는 `src/lib/extension.ts` interface. | browser helper, domain service |
| **Retired Auth Cleanup** | Service Worker가 이전 로그인 전용 IndexedDB를 삭제하고 실패 시 다음 시작에 재시도하는 로컬 정리. 설정·Note Index·`iruda-note-folders` DB는 보존한다. | 현재 로그인 저장소 |
| **Note Folder Access** | Chrome이 폴더마다 주는 읽기·쓰기 허용. `granted`·`prompt`·`missing`·`error`로 기록하며 확장 page의 refresh만 정한다. `방문할 때마다 허용`을 고르면 브라우저를 다시 시작해도 유지된다. | Manifest Permission, host permission |
| **Chrome Storage** | React surface와 YouTube Content Runtime이 표시 설정·기능 설정·기능 데이터를 공유하는 `chrome.storage.local` 저장소. | localStorage |
| **YouTube Content Runtime** | `www.youtube.com` top frame에서 승인된 다섯 기능의 lifecycle, DOM 통합과 제한된 same-origin 읽기를 소유하는 고정 content script. | Service Worker, YouTube Plugins surface |
| **YouTube Host Match** | Manifest가 YouTube Content Runtime에 허용한 `https://www.youtube.com/*` 범위. | host_permissions, 전체 웹 접근 |
| **Local Storage Mirror** | Chrome API가 없는 개발 환경의 fallback이자 동일 문서 계열의 local cache. | Extension storage, source of truth |
| **Permission** | Manifest required `permissions`가 허용하는 `storage` capability. Note Folder Access와 YouTube Host Match와 구분한다. | 기능 flag, host match |
| **Manifest Source** | 권한과 runtime entry를 선언하는 canonical `public/manifest.json`. | root manifest, package manifest |
| **Root Loader Manifest** | project root를 unpacked extension으로 열 수 있도록 `dist/` prefix를 붙여 생성한 root `manifest.json`. | Manifest Source |
| **Package Manifest** | Vite가 `dist/manifest.json`으로 복사해 Web Store 배포에 포함하는 Manifest. | npm package.json, Manifest Source |
| **Unpacked Development Extension ID** | Manifest Source의 공개 `key`에서 파생되어 Root Loader와 개발용 `dist`에서 유지되는 `pbdkolibcjmadoecjcpedhkbfndaokjf`. | Web Store 운영 ID, 설치마다 바뀌는 개발 ID |
| **Web Store Extension ID** | Chrome Web Store item이 소유하는 운영 ID `ikngcpnodngjldjlcnnikobgbilnadon`. release ZIP은 `key`를 포함하지 않는다. | Unpacked Development Extension ID, Manifest 공개 key |
| **Manifest Locale** | Chrome이 확장 이름·설명·action title을 번역할 때 사용하는 `public/_locales` 메시지. | UI Language |
| **System Theme** | 운영체제 `prefers-color-scheme`을 실시간 투영하는 Theme Mode. | dark mode 자동값 |

## Build와 배포 용어

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Source Asset** | 사람이 수정하고 generator의 입력이 되는 Manifest, locale, SVG, package lock 또는 license 원문. | generated asset |
| **Generated Asset** | source와 generator로 재생성하는 PNG, license JSON, notice, root loader mirror 또는 build output. | source file |
| **Production Dist** | Vite가 만든 unpacked extension과 Web Store package의 검증 입력인 `dist`. | source tree, release ZIP |
| **Web Store Package** | 검증된 `dist`를 root-level entry로 묶은 결정적 ZIP 파일. | dist directory, CRX |
| **Runtime Dependency Notice** | 배포 dependency의 이름·버전·저작권·NOTICE·라이선스 전문을 합친 생성 데이터. | dependency list |
| **Full Gate** | test, typecheck, build와 실제 Chromium smoke를 순서대로 실행하는 `npm run verify`. | release |

## 관계

- Extension Shell은 Toolbar Popup 하나의 React root 안에 Settings Menu를 표시한다.
- Toolbar Popup은 로그인 없이 다섯 YouTube 기능의 on/off를 표시하며 세부 옵션은 설정 메뉴에서 연다.
- 확장 로그인은 제거됐다. Service Worker는 이전 private auth database만 정리하며 인증 서버에 접근하지 않는다.
- YouTube Plugins는 설정 surface이고 YouTube Content Runtime은 host-page 실행 owner다.
- Note Bookmarks를 꺼도 Note Index는 Chrome Storage에 남는다. Watch의 시청 기록과 설정은 일회성 정리에서 삭제한다.
- Note Folder가 정본이다. 확장 page는 열 때, 보이는 YouTube 탭은 Service Worker를 통해 최대 15초에 한 번 다시 읽는다.
- YouTube Clean의 Clean Option은 Chrome Storage에 남지만 Transcript 결과와 Screenshot image는 기능
  설정 저장소에 보존하지 않는다.
- YouTube Transcript가 사용하는 caption track은 YouTube Host Match 안의 same-origin resource다.
- YouTube 썸네일의 자막 작업 버튼·이력 배지·오버레이는 제거했다. watch·Shorts의 자막 UI와 export bridge는 유지한다. 과거 자막 이력은 Service Worker의 일회성 정리에서 삭제하고 표시 설정은 보존하되 사용하지 않는다.
- Shorts 자막 복사는 비활성 same-origin watch tab을 잠시 열고 완료·실패 후 닫는다.
- Extension Options는 UI surface가 아니라 Chrome Storage에 저장되는 data record다.
- UI Language는 React 문구를, Manifest Locale은 Chrome 자체 UI 문구를 번역한다.
- Manifest Source에서 Package Manifest와 Root Loader Manifest가 파생된다.
- Manifest Source의 공개 `key`에서 Unpacked Development Extension ID가 파생되며 개발용 생성 Manifest가
  같은 키를 유지한다. Web Store release ZIP은 `key`를 제거하고 Web Store Extension ID를 사용한다.
- Service Worker와 React surface는 서로 다른 lifecycle을 가지며 UI component가 worker를 소유하지 않는다.
- YouTube Content Runtime은 Note Index만 읽으며 Note Folder handle과 IndexedDB에 접근하지 않는다.
- 계정 기반 Transcript App Link, Desktop capture와 과거 YouTube to Iruda의 등록 버튼·저장 영상 메뉴는 제거했다.
- 다시 읽지 못한 Note Folder의 마지막 영상 ID는 Note Index에 남는다. Service Worker의 refresh는 Note Folder Access를 바꾸지 않는다.

## Flagged ambiguities

| Current name | Ambiguity | Recommended usage |
| --- | --- | --- |
| `Sidebar` / `sidebar.tsx` | 이전 Side Panel의 rail 코드이며 현재 entry에서 mount하지 않는다. | 팝업에 복원하지 않는다. |
| `HomePage` | 이전 Side Panel의 storage surface이며 현재 entry에서 mount하지 않는다. | 팝업에 복원하지 않는다. |
| `options` | Settings Menu와 저장된 Extension Options를 동시에 의미할 수 있다. | UI 문서는 **Settings Menu**, data는 **Extension Options**로 쓴다. |
| `ThemeAppearance` | 이름은 palette를 제어하는 것처럼 보이나 현재 runtime token 계산은 전달된 값을 사용하지 않는다. | 제품 용어로 사용하지 않는다. 제거·복원 여부는 architecture 리팩터링에서 결정한다. |
| root loader | README는 `dist` 로드만 안내하지만 root Manifest mirror도 생성한다. | 정식 지원 또는 제거가 결정되기 전까지 **Root Loader Manifest**로 한정해 부른다. |

Flagged 항목은 현재 코드 rename을 승인한 것이 아니다.
