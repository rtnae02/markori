# Iruda Extension Design Contract

> 현재 구현 기준: 2026년 7월 26일

## 1. 범위와 owner

이 문서는 Side Panel과 Options Page가 실제로 공유하는 시각·상호작용 계약만 소유한다. 제품 기능 전용
copy와 단일 화면 내부 구성은 각 component가 소유한다.

| Contract | Owner |
| --- | --- |
| Theme mode와 root projection | `src/theme/runtime.ts` |
| light/dark token 값 | `src/theme/design-tokens.ts` |
| startup token·Tailwind projection·source 경계·typography | `src/index.css` |
| 저장된 표시 설정 | `src/theme/preferences.ts` |
| Side Panel Main Panel | `src/components/main-panel.tsx`, `.css` |
| Side Rail | `src/components/sidebar.tsx`, `.css` |
| Overlay scroll | `src/components/overlay-scroll-area.tsx`, `.css` |
| 공용 Button·Empty State | `src/components/ui` |
| Options layout | `src/options-app.tsx` |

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

Side Panel과 Options Page는 React mount 전에 저장된 옵션을 읽고 theme를 적용한다. Chrome storage 변경을
구독하여 열린 surface끼리 mode 변경을 공유한다.

### Token

공유 component는 raw hex 대신 다음 CSS 역할을 소비한다.

- surface: `background`, `surface-1`, `surface-2`, `surface-3`, `surface-floating`
- content: `foreground`, `muted-foreground`
- structure: `border`, `input`, `stroke-weak`, `stroke-strong`, `divider-strong`
- interaction: `primary`, `ring`, `state-hover`, `state-selected`, `state-active`
- status: `status-neutral | busy | disabled | error | pending | ready`
- shell: `shell-canvas`, `shell-main`, `shell-sidebar`, `shell-header`와 Side Rail state
- elevation: `elevation-1`, `elevation-2`

`src/theme/design-tokens.ts`가 runtime 값을 만들고 `src/index.css`가 React 실행 전 같은 의미의 startup
값을 제공한다. 현재 두 projection은 의도적으로 중복되어 있으므로 token 변경 시 둘을 함께 갱신하고
`qa/design-theme-contract.test.ts`를 통과해야 한다.

`ThemeAppearance` 객체는 현재 runtime token 계산에 반영되지 않는다. 이 객체의 field를 public design
contract로 취급하지 않는다.

Tailwind utility는 `src`와 `sidepanel.html`, `options.html`에서만 생성한다. 자동 repository 탐색은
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

현재 text scale은 `12px | 14px | 16px | 20px`을 기본으로 사용하며 Side Panel title은
`16px / 20px / 600`이다.

## 4. Shape, spacing과 motion

- radius token: `xs 4px`, `sm 6px`, `md 8px`, `lg 12px`
- 일반 compact control: 높이 32px
- 공용 Button: `sm 32px`, `md 40px`, `lg 48px`
- Side Rail control: 32px 정사각형
- 기본 interaction transition: 150ms
- Overlay thumb: opacity 160ms, color 120ms
- Overlay thumb 최소 길이: 24px

공용 Button과 Overlay scroll은 reduced-motion 환경에서 transition을 제거한다. Side Rail의
transition은 아직 별도 reduced-motion override가 없다.

## 5. Side Panel

```text
┌───────────────────────────┬──────┐
│ Main Panel                │ Rail │
│ Header 52px               │ 40px │
│───────────────────────────│      │
│ OverlayScroll + View      │      │
└───────────────────────────┴──────┘
```

- 전체 surface는 viewport 높이를 사용하고 overflow를 shell 내부에 가둔다.
- Main Panel은 flex 가능한 flat surface이며 inset card나 둥근 외곽 frame을 사용하지 않는다.
- Header는 최소 52px, 좌우 16px, 1px bottom divider를 사용한다.
- Header title icon은 18px이고 label은 한 줄 ellipsis다.
- Side Rail은 오른쪽 40px, 왼쪽 1px divider를 사용한다.
- Rail control은 32px, icon은 16px다.
- Home은 위쪽, YouTube Plugins는 그 아래, Options Page 진입은 아래쪽에 둔다.
- 활성 control은 blue-tinted surface와 바깥쪽 3px indicator를 사용한다.
- 비활성 hover와 focus surface는 neutral state를 사용한다.

Tooltip은 pointer hover의 보조 정보다. 모든 icon-only button은 tooltip과 무관하게 `aria-label`을
제공한다.

YouTube Plugins의 card와 switch·radio-group은 현재 feature-local UI다. Toggle은
`role="switch"`, 현재 상태는 `aria-checked`, overlay mode는 native radio semantics를 사용한다.

## 6. Options Page

- 화면은 왼쪽 navigation과 오른쪽 main content로 나뉜다.
- navigation 폭은 좁은 화면에서 84px, `md` 이상에서 280px다.
- 좁은 화면은 icon만 표시하고 `md` 이상에서 label과 description을 표시한다.
- main 영역은 자체 세로 scroll을 사용한다.
- header는 border bottom과 16px, `sm` 이상 24px horizontal padding을 사용한다.
- content는 최대 48rem, 기본 16px, 640px 이상에서 24px padding을 사용한다.
- setting row는 작은 화면에서 세로, `lg` 이상에서 가로 배치한다.
- panel navigation은 `General | Open-source Licenses` 하나만 활성화한다.

Options 전용 SettingRow, ChoiceButton과 NavigationButton은 현재 단일 surface 소유다. 실제 두 surface의
두 번째 소비자가 생기기 전에는 공용 primitive로 승격하지 않는다.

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
- loading은 `role="status"`, license load failure는 `role="alert"`를 사용한다.
- scroll viewport는 focus 가능 `region`과 accessible label을 가진다.
- icon-only control은 accessible name을 가진다.
- light/dark status text는 tinted surface에서 최소 4.5:1 contrast QA를 유지한다.
- 한국어와 영어 label은 좁은 Side Panel과 Options navigation에서 truncate 또는 responsive hiding으로
  overflow를 제한한다.

## 9. Feature-local과 shared 경계

Shared에 둔다.

- theme mode와 semantic token
- Pretendard typography
- Button, Empty State, Overlay Scroll
- Side Panel header와 Side Rail chrome
- focus, selected, disabled와 overflow policy

Feature 또는 surface에 남긴다.

- Home의 안내 copy와 empty content
- YouTube Plugins의 card, switch와 Watched overlay radio layout
- Options의 panel state, setting row와 license accordion layout
- Manifest name·description copy
- 특정 panel의 loading·error copy

## 10. 검증

- `qa/design-theme-contract.test.ts`: light/dark token, startup CSS, alias와 contrast
- `qa/shared-ui-primitives.test.mjs`: Button, Empty State, Overlay Scroll Interface
- `qa/sidepanel-shell-contract.test.mjs`: 52px Header, 40px Side Rail과 active state
- `qa/options-shell-contract.test.mjs`: Options의 현재 설정·접근성 surface
- `qa/sidebar-tooltip-hover-only.test.mjs`: tooltip hover-only contract
- `qa/tailwind-source-boundary.smoke.mjs`: 실제 UI utility 유지와 non-UI source 제외
- `qa/shell-extension.smoke.mjs`: 실제 Chromium surface, YouTube toggle·host runtime, Pretendard
  load와 license panel
- 전체 shared contract 변경: `npm run verify`

공용 UI 계약을 바꾸면 light/dark, 좁은 Side Panel, 넓은 Options, hover·focus·selected·disabled·overflow,
한국어·영어를 함께 확인한다.
