# Iruda Extension Design Contract

> 현재 구현 기준: 2026년 8월 18일

## 1. 범위와 owner

이 문서는 Toolbar Popup과 Settings Menu가 실제로 공유하는 시각·상호작용
계약만 소유한다. 제품 기능 전용 copy와 단일 화면 내부 구성은 각 surface가 소유한다.

| Contract | Owner |
| --- | --- |
| Theme mode와 root projection | `src/theme/runtime.ts` |
| light/dark token 값 | `src/theme/design-tokens.ts` |
| startup token 생성 | `scripts/generate-theme-css.mjs`, `src/theme/generated-startup-theme.css` |
| Tailwind projection·source 경계·typography | `src/index.css` |
| 저장된 표시 설정 | `src/theme/preferences.ts` |
| Toolbar Popup | `src/App.tsx`, `src/popup.css` |
| Overlay scroll | `src/components/overlay-scroll-area.tsx`, `.css` |
| 공용 Button·Empty State | `src/components/ui` |
| Settings Menu layout | `src/extension-settings.tsx` |

## 2. Theme

### Mode

- `light`: light token을 사용한다.
- `dark`: dark token을 사용하고 root에 `.dark`를 둔다.
- `system`: `prefers-color-scheme`을 관찰해 light/dark를 실시간 투영한다.
- 기본값은 `system`이다.

Theme runtime은 root에 다음 상태를 함께 투영한다.

- `data-theme-mode`: 사용자가 요청한 mode
- `data-resolved-theme-mode`, `data-theme`, `data-iruda-theme`: 실제 light/dark mode
- `.dark`: Tailwind dark variant
- `color-scheme`

Toolbar Popup과 Settings Menu는 React mount 전에 저장된 옵션을 읽고 theme를 적용한다. Chrome storage 변경을
구독하여 열린 surface끼리 mode 변경을 공유한다.

### Token

공유 component는 raw hex 대신 다음 CSS 역할을 소비한다.

- surface: `background`, `surface-1`, `surface-2`, `surface-3`, `surface-floating`
- content: `foreground`, `muted-foreground`
- structure: `border`, `input`, `stroke-weak`, `stroke-strong`, `divider-strong`
- interaction: `primary`, `ring`, `state-hover`, `state-selected`, `state-active`
- status: `status-neutral | busy | disabled | error | pending | ready`
- shell: `shell-canvas`, `shell-main`, `shell-sidebar`, `shell-header` (기존 rail token은 하위 호환으로 유지)
- elevation: `elevation-1`, `elevation-2`

`src/theme/design-tokens.ts`가 runtime과 startup 값의 유일한 source다.
`scripts/generate-theme-css.mjs`가 React 실행 전 필요한 `generated-startup-theme.css`를 만들며
`src/index.css`가 이를 import한다. token 변경 후 `npm run theme-css`를 실행해야 하고 생성 파일은
직접 편집하지 않는다.

Theme public contract는 실제 사용자 설정과 동일한 `light | dark | system` mode뿐이다.

Tailwind utility는 `src`와 `popup.html`에서만 생성한다. 자동 repository 탐색은
사용하지 않으며 문서, QA와 script의 class-like 문자열은 UI 계약이나 production CSS 입력이 아니다.

## 3. Typography

기본 UI font는 로컬 번들한 `Pretendard Variable 1.3.9`다.

```css
"Pretendard Variable", Pretendard, Inter, ui-sans-serif, system-ui,
-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
```

- `src/index.css`가 공식 variable WOFF2 CSS를 import한다.
- 외부 font CDN을 사용하지 않는다.
- 공식 CSS의 `font-display: swap`, weight `45 920`을 사용한다.
- button, input, textarea와 select는 상위 font를 상속한다.
- Web Store 배포물에는 WOFF2와 SIL OFL 1.1 고지를 함께 포함한다.

세부 배포 정책은 `docs/폰트/폰트 적용 현황.md`와
`docs/라이선스/오픈소스 라이선스 정책.md`가 소유한다.

