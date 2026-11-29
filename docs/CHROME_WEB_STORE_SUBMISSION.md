# Chrome Web Store 제출 계약

현재 제품은 로그인 없는 Toolbar Popup과 노트 북마크·Shorts To Watch·Clean·Screenshot·Transcript다.
이 문서는 현재 코드의 listing·권한·데이터 처리 공개 내용을 소유한다. 실제 게시 전 개발자 콘솔과 공개
개인정보처리방침도 같은 내용으로 맞춘다.

## 제출 상태와 버전

- 확장 로그인·계정 관리·Google OAuth·Supabase 통신, 구형 계정 기반 Desktop 자막 전송은 제거했다.
- 유튜브_노트 앱 연결을 선택 권한 `nativeMessaging`으로 다시 넣었다. 콘솔의 권한 근거와 데이터 공개에 아래 표의 `nativeMessaging` 행을 추가해 다시 저장해야 한다.
- 2026-11-02 콘솔 초안의 listing·권한 근거·데이터 공개는 데스크톱 앱 연동 기준이다. 아래 내용으로 다시 저장해야 한다.
- 공개 정책 URL은 <https://iruda.app/privacy>, 약관은 <https://iruda.app/terms>다. 2026-11-02 직접 요청에서
  두 URL은 HTTP 200, 과거 `/ko/`·`/en/` 정책 경로는 HTTP 404를 반환했다.
- 현재 공개 개인정보처리방침은 계정·결제 서비스 중심이다. 아래 확장 데이터 처리 내용을 웹 정책에 반영하고
  실제 공개된 내용을 확인하기 전에는 확장용 공개가 완료됐다고 표시하지 않는다. 로그인 제거가 정책 공개를 면제하지 않는다.
- 기존 `output/releases/iruda-extension-0.1.10.zip`은 과거 Side Panel 배포물이다. 현재 코드의 배포물로 사용하지 않는다.
- 2026-11-02 개발자 콘솔에서 초안·게시 패키지 모두 `0.1.10`이며 `sidePanel`·`identity`·인증 호스트 권한이
  남은 이전 배포물임을 확인했다. 다음 패키지는 이보다 높은 버전으로 `package.json`·`package-lock.json`·
  `public/manifest.json`을 함께 갱신한다. 기존 ZIP은 보존하며 같은 버전의 다른 내용으로 덮어쓰지 않는다.
- `npm run release:web-store`가 audit·전체 검증·안전성 검사 후 출력한 ZIP만 제출한다. 프로젝트 폴더나 개발용 `dist`를 임의 압축하지 않는다.
- 이 문서는 실제 업로드·심사·공개가 완료됐다는 기록이 아니다.
- 2026-11-02 콘솔 초안에 한국어·영어 상세 설명과 현재 팝업 소개 이미지, 단일 목적·권한 근거·데이터 공개를
  저장하고 다시 열어 확인했다. 심사용 테스트 안내도 로그인 제거 버전 기준으로 저장했다. 공개되는 데이터
  범주는 `웹 기록`·`웹사이트 콘텐츠`이며 계정 식별·인증 정보는 해제했다. 소개 이미지와 저장 증빙은
  `output/store-listing-20261102/`에 있다. 패키지 업로드와 심사 제출은 하지 않았으며, 패키지 요약과
  제거된 권한 목록은 새 패키지 업로드 후 갱신해야 한다. 웹 개인정보처리방침 보완은 아직 남아 있다.

## 운영 연결값

- Web Store item ID: `ikngcpnodngjldjlcnnikobgbilnadon`
- unpacked 개발 ID: `pbdkolibcjmadoecjcpedhkbfndaokjf`

Manifest Source의 공개 `key`는 개발 ID를 유지한다. release ZIP은 `key`를 제거한다. OAuth redirect는 사용하지 않는다.

## 단일 목적

> YouTube에서 내 노트에 있는 영상을 알아보고, 시청 중인 자료를 자막·Markdown·스크린샷으로 기록하는 도구입니다.

## 한국어 listing

### 짧은 설명

