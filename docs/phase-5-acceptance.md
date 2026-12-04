# Phase 5 受入結果・公開準備

2026-12-04確定: 個人利用の先行リリースとしてPages公開済み。実スマートフォンでGoogle Aログイン・既存編成・3目的逆引き・艦娘装備参照・JSON実コピー貼付・ログアウトをユーザー確認。PCの公開先OAuth／既存データ／ログアウト確認はユーザー希望で後日実施とし、未実施を維持。別Google Bの本番分離も未実施。積極的な一般向け利用案内は行わない。公開正常確認後の停止承認に基づき、foreground Serveを起動元Ctrl+Cで終了し、serve status --json={}を確認。検証Vite 4182／5173も起動元から終了しlisten 0件。停止後もPages HTTPS 200。Tailscale自体・DB schema・既存データ・OAuth設定は変更していない。

以下の進行中・Serve未停止は過去時点の記録。最新結果は本節を優先する。

2026-12-04最新: ユーザーが個人利用の先行リリースを明示承認。GitHub Pagesの設定・公開Variables2件を反映し、b7d94caのRun #2（47231821910）でunit63・UI54等とbuild／deploy成功。https://dhc.github.io/kancolle-fleet-library/ を公開。本人OAuth・既存データ・実スマホ最終確認は進行中、Serve未停止。別Google Bは未実施の残課題、積極的な一般向け案内は行わない。[実行記録](initial-release.md)を参照。以下の未公開・承認待ちは過去の状態。

2026-12-04最新追記: ユーザーがMITライセンス・著作権者dhcを承認し、LICENSE（Copyright (c) 2026 dhc）とpackageメタデータへ反映した。Public化も完了済み。以下のライセンス未確定・承認待ちは過去の記録。Pages実公開は引き続き別承認待ち。上流・依存ライブラリの通知は維持する。

2026-12-04追記: ユーザーがリポジトリをPublic化し、GitHub APIでvisibility=publicを確認した。以下のPrivate／Public化承認待ちの記述は変更前の経緯・選択肢。ライセンス確定・Pages実公開は引き続き別承認待ちで、workflowは起動していない。

## 最新の判定（2026-12-04）

ユーザーは主要利用シナリオの実環境受入を承認し、初期リリースに向けた基本機能の実装完了と判断した。公開準備へ移行する。以下が現在の判定で、後続の時系列記録にある「未確認」「承認待ち」はその記録時点を指す。

| 項目 | 結果・確認方法 |
|---|---|
| Linux回帰 | f057b35を隔離Linuxでunit63・UI54・模擬クラウド24等成功。公開workflow未使用 |
| Google OAuth | PCローカルURLへの復帰・セッション・再読込維持をAI確認。限定HTTPSでの実iPhoneログイン成功はユーザー報告 |
| 本番SQL | 個別承認後に初回SQLを適用し、RLS・権限・匿名拒否・本人取得を確認。[適用記録](production-migration.md)。再適用禁止 |
| 限定HTTPS | 個別承認後にServe開通、PCのTLS検証付き200。完全Redirect URL1件を個別承認後に追加。実iPhoneで利用成功 |
| PC登録 | 実JSONを登録、1-1・あ号・長距離練習航海の3ラベル、再読込後保持を確認 |
| 実iPhoneの目的逆引き・参照 | 同一Aで海域／任務／遠征から同じ編成・艦娘装備を参照（ユーザー報告） |
| コピー・再利用 | JSONをコピーし実際に本人用メモ等へ貼付（ユーザー報告）。全フィールド一致は未照合 |
| A再ログイン | 登録編成保持をユーザー確認 |
| 別Google Bの本番分離 | 別アカウントなしのため未実施。ユーザー承認により個人利用非阻害、一般公開前に確認する。ローカル2ユーザー試験で本番成功を代用しない |

実iPhoneの編集・保存失敗・競合・通信断・復元、本番バックアップ復旧、Pages実URLのOAuth／動作・Actions実行は未確認。B01〜B03は[非阻害残課題](backlog.md)として維持し、新規機能は追加しない。要求仕様全体を無条件に達成したとの判定ではない。

今回の公開前再確認: unit63件、型を含むbuild、master・runtime12依存のlicense整合性、Git秘密情報パターン検査成功、npm audit脆弱性0件。UI再実行なし。ソース・lockfile・DB・OAuth・可視性・LICENSE・配信設定は変更していない。公開は未実施。

