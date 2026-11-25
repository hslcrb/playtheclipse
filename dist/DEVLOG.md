# PlayTheClipse 개발기

이 문서는 PlayTheClipse를 처음부터 배포까지 만든 과정을 순서대로 기록합니다. 결론만 적은 요약이 아니라, 어떤 제약을 먼저 확인했고, 어디서 막혔고, 무엇을 바꿔서 통과했는지를 실제 파일과 명령, 측정값으로 남깁니다.

- 작업 기간: 2026-11-22 밤부터 2026-11-23 00:38까지 (약 1시간 18분)
- 결과물: https://hslcrb.github.io/playtheclipse/ (GitHub Pages, HTTP 200)
- 저장소: https://github.com/hslcrb/playtheclipse (public, EPL-2.0)
- 커밋: `7c97df8` → `512579f` → `7fb57eb` → `f03f56a` → `85787b3` (main)
- 검증: 헤드리스 Chromium 27개 체크, 실패 0건, 콘솔 오류 0건

## 1. 문제 정의

목표는 "Eclipse를 그림으로 그린 페이지"가 아니었습니다. 브라우저에서 다음 네 가지가 실제로 돌아야 했습니다.

1. `.java` 파일을 컴파일하고 `main`을 실행한다.
2. `oracle.jdbc.OracleDriver`와 `jdbc:oracle:thin:@...`으로 DB를 조회한다.
3. `.jsp`를 서블릿으로 변환해 HTML을 돌려준다.
4. `@WebServlet` 서블릿이 GET/POST와 세션을 처리한다.

서버를 두지 않는다는 조건도 함께 걸었습니다. 정적 파일만 올릴 수 있는 GitHub Pages에서 동작해야 하므로, JVM과 컴파일러와 DB와 웹 컨테이너가 모두 탭 안으로 들어와야 합니다. 이 제약이 전체 설계를 결정했습니다.

### 선택지 비교

| 접근 | 장점 | 탈락 이유 |
| --- | --- | --- |
| Java를 JavaScript로 다시 구현 | 가볍고 빠름 | "실제 Java 실행"이 아니게 됨. 교육용으로 의미가 약해짐 |
| 서버에서 컴파일하고 결과만 표시 | 구현이 쉬움 | 서버가 필요하고, GitHub Pages에 올릴 수 없음 |
| CheerpJ Wasm JVM + ECJ | 진짜 JVM, 진짜 컴파일러, 정적 배포 | 초기 로딩 비용, Java 8 고정, 라이선스 범위 |
| 원격 컨테이너 | Tomcat을 그대로 쓸 수 있음 | 서버와 비용, 세션, 보안 문제 |

CheerpJ 4.3과 ECJ 3.26.0 조합을 택했습니다. CheerpJ는 Java 8 클래스 라이브러리를 Wasm으로 제공하고, ECJ는 순수 Java로 쓰여 있어 같은 JVM 안에서 돌릴 수 있습니다. 둘 다 jar로 브라우저에 내려받을 수 있습니다.

## 2. 환경 진단

작업 환경은 2코어에 메모리 제한이 있었고, 시스템 Chromium은 공유 라이브러리가 빠져 바로 뜨지 않았습니다. 먼저 다음을 확인했습니다.

- Node.js: `node -v`로 확인, Playwright 패키지는 `/workspace/work-rh/node_modules`에 이미 설치되어 있었습니다.
- 브라우저: Thorium 바이너리가 있었지만 `libXrender`, `libXfixes`, `libXi`, `libxkbcommon`이 없어 실행되지 않았습니다.
- 해결: Debian 공식 패키지에서 필요한 `.deb`를 받아 풀고 `LD_LIBRARY_PATH`로 연결했습니다. 이 과정은 `tools/fetchlib.sh`에 남겼습니다.
- JDK: 시스템에 없어서 `/workspace/tools/jdk-linux`의 JDK를 사용했습니다. `javac`로 호스트 jar를 빌드하는 용도입니다.

이 진단이 늦었으면 "브라우저가 안 뜬다"는 문제를 코드 문제로 오해했을 것입니다. 검증 도구를 먼저 세운 뒤 제품 코드를 쓰는 순서가 옳았습니다.

### 공식 리포 포크와 아이콘 추출

화면을 Eclipse답게 만들려면 아이콘이 필요했습니다. 직접 그리는 대신 공식 자산을 쓰되 라이선스를 지키는 쪽을 택했습니다.

