# Markori

Markori는 YouTube 채널과 영상을 정리하고, 시청 중 발견한 자료를 스크린샷·자막·Markdown으로
가져오는 Chrome Manifest V3 확장 프로그램입니다. 툴바 팝업에서 필요한 기능만 켭니다. Obsidian 보관함 같은
Markdown 노트 폴더를 연결하면 노트에 적어 둔 YouTube 영상의 썸네일에 북마크를 표시합니다.

확장 프로그램에는 로그인 기능이 없으며 팝업의 다섯 기능을 바로 사용할 수 있습니다. 노트 북마크, 자막 확인·복사·Markdown 저장, 스크린샷, Shorts 전환과 클린 모드는 계정이 필요하지 않습니다.

제품 이름은 Markori입니다. 저장소·패키지 이름과 코드 안의 `iruda` 식별자(Chrome storage 키, DOM id, Native Host `com.iruda.youtube_note`)는 기존 설치의 설정과 앱 연결을 유지하려고 바꾸지 않았습니다.

## 주요 기능

- **영상 선택**: 팝업에서 `영상 선택`을 누른 뒤 YouTube 카드들을 클릭하면 URL을 한 줄씩 복사합니다. 한 번에 최대 50개를 선택하며 로그인은 필요하지 않습니다.
- **노트 북마크**: 팝업 상단의 `노트 폴더 연결`을 눌러 Markdown 노트 폴더(예: Obsidian 보관함)를 고르면, 그 폴더의 `.md` 파일에 들어 있는 YouTube 링크를 찾아 해당 영상의 썸네일에 북마크를 표시합니다.
  Obsidian 쪽 설정이나 plugin은 필요 없습니다. `watch?v=`·`youtu.be`·Shorts·live·embed 링크와 frontmatter의 `url:`을 모두 읽으며, `.obsidian`·`.trash` 같은 점으로 시작하는 폴더는 읽지 않습니다.
  파일은 읽기만 하고 바꾸지 않습니다. Chrome이 폴더 접근을 물으면 `방문할 때마다 허용`을 고르면 다시 묻지 않습니다.
  노트를 고치면 YouTube 탭으로 돌아오거나 팝업을 열 때 다시 읽습니다. 북마크는 표시만 하며 클릭은 영상 링크로 그대로 갑니다. 썸네일 오버레이(없음·반투명·검정)는 노트 북마크 설정에서 고릅니다.
  유튜브_노트 데스크톱 앱을 쓰면 `노트 폴더` 탭의 `앱 연결`로 앱에 등록한 영상에도 북마크를 표시합니다. 이때만 Chrome이 `nativeMessaging` 권한을 묻습니다. 앱이 켜져 있으면 `노트에 저장`은 앱에 등록하고, 꺼져 있으면 연결한 폴더에 노트를 만듭니다. 앱이 꺼져 있어도 마지막으로 받은 목록의 북마크는 유지됩니다.
  이전 버전의 이루다에 등록하기 버튼·앱 연결 점은 제거했습니다. YouTube Watch의 시청 상태·오버레이·설정도 제거했으며 기존 Watch 기록과 설정은 확장 시작 시 일회성으로 삭제합니다.
- **YouTube Shorts To Watch**: Shorts를 일반 Watch 페이지로 엽니다.
- **YouTube Clean**: Shorts, 댓글, 홈 피드와 관련 영상을 항목별로 숨깁니다.
- **YouTube Screenshot**: 현재 Watch 또는 Shorts 프레임을 PNG로 저장합니다.
- **YouTube Transcript**: 일반 시청 페이지에서 자막을 자동으로 불러와 확인·복사·Markdown 저장합니다.
  시간 클릭으로 영상 이동, 현재 구간 강조·재생 따라가기, 구간 선택 복사·시간 링크 복사를 제공합니다.
  자막 읽기와 복사 미리보기를 전환할 수 있으며, 영상에 제공되는 언어별 자막과 자동 생성 여부를 확인하고 선택합니다.
  제목·URL·날짜·채널·타임스탬프·프롬프트 설정은 복사·Markdown 저장에 함께 적용됩니다.
  복사 체크는 현재 페이지에서만 표시하며 새로고침하면 사라집니다. 복사 이력이나 썸네일 배지는 저장·생성하지 않습니다.
  Shorts에서는 자막 버튼으로 복사합니다. 썸네일의 자막 복사·다운로드·앱 전송 버튼은 표시하지 않습니다.
  YouTube 기본 스크립트 패널이 열려 있으면 복사·Markdown 저장·설정 버튼을 닫기 버튼 왼쪽에 표시합니다.
