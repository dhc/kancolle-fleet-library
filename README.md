# 艦これ編成ライブラリ / kancolle-fleet-library

編成をフラットに保存し、海域・任務・遠征の複数ラベルから取り出す個人制作の非公式Webアプリ。PC・スマートフォン対応、日本語UI。Logbookやシミュレーターではなく、登録・参照・再利用を目的とする。

## 編成を探す・登録する

PCでは目的、編成一覧、詳細を並べて表示します。スマートフォンでは「詳細を閉じる」で元の一覧に戻ります。海域・任務・遠征を選んで「＋ 追加」を押すと、その目的のラベルが付きます。

JSONを貼り付けるか、クリップボードやファイルから読み込みます。保存対象を選び、必要に応じて編成名・ラベル・メモを変更します。URLもメモに入力できます。バックアップと復元は「全編成」の「管理・設定」から開けます。

## 公開時の状態（2026-12-04）

Phase 1〜4とPhase 5の主要実環境シナリオは承認済み。初期リリースに向けた基本機能の実装を完了し、公開準備へ移行した。**リポジトリはユーザー操作でPublic化済み（GitHub API確認、2026-12-04）。GitHub Pagesは[公開済み](https://dhc.github.io/kancolle-fleet-library/)（個人利用の先行リリース）、アプリ自身はMITライセンス（Copyright (c) 2026 dhc）。** MITライセンスはユーザー承認済み。ユーザーの明示承認後にRun #2で初回公開成功。公開先の実スマートフォンでGoogleログイン・既存データ・3目的逆引き・構成参照・JSONコピー貼付・ログアウトをユーザー確認済み。PCの公開先確認は後日実施、未確認として維持。

PCで実編成JSONを登録し、海域1-1・任務あ号・遠征長距離練習航海を付与、再読込後の保持を確認。限定HTTPS上の実iPhoneで同一Googleアカウントから3目的で逆引き・艦娘装備参照・JSONコピーと実貼付をユーザーが確認した。A再ログイン後の保持も確認済み。**別Google Bによる本番データ分離試験は未実施。個人利用開始は妨げず、一般公開前に確認する。** 全要求・全本番障害試験が完了したという意味ではない。

本番SQLは個別承認後に適用済み。Tailscale Serveの限定HTTPSと、Supabaseへの当該Redirect URL追加も個別承認後に完了した。初回SQLを再実行しない。詳細は[Phase 5結果](docs/phase-5-acceptance.md)、[本番適用記録](docs/production-migration.md)。

## できること

- 「＋追加」→「JSONなしでメモを登録」から、記事URLやメモだけでも保存できる。タイトル・任意ラベルを付けて後から検索・編集でき、ライブラリ全体のバックアップ対象にも含まれる。簡易登録からも利用可能（2026-12-25公開済み）。

- 航海日誌拡張版・kcanotifyのデッキビルダーv4 JSONを貼付／ファイル入力し、艦隊を個別またはセットで保存。
- 未分類保存、複数ラベル、目的画面からのラベル自動付与、全文検索、編集・複製・削除、メモ（URLを含む）。
- 艦娘・装備を参照し、軽微に編集してJSONをコピー／出力。未知項目、欠番、値の型を保持し、i4を推測でixへ変換しない。
- Google OAuthとSupabase本人用ライブラリ。認証・保存失敗・revision競合を表示し、アカウント変更時に画面・キャッシュを分離。
- 全ライブラリJSONバックアップ・明示復元・IndexedDBからの明示移行。既存ローカルデータの自動送信・削除なし。

接続情報がなければローカル試作として動く。クラウドを使う場合は`.env.example`の公開可能値を`.env.local`またはbuild環境に設定する。管理者キー・DB password・OAuth secretは不要。クラウド取得失敗をローカルの空ライブラリへ暗黙切替しない。

## 制限と残課題

編成セット内の艦隊は、詳細→「編成を編集」→「艦娘・装備を軽微に編集」→「第○艦隊を削除」で下書きから削除し、「変更を保存」で確定できる。保存前は編集取消で戻せる。少なくとも1艦隊を残し、関連不明な艦隊外メタデータがある場合は削除不可（2026-12-18 Pages反映済み）。

入力はv4のみ、最大1 MiB、深さ32・総ノード50,000、艦位置s1〜s24・装備位置i1〜i24とix。JSONの意味的な値・型・位置は保持するが、空白・キー順は保持しない。未知の艦隊外情報があれば部分出力を抑止することがある。

基地航空隊の表示・編集は未実装（原本保持）。任務周期の一部と遠征B4の区分は未確認で推測分類しない。これら3件は承認済みの[初期公開を妨げない残課題](docs/backlog.md)。ゲーム計算・自動最適化・オフライン編集・公開共有機能は対象外。

実iPhoneでの編集・競合・通信断・バックアップ復旧、実編成の全フィールド比較、別Google Bの本番分離、Pages実URL上の動作は未確認。既存の合成データ試験・ローカル試験と区別する。

## 起動・試験

React + TypeScript + Vite、Supabase SDK。Node.js 22.12以上（検証24.14.0）、npmを使う。

```sh
npm ci
npm run dev
```

既定URLは`http://127.0.0.1:5173/kancolle-fleet-library/`。スマートフォン自身のlocalhostは開発PCを指さない。限定HTTPSの利用手順は[受入操作票](docs/acceptance-operator.md)。ローカルIndexedDBはoriginごとに別領域。

```sh
npm test
npm run typecheck
npm run build
npm run master:check
npm run licenses:check
npm run security:repo
npm audit --audit-level=moderate
npm exec playwright install chromium firefox webkit
npm run test:ui
npm run test:ui:cloud
```

UI試験は専用ブラウザ領域・previewで実行する。試験群は順次実行し、実利用中のpreviewと同じdistを上書きしない。証跡はGit対象外のtest-resultsへ保存する。

今回の再確認: unit63件、型を含むbuild、マスター整合性、runtime12依存の通知整合性、Git履歴の秘密情報パターン検査成功。npm auditは脆弱性0件。今回UI試験は再実行していない。

既存結果: Chromium／Firefox／WebKit × PC1280px／スマホ375pxのUI54件・模擬クラウド24件、ローカル実Supabaseの直接API／2ユーザーRLS・SDK4件・API UI6件、外部実サイト8件、100／500件の合成編成性能確認。f057b35の隔離Linuxでもunit63・UI54・模擬24等が成功。条件と限界は[Phase 4](docs/phase-4.md)・[Phase 5](docs/phase-5-acceptance.md)。

外部サイト試験は合成JSONで明示実行する。ローカルAPI試験の設定・再現方法は[Phase 3](docs/phase-3.md)、Linux再現はscripts/linux/参照。本番へ結合試験を向けない。

## バックアップ・移行

通常の登録フォームは保存成功または「登録を取り消す」の確認後に閉じ、次回は空欄で開く。保存失敗や取り消し確認のキャンセルでは入力を保持する（2026-12-18 Pages反映済み）。

PWAの簡易登録も保存後は空の入力欄へ戻る。前回のクリップボードが再表示されないよう起動時の自動読込は行わず、「クリップボードから読み込む」で明示取得する。

「バックアップ・復元・ローカルデータ移行」から本人の全ライブラリを保存する。上限500件・32 MiB。復元は全件検証し、既定は同IDスキップ。別ID複製・同ID置換は明示選択で、失敗・競合時はバッチ全体中止。元originのIndexedDBは自動移行・削除しない。別originなら元画面でバックアップして明示復元する。日常保全・障害復旧・更新・Tailscale終了は[運用手順](docs/operations.md)。

## 公開準備・ライセンス

[公開準備と判断事項](docs/release-readiness.md)にプラン・Private／Public・ライセンス・ユーザー作業を整理した。通常のPagesはPrivateソースでもサイト自体は公開される。Pages source=GitHub Actions、公開Variables2件、main限定の配信環境とActions実稼働を確認済み。契約プラン自体は未確認。

[Pages workflow](.github/workflows/pages.yml)は手動dispatchのみ、mainと確認文字列DEPLOY_PAGESが必要。pushでは公開しない。公開値はActions Repository VariablesのVITE_SUPABASE_URL／VITE_SUPABASE_PUBLISHABLE_KEYから埋め込む。予定URLは`https://dhc.github.io/kancolle-fleet-library/`。初回公開は[Run #2](https://github.com/dhc/kancolle-fleet-library/actions/runs/47231821910)で成功（unit63・UI54等）。

マスターは固定SHAの上流を再利用し、通常buildでネットワーク取得しない。`npm run master:check`で照合、更新時だけ`npm run master:update`を使う。最新版追随は`--refresh-sources`の差分・出典・ライセンスをレビューする。上流MITとruntime MIT／0BSD通知はpublic/licenses/に同梱。アプリ自身はMITライセンス（[LICENSE](LICENSE)、Copyright (c) 2026 dhc）。ゲーム運営・外部ツールとは無関係で、画像・音声再配布は対象外。

## 文書と継続

[要求仕様](docs/requirements.md)・[基本設計](docs/design.md)・[開発計画](docs/development-plan.md)、[AGENTS.md](AGENTS.md)に従う。Phase 1〜5の各記録を参照する。

[PROGRESS.md](docs/PROGRESS.md)をタスク完了・重要判断時に更新する。中断後は当初の指示・本書・仕様設計・進捗とgit status／diff／logを照合し、完了済みをやり直さず未完了から続ける。状況確認で止まらず作業と試験まで行い、未確認を成功扱いにしない。

初回公開の実行記録・未確認事項は[リリース記録](docs/initial-release.md)を参照。実スマートフォン確認後、Tailscale Serveと検証用Viteを終了済み。停止後もPages HTTPS 200を確認。

詳細閲覧UIは[改善記録](docs/detail-ui.md)のとおり、1隻1行・艦情報と展開済み装備の左右配置へ調整済み。ユーザー承認後、1811983をRun #3でPages公開済み。


## PWA・編成の簡易登録

対応する Android Chrome ではホーム画面にインストールし、アプリアイコンをタップすると簡易登録が開きます。長押しすると「編成の簡易登録」または「通常の編成ライブラリ」を選べます。ブラウザではアプリ URL に `?action=quick-import` を付けて直接開けます。編成 JSON をコピーしてから開き、読み込み、必要ならラベルを付け、保存します。表示された名前で未分類のまま保存できます。コピーの読み込みが制限されている場合は、入力欄へ手動で貼り付けます。

Android の共有先に「艦これ編成ライブラリ」が表示される環境では、共有から直接確認画面を開けます。実機での確認手順は [Android 受入手順](docs/pwa-acceptance.md) に記載しています。
