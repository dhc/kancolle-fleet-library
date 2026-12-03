# 作業進捗

最終更新: 2026-12-04。再開時は本書と`git status --short`、`git diff`、`git log -5 --oneline`、実際の試験結果を照合し、未完了作業から継続する。当初の要求仕様・設計方針を変更しない。

## 現在の開発フェーズ

Phase 5: 受入準備は承認済みで、実環境での受入を優先して進行中。開始時HEADはf057b35、前回の準備文書・Linux再現ファイルの未コミット差分と本書を照合済み。受入準備・操作票・非阻害残課題台帳をcommit 5091a56としてorigin/mainへpush済み。公開workflowは起動しない。

本番SQL適用、OAuth設定変更、リポジトリPublic化、Pages実公開は未承認で実行禁止。Phase 5の本番変更・公開は未着手。今回の変更はローカルの受入準備として記録する。

## 完了済みタスク

- 今回: f057b35の隔離Linux（Ubuntu24.04.5／Node24.14.0／npm11.9.0／Playwright1.65.2）でunit63・UI54・模擬クラウド24、型・build・master／licensesチェックが成功。コンテナexit0、公開ポート・本番接続・workflow起動なし。
- 今回: scripts/linux/Dockerfile／check.shで再現可能にし、証跡をtest-results/linux-f057b35へ保存（Git対象外）。Windowsのnode_modulesや.env.localは搬入しない。
- 今回: 読み取り専用supabase/checks/pre-migration.sqlをローカル実DBで検証。既存物を検出してROLLBACK。本番未実行。
- 今回: docs/phase-5-acceptance.mdへOAuth単独／保存受入の分離、最優先PC→実iPhone→別アカウント、限定HTTPS、DB／backup、Private配信条件・ライセンス方針、実測／未確認／個別承認表を記録。README・計画へ反映。
- 今回: Tailscale CLI導入済み、Running・本人Online・MagicDNS有効・Serve設定なしを確認。ループバックpreviewの追加許可Host=200／無関係Host=403を確認。HTTPSは未開通。
- 今回: 実アプリから実Googleアカウント選択へ到達。実戻り先要求は127.0.0.1:5173＋base、Google callbackは設定Supabaseの/auth/v1/callbackを確認。認証画面はユーザーへ引継ぎ、state・アカウント情報・tokenは記録しない。
- 今回: docs/acceptance-operator.mdにユーザーの操作順・結果票、docs/backlog.mdに非阻害残課題を記録。
- 今回: 受入準備一式を5091a56としてpush成功。GitHub connectorで同commitのpush起動Actionsが0件であることを確認。公開workflowは起動していない。
- 今回: 手動限定workflow検証2件成功、ステージ済み／履歴129 blobの秘密情報パターン監査成功。migrationのworking／Git双方のSHA-256が操作票記載値と一致することを確認。

以下はPhase 4までの完了済み記録。

- AGENTS、README、要求仕様、設計、開発計画、Phase 1〜3記録を参照し、R01〜R15の対応／試験／制限をdocs/phase-4.mdへ記録。
- Chromium／Firefox／WebKit × PC1280px／スマホ375pxの試験設定、100／500件性能試験を追加。
- ログアウトの後処理完了前のアカウント操作競合を修正。アカウント操作を処理完了まで無効化し、遅延logout試験を追加。
- 原本と編集後の両形式を実作戦室／制空権シミュレータで確認する明示実行専用試験を追加。全艦隊を明示選択すれば欠番も表示される。途中の選択不足を非互換と誤認した記述は訂正済み。
- 手動workflow_dispatch＋main＋DEPLOY_PAGES限定のPages workflow。push起動・Pages自動有効化・SQL適用なし。公開値検証、Pages URL照合、SHA固定・最小権限。未起動。
- runtime12依存のMIT／0BSD通知を生成・同梱し画面からリンク。公開前のGit秘密情報パターン監査とworkflow構造試験を追加。
- README、開発計画、Phase 4記録に公開変数・SQL・OAuth照合・初回公開・確認・復旧・ユーザー作業を記載。READMEへ継続／再開方針も追加。

## 実装途中のタスク

