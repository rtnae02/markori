# Iruda Extension Architecture

> 현재 구현 기준: 2026년 7월 26일

## 1. 범위

Iruda Extension은 `Vite + React + TypeScript`로 빌드하는 Chrome Manifest V3 Side Panel 셸이다.
현재 제품은 재사용 가능한 셸과 선택형 YouTube Folder·YouTube Watched 기능을 제공한다. 인증,
Native Messaging과 과거 캘린더·플래너·사용 리포트 기능은 포함하지 않는다.

배포 권한은 다음 두 개로 제한한다.

- `sidePanel`: 툴바 액션으로 Side Panel을 여는 기능
- `storage`: Side Panel·YouTube content runtime이 표시 설정과 기능 데이터를 공유

별도 `host_permissions`, `optional_host_permissions`, `web_accessible_resources`는 없다.
Manifest Source에는 `https://www.youtube.com/*` top frame에만 적용되는 단일 정적
`content_scripts` entry가 있다. 이 host access는 YouTube Folder·Watched DOM 통합에만 사용한다.

## 2. Runtime과 배포 surface

| Surface | Entry | Owner | 책임 |
| --- | --- | --- | --- |
| Service Worker | `src/background.ts` | background runtime | 설치·브라우저 시작·worker 평가 시 툴바 액션의 Side Panel 동작 설정 |
| Side Panel | `sidepanel.html` → `src/main.tsx` | React Side Panel | Home·YouTube Plugins, 52px Header, 40px 오른쪽 Side Rail |
| Options Page | `options.html` → `src/options-main.tsx` | React Options | 테마·언어·Side Rail tooltip 설정과 오픈소스 라이선스 열람 |
| YouTube Content Runtime | `src/plugins/youtube/content-script.ts` → `content-scripts/youtube.js` | YouTube host integration | Folder·Watched toggle lifecycle과 YouTube top-frame DOM 통합 |
| Manifest source | `public/manifest.json` | build source | 권한, entry point, icon과 locale 선언 |
| Web Store package | `dist` → ZIP | release scripts | 검증된 root-level Chrome Web Store 배포물 |

Side Panel과 Options Page는 별도 React root이며 같은 `ExtensionOptions`, theme runtime, UI language
messages, Pretendard font와 전역 CSS 계약을 소비한다.

## 3. Module owner

| 영역 | Owner |
| --- | --- |
| Manifest와 최소 권한 | `public/manifest.json` |
| Service Worker lifecycle | `src/background.ts` |
| Side Panel 조합 | `src/App.tsx`, `src/components/main-panel.tsx`, `src/components/sidebar.tsx` |
| Options Page 조합과 화면 상태 | `src/options-app.tsx` |
| Chrome UI capability Adapter | `src/lib/extension.ts` |
| YouTube Plugins surface | `src/pages/youtube-page.tsx` |
| YouTube 기능 설정 | `src/plugins/youtube/preferences.ts`, `preferences-model.ts` |
| YouTube content lifecycle | `src/plugins/youtube/content-script.ts` |
| YouTube Folder | `src/plugins/youtube/runtime/folder.ts` |
| YouTube Watched | `src/plugins/youtube/runtime/watched.ts` |
| YouTube content storage·normalization | `src/plugins/youtube/runtime/chrome.ts`, `model.ts` |
| 저장 옵션과 동기화 | `src/theme/preferences.ts` |
| theme mode 투영과 system listener | `src/theme/runtime.ts` |
| 실제 light/dark CSS 변수 값 | `src/theme/design-tokens.ts` |
| 초기 렌더 전 CSS fallback, 공용 typography와 Tailwind source 경계 | `src/index.css` |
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
    → Side Panel App 또는 OptionsApp
      → shared UI / messages / theme preferences
        → Chrome Adapter

Manifest YouTube match
  → fixed classic content script
    → Folder / Watched lifecycle
      → YouTube DOM + Chrome storage

theme runtime
  → design tokens

build scripts
  → source manifest / source icons / package lock
  → generated files / dist / release ZIP