今後の判断と公開手順は[公開準備](release-readiness.md)、バックアップ・復旧・更新・Serve終了は[運用手順](operations.md)、現在の作業状態は[PROGRESS](PROGRESS.md)を正とする。

## 以下は受入準備からの時系列記録

起点: `f057b352397eb9ecbf4d4d51c47dc0db27817da0`と`docs/PROGRESS.md`。2026-12-03にPhase 4完了承認を受け、受入準備だけを実施した。製品機能・要求仕様・基地航空隊の対応範囲は変更していない。既存Pages workflowは未起動。本番SQL適用・OAuth設定変更・Public化・Pages公開は、それぞれ個別承認待ち。

## 受入準備承認後の進行状況

ユーザーは受入準備を承認し、基地航空隊の表示・編集、任務周期の一部未確認、遠征B4の区分未確認を初期公開の非阻害残課題として承認した。[残課題台帳](backlog.md)で管理し、機能追加より実環境での優先シナリオを進める。

- Tailscaleを読み取り確認: BackendState=Running、本人端末Online、MagicDNS有効、既存Serve設定なし。iPhone側の接続・ACL・HTTPS証明書は未確認。実端末DNS名をGitに固定しない。
- 公開接続値を使い、127.0.0.1:5173だけでViteを起動。アプリの「Googleでログイン」から実Googleのアカウント選択画面まで到達した。認証画面の選択・同意はユーザーへ引き継ぎ、セッション確立・復帰は未確認。編成・移行・復元は送信していない。
- 実認可リクエストで、アプリの戻り先が`http://127.0.0.1:5173/kancolle-fleet-library/`、Google callbackが設定済みSupabaseの`/auth/v1/callback`であることを確認。これは許可リスト全体や実復帰成功の証明ではない。Googleのstate／code・アカウント情報はGitへ記録しない。
- ユーザー向けのクリック順・確認結果票を[受入操作票](acceptance-operator.md)に用意した。SQL前はOAuthのみ、SQL後にPC登録→3ラベル→実スマホA→逆引き→装備・コピー→B不可視を行う。

## 今回の実測と未確認

| 区分 | 内容・結果 |
|---|---|
| 実測 | 開始時HEAD=`f057b35`、作業ツリーclean。追跡ファイルだけをgit archiveしてLinuxへ搬入 |
| 実測 | Docker Linux／Ubuntu 24.04.5、WSL2 kernel 5.10.16.3、Node 24.14.0、npm 11.9.0、Playwright 1.65.2 |
| 実測 | クリーンnpm ci、unit63件、typecheck、build、master:check、runtime12依存のlicenses:check成功 |
| 実測 | Linux Chromium／Firefox／WebKit × PC1280px／スマホ375px: ローカルUI54件、模擬クラウドUI24件成功。100／500件性能試験も含む |
| 実測 | コンテナ全体exit_code=0。公開ポートなし、Windows node_modules／.env.local／Git認証情報／Docker socketは搬入なし。GitHub Actions・公開・本番APIを利用していない |
| 実測 | 適用前確認SQLをローカルSupabaseでBEGIN READ ONLY実行。既存2表・索引・型・3関数・RLSを検出しROLLBACK成功。本番に同名物があれば適用停止するための確認 |
| 実測 | PCのTailscale CLI 1.104.5導入を確認。Vite previewの追加許可Hostをループバックで試し、許可した仮Host=200、無関係Host=403 |
| 未確認 | 実Googleログイン往復・本番Redirect URLs許可リスト・本番DBオブジェクト／バックアップ状態・契約プラン |
| 未確認 | 実HTTPS証明書／tailnet経由接続、実iPhone Safariのセッション・目的逆引き・クリップボード、PC→iPhone→別Googleアカウントの受入 |
| 未確認 | GitHub-hosted Linux runnerのActions権限／Pages artifact／deploy。今回のLinux成功はActions自体の実行成功ではない |
| 前回の結果を維持 | 実ローカルSupabase HTTP／SDK／UI、外部2ツール互換性・npm auditはPhase 4記録を参照。今回は実Google・実iPhoneの代用として再集計しない |

証跡は`test-results/linux-f057b35/`のenvironment.txt、各log、result.txt、local-ui-results／cloud-ui-results（Git対象外）。unitのPostgreSQL試験はPGliteであり、今回Linuxコンテナから本番や既存ローカルSupabaseへ接続したものではない。ブラウザ幅・Playwright WebKitは実iPhoneの代用にはしない。

