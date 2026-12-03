# 作業進捗

最終更新: 2026-12-04。再開時は本書と`git status --short`、`git diff`、`git log -5 --oneline`、実際の試験結果を照合し、未完了作業から継続する。当初の要求仕様・設計方針を変更しない。

## 現在の開発フェーズ

Phase 5: 受入準備は承認済みで、実環境での受入を優先して進行中。開始時HEADはf057b35、前回の準備文書・Linux再現ファイルの未コミット差分と本書を照合済み。受入準備・操作票・非阻害残課題台帳をcommit 5091a56としてorigin/mainへpush済み。公開workflowは起動しない。

本番SQLは2026-12-04に個別承認に基づき適用済み。docs/production-migration.md参照。HTTPSのtailnet内限定開通は2026-12-04に個別承認・本人によるServe有効化を経て完了。PCの証明書検証付きHTTPS200を確認済み。限定HTTPSの完全URL1件のSupabase Redirect URLs追加も個別承認後に反映済み。その他のOAuth設定変更、リポジトリPublic化、Pages実公開は未承認で実行禁止。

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

- PCの実Google・本番SQL・登録・3ラベル・再取得、限定HTTPS開通と証明書検証付き200、Supabaseの限定HTTPS戻り先追加は完了。初回SQLやURL追加を再実行しない。
- 実スマートフォンで同じGoogle Aから海域・任務・遠征の3目的で逆引き、艦娘・装備の参照、JSONの実clipboard貼付までユーザーが成功を報告。Google Bの試験はユーザーに別アカウントがないため未実施。Aで再ログインして編成が残ることはユーザーが確認済み。
- previewは127.0.0.1:4182、Serveは本人MagicDNSのHTTPS443をそのpreviewへ転送するフォアグラウンド設定で稼働。再開時はstatusとHTTP／HTTPS応答を読み取り確認し、重複起動・設定reset・Funnel化をしない。
- Site URLと既存のGitHub／localhost戻り先は維持。Google Cloud設定・Public化・Pages公開は変更しない。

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
2. HTTPS開通とその完全URL1件のRedirect URLs追加は各々承認・反映済み。次にユーザーが実スマートフォンでTailscaleをONにし、Safariから限定HTTPSへアクセスして同じGoogle Aでログインする。設定変更の再承認・重複追加は不要。
3. 初回本番migrationは個別承認後に適用済み。適用記録・schemaと照合し、再実行しない。CLIのmigration履歴は操作していない。
4. PC登録・3ラベル・再取得は完了。実iPhoneの同一アカウント目的逆引き・参照・実コピー→別アカウント不可視を最優先で受入。結果を記録する。
5. 本番SQL・OAuth変更・Public化・Pages公開はそれぞれ個別承認まで行わない。既存公開workflowを起動しない。基地航空隊等を追加しない。

ローカル結合の再現はPhase 3記録を参照。Supabase status全文には生成秘密値があるので表示・保存せず、API_URL／PUBLISHABLE_KEYだけ変数で受けLOCAL_SUPABASE_URL／LOCAL_SUPABASE_ANON_KEYへ一時設定する。試験はloopback以外を拒否。秘密鍵・DBパスワードは不要。

## 2026-12-04 本番SQL前の確認途中

ユーザー提供のTable Editor画像で、publicスキーマに「No tables or views」、検索欄が空であることを確認した。fleets／fleet_labelsが一覧にないことは確認済み。ただし同名関数・型・索引・backup／復旧可能性までは未確認。画像や個人情報はリポジトリへ保存しない。

次はSQL Editorでpublicのfleet_read_snapshot／fleet_write_batch／fleet_deleteの同名関数件数をSELECTだけで確認する。これはmigration適用の承認ではない。関数件数の結果、残る既存物・backup確認後に本番SQL適用の個別承認を求める。HTTPS開通・OAuth変更・Public化・Pages公開も未承認のまま。

2026-12-04: ユーザーから、publicのfleet_read_snapshot／fleet_write_batch／fleet_deleteの同名関数件数が0と報告された。Table Editorの対象2表なしに加えて、3関数の同名物なしを確認。プロジェクトの新規作成／他用途の既存データ・backup／復旧可能性、単独型等の完全な事前確認は未完了。本番migration適用・HTTPS開通等の個別承認は引き続き得ていない。

2026-12-04: ユーザーは、本プロジェクトが編成ライブラリ用の新規専用で、他アプリや保護すべき既存編成データに使っていないことを肯定した。Googleログイン済みAuthユーザーは存在し得るが、migrationはAuthのデータを変更・削除しない。backup取得／復元検証済みとは扱わない。SQL適用の承認はこの肯定に含めない。

次は対象project fujrnqdtgjkgtpekgcyxと既存migration（2表・索引・RLS・3 RPC・権限設定）の適用について個別承認を求める。実行直前のmetadata確認で同名の表・型・関数等や既存データが見つかったら停止し、DROP／置換で解決しない。HTTPS・OAuth設定変更・Public化・Pages公開は引き続き別承認。

