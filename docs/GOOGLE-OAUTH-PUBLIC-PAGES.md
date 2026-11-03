# 혈관구조대 댓글 추적기 — Google OAuth 공개 페이지 배포 안내

이번 패치가 추가하는 공개 주소는 다음과 같습니다.

- `https://youtube-comment-tracker-web.vercel.app/about` — 공개 서비스 소개
- `https://youtube-comment-tracker-web.vercel.app/privacy` — 개인정보처리방침
- `https://youtube-comment-tracker-web.vercel.app/terms` — 서비스 이용약관

기존 `/`, `/videos`, `/unanswered`, `/answered`, `/settings` 및 비밀번호 로그인·YouTube API는 유지됩니다.
공개 3개 경로에서는 인증용 TrackerProvider를 시작하지 않습니다. 로그인 및 대시보드에서도 정책 링크를 볼 수 있고, 관리자는 로그인 전에 개인정보처리방침 동의 체크박스를 확인해야 합니다.

## 배포 전 필수 확인

1. **운영자 이메일**: Vercel → Project Settings → Environment Variables → `APP_SUPPORT_EMAIL`에 외부에 공개할 실제 문의 이메일 주소 입력. Production 범위 포함. `.env.local`에 같은 값을 넣으면 로컬에서도 표시됩니다. 미설정 시 공개 페이지에 설정 안내 경고가 나타나므로 **Google 검증 전에 반드시 설정**해야 합니다.
2. **정책 내용 확인**: `/privacy`의 데이터 이용·보관·삭제 설명을 실제 운영 환경과 대조해 수정하세요. 특히 Google OAuth 권한 철회 뒤 서버 토큰 환경변수 및 브라우저 저장소 제거 절차는 운영자가 이행해야 합니다. 이번 패치는 토큰 철회·자동 삭제 기능을 추가하지 않습니다.
3. **Search Console 인증(선택적 코드 지원)**: URL 접두어 속성에서 인증 메타 태그를 받았다면 해당 태그의 `content` 값만 `GOOGLE_SITE_VERIFICATION` 환경변수로 Vercel Production에 등록하고 재배포합니다. Next.js `metadata.verification.google`에서 HTML 메타 태그가 출력됩니다. 설정하지 않으면 기존 동작에 영향이 없습니다.
4. GitHub에 커밋·푸시 후 Vercel에 배포하고, **시크릿 창에서 로그아웃한 상태로 세 주소가 HTTP 200인지 확인**하세요. 세 페이지가 비밀번호 로그인으로 넘어가면 안 됩니다.
5. Google Cloud의 OAuth 앱 이름은 실제 공개 페이지의 `혈관구조대 댓글 추적기`와 일치하도록 설정하세요. 기존 YouTube 공식 로고 대신 독창적인 로고를 사용하거나 Google Cloud의 앱 로고를 제거하세요.
6. Google Cloud 브랜딩 설정에서 홈페이지=`/about`, 개인정보처리방침=`/privacy`, 약관=`/terms`를 등록하고 Search Console로 도메인 소유권을 확인합니다. `vercel.app` 공유 호스트 소유권이 검증되지 않으면 본인이 소유한 커스텀 도메인을 사용하세요.
7. Google OAuth **브랜딩 게시, OAuth 앱 프로덕션 전환 및 YouTube 권한 검증은 별개의 절차**입니다. 이번 패치만으로 Google 검증이 자동 승인되지는 않습니다.
8. Google Cloud의 OAuth 프로젝트 / Client ID가 Mac `.env.local` 및 Vercel 환경변수와 일치해야 합니다. 토큰·비밀키는 Git에 포함하거나 채팅에 공개하지 마세요.

## 코드 변경 범위

- 새 파일: `app/about/page.tsx`, `app/privacy/page.tsx`, `app/terms/page.tsx`, `components/public-page.tsx`, `components/public-page.module.css`, `components/public-aware-providers.tsx`, `tests/public-oauth-pages.test.mjs`, 본 안내서
- 기존 파일에 최소 변경: `components/shell.tsx` (로그인/앱 정책 링크, 로그인 전 정책 동의), `app/layout.tsx` (공개 경로 provider 제외, 선택적 Google 인증 메타)
- API, OAuth, `.env.local`, 세션·댓글 데이터는 수정하지 않습니다.

## Google 정책 참고

- https://developers.google.com/identity/verification/authentication-verification
- https://developers.google.com/youtube/terms/developer-policies
- https://support.google.com/cloud/answer/13464321

서비스 운영 책임자 연락처, 실제 개인정보 처리 내용, 약관의 법적 유효성은 운영자가 최종 확인하세요.
