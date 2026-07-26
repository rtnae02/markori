# UI 코드 아키텍처 리뷰 요청

현 버전의 `iruda_extension` UI 코드와 CSS·layout 구조를 읽기 전용으로 리뷰해줘.

중복 선언, 불필요한 스타일, raw value 반복, 소유 위치가 불분명한 시각 정책, 지나치게 복잡한 component markup, 접근성·반응형·테마 문제와 더 단순하게 만들 수 있는 부분을 찾아줘.

## 실행 원칙

- 기본 동작은 리뷰와 진단이다. 코드·문서·설정·Git 상태를 수정하지 않는다.
- 구현은 사용자가 Finding을 선택하고 별도로 요청할 때만 진행한다.
- `AGENTS.md`, `DESIGN.md`, `docs/ARCHITECTURE.md`, `UBIQUITOUS_LANGUAGE.md`와 적용 범위의 하위 `AGENTS.md`를 먼저 읽는다.
- 프로젝트 로컬 `ui-contract-change` 스킬은 공용 계약의 owner를 판단하는 기준으로만 사용한다.
- 실제 DOM, CSS cascade, runtime theme 적용과 테스트를 확인하고 class 이름만 보고 결론내리지 않는다.
- feature-local 차이와 여러 화면이 공유해야 하는 계약을 구분한다.

## Extension UI 중점 검토 영역

- `src/theme`의 token·preference·runtime 책임과 `src/index.css`의 역할
- side panel과 options page 사이에 반복되는 색상·간격·타이포그래피·상태 스타일
- `src/components/ui`, sidebar, main panel, overlay scroll area의 공용화 수준과 얕은 wrapper
- 좁은 side panel과 넓은 options page에서 같은 계약이 자연스럽게 동작하는지
- light/dark theme 초기값, 저장, runtime 반영과 화면 깜빡임
- hover, focus-visible, selected, disabled, empty, overflow 상태의 일관성
- overlay scroll, 높이 계산, flex `min-height`, 고정·스크롤 영역의 충돌
- 한국어·영어 label 길이, 줄바꿈, 말줄임과 아이콘 정렬
- semantic HTML, accessible name, keyboard navigation, contrast
- Tailwind utility와 별도 CSS 파일 사이의 중복·우선순위·소유권

## Finding 작성 형식

중요도 순으로 Finding을 작성한다. 각 Finding에는 다음 내용을 포함한다.

1. 중요도: `P0` 긴급, `P1` 높음, `P2` 보통, `P3` 낮음
2. 제목
3. 근거가 되는 절대 파일 경로와 가능한 한 좁은 줄 범위
4. 사용자에게 보이는 문제 또는 유지보수 영향
5. 공용 token·primitive·layout owner 또는 feature-local 수정 방향
6. light/dark, side panel/options, 접근성 관점의 검증 방법

시각적 취향만으로 Finding을 만들지 말고 실제 일관성·사용성·소유권 문제를 근거로 한다.

## 최종 응답

1. UI 구조 요약
2. 중요도순 Findings
3. 공용 계약으로 옮길 항목과 feature에 남길 항목
4. 권장 작업 순서
5. 확인하지 못한 시각 상태와 이유

유효한 Finding이 없다면 없다고 명확히 말한다.
