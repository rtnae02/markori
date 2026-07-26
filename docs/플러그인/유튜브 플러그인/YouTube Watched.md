# YouTube Watched

## 목적

사용자가 시청 완료로 표시한 video를 YouTube 목록에서 빠르게 구분한다.

## 현재 동작

- 일반 watch player와 Shorts action 영역에 watched toggle button을 추가한다.
- 버튼을 누르면 현재 URL의 11자 YouTube video ID를 저장하거나 제거한다.
- 저장된 video의 thumbnail에는 `Watched | 시청함` badge를 표시한다.
- YouTube의 client-side navigation과 DOM mutation을 관찰해 새 thumbnail과 player에 상태를 적용한다.
- 기능을 끄면 action button, badge, overlay, observer, listener와 style을 제거한다.

## Overlay mode

| Mode | 동작 |
| --- | --- |
| `none` | badge만 표시 |
| `dim` | badge와 50% 검은 overlay 표시 |
| `full` | badge와 완전한 검은 overlay 표시 |

## 저장

- `chrome.storage.local["ytwl_watched_ids"]`: 중복을 제거한 유효 video ID 배열
- `chrome.storage.local["ytwl_overlay_mode"]`: `none | dim | full`

## 비범위

- YouTube 공식 watch history 읽기·쓰기
- 재생 진행률에 따른 자동 완료
- 다운로드·노트 상태
- server 또는 다른 기기와의 동기화
