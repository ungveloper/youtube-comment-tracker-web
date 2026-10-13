# 아키텍처

## 구성
```
UI (/ , /settings)
  ├─ Root TrackerProvider (TanStack Query + React state)
  │   ├─ IndexedDB cache: cache:<channelId> (videos, threads, 30-day expiry)
  │   ├─ IndexedDB drafts: draft:<channelId>:<threadId>
  │   ├─ IndexedDB AI history: ai:<channelId>:<threadId> (last 3)
  │   └─ BroadcastChannel + Navigator Locks (per same-browser profile)
  └─ Next.js Route Handlers (signed HttpOnly session cookie)
      ├─ /api/session/login | logout
      ├─ /api/status | /api/channel
      ├─ /api/videos       uploads playlist pages (50 per page)
      ├─ /api/threads      channel/video commentThreads pages (15 per page)
      ├─ /api/recheck      targeted round-robin thread updates
      ├─ /api/replies      create/update/delete with ownership and duplicate checks
      └─ /api/ai           Responses API, server-only key, model allowlist
```

## 인증
`APP_PASSWORD`는 cookie 로그인만 인증하고 `SESSION_SECRET`으로 HMAC-SHA256 서명된 HttpOnly, Secure(배포 환경), SameSite=Strict, 7일 쿠키를 발급합니다. 모든 YouTube 및 AI 라우트에서 권한 확인을 합니다. 변형 요청은 Origin 호스트도 확인합니다. OAuth 액세스 토큰은 환경변수 Refresh Token으로 서버에서 갱신하며 브라우저에 전달하지 않습니다. 로그인 시도 단순 메모리 제한은 단일 프로세스에만 적용되므로 Vercel 분산 인스턴스에서는 외부 WAF/Rate Limiting 추가가 바람직합니다.

## 데이터 흐름
1. 연결한 OAuth 채널은 `channels.list(mine=true)`, uploads playlist는 channel contentDetails에서 가져옵니다.
2. 클라이언트가 `playlistItems.list` 페이지를 반복 수집하며 원래 업로드 날짜로 정렬합니다. 서버는 영상/댓글 캐시를 보관하지 않습니다.
3. 댓글은 `commentThreads.list(allThreadsRelatedToChannelId, order=time)`로 페이지 단위 조회합니다. 응답 내 `replies.comments`가 `totalReplyCount`보다 적으면 `comments.list(parentId)` 페이지 전체를 가져와 누락을 보충합니다.
4. 마지막 내 채널 답글 뒤에 새 시청자 답글이 있으면 스레드 1건을 미답글로 계산합니다. 스레드별 상태는 `lib/thread-logic.mjs`의 순수 함수가 담당합니다.
5. 60초마다 댓글 최신 1페이지 + 오래된 스레드 ID를 원형 순회하며 10개씩 재확인합니다. 전체 스캔은 접속 및 수동 동기화 때 실행합니다. 개별 영상 사이드 패널 오픈 시 해당 영상 우선 조회합니다.
6. UI는 등록/수정/삭제 시 서버 API를 사용하며, 서버는 실제 YouTube 최신 정보를 확인하고 나서 쓰기를 수행합니다. 확정 응답을 받으면 현재 카드와 다른 브라우저 탭을 BroadcastChannel로 갱신합니다.
7. AI는 채널 답글 중 질문-답글 예시를 키워드 유사도로 추출하고 프롬프트와 함께 OpenAI Responses API에 요청합니다. 텍스트와 토큰 사용량만 반환합니다.

## 비용/쿼터 및 실패 시나리오
- `commentThreads.list`, `comments.list`, `playlistItems.list`: 일반적으로 1 unit/호출. `comments.insert/update/delete`: 각각 50 units/요청. 실제 사용량은 API 콘솔 기준으로 검증.
- API 오류, 할당량/인증 문제는 안전한 오류 표시. 읽기 요청만 수동 재시도, 쓰기 요청은 무조건 재전송하지 않음. 성공했으나 응답을 못 받은 경우 최근 5분 이내 동일 작성 답변을 재조회해 중복 회피.
- 하나의 서버 인스턴스에만 적용되는 `Set` 잠금과 브라우저 단위 `navigator.locks`는 다중 서버 인스턴스/기기 사이의 완전한 보장은 못 함. 차후 DB 트랜잭션/멱등키 도입을 ROADMAP에 포함.
- YouTube 원본 데이터 30일 내 갱신/삭제. IDB 저장 용량/브라우저 프라이빗 모드에서 비활성화되면 메모리 방식으로 폴백. 브라우저의 사이트 데이터 제거는 초안을 포함한 기록을 삭제함.

## 의존성
Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Radix Slot + shadcn 스타일 UI, TanStack Query, lucide-react. 기본 API 클라이언트는 `fetch`를 이용하고 Google/OpenAI SDK 및 서버 DB는 사용하지 않음.
