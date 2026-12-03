# Phase 4 総合試験・公開準備

実施日: 2026-12-03。Phase 3の承認後に実施。Phase 5、本番DB変更、OAuth設定変更、Public化、Pages公開は行っていない。**公開可能とする最終受入判定は保留**。以下の部分対応・未確認を承認／確認してから公開を判断する。

## 要求仕様との照合

「ローカル確認」は本番での実Google認証・実端末同期の成功を意味しない。試験の実体は`tests/unit`、`tests/ui`、`tests/cloud-ui`、`tests/integration`、`tests/integration-ui`、`tests/external`。

| 要求 | 実装・試験 | 判定／制限 |
|---|---|---|
| R01 | 両形式の貼付・ファイル、異常JSON・非v4・サイズ等の拒否、未知値保持。deck unit／import UI | 合成フィクスチャで確認。実ユーザー原本・全出力版の網羅は未確認 |
| R02 | 艦隊選択、個別／セット保存、元番号保持。deck/library unit／library UI | 確認。連合・支援の意味を推測しない |
| R03 | 艦名・Lv・位置・改修・熟練・通常枠／ix・不明ID。deck UI | **部分対応**。基地航空隊・連合メタデータはJSON保持のみ、視覚表示なし |
| R04 | CRUD・複製・自動名・任意ラベル・メモ・URL。library unit／UI、実API UI | ローカル確認 |
| R05 | フラット保存・複数目的・自由ラベル。同一IDから逆引き | library unit／UIで確認 |
| R06 | 上流マスターの方面・番号・件数・0件目的・登録 | master unit／library UIで確認。固定版マスター |
| R07 | 周期・名前・ID検索、任務からの逆引き | **部分対応**。確認済みコードだけ分類。単発・季節等の未確認項目を推測しない（Phase 2記録） |
| R08 | 方面・番号・名前・交戦／通常・月次 | 確認済み根拠に基づく。B4の交戦区分は未確認 |
| R09 | 全編成、複数語検索、ラベル・未分類、更新順、文脈ラベル自動付与 | library unit／UI・100／500件試験で確認 |
| R10 | 艦追加削除・交換・差替・Lv／運・装備／改修／ix | **部分対応**。基地航空隊の機体変更なし。計算機能は追加しない |
| R11 | 全体／選択JSON・コピー・ダウンロード、編集以外の値保持 | unit・UI・実外部サイトで確認。合成2形式に限る（後述） |
| R12 | Google PKCE・Auth管理・Supabase・RLS・revision・世代分離 | ローカル実APIのanon＋2ユーザー／別ブラウザ領域で確認。**実Google、本番設定、実端末間同期は未確認** |
| R13 | 全件JSON、明示移行、skip／copy／replace、原子性 | unit・API・UIで確認。500件／32MiB上限。自動削除／暗黙移行なし |
| R14 | メモ・安全なhttp/https参考URL、検索・保存・復元 | unit・UIで確認。実績／最終使用日は後続候補のまま |
| R15 | 読込中・失敗・認証切れ・不明ID・競合を明示 | unit・API・UI。401は応答注入、通信断はリクエストabort、500・revision競合・復元失敗・遅延を検証。真のGoogle失効は未確認 |

## 修正と判断

- ログアウト直後、画面は消去済みでもSDKの後処理は継続する。そこで次のログインを開始すると認証情報の削除と競合し得るため、アカウント操作を処理完了まで無効化。遅延logoutのUI試験を追加した。
- 依存ライセンス通知をLFへ正規化し、WindowsとLinux／Git checkoutの改行差で整合性検証が壊れないようにした。
- WebKitでは保存直後にJSONを読む試験が非同期再取得より先行したため、編集ボタンの復帰を待つ。モバイル貼付はblurで入力確定を待つ。待ち時間の固定追加や成功するまでのretryは使っていない。
- 基地航空隊の形式推測・欠番の自動再番号付け・補強増設の推測変換は行わない。未編集情報保持を優先し、不完全な要求対応は表へ明記する。要求仕様・設計方針自体は変更しない。
- Viteは同一プロジェクトの複数previewを拒否するため、UI試験群は順番に実行。制限環境内のFirefox `Target crashed`は通常権限実行で解消。最初の失敗を成功数へ含めない。

