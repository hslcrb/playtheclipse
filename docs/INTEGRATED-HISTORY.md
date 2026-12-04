# PlayTheClipse — 통합 개발기 / Integrated history / 統合開発記録
## ko
### 문제와 설계
브라우저에서 Java, SQL, JSP 실습을 한 작업공간에 모으는 교육용 프로젝트다. 기존 코드는 ES 모듈과 정적 사이트 복사 빌드를 사용한다. React 전환 대신 독립 문서 생성을 선택했다.
### 구현과 변천
project.js는 localStorage에 프로젝트를 보관하고 예제의 테이블 이름을 프로젝트별로 구분한다. PR #1은 JSP 실습 예제, PR #2는 가상 웹 파일시스템과 모바일 작업공간, PR #3은 Swing/AWT 별도 실행 화면, PR #4는 겨울 엽서 예제를 추가한 것으로 커밋 메시지에 기록된다.
### 경계와 한계
web-project.js의 프로젝트 경로 검사와 비공개 경로 필터, desktop-protocol.js의 별도 origin 및 입력 크기 검사는 실제 코드에서 확인했다. 전체 런타임 격리나 데이터 영속성의 보안 보증은 아니다. CSS는 Eclipse 스타일의 라이트/다크 토큰을 정의한다. 이미지 실물과 전체 부모별 diff는 아직 미검증이다.
### 검증
원본 checkout은 DNS 오류로 실패했다. 전체 제품 빌드와 브라우저 시험은 미검증이다. 이 기록은 부분 조사이며 완성 판정이 아니다.
## en
### Problem and design
An educational browser workspace combines Java, SQL and JSP exercises. Existing code uses ES modules and a static copy build. Independent documentation generation avoids migrating the application to React.
### Implementation and evolution
project.js stores projects in localStorage and namespaces example table names by project. Commit messages describe PR #1 as JSP exercises, PR #2 as virtual web files and mobile workbench, PR #3 as separate Swing/AWT display, and PR #4 as a winter postcard example.
### Boundaries and limitations
Source inspection confirms project path checks and private path filtering in web-project.js, plus separate origins and bounded input checks in desktop-protocol.js. This does not certify runtime isolation or data persistence security. CSS defines Eclipse-style light and dark tokens. Visual assets and all parent diffs remain unverified.
### Verification
Original checkout failed due to DNS resolution. Full product build and browser tests remain unverified. This is a partial investigation, not a completion verdict.
## ja
### 課題と設計
Java、SQL、JSP の演習をブラウザー内の作業環境にまとめる教育用プロジェクトである。既存コードは ES モジュールと静的コピーによるビルドを採用する。React への移行を避け、独立した文書生成を選択した。
### 実装と変遷
project.js は localStorage にプロジェクトを保存し、例題のテーブル名をプロジェクトごとに分離する。コミットメッセージによると PR #1 は JSP 演習、PR #2 は仮想ウェブファイルとモバイル環境、PR #3 は Swing/AWT の別画面、PR #4 は冬の絵はがき例題を追加した。
### 境界と制約
web-project.js のパス検査と非公開パスのフィルター、desktop-protocol.js の別 origin と入力サイズ検査をコードで確認した。実行環境の隔離やデータ永続性の安全性を保証するものではない。CSS は Eclipse 風のライト・ダークトークンを定義する。画像の実物と全親差分は未検証である。
### 検証
原本の checkout は DNS エラーで失敗した。製品全体のビルドとブラウザー試験は未検証である。本記録は部分調査であり、完了判定ではない。