현재 text scale은 `12px | 14px | 16px | 20px`을 기본으로 사용하며 Toolbar Popup title은
`16px / 20px / 600`이다.

## 4. Shape, spacing과 motion

- radius token: `xs 4px`, `sm 6px`, `md 8px`, `lg 12px`
- 일반 compact control: 높이 32px
- 공용 Button: `sm 32px`, `md 40px`, `lg 48px`
- Popup settings control: 32px 정사각형
- 기본 interaction transition: 150ms
- Overlay thumb: opacity 160ms, color 120ms
- Overlay thumb 최소 길이: 24px

공용 Button, Overlay scroll과 Popup switch는 reduced-motion 환경에서 transition을 제거한다.

## 5. Toolbar Popup

팝업은 360px 폭, 580px 선호 높이를 사용한다. 브라우저가 높이를 제한하면 실제 viewport 높이에 맞춰 기능 목록과 설정 본문을 스크롤하며 헤더·푸터를 유지한다. native popup의 초기 높이를 기준으로 문서 전체 높이를 계산하지 않아 자동 크기 계산 중 화면이 축소되지 않게 한다.

- Chrome action의 기본 surface는 `popup.html`이다. Side Panel·Side Rail·Home 탐색을 표시하지 않는다.
- 폭은 360px, 선호 높이는 580px다. 브라우저의 실제 가용 높이에 맞춰 본문을 스크롤한다. 확대·긴 오류 안내나 세부 설정 내용이 길어져도 header와 footer는 유지한다.
- Header는 `Iruda` title, 노트 폴더 상태 링크와 32px 설정 버튼을 제공한다. 상태 링크는 8px 점과 opacity 0.6의 11px 라벨이다. 폴더가 없으면 `--muted-foreground` 점과 `노트 폴더 연결`, 모든 폴더를 읽을 수 있으면 `--status-ready` 점과 `노트 영상 N개`, 다시 허용이 필요하거나 찾을 수 없는 폴더가 있으면 `--status-pending` 점과 `노트 폴더 확인 필요`를 표시한다. 어느 상태든 누르면 Popup의 노트 북마크 설정을 열며 hover·키보드 focus 표시를 제공한다. 그 설정은 노트 폴더 탭과 같은 `NoteSources`(폴더 연결 버튼, 폴더 목록과 연결 해제, 앱 연결)를 보여 준다. 팝업은 폴더 picker나 폴더 권한 요청을 열지 않는다(열면 팝업이 닫힌다). 그래서 `폴더 연결`·`접근 다시 허용`은 `note-folders.html`을 새 탭으로 연다.
- 본문에는 `영상 선택` action과 노트 북마크·Transcript·Screenshot·Shorts To Watch·Clean의 다섯 스위치를 둔다. 내용이 길면 기존 본문 스크롤 안에서 접근하고 footer는 고정한다.
- 노트 북마크는 기본 꺼짐이다. 켜면 노트에 있는 영상의 썸네일에 북마크를 표시하고, 끄면 즉시 제거한다. 연결한 폴더와 읽은 목록은 유지한다. 노트 폴더를 연결하면 켜진다.
- Transcript 설정은 복사·Markdown 저장·Shorts에 동일하게 적용되며 설정 창에 적용 범위를 안내한다. 상단 프롬프트는 YAML 메타데이터 다음, 자막 본문 앞에 위치한다.
- YouTube 썸네일에는 자막 작업 버튼·자막 이력 배지·추출 오버레이를 표시하지 않는다. 상세 자막 panel과 Shorts의 자막 버튼은 유지하며 설정 메뉴의 자막 배지·오버레이 설정은 제거한다.
- 각 row는 icon, label·description, on/off 상태를 표시한다. native checkbox의 `role="switch"`와 label 클릭·Space 키를 지원한다.
- 로딩·저장 중에는 중복 입력을 막는다. 저장 실패는 켜짐으로 표시하지 않고 alert를 제공한다. 로드 실패에는 재시도 버튼을 제공한다.
- Footer는 왼쪽 후원 링크와 오른쪽 `데스크톱 앱 다운받기` 링크를 한 줄로 배치한다. 각 링크는 16px 커피·다운로드 icon, label과 외부 링크 icon으로 구성하며 키보드 focus 표시를 제공한다. 후원은 GitHub Sponsors(`https://github.com/sponsors/rtnae02`), 앱 다운로드는 유튜브_노트 저장소 `https://github.com/rtnae02/youtube_note`을 새 탭에서 연다(설정 메뉴의 웹사이트 링크는 `https://iruda.app/` 유지). URL은 `src/lib/support-links.ts`를 통해 설정 메뉴와 공유한다. 평상시 적용 완료 안내는 표시하지 않고 로딩·저장 중·오류 상태만 필요할 때 표시하며 후원 설명은 tooltip으로 제공한다.
- 팝업을 닫아도 Chrome storage와 content runtime은 유지된다. 저장된 theme와 language를 설정 메뉴과 공유한다.
- 노트 북마크 행에는 스위치와 분리한 28px 세부 설정 버튼을 둔다. 팝업 행의 설정 버튼은 테두리 없이 표시하고 hover·키보드 focus 표시는 유지한다. 기능이 꺼져 있어도 설정할 수 있으며 버튼 클릭은 스위치를 변경하지 않는다.
- YouTube Clean 행에도 같은 크기의 세부 설정 버튼을 둔다. Popup과 설정 메뉴은 `src/plugins/youtube/clean-settings.tsx`를 공유해 Shorts·댓글·홈 피드·추천 영상 숨김을 설정한다. 기능이 꺼져 있어도 옵션을 저장할 수 있고, Clean을 켜면 적용된다는 안내를 표시한다. 설정을 열거나 저장하는 동작으로 Clean을 자동 활성화하지 않는다.
- 셸·노트 북마크·Clean 설정은 `src/components/settings-popover.tsx`의 `popover="manual"`로 버튼에 정렬해 연다. viewport 사방 8px 여백을 유지하며 아래 공간이 부족하면 위로 배치한다. 배경을 차단하거나 Tab을 가두지 않는다. 같은 버튼·Escape·바깥 클릭으로 닫고, Escape는 진입 버튼에 초점을 복원한다. 바깥 클릭·Tab 이동은 대상의 초점을 유지한다. 언어 listbox의 Escape는 가장 위 UI만 닫는다.
- 메뉴 제목은 고정하고 본문만 공용 `OverlayScrollArea`로 스크롤한다. native scrollbar는 숨기고 내용 위에 thumb를 표시해 가로 너비를 빼앗지 않는다. 기능 목록도 같은 컴포넌트를 사용한다.
- 노트 북마크 메뉴는 북마크 아이콘·제품명·`북마크 설정` 부제, 노트에 있는 영상 수 배지, 연결한 폴더 이름(확인이 필요하면 `노트 폴더 확인 필요`), `노트 폴더 관리` 새 탭 링크와 썸네일 오버레이 선택을 표시한다. 오버레이는 native select로 `오버레이 없음`·`반투명 검정 (50%)`·`검정으로 가리기`(기본값)를 제공한다. 기능이 꺼져 있어도 저장할 수 있고 노트 북마크를 켜면 적용한다는 안내를 표시한다. 저장 중에는 입력을 비활성화하며 실패하면 마지막 성공 값을 유지한다. Watch 상태·오버레이 옵션은 복원하지 않는다.
- 선택한 테마 버튼과 활성 스위치는 `primary` 파란색과 `primary-foreground`를 사용한다.