```

- React component는 `chrome.*`를 직접 호출하지 않고 `src/lib/extension.ts` 또는 capability owner를
  사용한다.
- Service Worker는 renderer lifecycle과 분리된 runtime이므로 `src/background.ts`가 필요한
  `chrome.runtime`과 `chrome.sidePanel` 동작을 직접 소유한다.
- Theme preference는 Chrome storage와 local fallback의 차이를 숨기고 UI에는 정규화된
  `ExtensionOptions`만 제공한다.
- UI module은 build script, source Manifest 또는 Service Worker를 import하지 않는다.
- Side Panel과 Options Page가 실제로 공유하는 표현 정책만 공용 primitive 또는 theme owner로 올린다.
- YouTube React surface는 기능 설정 owner만 호출한다. 실제 host-page DOM과 same-origin 요청은
  YouTube content runtime에 머문다.
- YouTube content runtime은 `www.youtube.com` top frame만 허용하고 broad host access,
  `chrome.scripting`, `tabs` 또는 web-accessible resource를 사용하지 않는다.

## 5. 주요 데이터 흐름

### 5.1 시작과 옵션 복원

1. `src/main.tsx` 또는 `src/options-main.tsx`가 `loadExtensionOptions()`를 호출한다.
2. Chrome 환경에서는 `chrome.storage.local["options"]`를 우선 읽는다.
3. Chrome storage를 사용할 수 없는 개발 환경에서는 `localStorage["iruda-shell-options"]`를 사용한다.
4. 읽은 값은 `themeMode`, `railTooltips`, `lang`의 허용 범위로 정규화한다.
5. React mount 전에 `applyThemeAppearance()`가 root theme class, data attribute와 CSS 변수를 투영한다.
6. 각 React root는 storage 변경을 구독하여 다른 surface의 변경을 반영한다.

Chrome storage가 있는 환경에서는 이것이 공유 저장소이고 localStorage는 fallback 겸 local mirror다.

### 5.2 옵션 변경

Options Page는 화면 상태를 먼저 갱신한 뒤 `saveExtensionOptions()`에 변경 patch를 전달한다. 저장 owner는
현재 값을 다시 읽고 정규화한 전체 옵션을 Chrome storage와 local mirror에 쓴다. Side Panel과 Options
Page의 subscription이 변경된 옵션을 수신한다.

### 5.3 Theme

`themeMode`는 `light | dark | system`이다. `system`은
`prefers-color-scheme`을 관찰한다. Theme runtime은 document root의 `.dark`, `color-scheme`,
`data-theme-mode`, `data-resolved-theme-mode`와 CSS 변수를 함께 갱신한다.

`src/index.css`에는 React가 실행되기 전 화면을 위한 같은 의미의 startup token이 있다. 현재 CSS와
`src/theme/design-tokens.ts`는 QA가 일치 여부를 검사하지만 두 projection을 함께 변경해야 한다.

### 5.4 UI language와 Manifest locale

- `src/i18n/messages.ts`: 저장된 `lang`에 따라 Side Panel·Options의 React 문구를 선택한다.
- `public/_locales`: Chrome이 Manifest의 이름, 설명과 액션 제목을 번역한다.

두 체계는 같은 언어 코드를 사용하지만 runtime과 소비자가 다르다.

### 5.5 라이선스

1. `scripts/generate-licenses.mjs`가 `package-lock.json`에서 runtime dependency graph를 계산한다.
2. 설치된 패키지의 LICENSE·COPYING·NOTICE를 읽고, 검토된 Pretendard override를 적용한다.
3. `public/licenses.json`과 `public/THIRD_PARTY_NOTICES.txt`를 생성한다.
4. Vite가 이를 `dist`에 복사한다.
5. Options Page는 `src/licenses.ts`를 통해 JSON을 검증하고 전문을 표시한다.

### 5.6 YouTube 기능 설정과 lifecycle

1. Side Rail에서 YouTube Plugins를 선택하면 `src/pages/youtube-page.tsx`가 기능 설정을 읽는다.
2. `src/plugins/youtube/preferences.ts`는 Folder·Watched toggle과 Watched overlay mode를
   `chrome.storage.local`에 정규화해 저장한다. 두 기능의 기본값은 꺼짐이다.
3. `content-scripts/youtube.js`는 모든 `www.youtube.com` top frame에 정적으로 로드되지만, 저장
   toggle이 켜진 기능만 mount한다.
4. storage change를 받으면 같은 페이지에서 기능을 mount 또는 cleanup한다. 새 권한·reload는 필요하지
   않다.
5. UI language가 바뀌면 활성 YouTube runtime을 새 언어로 다시 mount한다.

### 5.7 YouTube Folder

1. 기능을 켜면 YouTube 왼쪽 navigation에 Folder 진입 버튼을 추가한다.
2. Folder modal은 로그인된 YouTube의 same-origin `youtubei/v1/browse | guide` endpoint에서 구독
   channel metadata를 읽고, 실패하면 현재 DOM에서 확인 가능한 channel을 사용한다.
3. 폴더, channel cache와 assignment는 `chrome.storage.local["yt_folder_state_v1"]`에 정규화해
   저장한다.
4. 기능을 끄면 observer, navigation button, modal과 style을 제거한다.

### 5.8 YouTube Watched

1. 기능을 켜면 일반 video player와 Shorts에 watched toggle을 추가한다.
2. 사용자가 표시한 video ID는 `chrome.storage.local["ytwl_watched_ids"]`에 중복 없이 저장한다.
3. Home·검색·목록·Shorts thumbnail에 badge와 선택한 `none | dim | full` overlay를 적용한다.
4. 기능을 끄면 observer, action button, badge, overlay와 style을 제거한다.

## 6. Source와 generated file

| Source of truth | Generated output | 생성 명령 |
| --- | --- | --- |
| `public/manifest.json` | `manifest.json`, `dist/manifest.json` | `npm run build` |
| `public/_locales` | `_locales`, `dist/_locales` | `npm run build` |
| `src/icons/icon_iruda.svg` | `public/icons/*.png`, `dist/icons/*.png` | `npm run icons` |
| `package-lock.json` + 설치 패키지 원문 + `third-party-licenses` | `public/licenses.json`, `public/THIRD_PARTY_NOTICES.txt`, `dist` 사본 | `npm run licenses` |
| TypeScript·CSS·HTML source | `dist` | `npm run build` |

생성 파일을 직접 편집하지 않는다. Root `manifest.json`과 root `_locales`는
`scripts/sync-root-loader.mjs`가 project-root loader 형식으로 복제한다. 현재 README가 지원하는 수동
로드 경로는 `dist`이며, root loader mirror를 장기 지원할지는 아직 결정되지 않았다.

## 7. Build와 release

### 기본 build

```text
npm run icons
  → npm run licenses
  → tsc -b
  → vite build
  → sync-root-loader
```

Vite는 Side Panel, Options Page, Service Worker와 YouTube content runtime을 하나의 `dist`에 만든다.
Service Worker는 고정 `background.js`, YouTube runtime은 import 없는 고정
`content-scripts/youtube.js`, UI chunk와 asset은 hash 이름을 사용한다. source-only `dist/src`는
build plugin이 제거한다.

Tailwind CSS는 자동 repository 탐색을 사용하지 않는다. `src/index.css`가 `source(none)`으로 자동
탐색을 끄고 `src`, `sidepanel.html`, `options.html`만 production UI source로 등록한다. 따라서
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
| `npm test` | Manifest 최소 권한, shell baseline, YouTube model·lifecycle 계약, theme, 공용 UI, 라이선스와 패키저 단위 계약 |
| `npm run typecheck` | React·runtime TypeScript |
| `npm run build` | icon·license 생성, TS build, Vite output과 root loader mirror |
| `npm run test:extension` | 실제 Chromium extension 로드, Tailwind source 경계와 실제 `dist` ZIP smoke |
| `npm run verify` | test → typecheck → build → extension smoke 전체 gate |
| `npm run release:web-store` | audit → 전체 gate → release ZIP 생성 |

CI는 Node 24와 Chromium을 준비하고 high audit와 `npm run verify`를 실행한다.

## 9. 현재 결정과 알려진 제약

- 현재 제품은 재사용 가능한 Extension Shell과 승인된 YouTube Folder·Watched만 제공한다.
- Manifest 권한은 `sidePanel`, `storage`만 허용한다.
- Manifest host-page 범위는 `https://www.youtube.com/*` 정적 content script 하나로 제한한다.
- Side Panel은 Home·YouTube Plugins와 Options Page 진입점을 제공한다.
- Options Page가 설정과 라이선스 열람을 소유한다.
- Chrome storage가 surface 간 설정 공유의 기준이고 localStorage는 개발 fallback·mirror다.
- Pretendard Variable 1.3.9를 모든 UI에 로컬 번들한다.
- Theme의 startup CSS와 runtime token projection은 현재 중복되어 있으며 함께 검증한다.
- `ThemeAppearance` model의 일부 값은 현재 실제 token 계산에 사용되지 않는다. 제거·단순화는 별도
  리팩터링 결정이다.
- Root loader mirror의 실제 지원 여부는 불명확하다. 제거 또는 정식 지원은 별도 결정으로 남긴다.
- Tailwind CSS utility는 `src`와 두 HTML entry에서만 생성한다. repository 문서와 QA는 build
  입력이 아니며 `qa/tailwind-source-boundary.smoke.mjs`가 이 경계를 검증한다.

## 10. 채택되지 않은 리뷰 후보

다음은 현재 계약이 아니라 후속 검토 대상이다.

1. 무시되는 `ThemeAppearance` parameter와 중복 theme representation을 제거하여 theme interface를
   `ThemeMode` 중심으로 단순화한다.
2. `dist`만 수동 로드할 경우 root Manifest·locale mirror와 `sync-root-loader`를 제거한다. Root 로드를
   지원한다면 README와 focused test를 추가한다.
3. 거의 동일한 `src/main.tsx`와 `src/options-main.tsx` bootstrap을 작은 공용 bootstrap helper로
   통합할지 검토한다.
이 후보는 사용자 승인 전까지 구현 규칙이 아니다.
