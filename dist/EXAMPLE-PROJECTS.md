# 정보처리산업기사 Dynamic Web Project 예제

새 워크스페이스에는 아래 세 프로젝트가 기본으로 들어 있다. 이전 버전에서 만든 워크스페이스는 처음 업데이트할 때 빠진 예제만 추가한다. 동명 사용자 프로젝트는 덮어쓰지 않고, 설치 이후 직접 지운 예제도 새로고침마다 되살리지 않는다.

| 프로젝트 | 워크벤치에서 실행 가능한 내용 |
| --- | --- |
| `Practice0609` | 일정 등록·회원/일정 조회. 원본에 섞여 있던 쇼핑몰 목록·매출 예제도 별도 메뉴로 유지 |
| `sched_20260715` | 일정 등록·회원현황·일정현황. 원본에 없던 연결 페이지와 등록 결과 보완 |
| `shop_30213` | 쇼핑몰 회원 등록·목록·회원별 매출 조회 |

## 사용하기

1. Package Explorer에서 예제의 `WebContent/index.jsp`를 열고 **Ctrl+F11**. 프로젝트를 우클릭하고 **Run**을 선택해도 된다.
2. 처음 실행할 때 브라우저 JVM이 구동되고 예제 DB를 준비한다. 내부 미리보기에서 메뉴를 이동하거나 폼을 제출하면 JSP와 JDBC가 브라우저에서 실행된다. JVM 자체는 초기 실행 시 기존 CheerpJ 런타임을 내려받는다. Oracle/Tomcat 서버에 접속하지 않는다.
3. 별도 복사본이 필요하면 **File → Load Example Project…** 또는 첫 화면 **예제 프로젝트**에서 고른다. 같은 이름이 있으면 번호를 붙여 새 프로젝트로 열고, DB 테이블도 이름별로 분리한다.
4. `File → New`에서 새 Dynamic Web Project를 만들 수 있다. ZIP은 `WebContent/` 또는 `src/main/webapp/`이 있으면 새 프로젝트를 웹 타입으로 분류한다. ZIP은 편집 파일만 내보내며 실행 중 DB와 카탈로그 메타데이터의 백업이 아니다.

## 원본, 범위와 호환 처리

- [원본 MIT 저장소 고정 스냅샷](https://github.com/hslcrb/ieip-oracel-jsp-practice/tree/f7b488a1cbe46777f132ef08d8212b89ea817993/hrdKorea), [포함된 MIT 고지](licenses/ieip-oracel-jsp-practice.MIT.txt).
- 세 Eclipse 프로젝트의 주 `src/main/webapp`에 있는 JSP·JS·SQL 중심으로 이식했다. 과거 중첩 실습 사본, WAR/ZIP, Oracle 드라이버 JAR, Tomcat 로컬 설정, 로그·개인 환경 설정은 넣지 않았다.
- 원본의 JDBC 연결값을 브라우저 전용 기본값으로 바꿨다. 공개 예제에는 연락처와 주소로 보이는 원본 샘플을 그대로 복제하지 않고 분명한 가상 값으로 바꿨다.
- 일정 예제는 실제 동작하던 폼 구조와 테이블을 바탕으로 누락된 페이지·등록 결과를 보완했다. 원본 `Practice0609`의 SQL에는 확인용 SELECT와 테이블 삭제 명령이 함께 있었다. 자동 초기화에는 CREATE TABLE과 INSERT만 포함했다. 날짜는 명시적으로 `TO_DATE`로 표현하고, 매출 테이블은 교육용 엔진의 복합키 처리 차이를 피해 유일한 매출번호를 단일 기본키로 썼다.
- JSP include는 같은 웹 루트 아래 파일을 지원한다. `<%@ include %>`는 번역할 때 붙이고, `<jsp:include>`는 실행 중 경로 또는 Java 표현식으로 별도 JSP를 실행한다. 전체 Servlet/JSP 호환이나 외부 Servlet/JDBC JAR을 보장하지 않는다. [가상 파일시스템](WEB-VFS.md)을 참고한다. 기존 `StudentWeb`의 `/app/` 경로는 유지하고 다른 프로젝트는 `/app/프로젝트명/`으로 분리했다.
- 한 브라우저의 기존 SQL 엔진을 이용하되 각 템플릿 복사본의 테이블 이름을 분리한다. 이는 교육용 데이터 충돌 방지이며 서로 다른 사용자에 대한 인증 경계가 아니다. DB가 일부만 남아 있으면 자동 삭제·덮어쓰기를 하지 않는다. **새 예제 복사본**으로 계속할 수 있다.

## 개발·검증

```sh
python3 tools/build-examples.py /path/to/pinned/clean/ieip-oracel-jsp-practice
npm test
npm run verify:examples:jvm
npm run build
npm start
# Playwright가 설치된 환경에서:
npm run verify:examples:browser
```

JVM 검증은 임시 DB에 실제 host JAR, ECJ, 생성 서블릿과 JDBC를 실행한다. 운영 서비스나 외부 Oracle은 사용하지 않는다. 브라우저 검증은 카탈로그, 새 복사본, Ctrl+F11, 상대 링크, 일정 POST와 복사본 분리, 쇼핑몰 조회, 기존 StudentWeb 경로를 검사한다.

CDN에 접근할 수 없는 경우에만, 직접 만든 로컬 검증 빌드를 대상으로 `PTC_NATIVE_QA=1 npm run verify:examples:browser`를 실행할 수 있다. Chromium UI는 그대로 사용하고 JVM 호출만 동일 host JAR의 로컬 JVM 실행에 연결한다. 이는 Wasm 기동을 검증하지 않으며 애플리케이션에서 사용하는 설정도 아니다. `CHROMIUM_PATH`로 이미 설치된 브라우저 실행 파일을 지정할 수 있다.