일반 영상·Shorts 자막 복사 버튼은 실제 복사 성공 후 체크 아이콘과 `복사됨 · 다시 복사` 설명을 표시하며 다시 복사할 수 있다. Shorts의 짧은 라벨은 `복사됨`이다. 복사 여부를 저장하지 않고 현재 페이지의 영상별 메모리에만 두므로 새로고침·기능 종료 시 체크가 사라진다. 저장된 복사 기록이나 다른 탭의 복사 상태는 표시하지 않는다. 일반 영상의 버튼이 YouTube native 스크립트 header로 이동해도 같은 페이지의 체크 상태를 유지한다. 자막 복사 버튼에만 표시하며 썸네일 배지·오버레이를 만들지 않는다. 복사 실패·추출 완료·파일 저장만으로는 체크하지 않는다.

watch Transcript Panel은 모노 색상과 조밀한 간격을 사용한다. 제목·상태·언어 선택을 상단에, 새로고침·설정·저장·전체 복사를 하단에 둔다. 본문은 15px(좁은 열 14px), 기본 행은 최소 42px, 하단 버튼은 36px이며 터치 환경의 버튼은 44px 이상이다. 활성 읽기 탭과 전체 복사는 단색 채움으로 강조하고, 현재 재생 구간은 붉은 시작선과 채운 시간 버튼으로 표시한다. `현재 구간` 배지는 표시하지 않는다. 작은 열에서는 새로고침·설정의 시각 라벨을 숨기되 접근성 이름과 tooltip은 유지한다. light/dark 색상은 YouTube의 `html[dark]` 상태를 따른다.
썸네일 북마크는 왼쪽 위(위 0px, 왼쪽 8px)의 32×44px 리본 하나이며 체크 아이콘을 항상 표시한다. 표시 전용 요소(`role="img"`, 이름 `노트에 있는 영상`)이고 `pointer-events: none`이라 클릭·hover·키보드는 썸네일 링크로 그대로 간다. 오른쪽에는 별도 버튼을 두지 않아 YouTube 나중에 볼 동영상 버튼과 겹치지 않게 한다.
YouTube 다크 테마(`html[dark]`)에서는 흰색(`#FFFFFF`) 바탕과 검은색 아이콘, 라이트 테마에서는 검은색 바탕과 흰색 아이콘을 표시하며 페이지 테마 변경을 즉시 반영한다.
리본 가장자리와 아래 V자에는 1px 반대색 외곽선을 안쪽으로 그린다. 흰 리본은 검은색 35%, 검은 리본은 흰색 40%를 사용해 같은 밝기의 썸네일에서도 윤곽을 구분한다. 리본 크기·위치는 유지하고 그림자는 추가하지 않는다.
노트 북마크는 북마크·썸네일 오버레이와 영상 페이지의 `노트에 저장` 버튼을 켜고 끈다. 시청 상태·기본 시청 상태 설정, 썸네일 메뉴·등록 동작, hover tooltip·길게 누르기 진입은 제공하지 않는다.
영상 페이지의 `노트에 저장` 버튼은 좋아요·공유 줄 끝(시작 여백 8px)에 YouTube 버튼과 같은 36px 높이·18px 반경 pill로 둔다. 20px 북마크 아이콘과 14px/500 라벨, light `rgba(0,0,0,.05)`·dark `rgba(255,255,255,.1)` 배경이며 hover에서 한 단계 진해진다. 노트에 있으면 체크 아이콘과 `노트에 있음`으로 바뀌고 `aria-disabled`가 된다. 저장 중·실패·폴더 확인 필요는 라벨로 알린다(`aria-live="polite"`).
노트에 있는 영상의 썸네일에는 북마크와 선택한 검정 오버레이를 표시한다. 오버레이는 일반 영상·Shorts 썸네일과 미리보기의 영상 영역에만 적용하며 제목·본문 링크는 덮지 않는다. 북마크는 오버레이 위에 두고 둘 다 클릭을 가로채지 않는다. 노트 index 변경·썸네일 재활용·설정 변경을 즉시 반영한다. Watch의 시청 완료 캡슐·플레이어 및 Shorts의 시청 토글은 만들지 않는다. 기능을 꺼도 노트 index와 표시 설정은 유지한다.
Popup의 `영상 선택`은 YouTube 페이지에 선택 모드를 연다. 채널 페이지의 탭 줄 오른쪽에는 같은 모드를 여닫는 `영상 선택` action과 그 왼쪽 `노트에 있는 영상 숨기기` 체크박스를 제공한다. 아이콘·배경·테두리 없이 native 탭의 글꼴·색상·높이에 맞추고, 선택 모드에서는 밑줄과 `aria-pressed`로 활성 상태를 표시한다. 실제 YouTube 탐색 탭과 분리한 native button으로 Enter·Space를 지원하며 노트 북마크 스위치와 독립적으로 동작한다. 헤더 재생성·SPA 이동·언어 변경 시 중복 없이 갱신하고 채널을 벗어나면 제거한다.
영상 카드 클릭·체크 버튼·키보드 Enter/Space로 선택하고, 하단에는 `URL 복사`를 둔다. 현재 로드된 목록 선택·선택 해제·닫기를 제공하며 선택은 영상 ID로 중복 제거하고 최대 50개로 제한한다. 설명란·댓글의 아이콘 링크에는 선택 체크를 붙이지 않는다. 선택 체크는 썸네일 왼쪽 아래에 두어 왼쪽 위 북마크와 오른쪽 YouTube 버튼을 피한다. 선택 중에는 영상 카드 클릭으로 탐색하거나 개별 기능을 실행하지 않는다.
선택 작업바는 YouTube 테마와 관계없이 밝은 배경·어두운 글자를 유지하는 최대 720px의 작은 하단 도크다. 기본 2단 배치는 높이 약 100px이며, 버튼은 최소 32px 높이·아이콘은 16px·선택 개수는 16px로 표시한다. 위쪽에는 선택 개수·영상/Shorts 구분과 현재 목록 선택·선택 해제·닫기를, 구분선 아래에는 범위 안내와 검은색 `URL 복사` 버튼을 둔다. 선택 전에는 안내 문구를 표시하고 선택 해제·복사를 비활성화한다. 640px 이하 화면에서는 관리 버튼과 실행 버튼을 줄바꿈하며, 결과·오류와 직접 복사 입력란은 필요한 상태에서만 아래로 펼친다.
URL 복사는 주소를 한 줄씩 기록하며 실패하면 직접 복사할 텍스트를 제공한다. URL 복사는 Watch 기록이나 설정을 읽거나 저장하지 않는다. Escape·닫기·페이지 이동은 선택 모드를 종료한다.