1. 브라우저에서 `eclipse-platform/eclipse.platform`, `eclipse.platform.ui`, `eclipse.platform.images`를 차례로 포크했습니다. 세 포크 모두 부모 관계가 유지된 것을 API로 확인했습니다.
2. `eclipse.platform.images`의 트리에서 `icons/full/obj16`, `icons/full/etool16`, `icons/full/elcl16` 아래 파일을 찾아 프로젝트, 폴더, 파일, 클래스, 메서드, 실행, 빌드, 오류, 경고, 새로고침, 삭제, 저장, 인쇄, 링크, 콜랩스 아이콘 27개를 내려받았습니다.
3. 프로젝트와 폴더 아이콘 일부가 예상 경로에 없어 다른 디렉터리에서 대체 파일을 찾아 채웠습니다.
4. 내려받은 PNG를 `src/web/icons/`에 두고, 출처와 EPL-2.0 라이선스를 `THIRD-PARTY.md`와 `NOTICE.md`에 적었습니다.

아이콘 경로는 처음에 `/icons/...` 절대 경로로 썼다가 GitHub Pages의 하위 경로 배포에서 404가 났고, `icons/...` 상대 경로로 고쳤습니다. 이 수정은 라이브 배포 뒤에야 드러났습니다.

## 3. CheerpJ 4.3을 브라우저에서 깨우기

### 로더 확인

CheerpJ 문서의 최신 예제는 `cj3loader.js`를 안내하지만, 실제 CDN에는 버전별 로더가 따로 있습니다. `cj3loader.js`와 `cj4loader.js`를 모두 내려받아 내용을 비교했고, 4.3 런타임에는 `cj4loader.js`가 맞았습니다. 로더를 페이지에 넣고 `cheerpjInit({ version: 8, status: 'none' })`을 호출하면 Java 8 클래스 라이브러리가 올라옵니다.

처음에는 `cheerpjRunMain`에 jar 경로를 `/app/vendor/ptc-host.jar`로 넘겼습니다. 로컬 루트에서는 동작했지만 GitHub Pages의 프로젝트 사이트(`/playtheclipse/`)에서는 `/app/`이 사이트 루트를 가리켜 404가 났습니다. 이 문제는 배포 후에 드러났고, 해결은 10절에 적었습니다.

### 파일 시스템

CheerpJ는 두 가지 파일 시스템을 제공합니다.

- `/str/`: 문자열과 바이트를 JVM에 넘기는 읽기 전용 영역. `cheerpOSAddStringFile(path, bytes)`로 씁니다.
- `/files/`: JVM이 읽고 쓰는 영속 영역. 브라우저 저장소에 연결되어 새로고침해도 남습니다.

그래서 요청은 `/str/ptc-req.json`으로 넣고, 응답은 `/files/ptc/resp.json`에서 `cjFileBlob`으로 읽습니다. JVM을 매번 새로 띄우지 않고 `cheerpjRunMain('ptc.host.Runner', jarPath, mode)`만 호출합니다.

### 첫 성공 신호

진단용 `Diag.java`를 ECJ로 컴파일해 실행했고, 다음 출력을 확인했습니다.

```text
java.version=1.8.0_492-internal
thread=main
compiled by ECJ 3.26.0
```

이 시점에 "브라우저 안에서 Java를 컴파일하고 실행할 수 있다"는 핵심 가정이 검증됐습니다. 이후 모든 작업은 이 위에 쌓았습니다.

## 4. ECJ 3.26.0 선택과 컴파일 파이프라인

ECJ jar는 여러 버전을 받아 클래스 파일 버전을 확인했습니다. 3.13, 3.19, 3.21, 3.26 중에서 Java 8 런타임에서 안정적으로 도는 최신 버전이 3.26.0이었습니다. jar 크기는 3,133,846바이트입니다.

`Runner.runEcj`는 다음 순서로 동작합니다.

1. `Class.forName("org.eclipse.jdt.internal.compiler.batch.Main")`
2. 생성자 두 가지를 차례로 시도 (3인자, 5인자)
3. `compile(String[])` 호출
4. 반환된 boolean을 성공 여부로 사용

컴파일 인자는 다음과 같습니다.

```text
-source 1.8 -target 1.8 -encoding UTF-8 -nowarn -proc:none
-d /files/ptc/bin -classpath /str/ptc-host.jar -log /files/ptc/ecj.xml
```

### XML 로그 파싱에서 잡은 버그

ECJ의 `-log` XML은 `<problem>` 요소에 `severity`, `line`, `charStart`, `charEnd`, `message`를 담고, 파일 경로는 앞쪽 `<source path="...">`에 있습니다. 처음 구현은 `source` 요소를 문제마다 찾지 않고 문서 첫 번째 것만 읽어, 두 번째 파일의 오류가 첫 파일 경로로 표시됐습니다.