## Linux検証の再現（公開workflowは使わない）

`scripts/linux/Dockerfile`は公式Node／Playwrightイメージのdigestを固定する。Playwright側の既定Node26をそのまま使わず、既存公開設定と同じNode24へ合わせた。`scripts/linux/check.sh`は依存導入→unit→型→build→マスター／通知→ローカルUI→模擬クラウドUIを順次実行し、失敗時は非0終了する。外部互換サイト・Auth実ユーザー・migration・deployのコマンドはない。

以下はPowerShell。新しい空の証跡ディレクトリを使い、過去の証跡を消さない。現在の変更を評価する場合は、対象commitを明示してarchiveし直す。`f057b35`を無断で別の対象へ読み替えない。

```powershell
New-Item -ItemType Directory -Path test-results/linux-f057b35-rerun
git archive --format=tar --output=test-results/linux-f057b35-rerun/source.tar f057b35
docker build --tag fleet-library-linux-check:phase5 --file scripts/linux/Dockerfile scripts/linux
$archivePath = (Resolve-Path test-results/linux-f057b35-rerun/source.tar).Path
$checkPath = (Resolve-Path scripts/linux/check.sh).Path
$evidencePath = (Resolve-Path test-results/linux-f057b35-rerun).Path
docker run --rm --name fleet-library-linux-acceptance --shm-size=1g `
  --mount "type=bind,source=$archivePath,target=/input/source.tar,readonly" `
  --mount "type=bind,source=$checkPath,target=/input/check.sh,readonly" `
  --mount "type=bind,source=$evidencePath,target=/evidence" `
  fleet-library-linux-check:phase5 bash /input/check.sh
# $LASTEXITCODEとresult.txtが両方0であることを確認
```

イメージ取得・npm ciにはネットワークが必要だが、ホスト公開用の`-p`、ホストネットワーク、秘密環境変数は付けない。Docker Engine／Supabaseスタックの設定を変える必要はない。

## A: SQL未適用でも行える実Google OAuth単独確認

目的は「Googleでログイン→開始した同じURLへ戻る→セッション確立」。**クラウド一覧取得・保存成功は、この段階の合格条件に含めない。** Authによるユーザー／セッションの作成は発生するが、public編成表のmigrationや編成送信は不要。

1. 使用する端末・ブラウザ・実URL・build対象を記録する。PCなら既定の`http://127.0.0.1:5173/kancolle-fleet-library/`、実iPhoneなら後述のHTTPS URL。ブラウザのアドレスバーでorigin・port・base・末尾スラッシュを確認する。
2. `.env.local`に公開接続情報だけを設定する（既存ファイルを上書きしない）。別のSupabaseを使う場合は、意図したprojectの公開値か確認する。service_role／secret／DB passwordは使わない。
3. 次節のURL表を管理画面と照合する。Google同意画面がTestingの場合はA／Bが許可されたテストユーザーかも確認し、access_deniedをDBエラーと混同しない。許可URLやテストユーザーの追加が必要なら試験を止め、変更内容を提示して個別承認を得る。現在のアプリURL・アカウントが許可済みなら設定を変えず試験できる。
4. PCでは`npm run dev`の表示URLを開く。Googleログインを開始し、対象アカウントAを選ぶ。iPhoneではそのiPhoneのSafariから開始する。PCのcallback URL／code／PKCE verifierを別端末へコピーしない。
5. 元のorigin＋`/kancolle-fleet-library/`へ戻ること、Googleの認可からSupabaseのPKCE token交換が成功すること、画面上部が「ログイン中」になることを確認する。PCではNetworkの`/auth/v1/token?grant_type=pkce`が200であることを確認できる。code・access/refresh token・レスポンス本文・HARは記録／共有しない。
6. 再読込しても同じユーザーのセッションが維持されること、ログアウト完了後に画面・認証状態が消えることを確認する。Aのログイン表示だけでなく、元URLへの復帰と交換成功を組み合わせて判定する。
7. DB未適用なら`fleet_read_snapshot`の404／PGRST202等により一覧取得エラーになる場合がある。**ログイン表示＋交換成功＋DB読込エラーは「Auth成功、DB未準備」**と分けて記録する。403／401も必ずDB未適用とは限らないため、エラー分類とHTTP statusを照合する。空一覧へ暗黙切替・ローカル移行・復元・編成保存は行わない。

実Googleのアカウント選択画面への遷移と認可リクエストの戻り先を確認済み。アカウント選択後の実復帰・token交換・セッション確立はユーザー操作待ちで、成功扱いにしない。実ユーザーの認証画面はユーザー自身で操作する。