## 6. Settings Menu

- 셸 메뉴는 테마 선택·언어·지원 링크·라이선스를 한 화면에 표시한다. 전체 설정 화면이나 navigation 탭을 두지 않는다. 기능별 옵션은 해당 기능의 설정 버튼에 둔다.
- 언어는 현재 label과 chevron을 가진 button과 floating listbox를 사용한다. trigger 폭·viewport 가용 공간을 따르며 선택 항목의 check와 `aria-selected`, 방향키·Home/End·Enter/Space·Escape를 지원한다.
- 로그인·로그아웃·계정 관리와 로그인용 정책 동의 UI를 제공하지 않는다.
- 웹사이트·문의·후원·라이선스는 단일 focus 가능한 링크다. 라이선스는 `licenses.html` 새 탭에서 생성된 `licenses.json`의 모든 저작권 고지와 전문을 표시한다. Popup과 같은 bootstrap·theme·language를 사용한다.
- 노트 폴더 탭(`note-folders.html`)은 Popup과 같은 bootstrap·theme·language를 쓰는 최대 672px 폭의 단일 화면이다. 제목·설명, primary `폴더 연결`과 필요할 때만 outline `접근 다시 허용`, `방문할 때마다 허용` 안내, 폴더 목록(폴더 icon·이름·`영상 N개 · 노트 M개`·접근 문제 문구·ghost `연결 해제`)을 차례로 둔다. 작업 중에는 버튼을 비활성화하고 상태 문구를 표시하며, picker 취소는 오류로 표시하지 않는다. 첫 설치 때 자동으로 열린다.