수정은 각 `<problem>`의 시작 위치에서 뒤로 올라가 가장 가까운 `<source`를 찾는 방식입니다. 경로는 `/files/ptc/src/...`에서 `src/...`로 잘라 워크스페이스 경로와 맞췄습니다. 이 정규화가 없으면 Problems 뷰에서 더블클릭해도 파일을 찾지 못합니다.

또 하나, `-log` 파일이 남아 있으면 이전 실행의 진단이 섞입니다. 컴파일 전에 `ecj.xml`을 지우는 코드를 넣었습니다.

## 5. Oracle 호환 DB 만들기

### 왜 직접 만들었나

브라우저에서 돌아가는 Oracle Database는 없습니다. H2나 SQLite를 Wasm으로 올리는 방법도 있지만, 교육 과정의 SQL은 Oracle 문법에 맞춰져 있습니다. `NVL`, `DECODE`, `TO_CHAR`, `DUAL`, `ROWNUM`, `SEQ.NEXTVAL` 같은 것들이 그대로 돌아야 수업 자료를 고치지 않아도 됩니다. 그래서 필요한 범위의 SQL 엔진을 직접 썼습니다.

### 구조

`ptc/db/SqlEngine.java`는 한 파일에 다음을 담습니다.

- 토크나이저: 식별자, 숫자, 문자열, 연산자, 주석
- 표현식 파서: 우선순위 기반, 함수 호출, `CASE`, `IN`, `LIKE`, `IS NULL`, 서브쿼리
- SELECT 실행기: FROM과 JOIN으로 행 컨텍스트를 만들고, WHERE, GROUP BY, HAVING, SELECT 목록, DISTINCT, ORDER BY, ROWNUM 순서로 처리
- DML: INSERT, UPDATE, DELETE, TRUNCATE
- DDL: CREATE TABLE, CREATE SEQUENCE, CREATE VIEW, CREATE INDEX, DROP

`Db`는 테이블, 컬럼, 행, 시퀀스, 뷰를 담는 값 객체이고, JSON으로 직렬화해 `/files/ptc/db.json`에 저장합니다. 그래서 새로고침해도 학생이 넣은 행이 남습니다.

### 교육용 스키마

- `DEPT`: 4행 (ACCOUNTING, RESEARCH, SALES, OPERATIONS)
- `EMP`: 14행 (SMITH부터 MILLER까지 SCOTT 표준 데이터)
- `SALGRADE`: 5행
- `STUDENT`: 학번, 이름, 학과, 학년, 생년월일, 전화, 주소
- `COURSE`: 과목 번호, 이름, 학점, 담당
- `ENROLL`: 수강 번호, 학번, 과목, 점수, 상태

### 잡은 버그

- `SELECT *` 확장에서 조인된 두 테이블의 컬럼이 중복으로 붙던 문제. 테이블 별칭과 컬럼 소유자를 함께 비교해 중복을 제거했습니다.
- `COUNT(*)` 파싱에서 `*`를 곱셈으로 해석하던 문제. 집계 함수 인자에서는 `*`를 별도 토큰으로 처리했습니다.
- 문자열 안의 세미콜론으로 문장이 쪼개지던 문제. `Runner.split`이 문자열과 주석 상태를 추적하도록 바꿨습니다.

## 6. JDBC 구현

`Jdbc`는 `java.sql.Driver`를 구현하고, `Connection`, `Statement`, `PreparedStatement`, `ResultSet`, `DatabaseMetaData`는 `InvocationHandler` 기반 동적 프록시로 만들었습니다. 인터페이스가 많아 각각 클래스를 쓰면 수천 줄이 되지만, 프록시는 필요한 메서드만 분기하면 됩니다.

- URL: `jdbc:oracle:thin:@localhost:1521:xe`, 사용자 `scott`, 비밀번호 `tiger`
- `Class.forName("oracle.jdbc.OracleDriver")`를 위해 두 패키지에 같은 드라이버를 두었습니다.
- `PreparedStatement.setInt`, `setString`, `setDate`는 `?` 위치에 값을 바인딩하고, 실행 시 SQL 엔진에 넘깁니다.
- `ResultSet`은 현재 행 인덱스와 컬럼 이름 맵을 들고 `next`, `getString`, `getInt`, `getDouble`, `getDate`, `wasNull`을 처리합니다.
- `DatabaseMetaData`는 테이블과 컬럼 목록을 돌려주어 Data Source Explorer가 트리를 그릴 수 있게 합니다.

JDBC와 SQL Scrapbook이 같은 `Db`를 보므로, Java 코드에서 `INSERT`한 행이 Scrapbook `SELECT`에 바로 보입니다. 이 일관성은 검증 단계에서도 확인했습니다.

