# Extension Options 저장 실패 전달

- 상태: 처리 완료
- 우선순위: P1
- 확인일: 2026년 8월 17일
- 현재 owner: `src/lib/extension.ts`, `src/theme/preferences.ts`, `src/options-app.tsx`

## 현재 증거

`src/theme/preferences.ts`의 Chrome storage callback은 `chrome.runtime.lastError`를 읽기만 하고
Promise를 성공 처리한다.

- read callback: `src/theme/preferences.ts`
- write callback: `src/theme/preferences.ts`
- Chrome 호출 경계: `src/lib/extension.ts`

따라서 storage 읽기·쓰기가 실패해도 `loadExtensionOptions()`와 `saveExtensionOptions()`가 성공한
것처럼 진행할 수 있다. local mirror와 실제 Chrome Storage가 달라질 수 있으며 Options Page가 사용자에게
실패를 설명할 안정적인 error contract도 없다.

## 목표 동작

- Chrome API가 존재하지 않는 개발 환경과 Chrome API가 실패한 환경을 구분한다.
- Chrome Storage가 callback error를 반환하면 Adapter가 정규화된 오류를 호출자에게 전달한다.
- 저장 UI는 성공 상태를 확정하기 전에 실제 저장 결과를 알고, 실패 시 이전 값을 복원하거나 명확한
  오류 상태를 표시한다.
- React component는 계속 `chrome.*`를 직접 호출하지 않는다.

## 제안 seam

`src/lib/extension.ts`가 callback 기반 Chrome API의 `runtime.lastError` 처리를 숨기는 작은 Promise
Adapter를 소유한다. `src/theme/preferences.ts`는 이 Adapter의 success·failure만 소비한다.

localStorage fallback은 Chrome API가 없는 개발 환경에서만 사용하고, 존재하는 Chrome API의 실제 실패를
fallback 성공으로 덮어쓰지 않는다.

## 비범위

- YouTube Folder·Watched preference와 content runtime storage
- Extension Options schema 변경
- 새 Manifest permission
- storage migration

## 수용 기준

- storage read·write 성공, API 부재, `runtime.lastError`를 각각 테스트한다.
- save 실패 시 Options Page가 성공한 것처럼 상태를 유지하지 않는다.
- Side Panel과 Options Page의 storage subscription은 기존처럼 동기화된다.
- React source에 직접 `chrome.*` 호출이 추가되지 않는다.

## 검증

- Chrome Adapter와 Extension Options focused unit test
- `npm run typecheck`
- `npm run test:extension`
- `npm run verify`

## 처리 결과

- `src/lib/extension.ts`가 Chrome Storage API 부재, read 성공, write 성공과
  `chrome.runtime.lastError`를 구분하는 Promise Adapter를 소유한다.
- `src/theme/preferences.ts`는 Chrome write가 성공한 뒤에만 local mirror를 갱신하고 저장된
  `ExtensionOptions`를 호출자에게 반환한다.
- Options Page는 저장이 끝날 때까지 control을 비활성화하고 실패 시 기존 상태를 유지하면서
  한국어·영어 오류를 표시한다.
- `qa/extension-options-storage.test.ts`가 API 부재, read·write 성공, callback 오류와 mirror 순서를
  검증한다.

## 완료 검증

- `node --test qa/extension-options-storage.test.ts qa/options-shell-contract.test.mjs qa/i18n-messages.test.ts`
- `npm run typecheck`
- `npm run verify`: unit·contract 88개, Chromium smoke 5개 통과
