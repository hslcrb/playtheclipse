# P03 — 통합 개발기 구축·검증 기록

2026-12-04 KST / 고정 원본: [ebfd57e](https://github.com/hslcrb/playtheclipse/commit/ebfd57e4b6096450ead4bfb200655e35e2ff507d)

## 조사 및 결정

2026-11-22~25 원본 커밋 25개, main 및 원본 측면 브랜치 4개의 끝점, 28개 부모 간 compare 통계와 최초 tree를 확인했다. PR #1~#4가 병합됐으며 변경 경로 수는 각각 37/53/34/17, 리뷰 조회 결과 각각 0건이다. 전체 부모별 의미 검토는 아직 부분적이다. 원본 main tree 279 entries, PNG/JAR 99경로와 고유 hash 40개를 식별했다. 스크린샷 6장 및 겨울 예제 이미지 1장을 실제 열어 확인했다. 이는 과거 화면이며 이번 제품 런타임 검증이 아니다.

- PR #1의 예제 생성 패치는 프로젝트별 테이블 이름과 예제 데이터 초기화를 연결한다.
- PR #2의 VFS 패치는 파일 인코딩 보존과 가상 경로 처리, JSP include 변경, 모바일 UI를 연결한다.
- PR #3의 데스크톱 패치는 별도 실행 origin 및 입력 검사 경계를 도입한다.
- PR #4의 Java 예제는 Swing 그림과 고정 시드 기반 장식을 구성한다.
- 2026-11-25 배지 되돌림은 공개 범위 보존이 장식보다 중요하다는 사례다. 비공개 내용은 재현하지 않는다.

기존 ES 모듈/정적 복사 아키텍처를 유지했다. React 설치 대신 단일 Markdown의 제한 문법을 파싱하여 HTML과 타입이 지정된 TSX 데이터 모듈을 만든다. TSX는 React 컴포넌트나 런타임 의존성이 아니다. 기존 정적 빌드에서 MD 유효성 검사를 출력 삭제 전 수행하고 dist/history 및 docs/history로 문서를 생성한다. 기존 workbench 파일과 vendor 바이너리는 이번 작업에서 수정하지 않았다.

## 실행 기록 (격리 환경)

Node 22.16.0, TypeScript 5.8.3, Chromium 144.0.7559.96. 원본 Git checkout 시도:
```
git clone --no-checkout https://github.com/hslcrb/playtheclipse.git /tmp/p03-source-verify
fatal: unable to access 'https://github.com/hslcrb/playtheclipse.git/': Could not resolve host: github.com
exit 128
```

/tmp/p03-followup에 GitHub에서 읽은 원본 텍스트와 변경 파일을 복제했다. 실제 전체 checkout은 아니며 src/web/index.html, vendor/cj4loader.js, vendor/ptc-host.jar 및 기존 DEVLOG는 통합 복사 시험용 fixture이다. JAR fixture는 실행하지 않았다.

| 명령 | 실측 |
| --- | --- |
| node --test tools/test-integrated-history.mjs | 4/4, exit 0 |
| node tools/build-integrated-history.mjs | HTML 3개 + TSX 데이터 생성, exit 0 |
| tsc --strict --noEmit --jsx preserve history-build/history.tsx | exit 0 |
| npm run build | fixture copy build exit 0; MD 및 기존 문서, 앱 파일 복제 일치 |
| npm run build (잘못된 MD) | exit 1: Error: unsupported markup; 기존 KO HTML SHA256 a99724317fc1c06c634d76e23ee9d1032a2a0009e8581474ac120d767e25d74b 유지, 정상 복원 후 build exit 0 |
| npm run test:history | 4/4, exit 0 |
| node --test tools/test-virtual-desktop.mjs | 원본 3/3, exit 0; 원본 모듈·시험 blob SHA 일치 |
| npm test | fixture에서 exit 0, 단 4개 문서 시험만 발견. 기존 전체 suite 실행 성공이 아님 |
| npm run verify | exit 1: Error: Cannot find module '/tmp/p03-followup/tools/verify-app.mjs' (MODULE_NOT_FOUND) |
| Chromium page.goto(file URL) | net::ERR_BLOCKED_BY_ADMINISTRATOR |
| Chromium page.set_content(생성 HTML) | 메모리 렌더 18/18 (360/768/1280px × light/dark × KO/EN/JA); 언어·heading·단락·overflow·키보드 focus·theme·링크 속성 검사. 실제 URL 이동과 지원기술 시험 아님 |

테스트 파일은 tools/test-integrated-history.mjs이며 기존 npm test에도 추가했다. 독립 생성 명령은 npm run build:history, 독립 시험은 npm run test:history. 기존 빌드의 정상 동작은 전체 checkout 확보 후 재검증해야 한다.

## Git과 한계

MD blob 37029de06097106bc04eac871b6ad0aeafff17e3, 생성기 794e2f91828b006e7acfd1688b4354f1bb5dbf6e, 시험 58eebeaede12dace992a4a82febde273515f28e9, build.mjs 62f76e3292d2bbdf7665fa1b9b05cc484bedc52a 및 package.json a96f882b9a1ad6ab93996fbb11bbd5c63b670148은 로컬 시험 파일과 GitHub blob이 일치한다. 생성 파일 4개의 blob도 대조하여 dist/docs 양쪽에 반영했다.

원본 전체 빌드, 실제 JVM·SQL·JSP·저장·모바일과 가상 데스크톱 통합 시험, 역사적 전체 diff와 바이너리 내용 검토, 운영 URL 및 접근성 전체 감사는 미완료다. 태그 목록 API는 400, git/refs/tags는 404였으며 완전한 태그 집합은 확정하지 않았다. 원본 PR 리뷰 외 세부 대화 감사도 별도 확인이 필요하다.

전체 품질: PARTIAL. 제품 PR #5는 Draft/Open으로 유지하며 병합·배포는 하지 않는다.
