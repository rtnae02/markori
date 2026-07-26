# Iruda Extension Ubiquitous Language

> 현재 구현 기준: 2026년 7월 26일

이 문서는 Iruda Extension에서 같은 개념을 같은 이름으로 부르기 위한 canonical glossary다. 사용자에게
보이는 제품 개념과 Chrome 플랫폼 구현 용어를 구분한다.

## 제품 용어

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Extension Shell** | Side Panel, Side Rail, Options Page와 공유 표시 설정을 제공하고 선택형 기능을 수용하는 Iruda Extension baseline. | 완성된 확장 프로그램, 플러그인 플랫폼 |
| **Home** | Side Panel이 처음 표시하며 Side Rail에서 기능을 선택하도록 안내하는 시작 surface. | Home Page, 대시보드 |
| **YouTube Plugins** | Side Panel에서 YouTube Folder·YouTube Watched의 활성 상태와 표시 옵션을 관리하는 feature surface. | YouTube Page, 유튜브 설정 전체 |
| **YouTube Folder** | YouTube 구독 channel을 사용자가 만든 폴더에 분류하고 관리하는 선택형 기능. | 구독 폴더 버튼, 북마크 폴더 |
| **YouTube Watched** | 사용자가 video를 시청 완료로 표시하고 YouTube thumbnail에서 그 상태를 구분하는 선택형 기능. | 시청 기록, 자동 재생 기록 |
| **Watched Overlay Mode** | watched thumbnail의 가림 정도를 `none | dim | full`로 선택하는 설정. | 투명도, 시청 상태 |
| **Display Settings** | theme mode, UI language와 Side Rail tooltip처럼 제품 기능과 무관한 셸 표시 옵션 묶음. | 일반 설정, 환경 설정 전체 |
| **Theme Mode** | 사용자가 선택하는 `light`, `dark`, `system` 표시 방식. | Theme Appearance, palette |
| **UI Language** | Side Panel과 Options Page의 React 문구에 사용하는 `ko | en` 선택. | locale, Manifest locale |
| **Side Rail Tooltip** | Side Rail icon에 pointer hover할 때 표시하는 보조 label 설정. | Sidebar tooltip |
| **Open-source Licenses** | 배포 dependency의 저작권 고지와 라이선스 전문을 보여 주는 Options panel. | 법적 고지 전체, 패키지 정보 |
| **Extension Options** | `themeMode`, `railTooltips`, `lang`으로 이루어진 정규화된 저장 설정 record. | Options Page, settings state |

## Chrome 플랫폼 용어

| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Side Panel** | Chrome 창 옆에 표시되는 확장 프로그램의 기본 React surface. | Sidebar, Side Rail |
| **Side Rail** | Side Panel 오른쪽에 있는 40px 세로 navigation control 영역. | Side Panel, Sidebar |
| **Options Page** | Chrome이 별도 문서로 여는 표시 설정·라이선스 React surface. | Extension Options, 설정 객체 |
| **Service Worker** | 설치·브라우저 시작·worker 평가 시 Side Panel 동작을 구성하는 Manifest V3 background runtime. | background page, React background |
| **Chrome API Adapter** | UI가 Chrome runtime·storage 차이를 직접 알지 않도록 감싸는 `src/lib/extension.ts` interface. | browser helper, domain service |
| **Chrome Storage** | React surface와 YouTube Content Runtime이 표시 설정·기능 설정·기능 데이터를 공유하는 `chrome.storage.local` 저장소. | localStorage |
| **YouTube Content Runtime** | `www.youtube.com` top frame에서 Folder·Watched lifecycle과 DOM 통합을 소유하는 고정 content script. | Service Worker, YouTube Plugins surface |
| **YouTube Host Match** | Manifest가 YouTube Content Runtime에 허용한 `https://www.youtube.com/*` 범위. | host_permissions, 전체 웹 접근 |
| **Local Storage Mirror** | Chrome API가 없는 개발 환경의 fallback이자 동일 문서 계열의 local cache. | Extension storage, source of truth |
| **Permission** | Manifest `permissions`가 허용하는 Chrome capability. 현재는 `sidePanel`과 `storage`만 존재하며 YouTube Host Match와 구분한다. | 기능 flag, host match |
| **Manifest Source** | 권한과 runtime entry를 선언하는 canonical `public/manifest.json`. | root manifest, package manifest |
| **Root Loader Manifest** | project root를 unpacked extension으로 열 수 있도록 `dist/` prefix를 붙여 생성한 root `manifest.json`. | Manifest Source |
| **Package Manifest** | Vite가 `dist/manifest.json`으로 복사해 Web Store 배포에 포함하는 Manifest. | npm package.json, Manifest Source |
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

- Extension Shell은 Side Panel과 Options Page 두 React root를 가진다.
- Side Panel 안에는 Main Panel과 Side Rail이 있다.
- Main Panel은 Home 또는 YouTube Plugins를 표시한다.
- YouTube Plugins는 설정 surface이고 YouTube Content Runtime은 host-page 실행 owner다.
- YouTube Folder의 폴더 assignment와 YouTube Watched의 video ID는 Chrome Storage에 남는다.
- Extension Options는 UI surface가 아니라 Chrome Storage에 저장되는 data record다.
- UI Language는 React 문구를, Manifest Locale은 Chrome 자체 UI 문구를 번역한다.
- Manifest Source에서 Package Manifest와 Root Loader Manifest가 파생된다.
- Service Worker와 React surface는 서로 다른 lifecycle을 가지며 UI component가 worker를 소유하지 않는다.

## Flagged ambiguities

| Current name | Ambiguity | Recommended usage |
| --- | --- | --- |
| `Sidebar` / `sidebar.tsx` | 실제 UI는 Side Panel이 아니라 오른쪽 40px rail이다. | 문서와 새 API에서는 **Side Rail**을 사용한다. 기존 파일명 변경은 별도 리팩터링이다. |
| `HomePage` | 브라우저 page나 route가 아니라 Side Panel 내부 Home surface다. | 제품 용어는 **Home**, 새 component naming은 `HomeView` 후보로 둔다. |
| `options` | Options Page와 저장된 Extension Options를 동시에 의미할 수 있다. | UI 문서는 **Options Page**, data는 **Extension Options**로 쓴다. |
| `ThemeAppearance` | 이름은 palette를 제어하는 것처럼 보이나 현재 runtime token 계산은 전달된 값을 사용하지 않는다. | 제품 용어로 사용하지 않는다. 제거·복원 여부는 architecture 리팩터링에서 결정한다. |
| root loader | README는 `dist` 로드만 안내하지만 root Manifest mirror도 생성한다. | 정식 지원 또는 제거가 결정되기 전까지 **Root Loader Manifest**로 한정해 부른다. |

Flagged 항목은 현재 코드 rename을 승인한 것이 아니다.
