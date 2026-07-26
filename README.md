# Iruda Extension Shell

기존 제품 기능과 외부 통신을 제거한 Chrome side panel 셸입니다. 새 기능은 이 최소 구조에서 시작합니다.

## 남아 있는 것

- `src/App.tsx`: side panel 셸 조합
- `src/components/sidebar.tsx`: 홈과 설정만 포함한 40px 오른쪽 레일
- `src/pages/home-page.tsx`: 새 기능을 위한 빈 시작 화면
- `src/options-app.tsx`: 테마, 언어, 레일 툴팁 설정
- `src/background.ts`: 툴바 클릭으로 side panel을 여는 최소 service worker
- `src/theme/`, `src/index.css`: 공유 디자인 토큰과 테마 런타임

## 제거된 것

- 캘린더, 플래너, 사용 리포트
- 계정, Google/Supabase 인증과 entitlement
- Native Messaging과 native host 동기화
- host-page 콘텐츠 스크립트와 동적 스크립트 등록
- 탭, 알람, 스크립팅, identity, nativeMessaging, host 권한

## 실행

```powershell
npm run build
```

빌드 후 `C:\Projects\iruda_extension\dist`를 Chrome의 **압축해제된 확장 프로그램 로드**에서 선택합니다.

전체 검증:

```powershell
npm run verify
```
