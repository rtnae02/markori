# docs/AGENTS.md

이 파일은 `docs` 아래 문서의 생성·갱신·완료 lifecycle만 소유한다. 제품 runtime 규칙은 root
`AGENTS.md`, 구조는 `ARCHITECTURE.md`, 디자인은 root `DESIGN.md`, 용어는 root
`UBIQUITOUS_LANGUAGE.md`를 따른다.

## 문서화 시점

- 새 standalone 문서는 사용자가 문서화를 요청했거나 작업 범위에 문서 작성이 명시된 경우에만 만든다.
- 코드 변경이 기존 canonical 계약을 바꾸면 사용자의 별도 요청이 없어도 해당 canonical 문서를 같은
  작업에서 갱신한다.
- 단순한 feature-local 수정마다 새 문서를 만들지 않는다.
- 계획과 후보를 현재 구현 계약처럼 기록하지 않는다.
- 동일한 내용을 여러 문서에 복제하지 않고 canonical owner에 기록한 뒤 링크한다.

## Canonical 문서

| 내용 | Owner |
| --- | --- |
| 전체 runtime·owner·dependency·data flow | `docs/ARCHITECTURE.md` |
| 작업 불변식·owner routing·검증 명령 | root `AGENTS.md` |
| 제품·플랫폼 canonical term | root `UBIQUITOUS_LANGUAGE.md` |
| 공유 UI·theme·typography·layout 계약 | root `DESIGN.md` |
| 폰트 채택·번들 현황 | `docs/폰트/폰트 적용 현황.md` |
| 서드파티 고지 정책 | `docs/라이선스/오픈소스 라이선스 정책.md` |

처리된 이슈 문서는 과거 근거이며 현재 계약의 source of truth가 아니다.

## 이슈 lifecycle

### 진행 중

- 새 아이디어, 미구현 기능, 조사 중 문제와 수용 기준은 `docs/_진행중인 이슈`에 둔다.
- 일부만 구현했거나 검증·사용자 확인이 남았으면 진행 중으로 유지한다.
- 상태, 현재 증거, 목표 동작, 비범위, 수용 기준과 검증 방법을 구분한다.

### 처리 완료

다음 조건을 모두 충족한 뒤 `docs/_처리된 이슈`로 이동한다.

1. 요청한 구현 또는 문서 계약이 완료됐다.
2. 수용 기준을 충족했다.
3. 관련 검증이 통과했거나 실행하지 못한 이유가 기록됐다.
4. canonical 문서가 현재 구현과 일치한다.
5. 남은 작업은 완료 작업과 분리된 새 이슈다.

- 완료 문서는 복사하지 않고 이동한다.
- 이동 전에 완료 일자, 처리 결과, 검증과 남은 비범위를 기록한다.
- 같은 제목의 완료 문서가 이미 있으면 덮어쓰지 말고 범위를 구분한다.

## 공용과 사용자 편의성

- 여러 feature 또는 surface가 재사용하는 패턴·정책은 `docs/공용`에 둔다.
- 사용자 경험의 지속 규칙과 편의성 정책은 `docs/유저 편의성`에 둔다.
- 실제 공유 runtime owner가 없는 단일 feature 구현을 공용 문서로 승격하지 않는다.
- 공용 문서는 적용 대상, 허용 customization, source owner와 검증 Interface를 명시한다.

## HANDOFF

- HANDOFF는 다음 작업자가 범위, 권한, 순서와 완료 조건을 이어받기 위한 임시 실행 문서다.
- 시작할 때 HANDOFF의 경로·명령·상태가 현재 source와 일치하는지 먼저 확인한다.
- 완료 조건을 충족하면 결과와 검증을 기록하고 `docs/_처리된 이슈`로 이동한다.
- HANDOFF에 기록된 미래 후보는 사용자 승인 없이 구현하지 않는다.

## 작성 규칙

- 경로는 저장소 root 기준으로 쓰되 최종 대화에서는 필요할 때 절대경로를 제공한다.
- 명령, package 이름, token과 code identifier는 backtick으로 구분한다.
- “현재”, “계획”, “후보”, “처리 완료” 상태를 명확히 구분한다.
- 현재 source에 없는 기능·권한·owner를 만들어내지 않는다.
- 이름이 모호하면 root `UBIQUITOUS_LANGUAGE.md`의 canonical term을 사용하고 unresolved 항목은
  `Flagged ambiguities`로 남긴다.

## 문서 검증

- 문서에 적은 source 경로와 npm script가 실제 존재하는지 확인한다.
- owner·용어·검증 명령이 canonical 문서끼리 충돌하지 않는지 검색한다.
- Extension 문서에 Electron `main/preload/renderer`나 Page의 Next.js 계약을 섞지 않는다.
- 문서만 변경했더라도 HANDOFF가 요구하면 `npm run verify`로 현재 baseline을 확인한다.