## 2026-12-04 本番migration適用の明示承認

ユーザーが2表・3関数・本人限定の権限設定を作成するSQL適用を「承認」と明示した。対象はfujrnqdtgjkgtpekgcyx（kancolle-fleet-library）、supabase/migrations/202612030001_fleet_library.sql（SHA-256: 6b48ec7b57e62116e3ccf3c750ddb7bc783bad7ae349c54afd5c62652ff2b3e5）。同名オブジェクト等の最終metadata確認に問題がなければ一度適用する。Authユーザーの変更・削除、HTTPS、OAuth変更、Public化、Pages公開は含まない。backup取得／復元確認済みとは扱わない。

確認用ブラウザのSupabase管理画面はsign-inのまま（アプリのGoogleログインとは別）。SQL未実行。ユーザーに管理画面へ通常の方法でログインしてもらい、その後既存metadata確認→承認済みSQL適用→RLS／権限／取得確認へ進む。秘密鍵・DB passwordは取得しない。

## 2026-12-04 本番migration適用完了

管理画面へユーザーがログインした後、適用直前に同名relation／type／functionが0件、必要ロールありをAIがmetadata SELECTで確認。承認済みファイルのSHA-256とエディター全文の一致を確認し、BEGIN〜COMMIT全体を一度実行してSuccessを確認した。2表の強制RLS・所有者policy・複合FK・直接DML拒否、3 RPC権限・invoker／definer・空search_pathを確認。公開キーのみの匿名HTTP読取は2表・read RPC全て401／42501で拒否。本人Aのアプリ一覧再読込が成功し、編成追加が有効になった。新規登録・更新・削除・復元は行っていない。

詳細はdocs/production-migration.md、再確認SQLはsupabase/checks/post-migration.sql。HTTPS／OAuth／Public化／Pagesは変更していない。次はPC登録、限定HTTPSの個別承認、実スマートフォン・別ユーザーの受入。既存のローカル試験を本番2ユーザー受入成功へ読み替えない。

## 2026-12-04 PCでの本番登録・3目的ラベル保存

ユーザーが編成共有JSONを読み込み、「受入確認-01」に海域1-1・任務あ号・遠征02の3ラベルを付けて本番クラウドへ保存した。ユーザーから詳細表示・エラーなしの報告を受け、AIも保存後の詳細・3ラベル・エラーなしを確認。編集ボタンがある非編集中の状態から再読込し、クラウド取得完了後も同じ編成名と3ラベルが残りエラーなしを確認した。実編成JSON・艦娘や装備の原本・email・user IDはGitへ保存しない。

PCの登録・分類・再取得は成功。実スマートフォンでの同一アカウント逆引き・構成確認・実コピー、Google Bの不可視性は未確認。TailscaleはRunning／本人Online／MagicDNS有効、既存Serveなしを再確認。HTTPSは未承認で開通していない。

HTTPS転送先の事前準備として公開接続値でbuild成功。localhost限定previewを127.0.0.1:4182で起動中（dev5173は継続）。実MagicDNS Hostだけを許可し、ループバックHTTPで許可Host200／未許可Host403を確認した。次の個別承認対象はtailnet内のHTTPS443→127.0.0.1:4182のみ。OAuth設定変更・SQL再適用・Public化・Pages公開・Funnelは含めない。証明書等の未承認設定要求があれば停止する。

## 2026-12-04 限定HTTPSの開通承認・有効化待ち

ユーザーが、提示した本人端末のMagicDNS URLをHTTPS443→127.0.0.1:4182へtailnet内限定転送することを「ok」と承認した。Funnel、OAuth設定変更、SQL再適用、Public化、Pages公開は含まない。開始前にTailscale接続・本人Online・MagicDNS有効・既存Serveなし、backend200を確認した。

`tailscale serve --https=443 http://127.0.0.1:4182`をフォアグラウンドで実行したが、tailnet側でServe未有効のため有効化待ちとなった。Tailscaleが提示する有効化ページを確認用ブラウザへ開くとsign-in画面だった。ユーザーに通常のTailscaleアカウントでログインしてもらい、その後の有効化画面の内容を確認する。現段階ではHTTPS開通成功・TLS証明書成功と扱わない。有効化URLのnode IDや認証情報はGitへ保存しない。

再開時は現在のServe待機プロセスとserve statusを確認し、重複起動や既存設定resetをしない。tailnet向けServeを超える権限・Funnel・証明書等の別設定が要求される場合は停止して内容を提示し、本人操作を待つ。

## 2026-12-04 限定HTTPS開通・OAuth戻り先の追加承認待ち

ユーザーがTailscaleへログイン後、管理画面に「Tailscale Serve is ready to use」と表示された。待機していたServeコマンドが成功し、本人MagicDNSのHTTPS443→127.0.0.1:4182をtailnet内だけに公開。serve statusのForeground TCP443 HTTPS／root Proxy設定を確認し、AllowFunnel設定なし。証明書検証を省略しないInvoke-WebRequestでHTTPS200、ブラウザでもアプリとGoogleログインボタン表示を確認した。前回の追加確認は利用上限による自動承認レビュー失敗で未実行だったが、ユーザーの継続指示後に同じ確認を再実行して成功した。

