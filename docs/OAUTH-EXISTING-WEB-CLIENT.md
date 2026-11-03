# 기존 Google 웹 OAuth 클라이언트로 로컬 YouTube 채널 재인증

새 데스크톱 OAuth 클라이언트는 필요하지 않습니다. 현재 `YOUTUBE_CLIENT_ID`가 Google Cloud의 **웹 애플리케이션** 유형이라면 다음만 수행하세요.

1. [Google Cloud OAuth 클라이언트](https://console.cloud.google.com/auth/clients)에서 **현재 .env.local의 YOUTUBE_CLIENT_ID에 해당하는 웹 애플리케이션 클라이언트**를 엽니다.
2. **승인된 리디렉션 URI**에 다음 URL을 정확히 추가하고 저장합니다.

   `http://127.0.0.1:63748/oauth/callback`

   스키마 `http`, 숫자 IP `127.0.0.1`, 포트 `63748`, 경로 `/oauth/callback`을 모두 그대로 사용하세요. `localhost`, `https`, 끝의 `/`는 서로 다른 주소입니다.
3. Mac에서 `cd ~/Desktop/UNG/youtube-comment-tracker-web && npm run setup:youtube`를 실행합니다.
4. 출력된 URL을 브라우저에서 열어 채널 소유 Google 계정으로 승인합니다. 인증이 성공하면 `.env.local`에 Refresh Token과 채널 ID가 저장됩니다.
5. `.env.local`에 있는 Client ID/Secret을 **현재 Google Cloud 웹 클라이언트 것과 일치**시키세요. (이미 같다면 수정 불필요)
6. 실서버를 복구하려면 Vercel **Production**의 `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`을 로컬에서 성공한 조합으로 설정하고 재배포하세요. `YOUTUBE_CHANNEL_ID`는 실제 채널 ID와 동일해야 합니다.

이 수정은 `scripts/setup-youtube.mjs`에만 적용되는 **로컬 설정 과정**의 변경입니다. 운영 중인 서비스의 OAuth API 라우트, 인증 쿠키, 댓글 관리 기능은 변경하지 않습니다.

## 포트 충돌 시

`lsof -nP -iTCP:63748 -sTCP:LISTEN`으로 포트를 점유한 프로세스를 확인하고 필요한 프로세스를 종료한 뒤 다시 실행하세요. 스크립트가 다른 포트로 자동 변경하지 않도록 하여 Google Cloud 등록 URI와 불일치하지 않게 했습니다.

## 보안

Client Secret 및 Refresh Token을 Git에 커밋하거나 타인과 공유하지 마세요. `.env.local`은 변경 파일 ZIP에 포함하지 않습니다.
