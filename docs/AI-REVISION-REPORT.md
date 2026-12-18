# 관리자 수정 요청 적용 결과 안내 기능

## 구성
- 신규 `lib/revision-feedback.mjs`: 코드 확인 결과 / AI 비교 평가 / 확인 불가 보고서 모델
- 신규 `tests/revision-feedback-report.test.mjs`: 상태 판정, 가짜 성공 방지, 서버 및 UI 연결 검증
- `app/api/ai/route.ts`: 명시적 피드백과 기존 초안이 있으면 AI가 수정 전후를 비교 검토합니다. 일부/미적용으로 판정되면 최대 한 번 추가 수정을 시도하고 필요 시 다시 비교합니다. 단순한 `ㅋㅋ` 끝말 추가 또는 `ㅋㅋㅋㅋ를 넣어봐`는 별도 API 호출 없이 직접 반영합니다.
- `components/thread-card.tsx`: AI 추천 카드에서 요청 내용, 반영 상태, 구체적 사유를 표시.
- `lib/types.ts`: 선택적인 `revisionReport` 응답 및 IndexedDB 이력 타입.
- `app/globals.css`: 결과 안내 가독성 스타일.

## 결과 상태
- `applied`: 단순 문구는 코드로 검증, 복합 요청은 별도 AI 검토 결과.
- `partial`: 일부만 반영, 미적용 내용과 사유 표시.
- `not_applied`: 반영하지 못한 내용과 사유 표시.
- `unverified`: AI 검토 실패/불명확하여 성공으로 단정할 수 없는 상태.

일반 AI 추천(피드백 미입력)은 결과 안내를 표시하지 않습니다.
AI의 비교 판정은 임상적 정확성 보증이 아니며, 사용자에게 명시합니다.
추가 모델 비교 요청은 OpenAI 사용량이 발생할 수 있으나, 단순 끝말 추가는 API 호출을 피합니다.
과거에 저장된 AI 추천 결과에는 `revisionReport`가 없을 수 있으며 재생성 후 표시합니다.

## macOS 적용
ZIP과 `.command` 두 파일을 `~/Downloads`에 저장하고 실행합니다.
스크립트는 지정 프로젝트의 원본 해시와 Git 상태를 확인하고, 임시 사본으로만 장애 복원합니다.
성공 시 `npm run test`, `npm run typecheck`, `npm run lint -- --max-warnings=0`, `npm run build`,
`git commit`, `git push -u origin main`를 실행합니다. 환경변수나 인증키는 변경하지 않습니다.