SupabaseのURL Configurationを読み取り確認。Site URLは既存GitHub Pages URL、Redirect URLsはそのGitHub URLとhttp://localhost:5173/の2件。新しい限定HTTPSのbase付きURLは未登録。設定は変更しておらず、この完全URL1件の追加だけを個別承認待ち。既存Site URL・既存2URL・Google Cloud設定は変更対象としない。実iPhoneの接続とHTTPSからの実Google往復・コピー・B不可視は未確認。

ブラウザ証跡はtest-results/https-acceptance/https-ready.jpgとoauth-before.jpg（Git対象外）。実DNS名はCLIから取得し、Gitへ固定しない。HTTPSはフォアグラウンドServeとpreview4182が動作している間だけ利用可能。再開時はserve statusとbackend応答を確認し、既存Serveのreset・Funnel化をしない。

## 2026-12-04 HTTPS戻り先の個別承認・追加完了

ユーザーが提示済みの本人MagicDNS origin＋/kancolle-fleet-library/の完全URL1件追加を「承認」。対象projectのURL Configurationで既存2件とSite URLを確認してからAdd URLで1件だけ追加・Save URLsを実行した。Total URLs=3、追加した完全URL、既存GitHub URL・http://localhost:5173/・Site URLの維持を確認済み。wildcardは使わず、Google Cloudや他設定は変更していない。

HTTPSからの実Google復帰と実スマートフォン受入はまだ未確認。次はスマートフォンのTailscale ON→Safariの限定HTTPS→同じGoogle Aでログインをユーザーへ案内する。実データ原本・email・認証情報はGitへ保存しない。

## 2026-12-04 実スマートフォンの海域逆引き確認

ユーザーは、限定HTTPSでスマートフォンからアプリに入れたと報告。海域1-1→受入確認-01を開き、艦娘・装備を確認する手順に対して「確認OK」と報告した。実機の本人操作による受入結果として海域逆引き・参照を確認済みにする。AIによる端末画面の直接観測やtoken取得はしていない。

残りは任務あ号・遠征02から同じ編成の逆引き、実スマートフォンのclipboard貼付、Google Bからの不可視性。HTTPS開通や戻り先追加をやり直さず、この未完了操作から継続する。

## 2026-12-04 実スマートフォンの3目的逆引き・コピー成功

ユーザーは海域1-1に続き、任務あ号から同じ編成を表示して「表示OK」、遠征02から表示して「OK」と報告した。さらに編成詳細のJSONをコピーし、スマートフォンの本人用メモ等へ貼り付ける手順に「OK」と報告。本人の実機操作による結果として、3目的逆引き・構成参照・実clipboard貼付を成功と記録する。原本JSONとコピー結果の全フィールド比較は実施しておらず、完全一致の実測成功とは扱わない。実編成原本・clipboard内容・emailはGitへ保存しない。

次はアプリのlogout完了→別Google Bでログイン→全編成と3目的にAの受入確認-01がないこと→Aへ戻すと残ることを確認する。別アカウントがない／Google側の制限等で試せない場合は未確認のまま理由を記録し、OAuth設定変更等を無断で行わない。

## 2026-12-04 別Googleアカウント試験の未実施理由

別Google BでログインしAの編成が見えないことを確認する手順に対し、ユーザーが「別アカウントなし」と報告した。C3の別アカウント不可視性は未実施として残し、成功・受入完了としない。AIが本番にテスト用Authユーザーを作ったり、新規Googleアカウント作成を求めたりして代用しない。

本番のRLS／権限metadata・匿名HTTP拒否と、ローカルSupabaseの2ユーザー試験は確認済みだが、別の実Googleアカウントによる本番受入の代用にはしない。後日別アカウントまたは承認された協力者で確認できる際にC3から再開する。優先シナリオ1〜5は確認済み、6は未確認。今は元のAでログインし直して登録編成が残ることを確認する。公開承認は得ていない。

## 2026-12-04 元アカウントの再ログイン後の保持確認

ユーザーは元のGoogle Aでログインし直し、受入確認-01が残っていると報告。本人操作による再ログイン後のデータ保持を成功として記録する。優先シナリオ1〜5は確認済み、6（別Google Bからの本番不可視性）は別アカウントなしで未実施。実機編集・競合／通信断・復元等の後続確認も未完了で、Phase 5全体の受入完了や公開承認とは扱わない。

現時点で追加の設定変更やデータ削除はしていない。限定HTTPSのServe／previewは検証用として稼働中で、Pages公開やリポジトリPublic化は未実施。再開時は設定・稼働状態と本書を照合し、確認済みシナリオを理由なくやり直さず、未確認項目から継続する。
