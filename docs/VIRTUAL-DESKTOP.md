# 브라우저 안의 Java 가상 데스크톱

PlayTheClipse 편집기 안에 Swing·AWT 프로그램의 창을 띄운다. 데모는 창 안에 이름을 입력하고 버튼으로 문구를 바꾸거나 두 번째 Swing 대화상자를 여는 Java 프로그램이다. UI를 HTML로 다시 베끼는 방식이 아니다. 기존 ECJ가 소스를 JAR로 만들고 [CheerpJ 가상 디스플레이](https://cheerpj.com/docs/reference/cheerpjCreateDisplay)가 Swing/AWT 창을 그린다.

## 열기 · 나가기

- 첫 화면 **가상 데스크톱** 또는 **Run → Swing Desktop Demo**. 작업공간에 수정할 수 있는 **SwingDesktop** 프로젝트가 생긴다. 다시 열어도 같은 이름의 소스를 덮어쓰지 않는다.
- **Run → Run in Virtual Desktop**은 Java 파일에 명시적으로 적용된다. main에 Swing/AWT GUI 소스가 보이면 일반 **Run**도 이 화면을 고른다. GUI 라이브러리가 다른 클래스에서만 등장하면 명시적 메뉴를 쓰면 된다.
- 소스로 돌아가도 실행 중인 창은 남는다. **Window → Show View: Virtual Desktop** 으로 돌아오고 **Java 앱 중지** 또는 가상 데스크톱 탭 닫기로 해당 브라우저 세션을 종료한다.
- 일반 Java CLI, SQL 및 JSP는 기존 실행 큐·데이터를 이용한다. 오래 떠 있는 창이 그 큐를 잡지 않는다.

## 가상 컴퓨터의 경계

```mermaid
flowchart LR
  A["워크벤치 · Java 8 원본"] --> B["ECJ · classes.jar (컴파일 큐 안에서 복제)"]
  B --> C["별도 사이트에서 격리된 가상 데스크톱 프레임"]
  A --> |"선택 프로젝트의 리소스 · /str/project/"| C
  C --> D["CheerpJ Java 8 · Swing/AWT 디스플레이"]
```

워크벤치와 실행 프레임은 다른 웹 오리진이다. 운영에서는 `lab.playtheclipse.rhee.life`와 `playtheclipse.pages.dev`가 그 두 역할을 맡고, GitHub Pages의 워크벤치도 Pages 쪽 실행 프레임을 쓴다. 프레임은 실행 요청을 보낸 창과 오리진, 세션용 난수를 확인한다. 샌드박스에서 팝업·상위 페이지 이동을 허용하지 않고 시스템 클립보드 대신 Java 클립보드를 쓴다. 데스크톱에 파일 선택 권한을 요청하지 않는다.

선택된 프로젝트의 경로가 안전한 일반 리소스만 읽기 전용 `/str/project/`에 올린다. 최대 JAR 8 MiB, 리소스 128개/2 MiB. 앱에는 별도 가상 파일 공간을 제공하지만 실제 PC의 OS, 홈 디렉터리, 설치된 응용 프로그램이나 외부 JAR/JNI를 직접 실행하는 환경은 아니다. 독립 런타임 사이에 IDE의 SQL/JSP 데이터가 자동 공유되지 않는다.

## 개발과 테스트

```sh
npm test
npm run build
# 터미널 두 개에서 각각
npm start
npm run start:desktop
# Playwright/Chromium 준비 후
npm run verify:desktop
```

CDN 접근이 막힌 환경에서는 로컬 빌드에만 `PTC_DESKTOP_BRIDGE_QA=1 npm run verify:desktop`를 실행할 수 있다. 이 검증은 실제 ECJ로 Swing 소스를 컴파일한 다음 Chromium에서 교차 오리진 JAR 전달, 가상 디스플레이 API 호출과 중지를 확인한다. 렌더러 대역을 사용하므로 실제 Swing 픽셀과 터치 입력을 검증한 것은 아니다.
