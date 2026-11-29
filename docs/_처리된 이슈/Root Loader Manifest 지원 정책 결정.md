# Root Loader Manifest 지원 정책 결정

- 상태: 처리 완료
- 우선순위: P2
- 확인일: 2026년 7월 26일
- 완료일: 2026년 8월 17일
- 현재 owner: `scripts/sync-root-loader.mjs`, `package.json`,
  root `manifest.json`, root `_locales`

## 현재 증거

`npm run build`는 `dist`를 만든 뒤 `scripts/sync-root-loader.mjs`를 실행하여 다음 mirror를 생성한다.

- root `manifest.json`: asset과 runtime path에 `dist/` prefix를 붙인 Manifest
- root `_locales`: `public/_locales` 사본

그러나 `README.md`가 안내하는 유일한 수동 로드 경로는 `dist`다. Web Store Package도 `dist`를
입력으로 사용한다. Root Loader Manifest를 실제 지원 surface로 볼지, 사용되지 않는 Generated Asset로
제거할지 결정되지 않았다.

## 목표 동작

두 선택지 중 하나를 명시적으로 채택한다.

### 후보 A: 제거

`dist`만 정식 unpacked extension으로 지원하고 root mirror·sync script·관련 build 단계를 제거한다.
현재 사용자 안내와 배포 pipeline에 가장 가까운 선택이다.

### 후보 B: 정식 지원

project root와 `dist` 두 경로를 모두 지원하고 README, build contract와 focused smoke에서 root loader를
검증한다.

## 비범위

- Manifest permission 또는 YouTube Host Match 변경
- Web Store ZIP 구조 변경
- source Manifest를 root로 이동
- generated file 직접 편집

## 결정과 적용 결과

후보 B를 채택해 project root와 `dist`를 모두 개발용 unpacked load surface로 정식 지원한다.

- `public/manifest.json`은 계속 유일한 Manifest source다.
- build가 root Manifest와 locale mirror를 생성하며 root 경로는 `dist/` asset을 참조한다.
- README와 Architecture에 두 로드 경로 및 Web Store의 `dist` 전용 경계를 기록했다.
- focused manifest contract와 실제 Chromium Root Loader smoke를 추가했다.

## 수용 기준

- 지원하는 unpacked load 경로가 README와 Architecture에 하나의 정책으로 기록된다.
- 선택하지 않은 경로의 script·Generated Asset·테스트가 남지 않는다.
- Manifest Source는 계속 `public/manifest.json` 하나다.
- locale, icon, background, side panel, options와 content script 참조가 선택한 경로에서 모두 유효하다.

## 검증

- `npm run build`
- Manifest asset reference focused test
- 선택한 unpacked load 경로의 Chromium smoke
- `npm run verify`
