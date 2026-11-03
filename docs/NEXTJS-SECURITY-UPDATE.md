# Next.js 보안 업데이트 (2026-11-03)

이 프로젝트는 보안 권고가 있는 `next@16.4.0`에서 `next@16.4.4`로 업그레이드합니다.
`eslint-config-next`도 `16.4.4`로 고정합니다. React 19.3.0 및 서비스 기능은 유지합니다.

참고:
- https://nextjs.org/blog/nextjs-security-update-october-14-2026
- https://github.com/vercel/next.js/releases/tag/v16.4.4

## 파일 및 적용 방식
- ZIP은 수정된 `package.json`, 업데이트 검증 테스트, 안내 문서를 제공합니다.
- 적용 스크립트가 로컬 npm 레지스트리로 접속하여 `package-lock.json`을 정확하게 재생성합니다. npm 잠금 파일을 임의의 해시나 버전으로 덮어쓰지 않습니다.
- 이후 `npm ci`로 실제 설치 버전을 맞춘 후 테스트, 타입 검사, lint, 프로덕션 빌드를 확인합니다.
- `package.json`과 Mac에서 생성한 `package-lock.json` 모두 Git에 커밋·푸시합니다.
- 영구 백업 폴더는 만들지 않고 적용 실패 시 임시 파일로 소스 파일을 복원합니다.

## 배포 후 확인
Vercel이 GitHub `main`의 최신 커밋으로 새 배포를 완료했는지 확인합니다. 배포는 업데이트된 잠금 파일의 Next.js 16.4.4를 설치해야 합니다.
브라우저가 이전 개발 서버를 가리키고 있다면 종료 후 `npm run dev`로 다시 실행합니다.
새 취약점이 나중에 공개되면 별도의 보안 업데이트 경고가 다시 나타날 수 있습니다.

## 문제 발생 시
- npm 설치 오류: Mac의 npm 네트워크 연결/레지스트리 설정 확인
- 빌드 실패: 스크립트가 원본 파일을 복원. 기존 `node_modules`는 복원되지 않을 수 있으므로 `npm ci` 실행
- GitHub 푸시 실패: 로컬 커밋은 유지하며 `git push -u origin main`을 재실행
