# PlayTheClipse

브라우저에서 그대로 동작하는 Eclipse IDE 워크벤치입니다. JDK 설치 없이 Wasm JVM이 Java를 컴파일하고 실행하며, Oracle 문법 호환 교육용 데이터베이스와 Tomcat 8.5 서블릿, JSP까지 이 페이지 안에서 실제로 실행됩니다. 서버는 존재하지 않습니다. 모든 것은 정적 파일과 사용자의 브라우저에서 일어납니다.

The Eclipse IDE experience, 100% in the browser: a Wasm Java compiler and runtime, an Oracle compatible student database with a real JDBC driver, and a Tomcat 8.5 style container that serves servlets and JSP pages. No server, no local JDK, no mocks.

- 실행 사이트: https://hslcrb.github.io/playtheclipse/
- 저장소: https://github.com/hslcrb/playtheclipse

## 무엇이 실제로 동작하나

| 영역 | 구현 | 검증 |
| --- | --- | --- |
| Java 컴파일 | Eclipse Compiler for Java (ECJ) 3.26.0 이 브라우저 JVM 안에서 `.java`를 컴파일 | 컴파일 오류가 Problems 뷰와 편집기 마커로 표시됨 |
| Java 실행 | CheerpJ 4.3 Wasm JVM (Java 8 class library), `main` 실행, 표준 출력/입력, 예외 스택트레이스 | Console 뷰에 실제 실행 결과가 출력됨 |
| Oracle 호환 DB | 클라이언트단 SQL 엔진 (SELECT/JOIN/GROUP BY, NVL, DECODE, TO_CHAR, TO_DATE, ROWNUM, SEQUENCE, DUAL 등) | SQL Scrapbook, Data Source Explorer, JDBC 모두 같은 엔진 사용 |
| JDBC | `oracle.jdbc.OracleDriver`, `jdbc:oracle:thin:@localhost:1521:xe`, Connection/PreparedStatement/ResultSet | Java 코드에서 실제 조회/수정 |
| 웹 컨테이너 | Tomcat 8.5 뷰, `Catalina` 시작/중지 로그, 가상 HTTP 8080 | Servers 뷰 Start/Stop/Publish/Restart |
| JSP | Jasper 방식 변환: 지시자, 스크립틀릿, 표현식, 선언, 내장 객체(out, request, response, session, application) | `.jsp`가 서블릿으로 컴파일되어 HTML 렌더링 |
| 서블릿 | `@WebServlet`, `HttpServlet` doGet/doPost, 폼 GET/POST, 세션(JSESSIONID), 쿠키 | 폼 전송과 방문 카운터 동작 |
| 편집기 | 구문 강조, 라인 번호, 현재 줄, 오류 마커, 자동완성(Ctrl+Space), 찾기(Ctrl+F) |  |

## 화면

![Java 실행](screenshots/01-java-run.png)
![SQL Scrapbook](screenshots/02-sql-scrapbook.png)
![JSP와 Tomcat](screenshots/03-jsp-tomcat.png)
![Eclipse Dark](screenshots/04-dark-theme.png)

- 메뉴바, 툴바, 퍼스펙티브 바(Java / Java EE / Database Development), 상태 표시줄
- Package Explorer, Outline, Problems, Console, Servers, Data Source Explorer, SQL Results, Web Browser
- Eclipse Classic Light 테마와 Eclipse Dark 테마
- Eclipse 공식 아이콘(eclipse.platform.images, EPL-2.0) 사용

## 빠른 시작

```bash
npm run build      # dist/ 정적 사이트 생성
npm start          # http://127.0.0.1:8123 로 로컬 확인
```

`dist/`는 그대로 어떤 정적 호스팅에도 올릴 수 있습니다. 저장소에는 같은 결과물이 `docs/`에 들어 있어 GitHub Pages가 `main` 브랜치의 `/docs` 폴더를 그대로 서비스합니다.

### 사용 흐름

1. `HelloJava/src/HelloWasm.java`를 열고 `Ctrl+F11`. Console에 실제 실행 결과가 나옵니다.
2. `HelloJava/src/StudentReport.java`를 실행하면 JDBC로 Student DB를 조회합니다.
3. Database Development 퍼스펙티브에서 Data Source Explorer를 열고 SQL Scrapbook에 SQL을 실행합니다.
4. Java EE 퍼스펙티브에서 Tomcat 서버를 시작하고 `students.jsp` 또는 `/app/student` 서블릿을 실행합니다.

## 구조

```
src/web/            워크벤치 UI (HTML, CSS, ES 모듈)
  js/host.js        CheerpJ 브리지: 요청 파일 -> Java 실행 -> JSON 응답
  js/editor.js      편집기 (강조, 거터, 마커, 자동완성, 찾기)
  js/jsp.js         JSP -> Java 서블릿 변환기
  js/project.js     워크스페이스 모델, 샘플 프로젝트, ZIP 가져오기/내보내기
src/java/           브라우저 JVM 안에서 도는 Java 코드
  ptc/db/           Oracle 문법 호환 SQL 엔진과 교육용 스키마
  ptc/jdbc/         java.sql.Driver 구현 (oracle.jdbc.OracleDriver)
  ptc/web/          서블릿 런타임 (WebRequest, WebResponse, 세션)
  javax/servlet/    컴파일용 Servlet API
  ptc/host/         Runner: compile / run / sql / web / dbinfo
vendor/             CheerpJ 로더, ECJ 가 포함된 ptc-host.jar
tools/              빌드, 로컬 서버, 헤드리스 검증 스크립트
docs/               빌드된 정적 사이트 (GitHub Pages)
```

## 검증 방법

```bash
node tools/verify-app.mjs dist shots ui     # Java 컴파일/실행, JDBC
node tools/verify-app.mjs dist shots sql    # Data Source Explorer, SQL Scrapbook
node tools/verify-app.mjs dist shots web    # JSP, 서블릿, 세션
node tools/verify-app.mjs dist shots misc   # Problems, 자동완성, 다크 테마
```

각 단계는 헤드리스 Chromium으로 실제 UI를 조작하고, 화면 캡처와 콘솔 오류 0건을 확인합니다.

## 라이선스와 출처

- PlayTheClipse 자체 코드: EPL-2.0
- Eclipse Platform 아이콘: eclipse.platform.images, EPL-2.0
- Eclipse Compiler for Java 3.26.0: EPL-2.0
- CheerpJ 4.3: Leaning Technologies, 개인 및 평가용 무료 라이선스

자세한 내용은 `NOTICE.md`, `THIRD-PARTY.md`를 참고하세요.