## 7. Tomcat 8.5과 서블릿, JSP

### 컴파일용 API와 실행 런타임

`javax.servlet` 아래 15개 파일은 사용자 서블릿과 JSP 변환 결과를 컴파일하기 위한 API입니다. 실행 시에는 `ptc.web`의 `WebRequest`, `WebResponse`, `WebSession`, `WebContext`, `JspServlet`이 실제 동작을 맡습니다.

- `@WebServlet("/student")`의 경로를 읽어 요청 URL과 매칭
- `doGet`, `doPost`, `service` 중 있는 것을 호출
- `getParameter`, `getHeader`, `getMethod`, `getRequestURI`, `getSession`, `getWriter`, `setContentType`, `addCookie`
- 세션은 `JSESSIONID` 쿠키로 이어지고, 세션 속성은 타입을 보존해 저장

### JSP 변환

`src/web/js/jsp.js`는 JSP를 앞에서부터 스캔해 텍스트, 스크립틀릿, 표현식, 선언, 지시자, 주석을 나눕니다. 변환 결과는 `_jsp_<파일명>` 클래스의 `_jspService`이고, 내장 객체 `out`, `request`, `response`, `session`, `application`, `pageContext`를 필드로 받습니다.

처음 구현은 스크립틀릿과 텍스트를 따로 모아 순서가 뒤바뀌었습니다. 세그먼트 배열에 원래 순서대로 담고, 마지막에 한 번에 Java 코드로 합치는 방식으로 고쳤습니다. `application` 내장 객체가 빠져 있던 문제도 이때 잡았습니다. JSP 본문 전체를 try/catch로 감싸 `Throwable`을 `ServletException`으로 바꾸는 처리도 넣었습니다.

### 브라우저 뷰

JSP와 서블릿의 결과는 iframe의 `srcdoc`으로 렌더링합니다. 링크 클릭과 폼 전송은 iframe 안의 작은 브리지 스크립트가 `postMessage`로 부모에 알리고, 부모가 다시 `web` 모드를 호출합니다. 그래서 `/app/student?dept=빅데이터` 같은 이동과 POST 폼이 같은 방식으로 동작합니다.

## 8. 워크벤치 UI

UI는 프레임워크 없이 ES 모듈로 썼습니다. 번들러를 두지 않은 이유는 빌드를 단순하게 유지하고, GitHub Pages에 소스를 그대로 올리기 위해서입니다.

- `index.html`: 메뉴바, 툴바, 퍼스펙티브 바, 좌우 뷰, 중앙 편집기, 하단 패널, 상태 표시줄
- `main.js` 약 2,045줄: 뷰 렌더링, 퍼스펙티브 전환, 메뉴, 콘솔, 서버, SQL, 웹 브라우저, 테마
- `editor.js` 약 355줄: 구문 강조, 라인 번호, 현재 줄, 오류 마커, 자동완성, 찾기
- `project.js` 약 520줄: 워크스페이스 모델, 샘플 프로젝트, localStorage, ZIP 읽기/쓰기
- `highlight.js` 약 218줄: Java, SQL, JSP, XML 토큰화

ZIP은 외부 라이브러리 없이 직접 구현했습니다. ZIP 로컬 헤더와 중앙 디렉터리를 쓰고, 읽을 때는 중앙 디렉터리를 역순으로 훑습니다. 검증에서 내보낸 파일 수와 가져온 파일 수, 첫 파일 본문이 일치하는지 확인했습니다.

### 화면 기반으로 잡은 문제

헤드리스 검증 스크린샷을 보면서 UI 문제를 고쳤습니다.

- `hidden` 속성이 CSS `display`에 눌려 환영 화면이 계속 보이던 문제. `[hidden] { display: none !important; }`를 추가했습니다.
- Package Explorer에서 더블클릭이 선택과 동시에 풀리던 문제. 클릭 대상과 행 데이터를 분리했습니다.
- 워크스페이스 경로 조회가 `HelloJava/src/...`와 `src/...`를 섞던 문제. 프로젝트 루트 기준 상대 경로로 통일했습니다.
- `waitForFunction`에 타임아웃 인자를 잘못 넘겨 기본 30초에서 멈추던 문제. 옵션 객체 위치를 고쳤습니다.

## 9. 검증 설계

검증은 다섯 번의 실행으로 나눴습니다. 한 번에 모든 단계를 돌리면 JVM 기동 시간과 단계 간 상태가 얽혀 실패 원인을 찾기 어렵기 때문입니다. 각 실행은 새 페이지에서 시작하고, 단계마다 이름, 성공 여부, 소요 시간을 JSON으로 남깁니다.

