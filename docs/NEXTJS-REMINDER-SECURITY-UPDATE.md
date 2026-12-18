# Next.js 보안 업데이트 + CLI 업그레이드 선택창 제거 (2026-12-17)

## 원인
Next.js 16.4.4의 `experimental.agentUpgrade` 기본 정책인 `security`가 `next dev`와 `next build` 중 상호작용형 보안 업그레이드 안내를 표시합니다.

## 변경
- Next.js 16.4.4 → **16.5.2** (2026-12-15 보안 수정이 확인된 버전).
- `eslint-config-next`도 16.5.2로 일치시켜 버전을 고정합니다.
- `next.config.ts`에 `experimental:{agentUpgrade:false}` 추가. 업그레이드 대화상자는 더 이상 나타나지 않습니다.
- 버전 고정 테스트 수정 + 해당 설정 테스트 추가.
- `package-lock.json`은 설치하는 Mac에서 공식 npm 레지스트리로부터 **npm install을 실행해 재생성**합니다. 임의의 종속성 해시를 만들어 ZIP에 넣지 않습니다.

공식 문서: https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/agentUpgrade.mdx
보안 공지: https://www.netlify.com/changelog/2026-12-15-nextjs-security-vulnerabilities/

## 주의
- 위 기능을 끄면 미래의 Next.js 보안 권고 안내도 표시되지 않으므로 주기적으로 직접 보안 업데이트를 확인하십시오.
- 프로젝트 전체 테스트/타입 검사/ESLint/프로덕션 빌드가 성공해야 커밋·푸시합니다.
- `.env.local` 및 비밀번호/토큰은 변경하지 않습니다.
- 패키지 설치에는 인터넷 연결이 필요합니다.
