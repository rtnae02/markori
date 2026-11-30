# Markori 개인정보처리방침 / Privacy Policy

시행일 / Effective date: 2026-12-01

[English below](#english)

## 한국어

Markori(이하 "확장 프로그램")는 YouTube에서 사용자가 켠 기능을 실행하는 Chrome 확장 프로그램입니다. 로그인이나 계정이 없으며, 개발자는 사용자 데이터를 수집하거나 서버로 받지 않습니다.

### 처리하는 데이터와 목적

| 데이터 | 어떻게 쓰는지 |
| --- | --- |
| 설정 | 테마·언어·기능 켜기/끄기·자막 출력·북마크 표시 설정을 브라우저의 확장 저장소(`chrome.storage.local`)에 저장합니다. |
| 노트 폴더 | 사용자가 Chrome의 폴더 선택 창에서 고른 폴더의 `.md` 파일을 읽어 YouTube 영상 ID만 찾습니다. 찾은 영상 ID 목록과 폴더 이름·개수만 브라우저에 저장하고, 노트 본문은 저장하거나 전송하지 않습니다. 사용자가 `노트에 저장`을 누른 영상만 그 폴더에 새 노트를 만들며, 있던 파일은 바꾸거나 지우지 않습니다. |
| 영상·채널 정보 | 현재 보는 YouTube 영상의 ID·URL·제목·채널·게시 날짜를 기능 실행에 씁니다. 제목·채널은 YouTube의 oEmbed에서 읽습니다. |
| 자막 | 현재 영상의 자막을 YouTube에서 읽어 메모리에서 처리하고, 사용자가 고른 대로 클립보드나 Markdown 파일로 내보냅니다. 자막 본문은 확장 저장소에 기록하지 않습니다. Shorts 자막 복사에는 비활성 YouTube 탭을 잠시 열었다가 닫습니다. |
| 스크린샷 | 현재 영상 프레임을 PNG로 만들어 브라우저 다운로드로 넘깁니다. 확장은 사본을 보관하지 않습니다. |
| 영상 선택 목록 | 선택한 영상 URL은 페이지 메모리에만 두고 복사 후·새로고침 시 사라집니다. |
| 유튜브_노트 앱 연결(선택) | 사용자가 `앱 연결`을 누르고 허용한 경우에만, 같은 PC에 설치된 유튜브_노트 데스크톱 앱과 Native Messaging으로 통신합니다. 앱에서 등록 영상 ID 목록을 받아 북마크에 쓰고, `노트에 저장`을 누른 영상의 URL을 앱에 보냅니다. 이 통신은 PC 안에서만 일어납니다. |

### 전송과 공유

- 확장 프로그램이 접속하는 곳은 YouTube(`www.youtube.com`)뿐입니다. 개발자 서버, 분석·광고 SDK, 인증 서버를 쓰지 않습니다.
- 데이터를 판매·대여하거나 광고·신용평가 등 기능 제공 외의 목적으로 쓰지 않습니다.

### 보관과 삭제

- 설정과 노트 영상 목록은 사용자가 바꾸거나, 폴더 연결을 해제하거나, 확장 프로그램을 제거할 때까지 브라우저에 남습니다.
- 앱 연결은 `연결 해제`로 권한과 받은 목록을 지웁니다.
- 클립보드, 다운로드한 파일, 노트 폴더의 파일은 각 위치에서 사용자가 직접 관리합니다. 확장 프로그램을 제거해도 지워지지 않습니다.
- 이전 버전의 로그인 정보는 업데이트 후 자동으로 삭제합니다.

### 문의

[GitHub Issues](https://github.com/rtnae02/markori/issues)로 문의해 주세요. 이 방침이 바뀌면 이 문서와 시행일을 갱신합니다.

## English

Markori (the "extension") is a Chrome extension that runs the YouTube tools you turn on. It has no sign-in or account, and the developer does not collect user data or receive it on any server.

### Data the extension handles

| Data | How it is used |
| --- | --- |
| Settings | Theme, language, feature switches, transcript output and bookmark display settings are stored in the browser's extension storage (`chrome.storage.local`). |
| Note folders | The extension reads `.md` files in folders you pick in Chrome's folder picker and finds YouTube video IDs only. It stores the found video IDs and each folder's name and counts in the browser; note text is never stored or sent. It creates a new note only for a video you click "Save to notes" on, and never changes or deletes existing files. |
| Video and channel info | The current video's ID, URL, title, channel and publish date are used to run features. Title and channel come from YouTube's oEmbed. |
| Transcripts | Captions of the current video are read from YouTube, processed in memory and exported to the clipboard or a Markdown file as you choose. Transcript text is not written to extension storage. Copying Shorts captions briefly opens an inactive YouTube tab and closes it. |
| Screenshots | The current video frame is turned into a PNG and handed to the browser's download. The extension keeps no copy. |
| Video selection | Selected video URLs stay in page memory and are cleared after copying or on reload. |
| YouTube Note app (optional) | Only after you click "Connect app" and grant permission, the extension talks to the YouTube Note desktop app on the same computer through Native Messaging. It receives the app's registered video IDs for bookmarks and sends the URL of a video you save. This stays on your computer. |

### Transfer and sharing

- The only site the extension contacts is YouTube (`www.youtube.com`). It uses no developer server, analytics or advertising SDK, or authentication server.
- Data is never sold, rented, or used for advertising, credit or any purpose other than the features you use.

### Retention and deletion

- Settings and the note video list stay in the browser until you change them, disconnect the folder, or remove the extension.
- Disconnecting the app removes its permission and the received list.
- Clipboard contents, downloaded files and files in your note folders are yours to manage where they are; removing the extension does not delete them.
- Sign-in data from earlier versions is deleted automatically after updating.

### Contact

Please use [GitHub Issues](https://github.com/rtnae02/markori/issues). If this policy changes, this document and its effective date will be updated.