> Markdown 노트에 있는 YouTube 영상에 북마크를 표시하고 자막·스크린샷 저장, 클린 모드와 Shorts 도구를 사용하세요. 로그인 없이 동작합니다.

### 상세 설명

> Iruda는 확장 아이콘의 팝업에서 필요한 기능을 켜서 사용하는 YouTube 기록 도구입니다. 확장 프로그램에 로그인하거나 계정을 만들 필요가 없습니다.
>
> - 노트 북마크: Obsidian 보관함 같은 Markdown 노트 폴더를 연결하면, 노트에 적어 둔 YouTube 영상의 썸네일에 북마크와 선택한 썸네일 표시를 붙입니다. 영상 페이지의 ‘노트에 저장’을 누르면 그 폴더에 영상 노트를 새로 만듭니다. Obsidian 쪽 설정은 필요 없으며 있던 노트 파일은 바꾸거나 지우지 않습니다.
> - 영상 선택: 영상·Shorts·게시물을 최대 50개 선택해 URL을 복사합니다.
> - Transcript: 일반 영상에서는 기능을 켜면 현재 영상의 자막을 자동으로 불러옵니다. 자막 확인·시간 이동·복사·Markdown 저장과 출력 설정을 제공합니다. Shorts에서는 버튼을 눌러 현재 영상의 자막을 복사합니다.
> - Screenshot: 시청 중인 일반 영상·Shorts의 현재 프레임을 PNG로 저장합니다.
> - Shorts To Watch: 현재 Shorts를 일반 YouTube 시청 페이지로 엽니다.
> - Clean: 선택한 Shorts·댓글·홈 피드·관련 영상 영역을 숨깁니다.
>
> 자막 복사·Markdown 저장·스크린샷은 확장 안에서 동작합니다. Shorts 자막 복사를 위해 비활성 YouTube 시청 탭을 잠시 열 수 있으며 완료·실패 후 닫습니다. 썸네일 자막 작업 버튼과 자막 복사 이력 저장은 제공하지 않습니다.
>
> 노트 폴더는 Chrome의 폴더 선택 창에서 직접 고르며, 폴더마다 읽기·쓰기 접근을 허용합니다. 노트에서 찾은 영상 ID만 브라우저에 저장하고 노트 본문은 저장하거나 전송하지 않습니다.
>
> 테마·한국어/영어 UI와 오픈소스 라이선스를 설정 메뉴에서 확인할 수 있습니다. Iruda는 YouTube 또는 Google의 공식 제품이 아닙니다. 접근·저장·복사 권한이 있는 콘텐츠에 기능을 사용하세요.

## English listing

### Short description

> Bookmark YouTube videos from your Markdown notes, copy transcripts, capture frames, and customize YouTube. No extension account required.

### Detailed description

> Iruda provides optional YouTube tools from its toolbar popup, without extension sign-in.
>
> Connect a folder of Markdown notes, such as an Obsidian vault, and videos linked in your notes get a bookmark and an optional thumbnail overlay. “Save to notes” on a video page adds that video's note to the folder. No Obsidian setup is needed, and existing note files are never changed or deleted. Select up to 50 videos, Shorts, or posts to copy their URLs.
>
> Enable Transcript to automatically load the current watch video's captions, seek by timestamp, copy text, and save Markdown. On Shorts, click the transcript button to copy captions. A temporary inactive YouTube watch tab may open for this action and closes after completion or failure. Transcript copy history and thumbnail transcript buttons are not provided.
>
> Capture the current video frame as PNG, open Shorts as regular watch videos, and optionally hide Shorts, comments, the home feed, or related videos. Settings include light/dark/system themes, Korean/English UI, and open-source notices.
>
> You pick note folders in Chrome's folder picker and grant read and write access per folder. Only the video IDs found in your notes are stored in the browser; note text is never stored or sent anywhere.
>
> Iruda is not affiliated with YouTube or Google. Use the tools only with content you are authorized to access, save, and copy.

## 권한 사유 입력