| 실행 | 체크 | 통과 | 측정 시간 |
| --- | ---: | ---: | --- |
| ui | 4 | 4 | 로드 1.25초, 파일 열기 81ms, Java 실행 8.78초, JDBC 5.00초 |
| sql | 5 | 5 | 로드 1.39초, DB 연결 5.99초, Scrapbook 3.04초, 집계/조인 3.11초, DML 2.21초 |
| web | 6 | 6 | 로드 1.24초, 서버 시작 0.89초, JSP 16.66초, 서블릿 3.87초, 세션 3.42초, index.jsp 3.70초 |
| misc | 6 | 6 | 로드 1.38초, Problems 8.70초, 자동완성 0.48초, ZIP 21ms, 다크 0.71초, About 0.50초 |
| live | 5 | 5 | 로드 1.69초, Java 9.14초, JDBC 5.07초, SQL 3.38초, JSP와 서블릿 14.05초 |

여기에 POST 폼 서블릿 확인 1건을 더해 27개 체크가 됩니다. 모든 실행에서 콘솔 오류와 실패한 요청은 0건이었습니다. 실패했던 스크린샷(`fail-ui-2.png`부터 `fail-web-6.png`)도 남아 있어 어떤 상태에서 막혔는지 추적할 수 있습니다.

### 검증이 실제로 잡아낸 것

- JSP와 서블릿 단계가 계속 타임아웃: `waitForFunction`에 타임아웃을 넘기는 인자 위치가 틀려 기본 대기 시간으로 기다리다 실패했습니다. 옵션 객체를 올바른 자리에 넣자 16초 안에 통과했습니다.
- 세션 방문 카운터가 증가하지 않음: 세션 속성을 저장하고 다시 꺼내는 과정에서 타입이 보존되지 않았습니다. 속성 값을 타입과 함께 저장하도록 바꿨습니다.
- 서블릿 결과 화면을 검증 선택자가 찾지 못함: 웹 실행 결과가 중앙 에디터가 아닌 다른 경로로 열렸습니다. 중앙에 Web Browser 에디터를 추가하고 iframe 내용을 같은 자리에서 갱신하도록 고쳤습니다.

## 10. 배포와 라이브 검증

### Pages 설정

`npm run build`는 `dist/`를 만들고 같은 내용을 `docs/`에 복사합니다. GitHub Pages는 `main` 브랜치의 `/docs` 폴더를 서비스합니다. 빌드 결과에 `.nojekyll`을 넣어 Jekyll 처리를 막았습니다.

첫 배포에서 Pages 빌드 오류가 났습니다. 저장소에 로컬 `node_modules` 심볼릭 링크가 커밋되어 있었고, 이를 제거하고 `.gitignore`에 넣었습니다. 그 뒤 Pages 상태가 `built`로 바뀌고 사이트가 열렸습니다.

### 라이브에서만 드러난 두 가지

1. **jar 경로**: 로컬에서는 `/app/vendor/ptc-host.jar`가 읽혔지만, 프로젝트 사이트에서는 `/playtheclipse/` 아래에 있어 `/app/`이 빗나갔습니다. `fetch('vendor/ptc-host.jar')`로 바이트를 받아 `cheerpOSAddStringFile('/str/ptc-host.jar', bytes)`로 넘기고, 이후 모든 호출의 classpath를 `/str/ptc-host.jar`로 바꿨습니다. 상대 경로라 하위 경로 배포에서도 동작합니다.
2. **아이콘 경로**: `/icons/...` 절대 경로가 사이트 루트를 가리켜 404가 났습니다. `icons/...` 상대 경로로 바꿨습니다.

수정 후 라이브 사이트를 다시 검증해 5개 체크 전부 통과를 확인했습니다. 배포된 `docs/js/main.js`와 `docs/vendor/ptc-host.jar`의 md5가 로컬 빌드와 일치하는 것도 확인했습니다.

### 배포 후보 정리

검증 스크린샷은 저장소를 무겁게 만들고 매 실행마다 바뀌므로 `shots/`, `shots-live/`를 `.gitignore`에 넣고 마지막 커밋에서 추적을 해제했습니다. README에 쓰는 6장만 `screenshots/`에 고정했습니다.

## 11. 최종 상태

- 추적 파일 179개, 소스 약 652KB, `docs/` 약 3.4MB
- `vendor/ptc-host.jar` 3,160,593바이트
- 아이콘 27개 (Eclipse 공식 PNG, EPL-2.0)
- 커밋 5개, 모두 `main`에 푸시
- 라이브 사이트 HTTP 200, 5개 라이브 체크 통과
- 엠대시 없음, 상업 모작 참조 없음

## 12. 재현 명령

