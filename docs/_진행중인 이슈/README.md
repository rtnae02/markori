# 진행 중인 비플러그인 이슈

> 정리 기준: 2026년 7월 26일

이 디렉터리는 현재 구현하지 않고 후속 작업으로 남긴 Extension Shell·build·CI 이슈를 관리한다.
각 문서는 독립적인 범위와 수용 기준을 가진다.

## 우선순위

1. [Dependency audit high 취약점 해소](./Dependency%20audit%20high%20취약점%20해소.md)

## 이번 범위에서 제외한 항목

다음 항목은 YouTube Folder·YouTube Watched 후속 작업에서 별도로 다룬다.

- 실제 YouTube DOM·비공개 `youtubei` response 변경 대응
- Folder의 계정별 state, channel cache와 구독 source 분리
- Watched의 player·Shorts·thumbnail selector 안정성
- YouTube 기능 설정·content runtime storage 오류 처리
- YouTube content script의 bundle size와 lifecycle 확장

이 README는 이슈 탐색용 index이며 현재 제품 계약의 source of truth가 아니다.