### URL照合表

| 設定／観測対象 | 照合する値 | 現状 |
|---|---|---|
| PC Viteの実origin＋base | `http://127.0.0.1:5173/kancolle-fleet-library/` | 既存実起動で確認済み。`localhost:5173/`とは異なる |
| 本番候補URL／Vite base | `https://dhc.github.io/kancolle-fleet-library/`／`/kancolle-fleet-library/` | ソース上整合。実ホスト・Pages設定は未確認／未公開 |
| 非公開HTTPS検証URL | `https://<PCの実MagicDNS名>.ts.net/kancolle-fleet-library/` | 仮記法。実際にServeが表示するURLへ置き換えて照合。未開通 |
| Supabase Auth Redirect URLs | 今回使う実URLを末尾スラッシュまで一致させる | 非公開設定につきユーザーの管理画面確認待ち。広いwildcardを追加して解決しない |
| Supabase Site URL | 本番候補として上記GitHub URLが設定済みという前提 | 現在値は未確認。検証用にSite URLを勝手に変更しない |
| Google OAuth redirect URI | `.env.example`のSupabase origin＋`/auth/v1/callback` | appのURLではない。Google側の実登録値との照合待ち |
| 実行時の`redirect_to` | アドレスバーのorigin＋Vite base | 実装／模擬試験済み。実Google後の戻り先は未確認 |

Supabaseの公開Auth設定だけではRedirect URLsの許可リストは確認できない。Googleのcallbackとアプリの戻り先は別設定。HTTPS検証用URLを採用した場合、必要な追加URLと現在値の差分を確認し、**OAuth設定変更の承認後にだけ**反映する。[Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)、[Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)、[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)。

## B: SQL適用前の既存物・バックアップ確認

今回用意した[`supabase/checks/pre-migration.sql`](../supabase/checks/pre-migration.sql)はmetadataだけを読む。ローカルでREAD ONLY／ROLLBACKを検証済み。本番では未実行。

