# YouTube Watch / Watched (제거됨)

시청 완료 버튼·썸네일 시청 표시·오버레이·기본 시청 상태 설정과 시청 기록 처리는 제거됐다.
YouTube to Iruda는 앱 등록 버튼·등록 리본·등록 목록 동기화·앱 연결 설정만 제공한다.

기존 Watch 기록과 설정 네 키는 Service Worker 시작 시 일회성으로 삭제한다. 이루다 등록 목록과 앱 연결 설정은 보존한다.
구현과 저장소 정리 계약은 [ARCHITECTURE.md §5.7](../../ARCHITECTURE.md)에 둔다.