| 선언 | 제출 설명 |
| --- | --- |
| `storage` | 기능·표시·출력 설정과 노트에서 찾은 YouTube 영상 ID 목록을 저장합니다. 노트 본문·자막 본문과 계정 토큰은 저장하지 않습니다. |
| `nativeMessaging` (선택 권한) | 사용자가 노트 폴더 탭에서 `앱 연결`을 누를 때만 요청합니다. 같은 PC에 설치된 유튜브_노트 데스크톱 앱에서 등록한 YouTube 영상 ID 목록을 받아 썸네일 북마크를 표시하고, 사용자가 `노트에 저장`을 누른 영상의 URL을 앱에 전달합니다. 외부 서버로 보내지 않습니다. |
| `https://www.youtube.com/*` content script match | YouTube 최상위 문서에서 사용자가 켠 다섯 기능과 명시적 영상 선택 기능을 제공합니다. 다른 사이트·iframe에 주입하지 않습니다. |

`identity`, `sidePanel`, `tabs`, `activeTab`, `scripting`, `downloads`, 화면 캡처 권한과
`host_permissions`·`optional_host_permissions`는 선언하지 않는다. 자막 임시 탭 생성·정리는 `tabs` 권한이
필요하지 않은 API를 사용한다. 노트 폴더 접근은 Manifest 권한이 아니라 File System Access API의 폴더 선택과 폴더별 읽기·쓰기 허용이다. 원격 호스팅 실행 코드는 없으며 모든 JavaScript와 폰트는 ZIP에 포함한다.

## 데이터 처리와 Privacy practices

| 데이터 | 목적·저장·전달·삭제 |
| --- | --- |
| 설정 | 테마·언어·다섯 기능·출력 프롬프트·북마크 표시 설정을 `chrome.storage.local`에 저장한다. 사용자 변경 또는 확장 제거·저장소 초기화까지 보관한다. 프롬프트를 외부 AI로 전송하지 않는다. |
| 영상·게시물 정보 | ID·URL·제목·채널·게시 날짜를 기능 실행에 사용한다. 외부로 전달하지 않는다. |
| 노트 폴더 | 사용자가 고른 폴더의 `.md` 파일을 읽어 YouTube 영상 ID만 뽑는다. 사용자가 `노트에 저장`을 누른 영상만 제목·채널·URL로 새 `.md` 노트를 만든다(제목·채널은 YouTube의 same-origin oEmbed로 읽는다). 있던 파일을 바꾸거나 지우지 않고 노트 본문을 브라우저에 저장·전송하지 않는다. 폴더 연결 정보는 확장 IndexedDB에 두며 연결 해제·확장 제거로 지운다. |
| 자막 | 현재 watch 영상 또는 클릭한 Shorts의 same-origin caption을 읽어 메모리에서 처리한다. cache는 최대 20건·10분이며 본문을 Chrome Storage에 저장하지 않는다. Clipboard 또는 Markdown으로 출력한다. |
| 스크린샷 | 현재 video element의 canvas frame으로 PNG를 생성해 브라우저 다운로드에 전달한다. 확장은 별도 사본을 저장하지 않는다. |
| 노트 영상 목록 | 노트에서 찾은 video ID와 폴더별 이름·개수를 브라우저에 저장해 북마크·표시에 사용한다. 기능 종료만으로 삭제하지 않으며 폴더 연결을 해제하면 함께 빠진다. |
| 선택 목록·복사 체크 | 페이지 메모리에만 보관하고 선택 종료·새로고침·기능 종료에 따라 정리한다. 과거 Watch·자막 성공 이력은 일회성 정리 대상이다. |
| 이전 로그인 정보 | 새 버전은 계정·OAuth 토큰을 수집하지 않는다. 이전 버전의 로그인 전용 IndexedDB를 Service Worker 시작 시 삭제하며 차단·실패하면 다음 시작에 재시도한다. 서버 세션 폐기 요청은 보내지 않는다. |

Privacy practices는 실제 콘솔의 범주에 맞추되 다음 내용을 반영한다.

