# PlayTheClipse 브라우저 가상 웹 파일시스템

## 어디에 파일이 있고 무엇이 읽는가

편집기 작업공간이 원본이다. 한 요청을 시작할 때 선택한 Dynamic Web Project의 `WebContent/` 또는 `src/main/webapp/`만 읽어 웹 루트 스냅샷을 만든다. 다른 프로젝트에 같은 이름의 파일이 있어도 보이지 않는다. 파일 탭에서 저장할 때도 프로젝트명을 포함한 경로를 쓴다. 서버 디스크에 복사하거나 외부 Tomcat을 켜지 않는다.

```mermaid
flowchart LR
  E["작업공간 · 편집기 / ZIP"] --> V["프로젝트별 가상 웹 루트"]
  V --> T["JSP 번역 / 정적 include"]
  V --> P["내부 브라우저 / HTML, CSS, JS, 이미지"]
  T --> C["ECJ · 서블릿 클래스"]
  C --> R["Wasm 호스트 · 요청 단위 가상 마운트"]
  V --> R
  R --> I["런타임 JSP include · 가상 자원 스트림"]
  R --> P
  P --> S["UTF-8 읽기 전용 스냅샷"]
```

| 의도 | 사용법 |
| --- | --- |
| 파일의 Java 선언·코드를 번역할 때 붙이기 | `<%@ include file="db.jsp" %>` |
| 같은 요청으로 별도 JSP를 실행하고 응답 본문에 이어 붙이기 | `<jsp:include page="parts/header.jsp" />`, 또는 `page="<%= expr %>"` |
| 같은 JSP 요청에서 텍스트/바이너리 파일 읽기 | `application.getResourceAsStream("/WEB-INF/options.txt")` |
| 서블릿에서 다른 JSP로 연결 | `request.getRequestDispatcher("header.jsp")` 또는 루트 기준 `ServletContext.getRequestDispatcher(...)` |
| 화면의 CSS·JS·이미지를 파일로 관리 | 예: `<link rel="stylesheet" href="theme/site.css">`, `<script src="scripts/site.js" defer></script>` |
| 정적 출력 따로 보기 | **Open snapshot**. UTF-8 HTML이며 새 탭에서 스크립트나 폼 제출은 실행하지 않는다. |

상대 경로와 루트 경로를 구별하되 상위 폴더 이동은 해당 프로젝트 웹 루트 안으로 제한한다. `WEB-INF`와 `META-INF`는 서버 코드에서 읽을 수 있으나 웹 주소로 직접 열 수 없다. 포함된 JSP는 부모와 같은 요청·세션을 쓰며 부모의 HTTP 상태·헤더를 바꾸지 않는다. 누락, 순환 및 깊이 24 이상은 명확히 실패한다.

ZIP은 UTF-8 텍스트를 디코딩하되 바이너리 파일은 원본 바이트 그대로 보존한다. 기본 이미지·글꼴의 MIME을 구별하며 압축 해제 크기와 CRC를 검증한다. 입력과 해제 총량의 한도는 각 8 MiB, 파일 항목은 최대 2,500개다. 실행 중 DB와 세션은 ZIP에 포함하지 않는다.

## 의도적으로 지원하지 않는 경계

이것은 교육용 브라우저 런타임이다. 실제 OS 경로나 Node 폴더는 마운트하지 않으며 `getRealPath`는 `null`이다. JSP include에서 자식 `jsp:param`·전체 JSP EL/TLD, CSS·JS의 일반 배치는 되지만 앱 내부의 임의 `fetch`나 로컬 ES 모듈의 상대 import처럼 별도 HTTP 서버를 기대하는 경우는 이 가상 자원 처리의 범위가 아니다. 외부 Oracle/Tomcat을 연결하지 않는다.

## 다시 만들고 검증하기

```sh
python3 tools/rebuild-vfs-host.py
npm test
npm run verify:vfs:jvm
npm run verify:examples:jvm
npm run build
npm start
# 설치해 둔 Playwright·Chromium에서:
npm run verify:examples:browser
npm run verify:mobile
```

CDN 테스트가 막혀 있을 때 로컬 빌드와 검토된 예제에 한해 `PTC_NATIVE_QA=1`로 동일 host JAR을 로컬 JVM에 연결할 수 있다. 이는 브라우저 화면, 사용 동작, ECJ/JDBC 결과를 함께 검증하지만 실제 Wasm 로더의 네트워크 경로까지 검증하지는 않는다.

화면별 조작과 휴대폰 확인 방법: [모바일 워크벤치](MOBILE-WORKBENCH.md).
