# Side Rail reduced-motion 지원

- 상태: 처리 완료
- 우선순위: P2
- 확인일: 2026년 7월 26일
- 완료일: 2026년 8월 17일
- 현재 owner: `src/components/sidebar.css`, `qa/sidepanel-shell-contract.test.mjs`

## 현재 증거

`.side-rail-btn`은 background, color와 box-shadow에 `150ms` transition을 적용한다. 공용 Button과
Overlay Scroll Area는 reduced-motion 환경에서 transition을 제거하지만 Side Rail에는
`prefers-reduced-motion: reduce` override가 없다. 이 제약은 `DESIGN.md`에도 기록되어 있다.

## 목표 동작

운영체제가 reduced motion을 요청하면 Side Rail의 장식 transition을 제거하고, hover·focus·selected
상태 자체는 즉시 구분 가능하게 유지한다.

## 비범위

- Side Rail layout, icon, tooltip 또는 navigation 순서 변경
- YouTube Plugins UI animation
- 전체 제품 motion token 재설계

## 적용 결과

- `prefers-reduced-motion: reduce`에서 `.side-rail-btn` transition을 제거한다.
- hover·focus-visible·selected 색상과 active indicator 규칙은 변경하지 않았다.
- focused source contract와 Chromium `emulateMedia({ reducedMotion: "reduce" })` 검증을 추가했다.

## 수용 기준

- `@media (prefers-reduced-motion: reduce)`에서 Side Rail transition이 비활성화된다.
- hover·focus-visible·active의 색상과 indicator는 유지된다.
- 기본 환경의 `150ms` interaction contract는 유지된다.
- focused QA가 기본 motion과 reduced-motion override를 모두 확인한다.

## 검증

- `qa/sidepanel-shell-contract.test.mjs`
- Chromium에서 `reducedMotion: "reduce"`를 적용한 Side Panel 확인
- `npm run test:extension`
- `npm run verify`
