# 설치·실행·배포 가이드

## 요구 환경
- Node.js 22 LTS 권장, npm, macOS 또는 Vercel.
- Google Cloud 프로젝트에 YouTube Data API v3 활성화.
- OAuth consent screen 구성. OAuth Client 유형은 `Desktop app`으로 생성하고 채널 소유 Google 계정 사용.
- OpenAI API 키 및 사용 가능한 Responses API 모델.

## 1. 설치
```bash
cd /Users/ungveloper/Desktop/UNG/youtube-comment-tracker-web
npm install
cp .env.example .env.local
```
`.env.local`의 `APP_PASSWORD`, `SESSION_SECRET`을 서로 다른 길고 예측 불가능한 문자열로 설정하세요. `SESSION_SECRET`은 32자 이상 권장합니다. **.env.local은 Git에 업로드 금지**.

## 2. Google YouTube OAuth
1. Google Cloud Console > API 및 서비스 > 라이브러리: YouTube Data API v3 활성화.
2. OAuth 동의 화면 설정. 외부 테스트 상태라면 인증에 사용할 계정을 테스트 사용자로 추가.
3. Desktop App OAuth Client ID / Secret 발급.
4. `.env.local`에 `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` 입력.
5. 로컬 프로젝트 디렉터리에서 `npm run setup:youtube` 실행. 표시된 링크를 브라우저로 열어 계정 승인.
6. 스크립트는 `YOUTUBE_REFRESH_TOKEN`, `YOUTUBE_CHANNEL_ID`를 `.env.local`에 기록. 서버가 이미 실행 중이었다면 다시 시작.
7. `npm run dev`로 실행, 앱 접속 비밀번호 입력. 채널은 `.env.local`의 `YOUTUBE_CHANNEL_ID`를 OAuth 인증 채널과 서버에서 비교해 자동 연결합니다.

> Google OAuth 앱이 외부 + Testing 상태이면 YouTube OAuth 관련 refresh token이 7일 만료될 수 있습니다. 운영 전 동의 화면 게시/검증 상태를 검토하세요. OAuth 앱을 게시하더라도 필요한 Google 검증 요건은 별도로 따릅니다.

## 3. OpenAI
`.env.local` 설정:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4.1-mini
OPENAI_ALLOWED_MODELS=gpt-4.1-mini,gpt-4.1,gpt-4o-mini
```
- 모델은 실제 API 계정에서 사용 가능한 모델로 설정. 브라우저의 모델 설정은 서버 허용 목록 내에서만 적용.
- 모델에 따라 토큰 과금이 다릅니다. 응답 usage를 세션 기준 집계합니다.

## 4. 로컬 개발·검증
```bash
npm run test
npm run typecheck
npm run lint
npm run build
npm run dev
```
브라우저에서 `http://localhost:3000` 접속. 초기 수집은 채널 영상·댓글 규모에 따라 시간이 걸리며 Google API 할당량이 차감됩니다. 로컬 모의 테스트는 실제 YouTube 댓글에 영향을 주지 않습니다.

## 5. Vercel
- 저장소를 Vercel에 가져와 Next.js 프로젝트로 배포.
- Project Settings > Environment Variables에 `.env.local` 항목을 각각 추가. **`.env.local` 파일 자체를 업로드/커밋하지 않음**.
- Google OAuth Refresh Token은 로컬 `npm run setup:youtube`로 받은 값을 서버 env로 복사. 이후 `Desktop App` 인증에 사용한 Client ID/Secret과 동일해야 함.
- `npm run build` 성공 확인. 사이트 접속 후 비밀번호 로그인.
- 실제 채널의 구독/댓글 권한, API 할당량, 접근 가능한 모델 확인.
- 앱 브라우저가 열린 경우에만 클라이언트에서 주기적으로 동기화합니다. Vercel Cron은 1차 버전에서 사용하지 않음.

## 6. 실제 운영 검증 체크리스트
- [ ] 환경변수 설정, 비밀번호 로그인·로그아웃 및 보호된 API 접근 확인
- [ ] `YOUTUBE_CHANNEL_ID` → OAuth 인증된 채널과 서버에서 일치/불일치 검사
- [ ] 전체 영상 목록 및 검색, 30개씩 더보기, 정렬 테스트
- [ ] 전체 스레드 및 과거 대댓글 조회, 20개씩 더보기, 영상별 패널과 정렬
- [ ] 채널 답글이 없는 스레드 대기로 표시
- [ ] 내 채널 최신 답글 후 새 시청자 대댓글이 발생하면 대기로 재분류
- [ ] OpenAI 추천 1개, 2건 동시 실행 제한, 이전 결과 3개 복원 및 편집 초안 보호
- [ ] 실제 테스트 댓글에 답글 등록, 수정, 삭제 (운영 댓글에 영향 주므로 주의)
- [ ] 등록 실패/인터넷 연결 끊김 시 초안 유지 및 중복 등록 방지
- [ ] 새 탭 열기: 브라우저 간 상태 공유, 등록·수정·삭제 후 동기화
- [ ] 60초 활성 갱신/비활성 중단, 수동 동기화, IndexedDB 복원
- [ ] 데이터 캐시 삭제와 초안 삭제가 별개임을 확인

## 문제 해결
- 401: 사이트 세션 만료 또는 YouTube OAuth Refresh Token 오류. 원인별 메시지를 확인하고 재로그인/재인증.
- 403: 채널 권한 불일치 또는 할당량/댓글 제한. OAuth 인증 채널과 `.env.local`의 `YOUTUBE_CHANNEL_ID` 일치 여부 확인.
- quotaExceeded: Google Cloud > API & Services > Quotas에서 현재 사용량 확인. 불필요한 전체 동기화를 피하세요.
- 429 AI: 동시에 최대 두 번 요청 가능. 모델·OpenAI 조직 사용 한도 확인.
- 일부 댓글 미노출: API가 권한 허용한 공개/게시된 댓글만 전달. `commentThreads.replies`는 부분 집합일 수 있어 `comments.list`로 추가 조회.
- 병렬 기기 간 완전한 중복 등록 제어: 중앙 DB를 사용하지 않는 1차 버전 범위 밖.