호스트 jar를 다시 빌드하려면 JDK 8의 `javac`가 필요합니다.

```bash
tools/build-host.sh          # build/ptc-host.jar 생성
cp build/ptc-host.jar vendor/ptc-host.jar
npm run build                # dist/와 docs/ 갱신
npm start                    # http://127.0.0.1:8123
node tools/verify-app.mjs dist shots ui
node tools/verify-app.mjs dist shots sql
node tools/verify-app.mjs dist shots web
node tools/verify-app.mjs dist shots misc
node tools/verify-live.mjs https://hslcrb.github.io/playtheclipse/ shots-live
```

## 13. 다음에 할 일

- Java 11 이상 문법: CheerpJ의 상위 버전 런타임이 같은 방식으로 동작하는지 확인이 필요합니다.
- JSP EL과 JSTL: 변환기에 EL 평가기를 붙이면 교육 자료 범위가 넓어집니다.
- PL/SQL 블록: `BEGIN ... END`와 프로시저 호출은 파서를 별도로 확장해야 합니다.
- 다중 파일 프로젝트의 증분 컴파일: 지금은 실행마다 전체를 다시 컴파일합니다.
- 접근성: 편집기와 트리의 키보드 탐색을 더 다듬을 여지가 있습니다.

## 2026-11-25 · 정보처리산업기사 웹 실습 기본 탑재

PlayTheClipse의 새 프로젝트 대화상자에는 Dynamic Web Project 선택지가 있었지만, 웹 실행기에서 파일을 선택해도 실제 컴파일 대상은 항상 StudentWeb이었다. 예제 이름 세 개를 추가하는 것만으로는 같은 이름의 index.jsp들이 엉뚱한 프로젝트로 열렸다. 먼저 웹 요청을 프로젝트·경로로 해석하고, 실제 선택된 프로젝트의 파일로 서블릿 소스를 생성하도록 바꿨다. 상대 링크와 GET/POST는 활성 웹 미리보기 프레임에서만 받아 같은 가상 컨텍스트로 보낸다. HTML 미리보기는 워크벤치와 같은 오리진을 부여하지 않는다.

첫 검증 실패는 원본 SQL 중 테이블 삭제·데이터 사전 조회까지 자동 초기화에 들어갔을 때였다. 스키마와 샘플 삽입만 분리하니 데이터 삭제는 사라졌지만, 다음에는 매출 복합키가 교육용 엔진에서 고객번호 중복으로 처리됐다. 매출번호를 단일 키로 적응시켰다. 두 일정 버전이 원래 같은 테이블 이름을 쓰고 있어 데이터 이름을 렌더 시점에 공유하지 않고 예제 복사본에 고정했다. 등록 후 조회 및 다른 복사본에서 같은 값이 보이지 않는 부분은 실제 JDBC에 요청해 확인한다. 새 레코드를 저장한 뒤 시딩을 다시 요청해도 지워지지 않는다.

JSP 텍스트 조각은 빌드할 때 동일한 웹 루트에서 펼친다. include가 없거나 순환하면 명시적으로 실패한다. JSP가 편집 및 퍼블리시 과정에서 다른 프로젝트의 같은 이름 파일로 바뀌지 않도록 프로젝트 경로와 빌드 캐시 키도 분리했다. 이전 워크스페이스에는 누락된 예제만 한 차례 추가하고 이후 삭제는 그대로 유지한다.

원본과 변경 범위, 실행 방법, 재현 명령은 [EXAMPLE-PROJECTS.md](EXAMPLE-PROJECTS.md)에 정리했다.

검증: Node 단위 테스트 8개와 실제 호스트 JAR 통합 검증이 통과했다. Chromium에서는 초기 3개 프로젝트, 카탈로그에서 복사본 열기, Ctrl+F11, 일정 등록 후 한국어 값 조회, 다른 프로젝트에 그 값이 섞이지 않는 것, 쇼핑몰 목록·매출, 기존 StudentWeb 라우트를 확인했다. 이 환경의 CheerpJ CDN 요청은 응답을 받지 못해 Chromium 검증은 같은 호스트 JAR을 로컬 JVM에서 실행하는 QA 경로로 완료했다. 따라서 순수 브라우저 Wasm 런타임까지 검증했다는 뜻은 아니다. 기존 로컬 정적 서버가 상대 경로 dist를 403으로 거부하는 문제도 수정해 npm start로 확인할 수 있도록 했다.

## 2026-11-25 · 웹 런타임 가상 파일시스템·휴대폰 작업면·UTF-8 스냅샷

### 런타임으로 옮긴 이유와 방식