- 2026-12-04: ユーザーが実Googleログインを実施。元URLへの復帰・画面上のログイン表示・AIによる再読込後の維持を確認し、PCのOAuth単独確認は成功。token交換のHTTPログは取得していない。クラウド読込エラーが残り、編成追加は無効。DB未適用と断定せず、本番SQL適用前の確認を次に行う。保存・移行・復元は未実施。
- HTTPS開通は承認待ち。TailscaleはRunning／本人Online／MagicDNS有効／既存Serveなし。実DNS名はCLIから再取得し、Gitへ個人端末名を固定しない。
- 本番SQLは未承認。既存物・backupをユーザーの管理画面で確認してから適用内容の個別承認へ進む。
- HTTPSの承認対象は、CLIから得た本人のMagicDNS URLの443を127.0.0.1:4182へ転送するtailnet内限定のServe。Funnel・OAuth変更・SQL・Pages公開は含めず、未開通。証明書等の未承認設定要求があれば止める。

## テスト実施状況

- npm test: 63件成功。Phase 1〜3回帰・実PostgreSQL migration／RLS・公開設定を含む。
- typecheck／build成功。master:check／licenses:check成功。
- ローカルUI54件、模擬クラウドUI24件、実ローカルAPI UI6件成功（3エンジン両幅）。
- 直接HTTP APIのanon／2ユーザー権限・RLS・原子的rollback・revision・cascade成功。実ローカルSDK4件成功。
- 401応答注入時の下書き保持・保存済みデータ無変更、通信abort・500・競合・復元失敗・JWT refresh・logout／切替分離を確認。
- 実外部サイト8件成功。合成2形式×原本／Lv編集後×作戦室v1.12.8／制空権シミュレータv2.55.2。艦娘・Lv・ドラム缶・機銃の表示。全形式・基地航空隊の網羅ではない。
- 100／500件の全12性能条件成功。PC・スマホ幅の画像を目視し、横はみ出しなし。
- npm audit: 最終ネットワーク許可環境で既知脆弱性0件。制限環境の接続失敗は成功扱いにせず再実行。
- security:repo: 新規ファイルを含む履歴／index119 blobのパターン監査成功。
- .env.exampleの公開接続値でrelease-config検証と公開build成功（dist/release-check、Git対象外）。本番への通信・設定変更はしていない。

## 既知の問題・未着手タスク

- R03・R10の基地航空隊表示／編集は未実装、JSON保持・出力のみ。任務周期の未確認分類・遠征B4とともに、ユーザー承認済みの初期公開の非阻害残課題としてdocs/backlog.mdで管理。全要求実装済みとは扱わず、今回追加しない。
- PCの実Googleログイン復帰・再読込維持は2026-12-04確認済み。本番redirect許可リスト全体、HTTPS URLでのOAuth、本番DB設定、実スマートフォン／Safari、実OS clipboard／モバイルダウンロード、公開URL／Actions Linuxランナーは未確認。
- 本アプリ自身のLICENSEは未設定。Public化前にユーザーが配布方針を決める。秘密情報パターン監査は個人データや全秘密の検出保証ではなく、人の履歴レビューも必要。
- 外部ツールの追加形式・基地航空隊／連合情報・再出力保持、本番ネットワーク／低性能端末の性能は未確認。
- 各UI試験群はViteの同一プロジェクトpreview保護があるため順番に実行。制限環境のFirefox Target crashedは通常権限で解消した。試験失敗はPhase 4記録に原因と修正を記載。

## 次に実施すべき作業

1. 再開時はgit logとorigin/main（受入準備成果物5091a56＋本書更新）／ローカル差分／本書を照合。受入準備のLinux成功を実Google・実iPhone・本番・Actions deployの成功へ読み替えない。
2. ユーザーが実URL／限定HTTPS方式・Private配信条件・ライセンス方針を確認。HTTPS開通とOAuth許可URL変更が必要なら各内容を確認し承認する。PCのローカルURLでのOAuth単独確認は完了。HTTPS URLでの実OAuthと実スマートフォンは未確認。
3. 本番の既存物・backup／復旧可能性をユーザーが確認してから、対象projectとSQLの適用を個別承認。SQL未適用の保存試験は行わない。
4. SQL適用後、PC登録→実iPhoneの同一アカウント目的逆引き・参照・実コピー→別アカウント不可視を最優先で受入。結果を記録する。
5. 本番SQL・OAuth変更・Public化・Pages公開はそれぞれ個別承認まで行わない。既存公開workflowを起動しない。基地航空隊等を追加しない。

ローカル結合の再現はPhase 3記録を参照。Supabase status全文には生成秘密値があるので表示・保存せず、API_URL／PUBLISHABLE_KEYだけ変数で受けLOCAL_SUPABASE_URL／LOCAL_SUPABASE_ANON_KEYへ一時設定する。試験はloopback以外を拒否。秘密鍵・DBパスワードは不要。