## 7. 공용 UI primitive

### Button

- native button attribute를 그대로 전달한다.
- variant: `primary | ghost | outline | icon`
- size: `sm | md | lg`
- focus-visible ring, disabled opacity와 pointer blocking을 소유한다.
- icon variant는 정사각형 hit target을 제공한다.

### Empty State

- icon, title은 필수다.
- description, action과 `headingLevel`은 선택이다.
- icon surface는 48px 원형이다.
- text는 가운데 정렬하며 description은 최대 24rem이다.

### Overlay Scroll Area

- DOM Interface: root → focusable viewport → content + overlay track/thumb
- native scrollbar를 숨기되 viewport의 scroll semantics를 유지한다.
- overflow, visible, interactive, dragging 상태를 `data-*`로 노출한다.
- pointer capture는 component 내부에 머물며 document body style을 변경하지 않는다.
- scroll, resize와 content mutation에서 thumb geometry를 갱신한다.
- 1초 inactivity 후 pointer가 밖에 있고 drag 중이 아니면 숨긴다.

## 8. 상태와 접근성

- focus-visible은 blue `ring` 역할을 사용한다.
- 활성 navigation은 `aria-current="page"`를 사용한다.
- 선택형 control은 `aria-pressed`, toggle은 `role="switch"`와 `aria-checked`를 사용한다.
- Settings Menu language control은 `aria-haspopup="listbox"`, `aria-expanded`, `aria-controls`를 가진
  trigger와 `listbox → option` semantics를 사용하며 방향키, Home/End, Enter/Space와 Escape를
  지원한다.