예제에 처음 적용했던 include 확장은 두 JSP 문법을 모두 번역할 때 붙이는 방식이었다. 화면에 제목은 나왔지만, 요청 시점에 JSP 하나를 별도로 실행하거나 같은 요청의 속성을 읽는 표준 패턴을 재현하지 못했다. 이번에는 작업공간의 파일 목록을 프로젝트마다 분리한 가상 웹 루트로 만들고, 웹 요청에 JSP 클래스 색인과 파일 스냅샷을 같이 마운트하도록 바꿨다. 정적 include는 기존처럼 번역 시점에 Java 코드를 공유하지만, JSP 액션은 런타임에 실제 자식 서블릿을 같은 요청·세션에서 실행한다. 자식이 응답 타입·상태를 덮지 않도록 응답 레이어를 분리했고, JSP의 out과 서블릿 PrintWriter가 같은 버퍼에 순서대로 출력하게 했으며, 순환/누락은 오류로 돌려준다.

편집 저장 단계도 추적했다. 다른 프로젝트에 같은 header.jsp가 있어도 읽기와 저장 모두 프로젝트 경로를 기준으로 삼는다. 기존 파일을 브라우저에서 고친 뒤 다시 열면 컴파일 산출물과 미리보기 모두 그 내용을 읽는다. CSS·JS와 CSS의 로컬 import/URL도 같은 가상 루트에서만 읽는다. 웹상에 노출하지 않는 파일은 ServletContext에서만 열리며, 별도 OS 파일로 노출하지 않는다. 오래된 ZIP 처리에서 바이너리를 문자열로 디코딩하던 문제도 재현해 텍스트·바이너리 왕복을 분리했다.

### UTF-8 스냅샷

앱의 JSP 응답은 이미 Unicode 문자열로 돌아왔지만, 새 탭의 Blob HTML에는 charset이 없었다. 서버 헤더가 없는 Blob을 열 때 브라우저가 잘못 추측하면 iframe 속성의 한글까지 깨질 수 있었다. Blob의 MIME과 외부 문서의 첫 head에 UTF-8을 지정했다. 실제 미리보기 HTML도 중복되거나 오래된 charset 표기를 정리한다. 새 탭에서 일정 안내 전체와 돌아가기 링크의 한글, 외부·내부 문서의 characterSet을 대조한다.

### 작은 화면에서 작업 흐름 분리

휴대폰에서는 데스크톱을 축소하지 않는다. 파일·편집·아웃라인·도구가 각각 화면을 사용하고, 웹 미리보기는 편집 탭에 들어간다. 콘솔·SQL 결과·Servers·Problems·웹 보기는 별도 도구 화면에서 바꿀 수 있다. 키보드가 열릴 때 가용 높이를 반영하고, 세로와 가로 터치 화면에서 같은 작업공간 상태를 유지한다. 폰에서 메뉴와 프로젝트 동작을 우클릭에만 의존하지 않게 했고, 데스크톱의 다중 패널과 기존 마우스 동작은 유지했다.

### 재현과 확인 범위

- Node에서 가상 루트·경로·기존 예제·UTF-8 텍스트 및 바이너리 ZIP 왕복을 포함한 10개 테스트.
- 실제 ECJ/JDBC 호스트에서 런타임 동적 include·중첩·요청 속성·본문 순서·응답 메타데이터·비공개 문자/바이너리 자원·누락 및 순환, 기존 세 예제의 등록과 조회를 검증했다.
- Chromium에서는 링크된 CSS와 JS, 헤더 편집 재반영, 비공개 경로 404, 실제 새 스냅샷 창의 한글과 문서 인코딩을 확인했다. 터치 화면은 폭 320·390과 가로 844를 검사하고 데스크톱도 비교했다.
- 이 검증은 동일 호스트 JAR의 로컬 JVM QA를 이용했다. 실제 휴대폰과 CheerpJ CDN 경로의 Wasm 로딩은 이 환경에서 확인하지 않았다. 전체 Servlet/JSP/OS 파일시스템 호환을 주장하지 않는다. [설계·재현 명령](WEB-VFS.md)

## 2026-11-25 · Cloudflare Pages 정적 배포 경로 추가

GitHub의 `hslcrb/playtheclipse` 저장소에서 `main`의 이미 생성된 `docs/`를 Cloudflare Pages가 그대로 배포하도록 연결했다. Cloudflare에서 별도 빌드 명령이나 서버 코드를 실행하지 않으며 브랜치 미리보기는 만들지 않는다. 웹 UI, 모바일 레이아웃, 가상 파일시스템 및 브라우저용 호스트 JAR이 기존 GitHub Pages와 같은 정적 산출물이다. GitHub Pages 설정은 유지했다.

