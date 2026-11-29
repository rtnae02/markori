# Dependency audit high 취약점 해소

- 상태: 진행 중
- 우선순위: P0
- 확인일: 2026년 8월 17일
- 현재 owner: `package.json`, `package-lock.json`, `.github/workflows/verify.yml`

## 현재 증거

로컬 clean install에서는 high·critical 취약점이 0건이다. 원격 GitHub Actions 재실행 전까지 이 이슈는
진행 중으로 유지한다.

| Package | 현재 경로 | 영향 범위 | Audit이 제시한 수정 |
| --- | --- | --- | --- |
| `postcss@8.5.26` | `vite@7.3.6`의 전이 dependency | advisory 해소 | `npm audit fix`로 lockfile 갱신 |
| `nanoid@3.3.18` | `postcss@8.5.26`의 전이 dependency | advisory 해소 | `npm audit fix`로 lockfile 갱신 |
| `sharp@0.35.3` | icon generator가 사용하는 direct dev dependency | advisory 해소 | Node 24에서 icon generation 검증 |

- PostCSS advisory: <https://github.com/advisories/GHSA-r28c-9q8g-f849>
- sharp/libvips advisory: <https://github.com/advisories/GHSA-f88m-g3jw-g9cj>
- 실패한 CI: <https://github.com/team-iruda/iruda_extension/actions/runs/30206682120>

과거 CI는 Chromium 설치 후 audit에서 종료되어 `npm run verify` 단계는 실행하지 않았다. 2026년
8월 17일 로컬에서는 `npm ci`, audit, icon·license generation과 전체 verify가 통과했다. 남은 조건은
변경을 원격 branch에 반영한 뒤 GitHub Actions `Verify extension`을 재실행하는 것이다.

## 목표 동작

- clean install에서 high·critical 취약점이 0건이어야 한다.
- `sharp` major update 후에도 SVG에서 PNG icon을 생성하는 결과와 지원 크기가 유지되어야 한다.
- CI와 `npm run release:web-store`가 audit 단계 때문에 차단되지 않아야 한다.
- 취약점 검사를 끄거나 심각도 기준을 낮추는 방식으로 통과시키지 않는다.

## 적용 결과

1. `postcss@8.5.26`, `nanoid@3.3.18`이 선택되도록 lockfile을 갱신했다.
2. direct dev dependency를 `sharp@0.35.3`으로 올렸다.
3. `npm ci` 기준 dependency tree와 생성된 icon을 재검증했다.
4. `npm audit --audit-level=high`와 `npm run verify`가 로컬에서 통과했다.

원격 CI가 통과하면 완료 일자와 run URL을 기록하고 `docs/_처리된 이슈`로 이동한다.

## 비범위

- YouTube Folder·Watched runtime 변경
- Manifest 권한 또는 host match 변경
- audit 예외 목록 추가
- Web Store package 업로드

## 수용 기준

- `npm audit --audit-level=high`가 exit code 0이다.
- `npm ci`가 lockfile 변경 없이 성공한다.
- `npm run icons`가 모든 icon size를 생성하고 license 산출물이 일치한다.
- `npm run verify`가 통과한다.
- GitHub Actions `Verify extension`이 성공한다.

## 검증

```powershell
npm ci
npm audit --audit-level=high
npm run icons
npm run verify
```