## 実行結果

| 検証 | 結果 |
|---|---|
| `npm test` | 63件成功（Phase 1〜3回帰、PostgreSQL migration／RLS、公開設定2件を含む） |
| `npm run typecheck`／`npm run build` | 成功 |
| `npm run test:ui` | 54件成功。Chromium／Firefox／WebKit × PC1280×900／スマホ375×812 |
| `npm run test:ui:cloud` | 24件成功。OAuth開始は模擬応答、移行・復元失敗・切替・logout失敗／遅延 |
| `npm run test:api:local` | 実ローカルHTTPのanon＋2ユーザー、直接CRUD権限／RLS、原子性、競合、cascade成功 |
| `npm run test:integration:local` | 実SDK4件成功。編成＋ラベル整合性、refresh、rollback等 |
| `npm run test:ui:local` | 実ローカルAPI6件成功。各エンジン両幅、移行→参照→編集→保存→出力→復元→別ユーザー。401応答注入でも下書き保持・DB無変更 |
| 実外部サイト互換試験 | 8件成功。両形式の原本／Lv編集後を両サイトで表示 |
| `npm run master:check`／`npm run licenses:check` | 成功。固定版のハッシュ／出典／MIT全文、runtime12パッケージの通知整合 |
| `npm audit --audit-level=moderate` | 既知脆弱性0件。制限環境での接続エラー後、ネットワーク許可環境で再実行成功 |

Firefox mobileは狭幅でありタッチ／実Firefox Androidの再現ではない。WebKitはPlaywright Windows版で、実Safari/iOSではない。コピーUI試験はclipboard注入で出力内容を確認し、実OSのクリップボード許可・モバイルダウンロード操作は未確認。PC・スマホのレイアウト画像、横はみ出しなし、入力／登録／目的選択／検索／編集／出力を確認。画面画像・外部サイトのゲーム画像はGitへ含めない。

### 性能

合成編成100件・500件をIndexedDBへ投入し、reloadから全カード描画、検索から1件表示、詳細から艦表示までを計測。全12条件で初期10秒未満・検索2.5秒未満・詳細3秒未満を満たした。単独の測定実行で500件の初期237〜377ms、検索72〜399ms、詳細62〜145ms。端末負荷・並列数で値は変動する。Windowsローカル環境の結果であり、低速実スマホ、本番ネットワーク、Supabase無料枠・大量JSON容量の性能保証ではない。500件以上はバックアップ上限との関係も含め未検証。

### 外部ツール互換性

