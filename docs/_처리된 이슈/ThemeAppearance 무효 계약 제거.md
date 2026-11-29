# ThemeAppearance 무효 계약 제거

- 상태: 처리 완료
- 우선순위: P2
- 확인일: 2026년 7월 26일
- 완료일: 2026년 8월 17일
- 현재 owner: `src/theme/types.ts`, `src/theme/defaultAppearance.ts`,
  `src/theme/preferences.ts`, `src/theme/runtime.ts`

## 현재 증거

`buildThemeCssVariables(mode, appearance)`는 전달받은 `appearance`를 `void appearance`로 무시하고
`src/theme/design-tokens.ts`의 light·dark token만 사용한다.

그런데 Side Panel과 Options Page는 다음 경로를 계속 수행한다.

```text
Extension Options
  → toThemeAppearance()
  → DEFAULT_THEME_APPEARANCE
  → applyThemeAppearance()
  → ignored appearance
```

`ThemeAppearance`의 `presetId`, `contrast`, `translucentSidebar`, `sidepanelAccentBg`와 palette field는
실제 runtime 결과를 제어하는 것처럼 보이지만 현재 contract가 아니다.

## 목표 동작

Theme public interface가 실제 동작만 표현해야 한다. 현재 제품이 Theme Mode만 제공한다면 runtime과
bootstrap은 `ThemeMode` 중심의 작은 interface를 사용한다.

추천 후보는 `applyThemeMode(mode)`와 `buildThemeCssVariables(mode)`로 단순화하고, 사용되지 않는
`ThemeAppearance`, default object와 변환 함수를 제거하는 것이다.

## 비범위

- 새 theme preset 또는 사용자 palette 기능 추가
- light·dark token 값 변경
- YouTube feature-local style 변경
- startup/runtime token 단일화 구현

## 적용 결과

- runtime public interface를 `applyThemeMode(mode)`와 `buildThemeCssVariables(mode)`로 단순화했다.
- 실제 token 계산에 사용되지 않던 `ThemeAppearance`, `ThemePalette`,
  `DEFAULT_THEME_APPEARANCE`, `toThemeAppearance()`를 제거했다.
- system media listener는 마지막으로 요청한 `ThemeMode`를 다시 투영한다.
- Side Panel·Options Page와 공통 bootstrap 모두 같은 `applyThemeMode()`를 사용한다.

## 수용 기준

- runtime 함수가 무시하는 parameter를 받지 않는다.
- `ThemeAppearance`가 제거되거나 실제 책임을 갖도록 명시적으로 결정된다.
- light·dark·system과 system media listener 동작이 유지된다.
- Side Panel과 Options Page가 React mount 전에 올바른 theme를 적용한다.
- canonical 문서에서 `ThemeAppearance` ambiguity가 해소된다.

## 검증

- `qa/design-theme-contract.test.ts`
- `npm run typecheck`
- `npm run test:extension`
- `npm run verify`
