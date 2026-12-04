/* Generated from docs/INTEGRATED-HISTORY.md. */
export const history = {
  "ko": [
    [
      "h2",
      "문제와 설계"
    ],
    [
      "p",
      "Java, SQL, JSP 실습을 하나의 브라우저 작업공간에 모으는 교육용 프로젝트다. 정적 ES 모듈과 복사 빌드, CheerpJ 기반 JVM 및 교육용 호환 엔진을 조합한다. 실제 Oracle 또는 Tomcat 서버 전체를 제공한다는 뜻은 아니다."
    ],
    [
      "h2",
      "초기 구현과 변화"
    ],
    [
      "p",
      "고정 원본 ebfd57e4b6096450ead4bfb200655e35e2ff507d의 2026-11-22~2026-11-25 커밋 25개를 목록으로 확인했다. 초기 작업공간 이후 하위 경로 로딩과 세션·웹 미리보기 개선, 문서 정리가 이어졌다. PR #1은 JSP 실습 예제, PR #2는 가상 웹 파일시스템과 모바일 UI, PR #3은 Swing/AWT 별도 실행 화면, PR #4는 Silent Night 예제다. 네 PR의 변경 경로와 병합을 확인했으나 모든 부모별 diff의 의미 검토는 남아 있다."
    ],
    [
      "h2",
      "실행과 저장의 경계"
    ],
    [
      "p",
      "project.js는 localStorage 작업공간과 프로젝트별 예제 테이블 이름 분리를 구현한다. web-project.js는 프로젝트 내부 경로 및 공개 파일 필터를 검사하며 스냅샷을 sandbox iframe으로 감싼다. desktop-protocol.js는 별도 origin과 입력 크기 및 리소스 경로 검사를 정의한다. 이는 보안 감사나 실제 DB 영속성·완전 격리의 증명이 아니다."
    ],
    [
      "h2",
      "UX와 실제 자산"
    ],
    [
      "p",
      "고정 원본의 스크린샷 6장과 겨울 엽서 미리보기 1장을 직접 확인했다. Java 화면은 탐색기·편집기·Outline·Console을 배치하며 오류는 Problems에 나타난다. SQL 화면에는 쿼리와 결과 표, JSP 화면에는 가상 웹 브라우저가 있다. 다크 테마는 구문 강조와 패널 색상을 바꾸고 겨울 예제는 눈 내리는 트리 엽서를 보여 준다. 현재 실행 검증이 아닌 저장된 역사적 이미지다."
    ],
    [
      "h2",
      "실패와 회복"
    ],
    [
      "p",
      "2026-11-25 커밋에는 공개 화면의 저장소 배지를 제거한 이력이 있다. 표시 기능보다 공개 범위 보존을 우선해야 한다는 교훈이다. 이번 Git clone은 DNS 오류로 실패하여 원본 전체 빌드와 JVM·실시간 제품 회귀 시험을 완료하지 못했다."
    ],
    [
      "h2",
      "문서 시스템"
    ],
    [
      "p",
      "한영일 원천을 하나의 MD로 관리하고 정적 HTML과 TSX 데이터를 생성한다. 제품의 기존 정적 빌드에 연결하되 제품 런타임을 React로 전환하지 않는다. 현재 개발기는 부분 조사이며 최종 안전성이나 전체 품질 인증이 아니다."
    ]
  ],
  "en": [
    [
      "h2",
      "Problem and design"
    ],
    [
      "p",
      "This educational project combines Java, SQL and JSP exercises in one browser workspace. Static ES modules and a copy build are combined with a CheerpJ-based JVM and educational compatibility engines. This does not mean a full Oracle or Tomcat server is provided."
    ],
    [
      "h2",
      "Early implementation and evolution"
    ],
    [
      "p",
      "The commit listing at frozen source ebfd57e4b6096450ead4bfb200655e35e2ff507d contains 25 commits dated 2026-11-22 to 2026-11-25. After the initial workspace came subpath loading, session and web preview improvements, and documentation. PR #1 adds JSP exercises, PR #2 virtual web files and mobile UI, PR #3 a separate Swing/AWT display, and PR #4 the Silent Night example. Merges and changed paths of the four PRs were checked; semantic review of every parent diff remains."
    ],
    [
      "h2",
      "Execution and storage boundaries"
    ],
    [
      "p",
      "project.js implements a localStorage workspace and namespacing of example table names by project. web-project.js checks project-relative paths and public file filters and wraps snapshots in a sandbox iframe. desktop-protocol.js defines a separate origin and checks input size and resource paths. This is not a security audit or proof of database persistence or complete isolation."
    ],
    [
      "h2",
      "UX and actual assets"
    ],
    [
      "p",
      "Six screenshots and one winter postcard preview from the frozen source were viewed directly. Java places the explorer, editor, Outline and Console together, with errors in Problems. SQL displays a query and result table; JSP has a virtual web browser. Dark mode changes syntax highlighting and panel colors, while the winter example shows a snowy tree postcard. These are stored historical images, not current runtime verification."
    ],
    [
      "h2",
      "Failure and recovery"
    ],
    [
      "p",
      "A 2026-11-25 commit records removal of a repository badge from the public interface. Preserving visibility boundaries takes priority over decoration. This run's Git clone failed on DNS resolution, preventing a full source build, JVM and live product regression tests."
    ],
    [
      "h2",
      "Documentation system"
    ],
    [
      "p",
      "One Markdown source holds Korean, English and Japanese and generates static HTML and TSX data. It connects to the existing static build without migrating the product runtime to React. This history is a partial investigation, not final safety or overall quality certification."
    ]
  ],
  "ja": [
    [
      "h2",
      "課題と設計"
    ],
    [
      "p",
      "Java、SQL、JSP の演習を一つのブラウザー作業環境にまとめる教育用プロジェクトである。静的 ES モジュールとコピービルド、CheerpJ ベースの JVM、教育用互換エンジンを組み合わせる。Oracle や Tomcat の完全なサーバーを提供するという意味ではない。"
    ],
    [
      "h2",
      "初期実装と変遷"
    ],
    [
      "p",
      "固定原本 ebfd57e4b6096450ead4bfb200655e35e2ff507d で 2026-11-22 から 2026-11-25 のコミット 25 件を一覧で確認した。初期環境の後、サブパス読み込み、セッションとウェブプレビューの改善、文書整備が続いた。PR #1 は JSP 演習、PR #2 は仮想ウェブファイルとモバイル UI、PR #3 は Swing/AWT の別画面、PR #4 は Silent Night の例題である。四つの PR のマージと変更パスを確認したが、全親差分の意味の確認は残っている。"
    ],
    [
      "h2",
      "実行と保存の境界"
    ],
    [
      "p",
      "project.js は localStorage の作業環境と例題のテーブル名のプロジェクト別分離を実装する。web-project.js はプロジェクト内パスと公開ファイルのフィルターを検査し、スナップショットを sandbox iframe で包む。desktop-protocol.js は別 origin と入力サイズおよびリソースパスの検査を定義する。セキュリティ監査や DB の永続性・完全な隔離の証明ではない。"
    ],
    [
      "h2",
      "UX と実際の資産"
    ],
    [
      "p",
      "固定原本のスクリーンショット 6 枚と冬の絵はがきプレビュー 1 枚を直接確認した。Java 画面はエクスプローラー、エディター、Outline、Console を配置し、エラーは Problems に表示する。SQL 画面にはクエリと結果表、JSP 画面には仮想ウェブブラウザーがある。ダークモードは構文強調とパネルの色を変え、冬の例題は雪の降るツリーの絵はがきを示す。保存された過去の画像であり、現在の実行検証ではない。"
    ],
    [
      "h2",
      "失敗と回復"
    ],
    [
      "p",
      "2026-11-25 のコミットには公開画面のリポジトリバッジを削除した記録がある。装飾より公開範囲の維持を優先する必要がある。今回の Git clone は DNS 解決エラーで失敗し、原本全体のビルド、JVM と製品のライブ回帰試験は完了していない。"
    ],
    [
      "h2",
      "文書システム"
    ],
    [
      "p",
      "韓国語・英語・日本語を一つの Markdown で管理し、静的 HTML と TSX データを生成する。製品ランタイムを React に移行せず既存の静的ビルドに接続する。本記録は部分調査であり、最終的な安全性や品質全体の認証ではない。"
    ]
  ]
} as const;
export type Locale = keyof typeof history;
