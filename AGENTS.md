# AGENTS.md

Iruda Extension은 `Vite + React + TypeScript` 기반 Chrome Manifest V3 Side Panel 셸과 선택형
YouTube 기능 runtime이다. 이
파일에는 매 작업에 필요한 프로젝트 불변식만 둔다. 구조 이유는 `docs/ARCHITECTURE.md`, 용어는
`UBIQUITOUS_LANGUAGE.md`, 시각 계약은 `DESIGN.md`가 소유한다.

## 작업 권한

- 답변·설명·리뷰·진단·계획 요청은 관련 source와 계약을 읽고 결과만 보고한다.
- 변경·구현·수정 요청은 범위 안의 로컬 파일을 수정하고 관련 비파괴 검증을 실행한다.
- 외부 쓰기, 배포, 파괴적 작업, 새 의존성, Manifest 권한 추가와 실질적 범위 확장은 먼저 확인한다.
- 기존 dirty worktree는 사용자 작업으로 간주하고 보존한다.
- 기능 구현을 요청하지 않은 아키텍처 리뷰에서는 후보만 보고하고 코드·설정·문서를 수정하지 않는다.

## 현재 제품 계약

- 현재 제품은 재사용 가능한 Extension Shell에 승인된 YouTube Folder와 YouTube Watched를 포함한다.
- 제품 surface는 Side Panel의 Home·YouTube Plugins와 별도 Options Page다.
- Options Page는 theme mode, UI language, Side Rail tooltip과 오픈소스 라이선스 열람을 제공한다.
- Manifest `permissions`는 `sidePanel | storage`만 허용한다.
- host-page 주입은 `https://www.youtube.com/*`의 단일 정적 content script만 허용한다.
- `host_permissions`, optional host permission과 web-accessible host resource를 추가하지 않는다.
- 인증, 캘린더, 플래너, 사용 리포트, Native Messaging과 Google·Supabase integration을 현재 제품으로
  복원하지 않는다.
- Pretendard Variable `1.3.9`를 로컬 번들하고 외부 font CDN을 사용하지 않는다.

## Owner routing

| 변경 종류 | Owner |
| --- | --- |
| Manifest·권한·entry declaration | `public/manifest.json` |
| Service Worker lifecycle | `src/background.ts` |
| Side Panel composition | `src/App.tsx`, `src/components`, `src/pages` |
| Options Page composition·panel state | `src/options-app.tsx` |
| Chrome UI capability Adapter | `src/lib/extension.ts` |
| YouTube 기능 설정·정규화 | `src/plugins/youtube/preferences.ts`, `preferences-model.ts` |
| YouTube content lifecycle | `src/plugins/youtube/content-script.ts` |
| YouTube Folder runtime | `src/plugins/youtube/runtime/folder.ts` |
| YouTube Watched runtime | `src/plugins/youtube/runtime/watched.ts` |
| YouTube content storage Adapter·model | `src/plugins/youtube/runtime/chrome.ts`, `model.ts` |
| 저장 옵션·Chrome storage 동기화 | `src/theme/preferences.ts` |
| theme root projection·system listener | `src/theme/runtime.ts` |
| light/dark token 값 | `src/theme/design-tokens.ts` |
| 공용 CSS·Tailwind source 경계·typography·startup token | `src/index.css` |
| UI language messages | `src/i18n/messages.ts` |
| 공용 primitive | `src/components/ui` |
| icon·license 생성 | `scripts/generate-icons.mjs`, `scripts/generate-licenses.mjs` |
| build·output shape | `vite.config.ts` |
| Web Store package | `scripts/package-web-store.mjs` |

## 불변식

- React component에서 `chrome.*`를 직접 호출하지 않는다. Chrome UI capability는 Adapter 또는 해당
  capability owner 뒤에 둔다.
- Service Worker 동작을 React component나 Side Panel lifecycle로 이동하지 않는다.
- `src/background.ts`의 event listener는 module 평가 시 등록하며 worker 재시작에 안전해야 한다.
- 새 capability는 최소 Manifest 권한으로 시작하고 host access 필요성을 별도로 검토한다.
- YouTube runtime은 `www.youtube.com` top frame에서만 실행하고 다른 host로 범위를 넓히지 않는다.
- YouTube Folder의 network access는 로그인된 YouTube의 same-origin `youtubei` 구독 정보 읽기에
  한정한다.
- YouTube content script는 fixed classic bundle 하나로 빌드하며 ESM import나
  `web_accessible_resources`에 의존하지 않는다.
- Side Panel과 Options Page가 실제로 공유하는 정책만 공용으로 올린다. 한 소비자만 있는 wrapper를
  이유 없이 만들지 않는다.
- Chrome storage가 Extension options 공유 저장소다. 저장 값은 읽고 쓸 때 정규화한다.
- Theme root class·data attribute·system listener는 `src/theme/runtime.ts`가 소유한다.
- Theme token을 변경하면 runtime token과 startup CSS를 함께 갱신하고 light/dark 계약을 검증한다.
- Tailwind utility는 `src`, `sidepanel.html`, `options.html`에서만 생성한다. 문서·QA·script를
  production source로 다시 포함하지 않는다.
- React UI language와 Manifest locale은 별도 owner를 유지한다.
- 배포물은 remote executable resource, secret, credential, source file과 불필요한 권한을 포함하지 않는다.
- root `manifest.json`, root `_locales`, `public/icons`, 라이선스 JSON·고지문과 `dist`를 직접 편집하지
  않는다.

## Source와 generated file

- Manifest source: `public/manifest.json`
- Manifest locale source: `public/_locales`
- icon source: `src/icons/icon_iruda.svg`
- license source: `package-lock.json`, 설치 패키지 원문, `third-party-licenses`
- generated output: root `manifest.json`, root `_locales`, `public/icons`, `public/licenses.json`,
  `public/THIRD_PARTY_NOTICES.txt`, `dist`, release ZIP

Generated output의 변경은 source 또는 generator를 수정한 뒤 명령으로 다시 만든다.

## 검증 interface

- 집중 단위 검증: 관련 `qa/*.test.*`
- 타입 검사: `npm run typecheck`
- entry·asset·Manifest·build 변경: `npm run build`
- 실제 Chrome runtime 변경: `npm run test:extension`
- 기본 전체 gate: `npm run verify`
- audit와 Web Store package 생성: 사용자가 출시를 요청했을 때만 `npm run release:web-store`

검증하지 못한 항목은 최종 응답에 이유를 적는다.

## 조건부 workflow

- architecture review·책임·의존 방향 개선: `.agents/skills/improve-codebase-architecture`
- 제품·플랫폼 용어 정의: `.agents/skills/ubiquitous-language`
- 공용 token·theme·layout·primitive 변경: `.agents/skills/ui-contract-change`
- 새 Chrome capability·Manifest 권한·message/storage seam:
  `.agents/skills/extension-capability-change`
- 전체 검증·커밋·배포 준비: 사용자가 요청한 경우에만 `.agents/skills/ship`

## 문서

- Architecture: `docs/ARCHITECTURE.md`
- UI contract: `DESIGN.md`
- Canonical language: `UBIQUITOUS_LANGUAGE.md`
- 문서 lifecycle: `docs/AGENTS.md`
- 폰트 상태: `docs/폰트/폰트 적용 현황.md`
- 라이선스 정책: `docs/라이선스/오픈소스 라이선스 정책.md`
