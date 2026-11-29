# README 현재 제품 범위 정합성

- 상태: 처리 완료
- 우선순위: P1
- 확인일: 2026년 8월 17일
- 현재 owner: `README.md`

## 현재 증거

`README.md`는 Extension Shell만 남았다고 설명하며 다음과 같이 현재 source와 충돌한다.

- Side Rail을 Home과 Options 진입만 제공한다고 설명한다.
- host-page content script가 제거됐다고 설명한다.
- 현재 존재하는 YouTube Plugins surface와 정적 YouTube Content Runtime을 안내하지 않는다.

현재 제품 범위의 canonical source는 `AGENTS.md`, `docs/ARCHITECTURE.md`와
`UBIQUITOUS_LANGUAGE.md`이며, 실제 Manifest에는 `https://www.youtube.com/*` content script가 있다.

## 목표 동작

README만 읽어도 다음 내용을 현재 source와 충돌 없이 이해할 수 있어야 한다.

- Extension Shell과 선택형 YouTube 기능이 존재한다.
- Chrome에 수동 로드할 경로는 `dist`다.
- 최소 권한과 YouTube Host Match가 구분된다.
- 개발·전체 검증 명령과 주요 문서 진입점이 안내된다.

## 비범위

- YouTube Folder·Watched 기능 구현 또는 동작 변경
- 마케팅용 기능 설명
- Root Loader Manifest 지원 여부 확정
- Web Store 설치·배포 안내

## 수용 기준

- README가 현재 Manifest·Side Rail·Options Page와 충돌하지 않는다.
- 제거된 과거 기능과 현재 YouTube Content Runtime을 혼동하지 않는다.
- `npm run build`, `npm run verify`와 `dist` 수동 로드 경로가 정확하다.
- `docs/ARCHITECTURE.md`, `DESIGN.md`, `UBIQUITOUS_LANGUAGE.md` 링크가 있다.

## 검증

- README의 source 경로와 npm script 존재 여부 확인
- `rg`로 “host-page content script 제거” 등 오래된 설명이 남지 않았는지 확인

## 처리 결과

- README를 현재 YouTube 연구·기록 제품 범위와 opt-in 동작으로 교체했다.
- Google Account, Native Messaging, Manifest 권한·host match와 로컬 데이터 경계를 실제 source에
  맞게 설명한다.
- `C:\project\iruda_extension\dist` 수동 로드 경로와 `npm ci`, build, verify,
  `release:web-store`의 역할을 구분했다.
- Architecture, Design, Ubiquitous Language, AGENTS와 Web Store 제출 계약 진입점을 연결했다.

## 완료 검증

- `npm run verify`: unit·contract 88개, Chromium smoke 5개 통과
- `public/_locales`, root `_locales`와 `dist/_locales`의 한국어·영어 description 일치 확인
- `git diff --check` 통과
