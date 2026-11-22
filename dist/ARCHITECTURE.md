# PlayTheClipse 구조 문서

이 문서는 코드를 이어서 만질 사람을 위한 지도입니다. 각 모듈이 무엇을 맡고, 요청이 어떤 순서로 흐르고, 어디를 고치면 무엇이 바뀌는지를 적었습니다. 개발 경위는 [DEVLOG.md](DEVLOG.md)에 있습니다.

## 실행 모델

PlayTheClipse에는 두 개의 실행 환경이 있습니다.

1. **페이지 환경**: 일반 JavaScript. UI, 편집기, 워크스페이스, JSP 변환기가 여기서 돕니다.
2. **JVM 환경**: CheerpJ 4.3이 띄운 Java 8 Wasm JVM. ECJ, SQL 엔진, JDBC, 서블릿 런타임이 여기서 돕니다.

두 환경은 파일 두 개로만 대화합니다.

```text
페이지 환경                                  JVM 환경
    │                                            │
    │ cheerpOSAddStringFile('/str/ptc-req.json') │
    ├───────────────────────────────────────────▶│  Runner.main(mode)
    │                                            │  ├ compile
    │  cheerpjRunMain('ptc.host.Runner', jar, mode)  ├ run
    │                                            │  ├ sql
    │                                            │  ├ web
    │                                            │  ├ dbinfo
    │                                            │  └ resetdb
    │  cjFileBlob('/files/ptc/resp.json')        │
    ◀───────────────────────────────────────────┤  응답 JSON 기록
```

JVM은 호출마다 새로 뜨지 않습니다. `cheerpjRunMain`은 같은 JVM 안에서 `main`을 다시 부르고, 정적 상태와 `/files`는 유지됩니다. 동시 호출은 지원하지 않으므로 `Host` 클래스가 Promise 큐로 직렬화합니다.

## 요청과 응답

요청은 다음 필드를 가집니다.

```json
{
  "mode": "compile | run | sql | web | dbinfo | resetdb",
  "sources": [{ "path": "src/Main.java", "text": "..." }],
  "classpath": "/str/ptc-host.jar",
  "mainClass": "Main",
  "args": [],
  "stdin": "",
  "sql": "SELECT ...",
  "web": {
    "className": "webapp.StudentServlet",
    "method": "GET",
    "uri": "/app/student",
    "query": "dept=%EB%B9%85%EB%8D%B0%EC%9D%B4%ED%84%B0",
    "body": "",
    "sessionId": "JSESSIONID 값",
    "cookie": "원본 쿠키 헤더"
  }
}
```

응답은 모드마다 다르지만 공통으로 `ok`, `error`, `stack`을 가질 수 있습니다.

- `compile`: `diagnostics[]`, `compilerOutput`, `classes[]`, `compileMs`
- `run`: `stdout`, `stderr`, `exit`, `exception`, `runMs`, `tables[]`
- `sql`: `results[]` (문장별 `columns`, `types`, `rows`, `updateCount`, `elapsedMs`)
- `web`: `status`, `headers`, `body`, `cookies`, `sessionId`
- `dbinfo`: `tables[]` (컬럼 이름, 타입, 기본키, NOT NULL)

`host.js`는 응답에 `jvmMs`를 더해 UI가 대기 시간을 표시할 수 있게 합니다.

## 모듈 책임

### 페이지 환경

| 파일 | 책임 | 의존 |
| --- | --- | --- |
| `js/main.js` | 워크벤치 전체 조립: 메뉴, 퍼스펙티브, 뷰, 편집기 탭, 콘솔, 서버, SQL, 웹 브라우저 | 아래 모듈 전부 |
| `js/host.js` | CheerpJ 초기화, jar 주입, 호출 직렬화, 응답 파싱 | CheerpJ 로더 |
| `js/editor.js` | 텍스트 편집기, 강조, 거터, 마커, 자동완성, 찾기 | `highlight.js` |
| `js/highlight.js` | Java, SQL, JSP, XML 토큰화 | 없음 |
| `js/jsp.js` | JSP를 Java 서블릿 소스로 변환 | 없음 |
| `js/project.js` | 프로젝트와 파일 모델, localStorage, ZIP | 없음 |

### JVM 환경

| 패키지 | 책임 |
| --- | --- |
| `ptc.host.Runner` | 모든 모드의 진입점, 입출력 파일 처리, 컴파일과 실행 |
| `ptc.db.Db` | 테이블, 컬럼, 행, 시퀀스, 뷰 모델과 JSON 직렬화 |
| `ptc.db.SqlEngine` | SQL 토큰화, 파싱, 실행 |
| `ptc.db.Seed` | 교육용 스키마 생성 |
| `ptc.jdbc.Jdbc` | `java.sql` 구현, 드라이버 등록, 동적 프록시 |
| `ptc.web.*` | 요청, 응답, 세션, 컨텍스트, JSP 실행 |
| `javax.servlet.*` | 사용자 코드 컴파일용 API |
| `ptc.util.Json` | 의존성 없는 JSON 파서와 직렬화 |

## 컴파일과 실행 순서