- Website content: 영상/채널 정보, 자막과 영상 frame 처리.
- Web history / User activity: 선택한 YouTube URL·ID와 노트에서 찾은 영상 ID 처리. 일반 탐색 이력·사용 시간 추적은 없음.
- 확장 사용자 계정의 Personally identifiable information·Authentication information: 신규 수집 없음.
- Financial/payment·Health·Location·Personal communications: 해당 수집 기능 없음.
- 목적: 사용자가 요청한 기능 제공과 설정 유지. 광고·분석·판매·대여·신용평가 목적 사용 없음.
- 전송: YouTube same-origin HTTPS만 사용한다. 노트 내용은 어디에도 전송하지 않는다. Google OAuth·Supabase 인증 요청 없음.
- 로컬 처리를 포함한 데이터 취급을 공개하며, 확장 제거로 노트 파일·Clipboard·다운로드 파일까지 삭제된다고 안내하지 않는다.

## 공개 정책에 반영할 확장 설명안

> Iruda Extension은 로그인 없이 YouTube의 선택한 기능을 실행합니다. 기능·표시 설정과 노트에서 찾은 YouTube 영상 ID 목록은 브라우저 확장 저장소에 저장됩니다. 영상·채널 정보, 자막과 영상 프레임은 자막 확인·복사·Markdown/PNG 저장에 사용합니다. 자막 본문은 메모리에서 처리하며 확장 저장소에 기록하지 않습니다. 자막 복사 체크와 선택 목록도 페이지 메모리에만 유지합니다. 현재 watch 영상은 Transcript 기능을 켜면 자막을 자동으로 불러오며, Shorts 자막 복사에는 일시적인 비활성 시청 탭을 사용할 수 있습니다.
>
> 노트 북마크는 사용자가 Chrome의 폴더 선택 창에서 고른 Markdown 폴더를 읽고, 사용자가 ‘노트에 저장’을 누른 영상의 노트만 그 폴더에 새로 만들며, 노트에서 찾은 영상 ID 외의 내용은 저장하거나 전송하지 않습니다. 확장 프로그램은 계정·인증 서버에 연결하거나 광고·분석 SDK를 사용하지 않으며 데이터를 판매하지 않습니다.
>
> 이전 버전의 확장 로그인 정보는 업데이트 후 로그인 전용 로컬 데이터베이스에서 삭제합니다. 확장의 설정과 노트 영상 목록은 확장 저장소 초기화 또는 확장 제거로 삭제할 수 있습니다. Clipboard·다운로드한 파일과 노트 파일은 각 저장 위치에서 별도로 관리합니다.

이 설명안은 저장소의 구현 근거다. 운영자는 공개 정책의 적용 범위·시행일과 실제 운영을 검토해 웹사이트에 반영한다.

## 제출 전 확인

- [ ] 개발자 콘솔의 마지막 업로드 버전 확인 및 그보다 높은 version 지정
- [ ] `npm ci`와 `npm audit --audit-level=high` 통과
- [ ] `npm run verify` 통과: 단위·타입·빌드·Chromium·패키지 안전성
- [ ] 새 버전 로그인 전용 DB 삭제 및 다른 설정·노트 영상 목록 보존 확인
- [ ] 실제 로컬 노트 폴더 연결·`방문할 때마다 허용`·브라우저 재시작·접근 다시 허용·연결 해제 확인
- [ ] 브라우저를 다시 시작한 뒤 YouTube에서 `노트에 저장`(Service Worker의 폴더 쓰기) 확인
- [ ] 실제 YouTube Home·검색·구독·Watch·Shorts에서 노트 북마크와 기능 확인
- [ ] 공개 개인정보처리방침과 스토어 데이터 공개를 현재 확장 동작에 맞춰 반영
- [ ] 팝업 기반 설명·스크린샷·지원 연락처 확인; 제거된 계정·Side Panel·Pro 자막 전송·앱 등록 문구 없음
- [ ] 변경 source를 Git에 기록하고 재현 가능한 release commit 확보
- [ ] `release:web-store`가 새로 생성한 ZIP의 버전·파일·SHA-256 확인

공식 기준: [게시 절차](https://developer.chrome.com/docs/webstore/publish),
[Privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy),
[로컬 데이터 처리도 공개해야 하는 이유](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).