공개 주소는 [lab.playtheclipse.rhee.life](https://lab.playtheclipse.rhee.life/)다. 다음 업데이트는 로컬에서 `npm run build`로 `docs/`를 갱신하고 `main`에 반영하면 Cloudflare Pages에서 자동으로 배포한다. 브라우저에서 저장한 작업공간은 주소별로 나뉘므로 이전 주소의 프로젝트는 ZIP으로 내보낸 뒤 새 주소에서 가져올 수 있다. ZIP에 포함되지 않는 브라우저 세션 및 DB 상태는 이 방식으로 옮겨지지 않는다.

## 2026-11-25 · Java 가상 데스크톱과 실행 격리

콘솔로 실행하던 기존 Java 프로그램은 워크벤치의 단일 컴파일·실행 큐를 사용했다. Swing의 이벤트 루프를 그 큐에서 기다리면 창이 떠 있는 동안 기존 콘솔·SQL·JSP 작업이 밀릴 수 있다. 그래서 기존 ECJ의 컴파일 결과 JAR만 큐 안에서 복제한 후, 별도 오리진의 브라우저 프레임이 그래픽 전용 JVM을 실행하도록 했다. 컴파일 결과를 큐 밖에서 읽으면 다음 작업이 덮어쓴 classes.jar를 실행할 수 있어 복제 시점도 고정했다.

가상 데스크톱을 편집기 탭으로 넣고, 별도 창이나 실제 OS 파일 선택 없이 키보드와 포인터를 Java 디스플레이에 전달하도록 했다. 가상 데스크톱은 터치 레이아웃에서도 편집 화면을 쓰며, 다시 열기와 종료는 브라우저 프레임의 생명주기와 함께 관리한다. 앱별 리소스는 안전한 프로젝트 경로와 상한을 검증한 뒤 `/str/project/`로 전달한다.

단위 테스트 13개 및 Chromium의 실제 ECJ Swing 예제 컴파일·별도 오리진 전송·중지 검증을 통과했다. 실행 프레임의 CheerpJ API 대역을 쓴 검사와 원격 Wasm 엔진에서 실제 창을 그리는 검사는 다르다. 가상 PC의 전체 OS 호환, 물리 휴대폰, 임의 라이브러리 호환성을 가정하지 않는다. 사용법·로컬 재현·지원 범위는 [VIRTUAL-DESKTOP.md](VIRTUAL-DESKTOP.md)에 기록한다.

실제 Wasm을 사용하는 별도 Chromium 시험도 실행했다. 이 시험 환경에서는 `cjrtnc.leaningtech.com/4.3/cj3.js`가 `ERR_EMPTY_RESPONSE`를 반환해 UI 컴파일 단계에서 멈췄다. 따라서 원격 로더를 통한 Java 창의 실제 렌더링이나 창 안의 입력을 통과했다고 표시하지 않는다. 엔진 종속성이 정상으로 응답하는 환경에서 위의 `verify:desktop` 명령으로 재확인할 수 있다.

## 2026-11-25 · Silent Night: Java 겨울 엽서 예제

가상 데스크톱 첫 예제 다음으로, 창과 버튼만이 아니라 그래픽을 직접 그리는 사용 사례를 추가했다. `WinterPostcard/src/ChristmasTree.java`는 처음 열 때만 작업공간에 넣고 이후의 사용자 편집을 덮어쓰지 않는다. 첫 화면의 **Silent Night · 겨울 엽서** 또는 **Run → Christmas Tree Demo**에서 연다. 일반 Swing 코드라 HTML로 만든 애니메이션과 혼동하지 않는다.

Java2D로 초승달, 겨울 숲, 눈 위 그림자와 선물, 전구와 별을 그렸다. 큰 배경은 한 번 렌더한 버퍼를 쓰고 전구의 빛 번짐은 네 가지 작은 이미지를 재사용한다. 눈과 전구 밝기만 Swing Timer로 갱신한다. `Lights off`는 전구를 끄고 `Pause snow`는 움직임을 멈춘다. 창을 닫으면 타이머를 정리한다.

카드의 PNG는 같은 Java 코드가 4.2초 장면을 실제로 렌더한 800×520 스틸이다. ECJ 3.26.0에서 Java 8 대상으로 컴파일한 뒤 `java -Djava.awt.headless=true -cp <classes> ChristmasTree --preview <image.png>`로 생성했다. Chromium에서는 카드 이미지 디코딩, 예제 복사, 실제 ECJ 컴파일과 별도 가상 데스크톱으로 JAR 전달·중지를 확인했다. 라이브 CheerpJ CDN 위에서 움직이는 GUI는 별도로 확인하지 못했다.