2026-12-03、公開中の[作戦室 v1.12.8](https://jervis.vercel.app/)と[制空権シミュレータ v2.55.2](https://noro6.github.io/kc-web/#/)をChromium日本語で確認。旧URLは現行版への案内／移転がある。`npm exec playwright test -- --config playwright.external.config.ts`は外部サイトに接続する**明示実行専用**で、CIへ組み込まない。送信するのはGit内の合成データだけ。保存・共有・アカウント操作はしない。

- 作戦室: 両フィクスチャを本アプリの`exportOriginal`で再出力し、元のs3位置の朝雲改・Lv80、編集後Lv81、ドラム缶・機銃を表示できた。i4とixは変換せず出力している。
- 制空権シミュレータ: JSON貼付後、初期選択の第1艦隊だけでなく第2〜4艦隊も明示選択して取り込む。対象艦隊を選ばないと空のタブとなる。最初の試験でこの操作を欠いており、欠番の非互換と誤認したが、選択修正後に元のs3位置の艦が表示された。欠番の自動変換は不要で、行っていない。
- 追加の基地航空隊・連合データ、全艦／全装備／補強増設解釈、外部ツール側での再出力の情報保持は未確認。外部ツールによる解釈・省略は本アプリ内のJSON値保持と分けて判断する。

外部試験は最終8件成功（両形式×原本／Lv編集後×2サイト）。朝雲改・Lv80／81・ドラム缶・機銃の表示を確認した。試験途中の艦隊選択不足と非表示dialogへの誤照合は試験コードを修正して解消。未確認の項目まで成功と判定しない。

## セキュリティ・公開対象の確認

RLSはuser_idで所有者を限定し、anon／authenticatedの直接DMLを拒否。読み取りRPCはinvoker、書込みRPCは固定search_path・所有者検証・revision・単一transaction。直接API試験を本番へ向けるhost制限の解除はしない。秘密管理者キー・DB password・OAuth secretは取得しない。

`npm run security:repo`は追跡パス、全Git履歴／ステージ済みblobについて秘密鍵・Supabase secret／service_role JWT・AWSキーのパターンを監査する。新規ファイルを含む119 blobの最終監査も成功。万能な秘密／個人データ検出器ではない。公開前に履歴と差分を人が確認する。`.env.example`のURL／publishable keyは公開可能な接続情報であって秘密ではなく、RLSの代用にもならない。実編成・個人メール・Auth token・スクリーンショットは公開対象へ含めない。

runtime依存12件はMIT／0BSD全文を`public/licenses/npm-notices.txt`へ同梱し、画面からリンク。ゲームマスター2出典の固定SHA・ハッシュ・MIT全文は従来通り。ゲーム画像／音声を再配布しない。依存lockfile内のライセンスを確認しているが、ゲーム由来名称等の権利許諾を保証する法的判断は行っていない。**本アプリ自身のLICENSEは未設定**なので、Public化の前にユーザーが配布方針を決める。npm auditの0件は未知の脆弱性の不存在を保証しない。

## 公開用workflowと環境変数

`.github/workflows/pages.yml`は`workflow_dispatch`だけ。push／pull_request／schedule／workflow_runはない。mainから確認文字列`DEPLOY_PAGES`を入れたときだけbuild／deployを実行する。公式Actionsをcommit SHA固定。buildはcontents:read＋pages:read、deployだけpages:write＋id-token:write。checkoutの資格情報を残さず、configure-pagesのenablement:falseでPagesを自動有効化しない。SQL処理は含めない。

Repository Settings → Secrets and variables → Actions → **Variables**へ次を設定する（値は`.env.example`の公開値を照合）。

| 名前 | 内容 |
|---|---|
| `VITE_SUPABASE_URL` | 本番SupabaseのHTTPS origin |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable keyまたはanon JWT。secret／service_roleは禁止 |

これらはJSへ埋め込まれ全訪問者から見える。Secretsへ隠す設計ではない。未設定・localhost・管理者キーの公開buildは検証で拒否する。`.env.example`の公開値を使用した設定検証・公開buildもローカルで成功（本番API通信なし、成果物はGit対象外）。UI試験buildだけ両変数を空にして本番APIへ接続せず、試験後に公開値でもう一度buildしてartifactを作る。実ローカルSupabase結合試験はリリースworkflowでは実行しない。

期待URLは`https://dhc.github.io/kancolle-fleet-library/`、Vite baseは`/kancolle-fleet-library/`。アプリのOAuth redirectToは実origin＋base。workflowでもPagesから取得したbase_urlを期待URLと比較し、違えばdeploy前に失敗させる。独自ドメイン／repo改名時は設定・テスト・OAuth許可URLを一緒にレビューする。**現在のPages設定・実Actionsランナーでの成功は未確認で、workflow未起動**。

## ユーザーが公開前に実施する作業

1. 本書の部分対応・未確認事項を確認し、基地航空隊等を公開前に必須とするか判断する。Phase 4完了と公開は別の承認。
2. リポジトリ全履歴・ファイルをレビュー。公開可否、アプリ自身のLICENSE、ゲーム由来データと依存通知の配布方針を決定。PrivateのPages利用プラン条件を確認し、Public化する場合は別途明示承認する。ここでは変更していない。
3. [Phase 3のSQL適用手順](phase-3.md#本番sql適用手順ユーザーの明示承認後のみ)に従いmigrationをレビュー。対象projectと既存テーブル／関数の有無を確認し、既存データをバックアップ。**適用を別途明示承認した後だけ**SQL Editorで`supabase/migrations/202612030001_fleet_library.sql`をBEGIN〜COMMIT全体で一度適用する。既存テーブルがあれば停止して差分設計。DROPや本番db resetは使わない。日時・SQLのcommitを記録する。
4. 適用後、RLS／所有者policy、authenticated SELECT／3 RPC EXECUTE、直接DML／anon拒否、固定search_pathを確認する。承認済みの検証用2ユーザーで本人のみのCRUD・ラベル整合性・競合・失敗rollbackを確認。ローカル試験結果で本番を成功扱いにしない。
5. Google Cloudのcallbackが`https://<project-ref>.supabase.co/auth/v1/callback`、Supabase Site URL／Redirect URLsが`https://dhc.github.io/kancolle-fleet-library/`と一致するか管理画面で照合。開発用は実際の`http://127.0.0.1:5173/kancolle-fleet-library/`。`localhost:5173/`だけでは一致しない。変更が必要なら別途承認する。
6. 公開接続値をローカル`.env.local`へ設定して実Google往復を確認。2 Googleユーザー・PCと実スマートフォンで登録→目的逆引き→参照→編集→保存→再出力・再取得・logout・切替を確認。認証切れ時の入力退避、バックアップ／復元、実clipboard／ダウンロードも確認する。実編成をGitへ追加しない。
7. Actions Variablesを設定。Settings → Environments → github-pagesでmainのみを許可し、利用プランが許せば必須reviewerと自己承認禁止を設定。実公開の明示承認後にだけPages SourceをGitHub Actionsとして設定する。設定変更・Public化・公開は今回未実行。

## 初回公開・確認・復旧手順（公開承認後のみ）

1. 対象commitを固定し、手順3〜6とローカル全試験の記録、本人JSONバックアップを用意。README記載のコマンドで再現する。フロントartifactとmigrationは別物で、workflowはDBを変更しない。
2. GitHub Actionsの「Publish GitHub Pages (manual only)」でbranch mainを選び、承認後に限り`DEPLOY_PAGES`でRun workflow。github-pagesのreviewer承認を経てdeployする。pushだけでは公開されない。
3. build／audit／テスト／ライセンス／Pages URL照合／deployの結果とcommit・artifact・page_urlを記録。今回未実行なのでLinuxランナーの可動性も未確認。
4. 本番URLを直接開き再読込。JS/CSS・マスター・licenseがbase配下で200、外部ログイン後も同じbaseへ戻ることを確認。開発URLへ戻らないこと、同一ユーザーの別端末参照、別ユーザーの不可視性、合成データCRUD・バックアップ・外部再利用を確認。失敗時は公開成功と判定しない。
5. 不具合なら新規登録を止め、本人のバックアップを退避。誤公開はSettingsのUnpublish siteで停止する（これも明示承認を得る）。以前の正常なフロントcommitへの`git revert`をレビューしmainへ反映して、再び手動workflowで公開する。通常pushでは復旧公開も起きない。初回で正常版がなければ停止して修正する。
6. DBはフロントのrollbackに合わせてDROP／resetしない。既存schema互換を確認して前進修正SQLをレビュー／別途承認する。DB障害はSupabaseの利用プランで提供される復旧手段・退避済みbackupを確認し、別環境で検証してから行う。JSON復元は既定skip、copy／replaceは明示選択しrevision競合を解消する。ブラウザIndexedDBを消して解決しない。

参考: [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)、[workflowの起動](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)。公式Actionsの各固定commitのaction.ymlでNode24・Pages権限・enablement設定を確認した。
