# YouTube Folder

## 목적

YouTube 구독 channel을 사용자가 만든 폴더에 분류하고 관리한다.

## 현재 동작

- 기능을 켜면 YouTube 왼쪽 navigation의 expanded·mini guide에 `YouTube Folder` 버튼을 추가한다.
- 버튼은 Shadow DOM modal을 열어 YouTube 본문 style과 충돌을 줄인다.
- modal에서 폴더 추가·삭제, 구독 새로고침, channel 검색과 folder assignment를 제공한다.
- 폴더를 삭제하면 해당 channel은 미분류 상태로 이동한다.
- 기능을 끄면 navigation button, modal, observer, storage listener와 style을 제거한다.

## 구독 정보

runtime은 로그인된 YouTube와 같은 origin의
`https://www.youtube.com/youtubei/v1/browse | guide`를 읽는다. 요청은 현재 YouTube session의
credential을 사용하며 다른 server로 데이터를 보내지 않는다.

내부 endpoint 또는 page config를 읽지 못하면 현재 DOM에서 확인할 수 있는 `/channel/UC...` entry를
fallback으로 수집한다. 이 경우 접혀 있거나 아직 render되지 않은 구독은 목록에 없을 수 있다.

## 저장

`chrome.storage.local["yt_folder_state_v1"]`에 다음을 저장한다.

- `folders`: 사용자 폴더
- `channels`: 마지막으로 읽은 channel metadata cache
- `assignments`: channel ID에서 folder ID로의 mapping

읽기와 쓰기에서 잘못된 folder·channel·dangling assignment를 제거한다.

## 알려진 제약

- YouTube의 비공개 내부 response shape가 변경되면 DOM fallback만 동작할 수 있다.
- 현재 폴더는 여러 YouTube account 사이에서 하나의 local state를 공유한다.
- 분류 정보는 Chrome local storage에만 있으며 YouTube account에는 기록되지 않는다.
