# Startup과 runtime 테마 토큰 단일화

- 상태: 처리 완료
- 우선순위: P2
- 확인일: 2026년 7월 26일
- 완료일: 2026년 8월 17일
- 현재 owner: `src/theme/design-tokens.ts`, `src/index.css`,
  `qa/design-theme-contract.test.ts`

## 현재 증거

같은 semantic theme token이 두 위치에 표현되어 있다.

- `src/index.css`: React 실행 전 startup token
- `src/theme/design-tokens.ts`: runtime light·dark token projection

QA가 두 값을 비교하지만 token 변경자는 두 파일을 함께 수정해야 한다. 테스트는 drift를 발견할 뿐
중복된 정책의 source of truth를 하나로 만들지는 않는다.

## 목표 동작

초기 화면의 flash를 막는 startup CSS를 유지하면서 semantic token 값은 한 source에서만 정의한다.

검토 후보:

1. TypeScript token source에서 startup CSS를 생성한다.
2. build가 소비할 platform-neutral token data를 두 projection이 공유한다.

생성 방식을 채택하면 사람이 수정하는 source와 Generated Asset을 명확히 구분하고, React 실행 전에도
필수 light·dark token이 항상 존재해야 한다.

## 비범위

- token 색상·명암·role 자체 변경
- `ThemeAppearance` interface 정리
- Tailwind source 경계 변경
- feature-local YouTube style

## 적용 결과

- `src/theme/design-tokens.ts`를 light·dark semantic 값의 유일한 source로 유지했다.
- `scripts/generate-theme-css.mjs`가 같은 runtime builder에서
  `src/theme/generated-startup-theme.css`를 생성한다.
- `src/index.css`의 수동 theme token 사본을 제거하고 생성 asset을 import한다.
- build에 `theme-css`를 포함했고 `theme-css:check` 및 focused QA가 stale 생성 파일을 거부한다.

## 수용 기준

- light·dark semantic token 값의 canonical source가 하나다.
- Side Panel과 Options Page가 JavaScript 실행 전에도 올바른 기본 theme를 표시한다.
- system mode와 runtime storage 변경 시 기존 root projection이 유지된다.
- 생성 파일을 채택한 경우 생성 명령과 직접 편집 금지 규칙이 문서화된다.
- contrast와 compatibility alias QA가 유지된다.

## 검증

- `qa/design-theme-contract.test.ts`
- JavaScript 비활성 또는 mount 이전 startup CSS 확인
- light·dark·system Chromium smoke
- `npm run verify`
