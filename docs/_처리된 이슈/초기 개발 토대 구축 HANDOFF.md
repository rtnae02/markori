# iruda_extension 초기 개발 토대 구축 HANDOFF

> 처리 완료: 2026년 7월 26일

이 문서의 절대경로가 사용자 요청에 첨부되면 `iruda_extension`의 첫 아키텍처 리뷰와 프로젝트 계약 작성을 이어서 수행한다.

## 목표

현재 코드와 배포 구조를 근거로 다음 빈 문서를 채워, 이후 AI와 개발자가 같은 소유권·용어·검증 기준으로 작업할 수 있게 한다.

- `AGENTS.md`
- `UBIQUITOUS_LANGUAGE.md`
- `DESIGN.md`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`

이번 HANDOFF의 완료 조건은 위 계약 문서가 현재 구현과 일치하고 서로 모순되지 않는 것이다. 실제 기능 리팩터링이나 새 capability 구현은 범위에 포함하지 않는다.

## 현재 준비된 항목

- `.agents/skills/extension-capability-change`
- `.agents/skills/improve-codebase-architecture`
- `.agents/skills/ship`
- `.agents/skills/ubiquitous-language`
- `.agents/skills/ui-contract-change`
- `docs/코드 아키텍처 리뷰.md`
- `docs/UI 코드 아키텍처 리뷰.md`
- `docs/_진행중인 이슈`
- `docs/_처리된 이슈`
- `docs/공용`
- `docs/유저 편의성`

계약 문서가 비어 있으면 미정 상태로 취급한다. 빈 문서에 규칙이 존재한다고 가정하지 않는다.

## 작업 권한

- 현재 소스, manifest, build script, 테스트와 문서를 읽고 계약 문서를 작성한다.
- 기존 dirty worktree와 사용자 변경을 보존한다.
- 기능 코드, 의존성, manifest 권한, 배포 설정과 UI를 변경하지 않는다.
- 코드 리팩터링 후보는 보고만 하고 구현하지 않는다.
- 외부 배포, Web Store 패키징, 커밋, push와 PR을 수행하지 않는다.

## 작업 순서

### 1. 현재 구조 조사

프로젝트 로컬 `improve-codebase-architecture` 스킬과 `docs/코드 아키텍처 리뷰.md`를 사용한다.

다음을 실제 import·호출·생성 관계로 확인한다.

- root/public manifest의 source of truth와 동기화 방식
- `src/background.ts`의 service worker lifecycle
- side panel과 options page의 React entry point 및 상태 owner
- `src/lib/extension.ts`의 Chrome API Adapter seam
- theme, locale, icon, license와 공용 UI의 owner
- build, QA, Web Store packaging 경로
- 현재 테스트와 검증 명령

리뷰 Findings는 중요도, 절대 파일 경로, 문제, 영향, 개선 방향과 검증 방법을 포함해 대화에 보고한다. 이번 단계에서는 구현하지 않는다.

### 2. `docs/ARCHITECTURE.md` 작성

현재 구현만 기록한다.

- 제품과 Manifest V3 runtime 개요
- entry point와 배포 surface
- Module owner와 허용되는 의존 방향
- manifest·service worker·Chrome Adapter·side panel·options·theme·build 흐름
- 주요 상태와 데이터 흐름
- generated file과 source file의 구분
- 테스트와 release pipeline
- 현재 결정의 이유와 알려진 제약

로드맵이나 희망 구조를 현재 계약처럼 쓰지 않는다. 아직 채택되지 않은 리팩터링은 별도 후보로 남긴다.

### 3. `AGENTS.md` 작성

매 작업에 필요한 불변식만 둔다.

- 프로젝트와 runtime 요약
- 답변·리뷰와 변경 요청의 권한 차이
- owner routing
- Manifest V3와 최소 권한 불변식
- service worker, Chrome Adapter와 React UI 의존 규칙
- generated file 수정 규칙
- dirty worktree 보존
- 기본·집중·전체 검증 interface
- 프로젝트별 스킬 trigger

세부 디자인 설명이나 일회성 리뷰 결과를 넣지 않는다.

### 4. `UBIQUITOUS_LANGUAGE.md` 작성

프로젝트 로컬 `ubiquitous-language` 스킬을 사용한다.

- 사용자 가치가 있는 제품 용어와 브라우저 플랫폼 용어를 분리한다.
- side panel, options page, service worker, Chrome Adapter, permission과 storage를 서로 다른 개념으로 정의한다.
- 현재 코드와 UI에서 확실한 용어만 canonical term으로 기록한다.
- 불명확한 용어는 `Flagged ambiguities`에 후보로 남기고 임의로 확정하지 않는다.
- 과거 또는 계획 기능을 현재 제품 용어로 복원하지 않는다.

### 5. `DESIGN.md` 작성

현재 side panel과 options page가 실제 공유하는 시각 계약만 기록한다.

- token과 theme owner
- typography와 현재 font fallback
- color, spacing, radius, elevation과 interaction 상태
- side panel과 options page의 layout 차이
- 공용 UI primitive와 feature-local styling 구분
- 접근성, 반응형, motion과 overflow 규칙
- 관련 source와 focused QA 계약

현재 존재하지 않는 디자인 시스템이나 최종 폰트 결정을 만들어내지 않는다.

### 6. `docs/AGENTS.md` 작성

문서 lifecycle 규칙을 둔다.

- 새롭거나 진행 중인 이슈는 `docs/_진행중인 이슈`
- 수용 기준과 검증이 완료된 이슈는 `docs/_처리된 이슈`
- 부분 완료는 진행 중으로 유지
- 완료 문서는 복사하지 않고 이동
- 공용 규칙과 사용자 편의성 문서의 소유 위치
- 사용자가 문서화를 요청한 경우와 기존 canonical 문서를 코드와 함께 갱신해야 하는 경우의 구분

## 검증

1. 다섯 계약 문서가 비어 있지 않은지 확인한다.
2. 문서에 적은 모든 source 경로와 npm script가 실제 존재하는지 확인한다.
3. 같은 개념의 owner와 용어가 문서 사이에서 충돌하지 않는지 검색한다.
4. 문서에 Electron 전용 `main/preload/renderer` 계약이나 Page 전용 Next.js 계약이 섞이지 않았는지 확인한다.
5. 현재 코드 baseline 확인을 위해 `npm run verify`를 실행한다. 실패하면 원인만 보고하고 이번 HANDOFF 범위를 넘어 수정하지 않는다.

## 최종 보고

다음 형식으로 마무리한다.

- `초기 개발 토대 작업 마무리됐습니다.` 또는 미완료 사유
- 작성한 계약 문서
- 핵심 owner와 의존 방향
- baseline 검증 결과
- 리뷰에서 발견했지만 구현하지 않은 우선순위 후보
- 사용자 결정이 필요한 용어·구조·디자인 항목

## 처리 결과

- `AGENTS.md`, `UBIQUITOUS_LANGUAGE.md`, `DESIGN.md`, `docs/AGENTS.md`,
  `docs/ARCHITECTURE.md`를 현재 source와 검증 구조에 맞게 작성했다.
- Manifest Source, Side Panel, Side Rail, Options Page, service worker, Chrome Adapter,
  theme·storage·license·build owner와 의존 방향을 실제 호출 관계로 확인했다.
- 기능 코드, 의존성, Manifest 권한, 배포 설정과 UI는 변경하지 않았다.
- `npm run verify`에서 QA 테스트 21개, TypeScript 검사, production build, Chromium smoke
  테스트 2개가 모두 통과했다.
- 후속 검토 대상으로 theme interface 단순화, Root Loader 지원 정책 결정, 중복 bootstrap
  검토, Tailwind source discovery 범위 제한을 `docs/ARCHITECTURE.md`에 남겼다.