- loading은 `role="status"`, license load failure는 `role="alert"`를 사용한다.
- scroll viewport는 focus 가능 `region`과 accessible label을 가진다.
- icon-only control은 accessible name을 가진다.
- light/dark status text는 tinted surface에서 최소 4.5:1 contrast QA를 유지한다.
- 한국어와 영어 label은 좁은 Toolbar Popup과 Settings Menu에서 줄바꿈해 가로 overflow를 제한한다.

## 9. Feature-local과 shared 경계

Shared에 둔다.

- theme mode와 semantic token
- Pretendard typography
- Button, Empty State, Overlay Scroll
- popup의 focus, disabled와 overflow policy
- focus, selected, disabled와 overflow policy

Feature 또는 surface에 남긴다.

- Toolbar Popup의 다섯 스위치 layout
- YouTube Plugins의 compact row, checkbox, info/settings popover와 노트 북마크 설정
- 설정 메뉴의 panel state, setting row, support/account link와 license accordion layout
- Manifest name·description copy
- 특정 panel의 loading·error copy

## 10. 검증

- `qa/design-theme-contract.test.ts`: light/dark token, 생성된 startup CSS, alias와 contrast
- `qa/theme-css-generation.test.mjs`: 생성된 startup CSS freshness
- `qa/shared-ui-primitives.test.mjs`: Button, Empty State, Overlay Scroll Interface
- `qa/popup-shell-contract.test.mjs`: popup entry와 Side Panel 제거 계약
- `qa/options-shell-contract.test.mjs`: 설정 메뉴의 현재 설정·접근성 surface
- `qa/popup.smoke.mjs`: 다섯 스위치 저장·재열기·실패·YouTube 즉시 반영과 한국어/영어·light/dark
- `qa/popup-registration-settings.smoke.mjs`: 노트 북마크 설정의 영상 수·폴더 이름·폴더 관리 링크, 썸네일 오버레이 저장·실패·재열기·두 팝업 동기화, 사라진 폴더의 확인 필요 표시, focus 복원과 네 가지 언어·테마 조합
- `qa/note-folders.smoke.mjs`: 폴더 연결 → 노트 영상 북마크 → 새 노트 반영 → 연결 해제, 첫 설치 탭 → 영상 페이지 `노트에 저장` → Onyx 형식 노트·북마크
- `qa/youtube-plugin-renderer-ui.test.mjs`: YouTube compact row, checkbox와 info/settings popover 계약
- `qa/tailwind-source-boundary.smoke.mjs`: 실제 UI utility 유지와 non-UI source 제외
- `qa/shell-extension.smoke.mjs`: 실제 Chromium surface, YouTube checkbox·popover·host runtime, Pretendard
  load와 license panel
- 전체 shared contract 변경: `npm run verify`

공용 UI 계약을 바꾸면 light/dark, 좁은 Toolbar Popup, 좁은 Settings Menu, hover·focus·selected·disabled·overflow,
한국어·영어를 함께 확인한다.
