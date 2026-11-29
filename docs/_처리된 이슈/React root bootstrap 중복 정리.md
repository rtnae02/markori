# React root bootstrap 중복 정리

- 상태: 처리 완료
- 우선순위: P3
- 확인일: 2026년 7월 26일
- 완료일: 2026년 8월 17일
- 현재 owner: `src/main.tsx`, `src/options-main.tsx`

## 현재 증거

두 React entry는 실제 App component를 제외하면 같은 절차를 반복한다.

1. `#root` 확인
2. Extension Options load와 default fallback
3. React mount 전 theme projection
4. `StrictMode`와 `createRoot()` mount

현재 중복은 약 30줄씩이며 동작도 일치한다. startup 정책을 변경할 때 두 entry를 함께 수정해야 한다.

## 목표 동작

Side Panel과 Options Page의 공통 startup invariant를 한 owner에서 유지하되, 각 surface의 React
component 선택과 화면 책임은 현재 entry에 남긴다.

## 제안 seam

공용 bootstrap은 root 조회, 옵션 복원, pre-mount theme 적용이라는 실제 lifecycle 복잡성을 숨기고,
각 entry는 `initialOptions`를 받는 render callback만 제공한다.

단순 pass-through wrapper가 되거나 entry별 error·startup 정책이 달라진다면 통합하지 않는다. 이
리팩터링의 목적은 줄 수 감소보다 두 surface의 startup invariant를 한 owner에 두는 것이다.

## 비범위

- Side Panel과 Options Page를 하나의 React root로 결합
- App component 구조 변경
- Extension Options schema 또는 theme token 변경
- YouTube runtime bootstrap 변경

## 적용 결과

- `src/bootstrap.tsx`가 `#root` 확인, 옵션 load fallback, pre-mount theme와
  `StrictMode` React mount를 공통 소유한다.
- `src/main.tsx`와 `src/options-main.tsx`는 각 surface component만 선택한다.
- `qa/bootstrap-contract.test.mjs`가 startup invariant가 entry로 다시 퍼지지 않는지 검증한다.

## 수용 기준

- root 누락, 옵션 load fallback과 pre-mount theme가 한 owner에서 구현된다.
- Side Panel과 Options Page entry는 각 surface component만 선택한다.
- 두 HTML entry와 Vite output shape가 유지된다.
- 공용 helper를 삭제했을 때 startup 복잡성이 각 entry로 다시 퍼진다는 deletion test를 만족한다.

## 검증

- Side Panel·Options Page 각각의 bootstrap focused test
- `npm run typecheck`
- `npm run build`
- `npm run test:extension`
- `npm run verify`