1. Supabase Dashboardで対象project refを公開接続URLと照合し、環境を記録する。`current_database()`がpostgresでもprojectの識別にはならない。
2. ユーザーが対象projectのSQL Editorで確認SQLを読む／実行する。2表だけでなく、同名view／index／typeと、オーバーロードを含む3 RPCも確認する。結果があれば**停止**。既に適用済みなのか別schemaなのかを調べ、初回migrationの再実行・DROP・CREATE OR REPLACEで解決しない。
3. 既存schema・ユーザーデータ・Auth・必要なStorageについて、バックアップの取得日時、対象範囲、保存場所、復元先／復元確認結果を記録する。アプリのJSON backupは本人の編成用で、DB全体・他アプリ・Authのbackupの代わりにはならない。既存IndexedDBも元originで退避し、自動削除しない。
4. DashboardのDatabase Backupsで契約に応じた復旧可能時点をユーザーが確認。Freeでは定期的な外部exportを用意する。バックアップの有無だけでなく別検証先で復元可能かを確認する。AgentへDB password／管理者キーを渡す必要はなく、ユーザー管理の手段で実施する。DB backupはStorageオブジェクト本体を含まない。[Supabase backupの範囲・プラン条件](https://supabase.com/docs/guides/platform/backups)
5. migrationファイルの対象commit／ハッシュ、対象project、既存物の結果、backup／復旧手順をまとめて**本番SQL適用を個別承認**する。対象が空であることを確認した場合のみ、[Phase 3の手順](phase-3.md#本番sql適用手順ユーザーの明示承認後のみ)によりBEGIN〜COMMIT全体を一度適用する。今回適用しない。
6. 適用後にRLS、所有者条件・WITH CHECK、authenticated SELECTと3 RPC、anon／直接DML拒否を確認してから次節へ進む。本番へローカルtestスクリプトのhost制限を外して流用しない。

バックアップがない／復元方法が不明／既存同名物がある場合はSQL適用のGo判定を出さない。本番の確認結果・backup・復元可能性は現在すべて未確認。

## C: 最優先の受入（SQL適用後・実ユーザー操作）

優先順位は以下のC1→C2→C3。各端末からGoogleで独立ログインし、クラウド経由の同期を確認する。ブラウザのデータコピー・backup復元・IndexedDBの移送で端末間同期を代用しない。最初は`tests/fixtures/deckbuilder`の合成データを使い、実編成は本人の管理下だけで扱う。

| ID | 操作 | 合格条件 | 現状 |
|---|---|---|---|
| C1 最優先 | PC、Google Aで1-1を選択→「この目的」から登録。任務／遠征ラベルも追加し保存、再読込 | 名前・艦娘／装備・目的ラベル・revisionが保存され、PCの再取得で残る | PCで成功（2026-12-04） |
| C2 最優先 | 実iPhone Safari、同じGoogle Aで同じHTTPS URLを開きログイン。海域→任務→遠征からC1を逆引きし参照 | 同じ編成を複製なしで取り出せ、艦娘・Lv・装備・改修を読める。横はみ出しや小さすぎる操作部がない | 実iPhone未確認 |
| C2-copy 最優先 | iPhoneで「JSONをコピー」→メモ等の本人用ローカル文書へ実際に貼付 | 実clipboardにv4 JSONが入り、選択艦隊・位置・未編集値を保持。成功表示だけで判定しない | 実clipboard未確認 |
| C3 最優先 | Aをログアウト→別Google Bへ切替。Bから同じ目的と全編成を参照 | Aの編成・メモ・ラベル・下書き・復元previewが一度も現れない。B本人のbackupにもAがない。Aへ戻るとAの編成は残る | 実環境未確認 |
| C4 | iPhoneでLv等の軽微な編集→保存→PCで一覧再取得→コピー／出力 | 更新を双方で確認し、未編集の未知項目／欠番／型を保持 | 実環境未確認 |
| C5 | 別画面でrevisionを更新した後、古い編集を保存。通信断／401も確認 | 無条件上書きなし。エラーを明示し入力を控えられる。再認証の画面破棄前に入力を退避する | 合成ローカルでは確認済み、実環境未確認 |
| C6 | 本人backup→skip／copy／replace確認、失敗から再試行 | 暗黙的な全削除・移行なし、原子的な失敗、元IndexedDB保持 | 合成ローカルでは確認済み、実環境未確認 |

PCとiPhoneは、できれば同一の安定HTTPS URLで確認する。Safariは通常タブを使い、最初はアプリ内ブラウザを避ける。認可から戻る間にタブ・ブラウザ・originを変えない。iPhoneの機種、iOS／Safari版、使用URL、commit、日時、A/Bの匿名識別子、各IDの結果・エラーstatusを記録し、実email・token・原本・HARをGitへ入れない。C1〜C3は実機で全て合格するまで受入完了としない。

## 実iPhoneから使うHTTPS検証方法

### 第一候補: Tailscale Serve（tailnet内限定、実行は承認後）

PC側CLI・接続済み状態・MagicDNS有効・既存Serve設定なしを確認済み。iPhoneのログイン・同一tailnet・ACL・証明書は未確認。ユーザー管理下で両端末を同一tailnetへ接続し、MagicDNS／HTTPS機能と対象端末からの443接続を確認する。Serveはtailnet向けで、インターネット公開用のFunnelは使わない。[Serve公式説明](https://tailscale.com/docs/features/tailscale-serve)、[HTTPSと停止コマンド](https://tailscale.com/docs/reference/tailscale-cli/serve)

以下は**開通承認後に実行する具体的手順**。今回Serveを起動したりHTTPS設定を有効化したりしていない。

1. `tailscale status --json`の本人端末だけを確認し、BackendState=Running・Online・MagicDNS有効を確認する。peer一覧や個人メールを記録しない。
2. `tailscale serve status`が既存設定なしであること、4182のローカルportが空いていることを再確認する。既存443設定がある場合は上書きせず停止する。
3. 本人の実DNS名から下記コードで候補URLを表示し、**そのURLのtailnet内443→127.0.0.1:4182転送についてユーザーの個別承認を得る**。Funnel・外向けポート開放・OAuth変更は承認に含めない。
4. PCのOAuth単独確認が終わったら、今回起動したdev5173だけを終了し、下記のbuild・previewを起動する。他の利用中サーバーを停止しない。
5. 別PowerShellで承認済みのServeだけを起動する。HTTPSの有効化や証明書発行に関する未承認の設定要求が出たら、その内容を提示してユーザー操作を待つ。
6. 表示されたHTTPS URLをPCとiPhoneで開く。TLS・実URL・OAuth許可の照合後にログインを進める。HTTPS開通はSQL適用やOAuth変更を自動承認しない。

```powershell
# 読み取り確認。statusのJSON全体は保存・共有しない。
$tailState = tailscale status --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $tailState.BackendState -ne 'Running' -or !$tailState.Self.Online -or !$tailState.CurrentTailnet.MagicDNSEnabled) { throw 'Tailscaleの接続状態を確認してください' }
$serveHost = $tailState.Self.DNSName.TrimEnd('.')
$acceptanceUrl = "https://$serveHost/kancolle-fleet-library/"
Write-Output $acceptanceUrl
tailscale serve status
# ここで実URL・転送範囲の個別承認を得る。以下は承認後。
node --env-file=.env.example scripts/release-config.mjs
if ($LASTEXITCODE -ne 0) { throw '公開接続設定を確認してください' }
node --env-file=.env.example node_modules/vite/bin/vite.js build
if ($LASTEXITCODE -ne 0) { throw 'buildに失敗しました' }
$env:__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS = $serveHost
try { npm run preview -- --port 4182 --strictPort }
finally { Remove-Item Env:__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS }
```

別PowerShellで、限定接続の承認後に`tailscale serve status`で競合を確認し、`tailscale serve --https=443 http://127.0.0.1:4182`をフォアグラウンド起動する。表示された実URLへ`/kancolle-fleet-library/`を付け、**PCと実iPhone双方**で開く。proxyはroot→同じrootへ転送しbase pathを保つ。Hostを全許可（allowedHosts:true）にしない。公開するのはbuild済みdistだけで、Vite開発サーバーやソースディレクトリを配信しない。

TLS警告なし、`window.isSecureContext`がtrue、base配下のJS/CSS／license取得、ネットワークから実Supabase HTTPSへ接続できることを先に確認する。iPhoneの127.0.0.1はiPhone自身なのでPCのURLには使えない。単なるLANの`http://192.168...`は実clipboard検証に適さない（writeTextはsecure contextが必要）。[Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText)

その実HTTPS URLがSupabaseの許可リストにない場合は、追加内容を個別承認してから反映し、AのOAuth単独確認を先に行う。Google callbackはSupabase側を維持して照合する。iPhoneでログインする場合も秘密情報を端末へ配布する必要はない。

終了時はServeをCtrl+Cで止め、`tailscale serve status`で残存設定がないことを確認する。設定が残る場合は、この試験で使用した引数だけを対象に`tailscale serve --https=443 off`で停止し、既存の別設定をresetしない。previewも停止する。証明書発行時は端末のDNS名が証明書透明性ログへ載り得るため、採用前にユーザーが確認する。[HTTPS証明書の公開ログに関する説明](https://tailscale.com/docs/how-to/set-up-https-certificates)。Tailscaleが使えない場合は信頼済みTLS証明書を使う同等の限定検証環境を別途選び、勝手に外部トンネルへ切り替えない。

## Privateリポジトリのまま使える配信先の条件

**リポジトリのPrivate、配信サイトへのアクセス制限、編成データのRLSは別の層。** Private repoから配信しても、通常のWeb配信ではJSと公開Supabase keyは訪問者から見える。

| 選択肢 | 条件／注意 | 今回の扱い |
|---|---|---|
| tailnet内のPC＋Serve | repoはPrivateのまま。PC稼働・端末VPN・ACL・HTTPS・実URL許可が必要。テスト対象者だけ到達できるようにする | 受入用の第一候補。未開通／承認待ち |
| GitHub Pages、Private repoを維持 | GitHub Pro／Team／Enterprise等、所有者・プランに応じた対応が必要。Freeの個人Private repoで使えるとはしない。通常のサイト自体は公開されるため別途Pages公開承認が必要 | 契約プラン未確認、workflow未起動。[対応プラン](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) |
| GitHub Pagesのサイト自体も非公開 | Enterprise Cloud組織所有のprivate/internal project site等の条件。個人Proでprivate websiteにできるとはしない。実URLは通常のdhc.github.ioと異なり得るため既存workflowのURL検証も再設計が必要 | 移管／契約変更は実施しない。[非公開Pages条件](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites) |
| 別のHTTPS静的ホストへbuild成果物だけを手動配置 | Private repoを接続せず保持できる。例: CloudflareのDirect Upload系。ホスト側の契約・アクセス制御・URL・パス構成・OAuth許可を別途確認する。自動Git連携はpush公開を招くため無断で接続しない | 候補提示のみ。アカウント作成・アップロードなし。[手動成果物配信](https://developers.cloudflare.com/pages/get-started/direct-upload/) |

別ホストでbaseを維持するなら`/kancolle-fleet-library/`配下へ配置する。root配置へ変える場合はbaseとOAuthを一緒にレビューする。既存Pages workflowは別ホストへ転用しない。料金の発生やホスト新設も承認後。

## アプリ自身のライセンス方針

現状、自作部分のLICENSEは未設定で、MITライセンスと表示しているのは上流マスター・依存の該当部分だけ。`package.json`のprivate:trueはnpm誤publish防止であり、利用許諾やGitHubの可視性を決めるものではない。

| 方針 | 判断材料 | 今回の状態 |
|---|---|---|
| 個人・限定受入を継続 | 自作ソースへの一般的な再配布許諾を新たに出さず、repo Privateを維持。第三者の既存ライセンス通知は維持 | 現状維持。Public化を前提にしない |
| 自作コードをMIT等で共有 | 再利用・変更・再配布を許す意図ならMITを候補にできる。適用対象、著作権者表記、年をユーザーが決めてからLICENSEを追加する | 方針承認待ち。勝手にMIT化しない |
| サイト利用のみ許し自作コードの再配布を制限 | 公開JSを隠すことはできない。利用条件・ソースとデータの範囲を別途明確化する必要がある | 条件未定。今回策定・適用しない |

ライセンス未設定はパブリックドメインを意味しない。自作コードをMITにしても、ゲーム運営の権利や他者の素材まで許諾できるわけではない。依存runtime12件のMIT／0BSD全文、マスター2出典のMIT・固定SHAは維持する。画像・音声は追加しない。[未設定の意味](https://choosealicense.com/no-permission/)、[MITの許諾範囲](https://choosealicense.com/licenses/mit/)

## 個別承認と次の順序

| 項目 | 現在 | 次の判断 |
|---|---|---|
| Linux検証・手順整備 | 今回実施済み | 追加承認不要。結果を実Google／実機成功には読み替えない |
| 限定HTTPS検証の開通 | 未実施 | Serve／VPN／証明書の現状確認後、使用URLと範囲を決めてユーザーが承認 |
| OAuth設定変更 | 未実施 | 実HTTPS URLと現在の許可リストとの差分を提示し、必要な場合だけ個別承認 |
| 実Google単独確認A | 未実施 | 許可済みURLまたは承認して開通した限定HTTPSで、ユーザーがログイン操作。SQL適用を待たず切り分け可能 |
| 本番SQL適用 | 未実施 | 既存物・backup／復旧可能性を確認し、対象project／SQLを個別承認 |
| 保存・実iPhone受入C1〜C3 | 未実施 | SQL適用後に優先実施。各結果を記録してから次へ進む |
| アプリライセンス | 未決定 | 共有方針と権利者表記をユーザーが決める。今はPrivateを維持 |
| リポジトリPublic化 | 未実施・必須ではない | 必要と判断した場合だけ個別承認。Privateでの配信も選択可能 |
| Pages公開／別ホスト公開 | 未実施 | ホスト条件・実URL・受入結果を確認して個別承認。既存公開workflowは今回も起動しない |

実URLが未決定・許可リスト未確認の状態で、試験用URLを推測してOAuth設定を変えない。基地航空隊等の機能追加、スキーマ変更、公開手段の採用は受入準備の範囲に含めない。

## 2026-12-04 PC実Googleログインの確認結果

ユーザーが認証操作を実施。AIが確認用ブラウザで元の`http://127.0.0.1:5173/kancolle-fleet-library/`への復帰と「ログイン中」表示を確認し、ページ再読込後も認証表示が維持された。PCのOAuth単独確認（URL復帰・セッション表示・再読込維持）は成功。token交換のHTTP記録は取得しておらず、認証情報・実emailは文書に保存しない。

クラウド通信・保存エラー表示は残り、「編成を追加」は無効。原因をDB未適用と断定しない。認証成立とDB取得失敗を分離して記録し、保存・移行・復元は行っていない。次は既存schema／backup等のSQL適用前確認。実HTTPS・実スマートフォン・別アカウント・本番保存・実ログアウトの確認は引き続き未確認で、本番SQL・OAuth設定・HTTPS開通・公開は個別承認待ち。

## 2026-12-04 承認済み本番migration適用

ユーザーが個別承認し管理画面へログインした後、対象schemaの同名物なし・必要ロール存在とSQL全文一致を確認して初回migrationを適用。適用成功、RLS／権限／FK／3関数の安全設定、匿名の実HTTP読取拒否、本人Aの一覧取得成功まで確認した。[適用記録](production-migration.md)を正本とし、初回SQLを再実行しない。新規専用で既存編成データなしの前提を確認したが、backup取得・復元試験を成功扱いにはしない。

本番登録・更新・削除・移行・復元や別ユーザーB・実スマートフォン受入は未実施。HTTPS開通、OAuth設定変更、Public化、Pages公開は承認対象外で未実施。

## 2026-12-04 PC本番登録の受入結果

ユーザーが共有JSONを登録し、海域・任務・遠征の3ラベルを付与した。詳細表示にエラーなしとのユーザー報告後、AIが詳細の3ラベルと、再読込して取得完了後も登録名・3ラベルが残ることを確認。C1のPC登録・分類・再取得は成功。実データ原本はGitへ保存していない。実スマートフォンの逆引き・構成照合・実clipboard、Google Bの不可視性は未確認。

実スマートフォン接続の事前準備として、公開接続値のbuildと127.0.0.1:4182のpreviewを準備し、実MagicDNSのHost許可200／未許可Host403を確認。Tailscaleは接続済み・MagicDNS有効・Serve設定なし。HTTPSの個別承認はまだなく、Serve未開通。OAuth等の設定も変更していない。

## 2026-12-04 限定HTTPS開通と次の承認

個別承認後、ユーザーによるServe有効化を経てtailnet内限定のHTTPS443→127.0.0.1:4182が開通した。PCで証明書検証付き200とブラウザのアプリ表示を確認。Funnelは使用せず、実iPhoneの到達性は未確認。

URL Configurationを読み取り確認したところ、Site URLは既存GitHub URL、Redirect URLsは同GitHub URLとhttp://localhost:5173/のみで、新しい限定HTTPS URLは未登録だった。次の個別承認は、本人MagicDNS origin＋/kancolle-fleet-library/を完全一致で1件追加すること。既存URL・Site URL・Google Cloud設定を変更せず、設定変更はまだ行っていない。承認後にHTTPSからの実Google復帰、実スマートフォンの受入を進める。

## 2026-12-04 限定HTTPSのRedirect URLs追加

ユーザーの個別承認に基づき、Supabase project fujrnqdtgjkgtpekgcyxのRedirect URLsへ本人MagicDNS origin＋/kancolle-fleet-library/の完全URL1件だけを追加した。保存後のTotal URLs=3と、既存GitHub／localhostの2件およびSite URLの維持を画面で確認。Google Cloudの設定は変更していない。重複追加しない。

設定の反映は確認済みだが、HTTPSからの実Google復帰・実スマートフォンの逆引き／構成照合／実clipboard／B不可視は未確認。実機での確認へ進む。

## 2026-12-04 実スマートフォンによる受入結果（本人操作）

限定HTTPSに同じGoogle Aで入り、PCで登録した編成を海域1-1・任務あ号・遠征02から参照できたとユーザーが順次報告。艦娘・装備の確認、JSONコピー→実スマートフォンのメモ等への貼付も成功と報告された。C2・C2-copyは本人の実機操作結果として成功。AIが端末のclipboard内容や原本を取得したものではなく、原本との全フィールド完全一致比較は未実施。

最優先の残項目はC3（Google BからAの編成が見えず、Aへ戻すと残ること）。C4以降の実機編集・失敗系・復元等は引き続き未確認。

## 2026-12-04 別Google BがないためC3は未実施

ユーザーが別アカウントを所有していないと報告。C3の実Google Bからの不可視性は未実施として残す。優先シナリオ1〜5（PC登録、3ラベル、実スマートフォンA、3目的逆引き、構成参照とコピー）は確認済みだが、6まで完了したとは扱わない。本番metadata／匿名拒否、ローカル2ユーザーの既存成功とは分けて記録する。

新規Googleアカウントや本番の仮ユーザーを作成せず、後日別アカウントまたは承認された協力者が確保できた際に再開する。元Aでの再ログイン・データ保持は別途確認する。Phase 5全体の完了・公開の承認には読み替えない。

## 2026-12-04 元Aでの再ログイン後の保持

ユーザーが元Google Aでログインし直し、登録編成が残っていることを確認した。再ログイン後の保持は成功として記録し、別Google Bの不可視性未実施とは分離する。今回の優先シナリオ1〜5は確認済み、6は未実施。実機編集・失敗系・復元等と併せて残課題を維持し、Phase 5全体の完了や公開の承認は主張しない。
