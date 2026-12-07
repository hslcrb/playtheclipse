# PlayTheClipse

브라우저에서 그대로 동작하는 Eclipse IDE 워크벤치입니다. JDK 설치 없이 Wasm JVM이 Java를 컴파일하고 실행하며, Oracle 문법 호환 교육용 데이터베이스와 Tomcat 8.5 서블릿, JSP까지 이 페이지 안에서 실제로 실행됩니다. 서버는 존재하지 않습니다. 모든 것은 정적 파일과 사용자의 브라우저에서 일어납니다.

The Eclipse IDE experience, 100% in the browser: a Wasm Java compiler and runtime, an Oracle compatible student database with a real JDBC driver, and a Tomcat 8.5 style container that serves servlets and JSP pages. No server, no local JDK, no mocks.

- 실행 사이트: https://hslcrb.github.io/playtheclipse/
- 저장소: https://github.com/hslcrb/playtheclipse
- 개발기: [docs/DEVLOG.md](https://github.com/hslcrb/playtheclipse/blob/main/docs/DEVLOG.md)
- 구조 문서: [docs/ARCHITECTURE.md](https://github.com/hslcrb/playtheclipse/blob/main/docs/ARCHITECTURE.md)

## 내장 웹 실습 예제

`Practice0609`, `sched_20260715`, `shop_30213`을 편집 가능한 Dynamic Web Project로 기본 제공한다. Package Explorer에서 `WebContent/index.jsp`를 열고 **Ctrl+F11**을 누르거나 **File → Load Example Project…**에서 새 복사본을 불러올 수 있다. [사용법과 출처](docs/EXAMPLE-PROJECTS.md)

## 왜 만들었나

학교에서 Java와 Oracle SQL, JSP를 배우려면 보통 세 가지를 먼저 설치해야 합니다. JDK, Eclipse, Oracle Database(또는 XE), 그리고 Tomcat. 실습실 PC마다 버전이 다르고, 집에서는 다시 설치해야 하고, Oracle은 설치 자체가 수업 시간을 잡아먹습니다.

PlayTheClipse는 그 준비 과정을 전부 지웁니다. 링크를 열면 Eclipse와 같은 배치의 워크벤치가 뜨고, `Ctrl+F11`로 `main`이 실행되며, `jdbc:oracle:thin:@localhost:1521:xe`가 실제로 연결되고, `.jsp`가 서블릿으로 변환되어 HTML을 돌려줍니다. 교육 과정에서 쓰는 문법과 흐름을 그대로 재현하는 것이 목표이고, 화면만 흉내 내는 목업은 아닙니다.

## 무엇이 실제로 동작하나

| 영역 | 구현 | 검증된 동작 |
| --- | --- | --- |
| Java 컴파일 | Eclipse Compiler for Java (ECJ) 3.26.0이 브라우저 JVM 안에서 `.java`를 컴파일 | 컴파일 오류가 Problems 뷰와 편집기 거터 마커로 표시됨 |
| Java 실행 | CheerpJ 4.3 Wasm JVM (Java 8 클래스 라이브러리), `main` 실행, 표준 출력/입력, 예외 스택트레이스 | Console에 `1부터 10까지의 합: 55`, 스레드명, `java.version=1.8.0_492-internal` 출력 |
| Oracle 호환 DB | 클라이언트단 SQL 엔진 (SELECT/JOIN/GROUP BY, NVL, DECODE, TO_CHAR, TO_DATE, ROWNUM, SEQUENCE, DUAL 등) | SQL Scrapbook, Data Source Explorer, JDBC가 모두 같은 엔진과 같은 데이터를 사용 |
| JDBC | `oracle.jdbc.OracleDriver`, `jdbc:oracle:thin:@localhost:1521:xe`, Connection/PreparedStatement/ResultSet | Java 코드에서 조회와 수정이 실제로 반영됨 |
| 웹 컨테이너 | Tomcat 8.5 뷰, `Catalina` 시작/중지 로그, 가상 HTTP 8080 | Servers 뷰의 Start/Stop/Publish/Restart 동작 |
| JSP | Jasper 방식 변환: 지시자, 스크립틀릿, 표현식, 선언, 내장 객체(out, request, response, session, application) | `.jsp`가 서블릿으로 컴파일되어 DB 조회 결과를 HTML로 렌더링 |
| 서블릿 | `@WebServlet`, `HttpServlet` doGet/doPost, 폼 GET/POST, 세션(JSESSIONID), 쿠키 | 학과 필터 GET, POST 폼, 방문 카운터(1회에서 2회로 증가) |
| 편집기 | 구문 강조, 라인 번호, 현재 줄, 오류 마커, 자동완성(Ctrl+Space), 찾기(Ctrl+F) | 오류 문장 재현과 자동완성 팝업 캡처 |
| 워크스페이스 | 프로젝트/폴더/파일, localStorage 저장, ZIP 내보내기와 가져오기 | ZIP 왕복 후 파일 개수와 본문 일치 확인 |

## 아키텍처

```text
┌────────────────────────────── 브라우저 탭 ──────────────────────────────┐
│  Workbench UI  (src/web, ES modules, 번들러 없음)                        │
│  메뉴 · 툴바 · 퍼스펙티브 · Package Explorer · 편집기 · Outline           │
│  Problems · Console · Servers · Data Source Explorer · SQL · Browser    │
│                                │                                        │
│                                │ Host.call(req)                         │
│                                ▼                                        │
│  js/host.js  ── /str/ptc-req.json ──▶ cheerpjRunMain(ptc.host.Runner)   │
│                                │                    │                   │
│                                │                    ▼                   │
│                                │      ptc-host.jar (CheerpJ Wasm JVM)   │
│                                │      ├ ECJ 3.26.0          compile     │
│                                │      ├ SqlEngine + Seed    sql         │
│                                │      ├ Jdbc + Db           run         │
│                                │      ├ Servlet runtime     web         │
│                                │      ├ JSP 번역 결과 실행   web         │
│                                │      └ Runner              mode 분기    │
│                                ◀── /files/ptc/resp.json ── cjFileBlob() │
└──────────────────────────────────────────────────────────────────────────┘
```

호출은 하나의 약속으로 정리됩니다. UI는 요청 JSON을 CheerpJ의 `/str` 파일 시스템에 쓰고, `ptc.host.Runner`를 `mode` 인자와 함께 실행한 뒤, JVM이 `/files/ptc/resp.json`에 남긴 JSON을 읽습니다. JVM은 하나의 `main`만 동시에 돌릴 수 있으므로 `host.js`가 호출을 큐로 직렬화합니다. 데이터베이스는 `/files/ptc/db.json`에 저장되어 새로고침해도 유지되고, `resetdb` 모드로 초기 스키마를 다시 심을 수 있습니다.

## 1. Java 컴파일과 실행

### ECJ를 브라우저 JVM 안에서 돌리기

`ptc-host.jar`에는 ECJ 3.26.0의 클래스가 통째로 들어 있습니다. `Runner.runEcj`는 `org.eclipse.jdt.internal.compiler.batch.Main`을 리플렉션으로 찾아 `compile(String[])`을 호출합니다. 생성자는 ECJ 버전에 따라 시그니처가 달라서 3인자와 5인자를 차례로 시도합니다.

컴파일 인자는 교육 환경에 맞춰 고정했습니다.

```text
-source 1.8 -target 1.8 -encoding UTF-8 -nowarn -proc:none
-d /files/ptc/bin -classpath /str/ptc-host.jar -log /files/ptc/ecj.xml <sources...>
```

`-proc:none`은 애노테이션 프로세서를 끄고, `-nowarn`은 경고를 Problems 뷰에서 숨깁니다. 결과 클래스는 `/files/ptc/bin`에 떨어지고, `Runner.jarOf`가 이를 `classes.jar`로 묶습니다. 실행은 `URLClassLoader`가 이 jar를 읽는 방식입니다.

### 오류를 Eclipse처럼 보여 주기

ECJ는 `-log` 옵션으로 XML 진단 로그를 남깁니다. `Runner.parseLog`는 `<problem>` 요소에서 `severity`, `line`, `charStart`, `charEnd`, `message`와 가장 가까운 `<source path>`를 읽어 JSON 진단으로 바꿉니다. 경로는 `/files/ptc/src/...`에서 `src/...`로 정규화해 워크스페이스 경로와 맞춥니다. 이 배열이 Problems 뷰의 행이 되고, 편집기에서는 `charStart`와 `charEnd`로 붉은 물결 마커가 됩니다. 즉 컴파일 오류는 꾸며 낸 문장이 아니라 ECJ가 실제로 낸 진단입니다.

### 실행과 출력 캡처

`run` 모드는 먼저 소스가 있으면 컴파일하고, 실패하면 `phase: compile`로 돌아갑니다. 성공하면 `System.out`, `System.err`, `System.in`을 바이트 스트림으로 갈아 끼우고 `main`을 호출합니다. 사용자 코드가 `System.exit()`를 불러도 JVM이 죽지 않도록 SecurityManager의 `checkExit`를 잡아 `ExitTrapped` 예외로 바꿉니다. 예외 스택은 `java.*`, `jdk.*`, `sun.*`, `ptc.host` 프레임을 잘라 사용자 코드 부분만 보여 줍니다. 실행이 끝나면 DB를 다시 저장하고 각 테이블의 행 수를 응답에 담습니다.

## 2. Oracle 문법 호환 데이터베이스와 JDBC

### 스키마

교육 과정에서 쓰는 두 세트를 함께 심었습니다.

- SCOTT 세트: `DEPT`(4행), `EMP`(14행), `SALGRADE`(5행)
- 학생 세트: `STUDENT`, `COURSE`, `ENROLL`

컬럼 타입은 Oracle 표기를 따릅니다. `NUMBER(p,s)`, `VARCHAR2(n)`, `DATE`를 쓰고 `NULL` 허용 여부와 기본키를 모델에 담습니다. Data Source Explorer는 이 메타데이터를 읽어 트리와 컬럼 목록을 그립니다.

### SQL 엔진

`ptc/db/SqlEngine.java`는 약 2,400줄의 단일 파일 파서이자 실행기입니다. 토크나이저, 표현식 파서, SELECT 실행기, DML, DDL이 한 파일 안에 있고, 외부 라이브러리는 쓰지 않습니다.

지원 범위:

- SELECT: `DISTINCT`, 별칭, `*` 확장, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `ROWNUM`, `DUAL`, 스칼라 서브쿼리와 `IN (서브쿼리)`
- JOIN: `INNER`, `LEFT [OUTER]`, `RIGHT [OUTER]`, `CROSS`, 콤마 조인
- 함수: `NVL`, `NVL2`, `COALESCE`, `NULLIF`, `DECODE`, `UPPER`, `LOWER`, `INITCAP`, `LENGTH`, `LENGTHB`, `SUBSTR`, `INSTR`, `TRIM`, `LTRIM`, `RTRIM`, `LPAD`, `RPAD`, `REPLACE`, `CONCAT`, `ABS`, `CEIL`, `FLOOR`, `ROUND`, `TRUNC`, `MOD`, `POWER`, `SQRT`, `SIGN`, `LEAST`, `TO_CHAR`, `TO_DATE`, `TO_NUMBER`, `CURRENT_DATE`, `USER`
- 집계: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `STDDEV`, `VARIANCE`
- DML: `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`
- DDL: `CREATE TABLE`, `CREATE SEQUENCE`, `CREATE VIEW`, `CREATE INDEX`, `DROP`
- 시퀀스: `NEXTVAL`, `CURRVAL`
- 날짜 산술: `DATE` 컬럼의 덧셈과 뺄셈, `TO_DATE` 변환

문자열 안의 세미콜론과 주석을 구분해 여러 문장을 순서대로 실행하고, 문장마다 컬럼, 타입, 행, 갱신 건수, 실행 시간을 돌려줍니다. 오류는 `ORA-` 코드를 붙여 Oracle 메시지와 비슷한 형태로 냅니다. PL/SQL 블록과 분석 함수, `MERGE`는 지원하지 않습니다.

### java.sql 구현

JDBC는 `java.sql.Driver`를 구현한 `ptc.jdbc.Jdbc`와 `oracle.jdbc.OracleDriver`, `oracle.jdbc.driver.OracleDriver` 두 진입점으로 구성됩니다. `DriverManager`에 등록되면 `jdbc:oracle:thin:@host:port:sid` 형식의 URL을 받아들이고, `Connection`, `Statement`, `PreparedStatement`, `ResultSet`, `DatabaseMetaData`를 동적 프록시로 구현합니다. `Class.forName("oracle.jdbc.OracleDriver")`도, `DriverManager.getConnection(...)`도 실제 호출입니다.

`PreparedStatement`의 `?` 바인딩, `setInt`, `setString`, `setDate`, `executeQuery`, `executeUpdate`, `next`, `getString`, `getInt`, `getDouble`, `getDate`, `wasNull`, `close`가 동작하고, `ResultSetMetaData`는 컬럼명과 타입을 알려 줍니다. SQL Scrapbook과 Data Source Explorer, Java 코드가 모두 같은 `Db` 객체를 보므로 한쪽에서 `INSERT`한 행이 다른 쪽 `SELECT`에 즉시 보입니다.

## 3. Tomcat 8.5과 JSP, 서블릿

### 가상 컨테이너

Servers 뷰의 서버는 실제 프로세스가 아니라 컨테이너 상태 기계입니다. Start를 누르면 `Catalina` 로그가 흐르고 상태 표시줄이 `Tomcat: 실행 중`으로 바뀌며, 가상 포트 8080이 열립니다. Publish는 웹 프로젝트의 `WebContent`를 배포 단위로 삼고, Restart는 세션을 유지한 채 컨텍스트를 다시 엽니다. Stop은 세션과 쿠키를 정리합니다. 로그 문구는 Tomcat 8.5의 실제 기동 로그 순서를 따릅니다.

### 컴파일 가능한 Servlet API

`src/java/javax/servlet` 아래에 `Servlet`, `GenericServlet`, `HttpServlet`, `ServletRequest`, `ServletResponse`, `ServletContext`, `ServletConfig`, `HttpServletRequest`, `HttpServletResponse`, `HttpSession`, `Cookie`, `ServletException`, `@WebServlet`, `JspWriter`를 두었습니다. 이것들은 사용자 코드를 ECJ로 컴파일할 때 필요한 API이며, 실행 시에는 `ptc.web` 런타임이 같은 시그니처로 동작합니다.

### 서블릿 실행

`web` 모드는 소스를 컴파일하고, 요청한 클래스의 `service` 또는 `doGet`/`doPost`를 호출합니다. `@WebServlet("/student")`의 경로를 읽어 URL과 매칭하고, `getParameter`, `getHeader`, `getMethod`, `getRequestURI`, `getSession`, `setAttribute`, `getWriter`, `setContentType`, `addCookie`가 동작합니다. 세션은 `JSESSIONID` 쿠키로 이어지고, 응답 헤더와 본문, Set-Cookie가 JSON으로 돌아옵니다. 한글 파라미터는 UTF-8로 디코딩합니다. 폼 전송은 웹 브라우저 뷰의 iframe에서 `postMessage`로 넘어와 같은 `web` 모드를 다시 호출합니다.

### JSP 변환

`src/web/js/jsp.js`는 Jasper의 축소판입니다. JSP를 앞에서부터 훑으면서 다음을 구분합니다.

- 템플릿 텍스트: `out.write("...")`
- 스크립틀릿 `<% ... %>`: 그대로 Java 문장
- 표현식 `<%= ... %>`: `out.print(...)`
- 선언 `<%! ... %>`: 클래스 필드와 메서드
- 지시자 `<%@ page import="..." contentType="..." %>`: import와 content type
- 주석 `<%-- ... --%>`: 제거

변환 결과는 `_jsp_<이름>` 클래스의 `_jspService`이고, `out`, `request`, `response`, `session`, `application`, `pageContext`가 내장 객체로 들어갑니다. 본문 전체가 try/catch로 감싸져 JSP 예외가 `ServletException`으로 바뀌고, 컴파일과 실행은 서블릿과 같은 경로를 탑니다. 그래서 `students.jsp`는 JDBC로 학생 목록을 조회해 HTML로 내보내고, `index.jsp`는 Tomcat 8.5 환영 페이지 역할을 합니다.

JSTL과 커스텀 태그, EL은 지원하지 않습니다. 스크립틀릿 방식만 지원한다는 뜻이고, 교육 과정의 예제는 모두 이 범위 안에 있습니다.

## 워크벤치 UI

- 메뉴바 9개(File, Edit, Source, Navigate, Search, Project, Run, Window, Help), 툴바, 퍼스펙티브 바, 상태 표시줄
- 퍼스펙티브 3종: Java, Java EE, Database Development
- 뷰: Package Explorer(생성, 삭제, 이름 변경, ZIP 반출/반입), Outline, Problems, Console, Servers, Data Source Explorer, SQL Results, 내장 Web Browser
- 편집기: 다중 탭, 구문 강조, 라인 번호, 현재 줄, 오류 물결, 자동완성(Ctrl+Space), 찾기(Ctrl+F), 저장(Ctrl+S), 실행(Ctrl+F11), 빠른 검색(Ctrl+3)
- 테마: Eclipse Classic Light와 Eclipse Dark, 선택은 localStorage에 기억
- 워크스페이스: `HelloJava`, `StudentDB`, `StudentWeb` 샘플 프로젝트가 처음부터 들어 있고, 모든 파일은 localStorage(`playtheclipse.workspace.v2`)에 저장

## 포크 네트워크와 출처

아이콘과 플랫폼 구조를 참고하려고 Eclipse 공식 저장소를 포크해 두었습니다. 포크는 원본과의 부모 관계가 유지되어 있습니다.

| 포크 | 원본 | 라이선스 | 쓰임 |
| --- | --- | --- | --- |
| [hslcrb/eclipse.platform](https://github.com/hslcrb/eclipse.platform) | eclipse-platform/eclipse.platform | EPL-2.0 | 워크벤치 구조와 UI 관례 참고 |
| [hslcrb/eclipse.platform.ui](https://github.com/hslcrb/eclipse.platform.ui) | eclipse-platform/eclipse.platform.ui | EPL-2.0 | 뷰와 퍼스펙티브 배치 참고 |
| [hslcrb/eclipse.platform.images](https://github.com/hslcrb/eclipse.platform.images) | eclipse-platform/eclipse.platform.images | EPL-2.0 | 공식 PNG 아이콘 27종 |

아이콘은 `src/web/icons/`에 있으며 `THIRD-PARTY.md`에 출처와 라이선스를 적었습니다. PlayTheClipse의 코드는 아이콘을 제외하면 모두 이 저장소에서 새로 작성했습니다.

## 화면

![Java 실행](screenshots/01-java-run.png)
![SQL Scrapbook](screenshots/02-sql-scrapbook.png)
![JSP와 Tomcat](screenshots/03-jsp-tomcat.png)
![Eclipse Dark](screenshots/04-dark-theme.png)
![Problems](screenshots/05-problems.png)
![Data Source Explorer](screenshots/06-data-source-explorer.png)

## 빠른 시작

```bash
npm run build      # dist/ 정적 사이트 생성, docs/도 함께 갱신
npm start          # http://127.0.0.1:8123 로 로컬 확인
```

`npm start`는 `dist/`를 정적으로 서비스하는 39줄짜리 서버입니다. `dist/`는 그대로 어떤 정적 호스팅에도 올릴 수 있습니다. 저장소에는 같은 결과물이 `docs/`에 들어 있어 GitHub Pages가 `main` 브랜치의 `/docs` 폴더를 그대로 서비스합니다. Pages 설정은 Branch `main`, Folder `/docs`이고 빌드 결과는 `dist/`와 바이트 단위로 같습니다.

### 사용 흐름

1. `HelloJava/src/HelloWasm.java`를 열고 `Ctrl+F11`. Console에 실제 실행 결과가 나옵니다.
2. `HelloJava/src/StudentReport.java`를 실행하면 JDBC로 Student DB를 조회합니다.
3. Database Development 퍼스펙티브에서 Data Source Explorer를 열고 SQL Scrapbook에 SQL을 실행합니다.
4. Java EE 퍼스펙티브에서 Tomcat 서버를 시작하고 `students.jsp` 또는 `/app/student` 서블릿을 실행합니다.

## 검증 방법

브라우저 검증 스크립트는 Playwright의 Chromium을 사용합니다. 현재 `package.json`에는 Playwright가 포함되어 있지 않으므로 검증용 환경에서 먼저 준비합니다. 아래 설치는 의존성 선언과 잠금 파일을 변경하지 않습니다. 검증 결과를 공유할 때는 설치한 Playwright 버전도 함께 남겨 주세요.

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm ls playwright --depth=0
```

```bash
node tools/verify-app.mjs dist shots ui     # Java 컴파일/실행, JDBC
node tools/verify-app.mjs dist shots sql    # Data Source Explorer, SQL Scrapbook
node tools/verify-app.mjs dist shots web    # JSP, 서블릿, 세션
node tools/verify-app.mjs dist shots misc   # Problems, 자동완성, ZIP, 테마
node tools/verify-live.mjs https://hslcrb.github.io/playtheclipse/ shots-live
```

각 스크립트는 Playwright 헤드리스 Chromium으로 실제 UI를 조작하고, 화면 캡처와 콘솔 오류 0건을 확인합니다. 마지막으로 확인한 결과는 다음과 같습니다.

| 실행 | 체크 수 | 결과 | 대표 시간 |
| --- | ---: | --- | --- |
| ui | 4 | 전부 통과 | Java 실행 8.8초, JDBC 5.0초 |
| sql | 5 | 전부 통과 | Data Source 연결 6.0초, 집계/조인 3.1초 |
| web | 6 | 전부 통과 | JSP 첫 실행 16.7초, 서블릿 3.9초 |
| misc | 6 | 전부 통과 | Problems 8.7초, ZIP 왕복 21ms |
| live | 5 | 전부 통과 | JSP와 서블릿 14.0초 |
| POST 서블릿 수동 확인 | 1 | 통과 | 한글 파라미터와 쿠키 확인 |

합계 27개 체크, 실패 0건, 콘솔 오류 0건입니다. 수치는 각 실행의 `result-*.json`에 남아 있습니다.

## 구조

```text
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
vendor/             CheerpJ 로더, ECJ가 포함된 ptc-host.jar
tools/              빌드, 로컬 서버, 헤드리스 검증 스크립트
docs/               빌드된 정적 사이트 (GitHub Pages)와 개발 문서
```

`vendor/ptc-host.jar`는 `tools/build-host.sh`로 다시 만들 수 있습니다. JDK 8의 `javac`로 `src/java`를 컴파일하고, ECJ 3.26.0 jar의 클래스를 풀어 합친 뒤 하나의 jar로 묶습니다.

## 한계와 제약

- **Java 버전**: CheerpJ 4.3의 Java 8 클래스 라이브러리를 씁니다. `var`, `record`, switch 식, 텍스트 블록 같은 최신 문법은 컴파일되지 않습니다.
- **첫 실행 비용**: CheerpJ 런타임(약 10MB에서 15MB)을 CDN에서 받아 JVM을 띄우는 데 8초에서 10초가 걸립니다. 이후 컴파일과 실행은 0.3초에서 4초 수준입니다.
- **단일 JVM**: JVM 호출은 하나씩 직렬화됩니다. 동시에 두 프로그램을 실행하지 않습니다.
- **SQL 범위**: PL/SQL, 분석 함수, `MERGE`, 일부 Oracle 전용 타입은 없습니다. 교육 과정 범위에 맞춘 엔진입니다.
- **JSP 범위**: 스크립틀릿 방식만 지원합니다. JSTL, EL, 커스텀 태그는 없습니다.
- **CheerpJ 라이선스**: 무료 라이선스는 개인 및 평가용입니다. 이 데모는 그 범위에 있고, 상업적 배포에는 Leaning Technologies의 별도 라이선스가 필요합니다.
- **아이콘**: Eclipse 공식 아이콘은 EPL-2.0이며, 재배포 시 출처와 라이선스를 함께 표시해야 합니다.

## 라이선스와 출처

- PlayTheClipse 자체 코드: EPL-2.0
- Eclipse Platform 아이콘: eclipse.platform.images, EPL-2.0
- Eclipse Compiler for Java 3.26.0: EPL-2.0
- CheerpJ 4.3: Leaning Technologies, 개인 및 평가용 무료 라이선스

자세한 내용은 `NOTICE.md`, `THIRD-PARTY.md`를 참고하세요.

## Integrated development history

- [KO / EN / JA Markdown source](https://github.com/hslcrb/playtheclipse/blob/main/docs/INTEGRATED-HISTORY.md)
- Local static build: `npm run build` → `dist/history/ko.html`, `en.html`, `ja.html` and `history.tsx`. `npm run build:history` generates the same documents in `history-build/`; `npm run test:history` runs document tests.
- [Development and verification notes](https://github.com/hslcrb/playtheclipse/blob/main/docs/P03-INTEGRATED-HISTORY-DEVLOG.md) · partial verification; see the recorded limitations.