- **Settings Menu**: YouTube 세부 옵션, 테마, 한국어·영어 UI와 오픈소스
  라이선스 화면을 제공합니다.

노트 북마크를 포함한 다섯 기능은 기본적으로 꺼져 있으며 확장 아이콘을 눌러 여는 팝업에서 개별적으로 켜고 끕니다. 노트 폴더를 연결하면 노트 북마크가 켜집니다.
노트 북마크를 끄면 열린 YouTube 화면에서 북마크가 사라지며 연결한 폴더와 읽은 목록은 유지됩니다.
기능의 세부 옵션은 해당 행의 설정 버튼을 눌러 조절합니다. 상단 설정 버튼은 테마·언어·지원 링크를 컨텍스트 메뉴로 열고 라이선스는 새 탭에서 엽니다. 클린 모드는 그곳에서 선택한 숨김 항목을 적용합니다. 팝업을 닫아도 선택한 상태와 YouTube 기능은 유지됩니다.

## 권한과 데이터 경계

- `storage`: 기능 설정과 노트에 있는 영상 ID 목록을 브라우저에 저장합니다. 노트 본문과 자막 본문은
  Chrome Storage에 저장하지 않습니다.
- `nativeMessaging`(선택 권한): `앱 연결`을 누를 때만 요청합니다. 이 PC의 유튜브_노트 앱에서 등록 영상 ID 목록을 받고 저장한 영상의 URL을 보냅니다. 허용하지 않아도 다른 기능은 그대로 동작합니다.
- 노트 폴더: Manifest 권한이 아니라 Chrome의 폴더 선택 창에서 사용자가 폴더마다 읽기 접근을 허용합니다. 폴더 연결 정보는 확장의 IndexedDB에만 둡니다.
- `https://www.youtube.com/*`: 단일 정적 Content Script가 YouTube top frame에서 선택한 기능을
  실행합니다.

자막과 Screenshot은 YouTube에서 로컬로 처리하며 별도 분석·광고 SDK를 사용하지 않습니다. 현재 영상의 same-origin watch metadata와 caption만 처리하며, Shorts 자막 복사는 비활성 임시 시청 탭을 사용한 뒤 닫습니다. 이전 버전의 로컬 로그인 session은 업데이트 후 Service Worker가 삭제합니다. OAuth·인증 서버 연결과 구형 계정 기반 Desktop 자막 전송은 제거했습니다. 자세한 경계는
[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)를 참고하세요.

## 개발

요구 사항은 Node.js 24 이상입니다.

```powershell
npm ci
npm run build
```

빌드 후 Chrome의 **압축해제된 확장 프로그램 로드**에서 다음 두 경로를 지원합니다.

- `C:\project\iruda_extension`: 개발용 Root Loader. 생성된 root Manifest가 `dist` asset을 참조합니다.
- `C:\project\iruda_extension\dist`: Web Store 패키지와 같은 독립 배포 구조입니다.

root `manifest.json`과 `_locales`는 `public` Manifest source에서 생성되므로 직접 편집하지 않습니다.
YouTube Content Script를 변경했다면 확장 프로그램과 이미 열려 있는 YouTube 탭을 모두 새로고침합니다.

## 검증

```powershell
npm test
npm run typecheck
npm run build
npm run test:extension
npm run verify
```

`npm run verify`는 단위·계약 테스트, TypeScript, 프로덕션 빌드와 Chromium 확장 프로그램 smoke test를
순서대로 실행합니다. 실제 툴바 팝업이 다른 브라우저의 포커스와 경쟁하지 않도록 smoke test는 파일별로 순차 실행합니다.

Chrome Web Store 패키지는 명시적인 출시 작업에서만 다음 명령으로 만듭니다.

```powershell
npm run release:web-store
```

이 명령은 high 이상 dependency audit, 전체 검증과 ZIP 안전성 검사를 모두 통과해야
`output/releases`에 재현 가능한 archive를 생성합니다.

## 프로젝트 계약

- 구조와 데이터 흐름: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- UI 계약: [`DESIGN.md`](./DESIGN.md)
- 제품 용어: [`UBIQUITOUS_LANGUAGE.md`](./UBIQUITOUS_LANGUAGE.md)
- Web Store 제출·개인정보 공개 기준: [`docs/CHROME_WEB_STORE_SUBMISSION.md`](./docs/CHROME_WEB_STORE_SUBMISSION.md)
- 작업 불변식과 owner: [`AGENTS.md`](./AGENTS.md)