```text
UI: Ctrl+F11
  │
  ├─ 열린 프로젝트의 .java 파일을 모아 sources 구성
  ├─ 필요하면 .jsp를 jsp.js로 변환해 소스에 추가
  ▼
Host.run({ sources, mainClass, ... })
  │
  ├─ /str/ptc-req.json 쓰기
  ├─ cheerpjRunMain('ptc.host.Runner', jar, 'run')
  ▼
Runner.run
  ├─ 요청에 sources가 있으면 compile() 먼저
  │    ├─ 소스를 /files/ptc/<path>에 쓰기
  │    ├─ ECJ batch Main.compile(...)
  │    ├─ ecj.xml 파싱 → diagnostics
  │    └─ bin/을 classes.jar로 묶기
  ├─ Db 불러오기, Jdbc 등록
  ├─ System.out/err/in 교체
  ├─ URLClassLoader로 classes.jar 로드
  ├─ main 호출
  ├─ ExitTrapped 처리
  ├─ 스트림 복원, Db 저장
  └─ /files/ptc/resp.json 쓰기
  ▼
UI: Console, Problems, 상태 표시줄 갱신
```

## SQL 실행 경로

세 곳에서 같은 엔진을 씁니다.

- SQL Scrapbook: `Host.sql(script)` → `Runner.sql` → `SqlEngine.execute`
- Data Source Explorer: `Host.dbinfo()`로 메타데이터, `Host.sql()`로 샘플 조회
- JDBC: 사용자 코드 → `Jdbc` 프록시 → `SqlEngine.execute`

`SqlEngine`은 문장 하나를 받아 `Db.Result`를 돌려줍니다. 실행기는 `Db`를 직접 수정하므로 DML 결과가 즉시 저장 대상이 됩니다. `Runner.sql`은 스크립트를 세미콜론으로 나눠 순서대로 실행하고, 첫 오류에서 멈춥니다.

## 서블릿과 JSP 경로

서블릿:

```text
폼 전송 또는 링크 클릭
  │ iframe 브리지가 postMessage
  ▼
navigateWeb(url, method, body)
  ├─ URL을 uri와 query로 분해
  ├─ 요청 URL에서 서블릿 클래스 찾기 (@WebServlet 또는 web.xml)
  ├─ Host.web({ className, method, uri, query, body, sessionId, cookie })
  ▼
Runner.web
  ├─ 소스 컴파일
  ├─ 클래스 로드, service/doGet/doPost 호출
  ├─ WebResponse에 상태, 헤더, 쿠키, 본문 기록
  └─ JSON 응답
  ▼
iframe srcdoc 갱신
```

JSP:

```text
.jsp 실행 요청
  ├─ jsp.js: translateJsp(source, path) → Java 소스
  ├─ 클래스 이름은 _jsp_<파일명>
  ├─ Host.web({ className: '_jsp_students', ... })
  └─ 나머지는 서블릿과 동일
```

## 데이터 저장 위치

| 데이터 | 위치 | 수명 |
| --- | --- | --- |
| 워크스페이스 파일 | localStorage `playtheclipse.workspace.v2` | 브라우저 프로필 |
| 테마 선택 | localStorage `playtheclipse.theme` | 브라우저 프로필 |
| 학생 DB | CheerpJ `/files/ptc/db.json` | 브라우저 저장소 |
| 컴파일 결과 | `/files/ptc/bin`, `/files/ptc/classes.jar` | JVM 세션 |
| 진단 로그 | `/files/ptc/ecj.xml` | 컴파일 1회 |
| 요청과 응답 | `/str/ptc-req.json`, `/files/ptc/resp.json` | 호출 1회 |

## 보안 경계

- 모든 실행은 사용자의 브라우저 안에서 끝납니다. 코드가 외부 서버로 나가지 않습니다.
- CheerpJ JVM은 브라우저 샌드박스 안의 Wasm이므로 파일 시스템 접근이 `/files`로 제한됩니다.
- `System.exit`는 SecurityManager로 잡아 페이지를 유지합니다.
- 웹 실행 결과는 `srcdoc` iframe에 격리됩니다.
- 외부 CDN에서 받는 것은 CheerpJ 런타임뿐이고, ECJ와 호스트 코드는 저장소의 jar에서 옵니다.

## 배포

```text
src/web + vendor + docs/*.md
        │ npm run build
        ▼
      dist/  ──복사──▶  docs/
        │                 │
        └── 정적 호스팅 ───┴── GitHub Pages (main, /docs)
```

`build.mjs`는 `src/web`을 `dist`로 복사하고, `vendor/cj4loader.js`와 `vendor/ptc-host.jar`를 넣고, 루트의 `README.md`, `LICENSE`, `NOTICE.md`, `THIRD-PARTY.md`를 함께 복사합니다. `docs/`에 있는 직접 작성한 마크다운(README 제외)은 지워지지 않도록 `dist`로 옮긴 뒤 다시 `docs`로 복사됩니다. `version.json`과 `.nojekyll`도 여기서 생성됩니다.

## 확장 지점

- **새 SQL 함수**: `SqlEngine`의 함수 분기에 이름과 구현을 추가합니다.
- **새 서블릿 API**: `javax/servlet`에 인터페이스를 추가하고 `ptc/web` 구현을 맞춥니다.
- **새 JSP 지시자**: `jsp.js`의 지시자 처리에 속성을 추가합니다.
- **새 뷰**: `index.html`에 섹션을 두고 `main.js`의 뷰 렌더러를 연결합니다.
- **새 언어 강조**: `highlight.js`에 토큰 규칙을 추가합니다.
- **새 샘플 프로젝트**: `project.js`의 `SAMPLES`에 파일 배열을 추가합니다.

## 알려진 구조적 한계

- JVM 호출이 직렬화되어 있어 병렬 실행이 없습니다.
- 컴파일 단위가 전체 소스입니다. 증분 컴파일은 없습니다.
- JSP 변환은 텍스트 기반이라 복잡한 태그 라이브러리를 다루지 않습니다.
- 세션은 단일 브라우저 탭의 메모리와 쿠키에 묶여 있습니다.
- 대용량 프로젝트는 localStorage 한도에 걸립니다.
