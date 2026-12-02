# Phase 3 実装記録（2026-12-03）

## 実装範囲と状態

AGENTS、要求仕様、基本設計、開発計画、Phase 1・2記録を参照。Google OAuth、Supabase adapter、DB migration／RLS／RPC、明示的なIndexedDB移行、ライブラリ全体バックアップと復元を実装。Phase 1・2の目的別検索・登録・編集操作は共通UIを使用する。

**本番へのSQL適用・OAuth設定変更・Pages公開は実行していない。** 初回実装時はDocker未稼働だったが、追加検証でDocker Desktopを起動し、実ローカルSupabaseの直接HTTP API・SDK・ブラウザ結合試験を実施した。実Google OAuth往復と本番redirect許可リストの照合は未確認。各検証の範囲を以下に区別する。Phase 4以降には着手していない。

## 認証とデータ分離（R12・R15）

- `@supabase/supabase-js`のGoogle OAuth・PKCEを使用。SDKがcode交換、セッション永続化、トークン更新を担当。秘密鍵・DBパスワード・Google client secretは不要。接続値は`.env.local`に`.env.example`の公開値を設定する。publishable／anon keyを使用し、管理者キーは拒否する。
- 未設定時は従来のローカル試作。設定済みで未認証ならGoogleログインを提示し、クラウド取得失敗をローカル空ライブラリへ暗黙フォールバックしない。未ログインで端末データを開く操作は「この端末のローカル試作を開く」という明示操作で分離する。
- `CloudAuth`は認証イベントを購読し、ユーザー変更で世代を進める。クラウドUI・フォーム・バックアッププレビューを世代とユーザーIDで再生成する。クラウド編成のIndexedDBやlocalStorageへのキャッシュ保存は行わない（SDKの認証セッションは別のproject別キーに保存）。
- repositoryは開始時にユーザーとセッション世代を照合し、要求に**開始時のJWTを固定**する。SDK内部の非同期token取得中にアカウントが変わっても、旧操作を新ユーザーのJWTで送らない。応答後も世代を照合し、古いユーザーの結果を受け付けない。
- ログアウトは通信前に画面・世代を無効化。通信失敗でもproject別のブラウザ認証保存を削除し、再読み込みで旧アカウントが復活しないようにする。他タブのセッション削除も画面消去に反映する。ログアウトはこのブラウザの`scope: local`で、他端末のセッションまで一括失効させない。
- 入力・下書きは保存失敗時に保持する。ログアウト・実際のアカウント切替では分離を優先して消去する。手動ログアウト前には未保存入力の破棄確認を行う。既にサーバー処理を開始した旧ユーザーの要求はログアウト後に完了し得るが、新ユーザーに所有者を変更したり、その応答を表示したりしない。
- 再表示時は起動・一覧再読み込み・フォーカス復帰時に再取得する。編集中は自動再取得で下書きを上書きしない。リアルタイム共同編集は対象外。

## DB・API・原子的保存

マイグレーションは`supabase/migrations/202612030001_fleet_library.sql`。空の対象スキーマに適用する追加migrationであり、既存テーブルをdrop／自動変換しない。全体をtransactionで適用する。

| 要素 | 実装 |
|---|---|
| fleets | UUID、auth.users所有者FK、名前、raw deck JSONB、メモ、URL配列、サーバー時刻、revision |
| fleet_labels | 所有者、編成、kind、永続キー、表示名。複合FK `(fleet_id,user_id)` で所有者を一致させ、編成削除にcascade |
| 主キー | `(id,user_id)`、ラベルは`(fleet_id,user_id,kind,label_key)`。基本設計の単独UUID PK案から変更。同じバックアップを別アカウントに復元してもID衝突や他所有者の上書きを起こさないため |
| RLS | 両表でENABLE／FORCE。authenticatedのauth.uid()とuser_idをUSING／WITH CHECKで照合。owner・目的・更新日索引 |
| 表の権限 | anon／PUBLICから全権限を除去。authenticatedはSELECTのみ。直接INSERT／UPDATE／DELETEは許可しない |
| `fleet_read_snapshot()` | SECURITY INVOKER。RLS＋明示owner条件で本人の編成とラベルを1 SQL snapshotのJSON配列として返す。RESTの既定行数制限による黙ったバックアップ欠落や、ページング中の追加削除で行が飛ぶ問題を避ける |
| `fleet_write_batch(jsonb)` | 編成と全ラベル、複数編成を一括transaction。最大500件・payload 32 MiB。更新はowner＋行ロック＋expectedRevisionを照合。1件でも失敗したら全体rollback |
| `fleet_delete(uuid,bigint)` | ownerと期待revisionを照合して削除。ラベルは同transactionでcascade |

書き込みRPCは**SECURITY DEFINER**を採用。直接DML権限を与えず原子的なラベル更新とrevision照合を必須にするため、基本設計のSECURITY INVOKER候補から変更した。`search_path=''`、固定・完全修飾された表参照、動的SQLなし、入口でauth.uid()必須、全操作に明示owner条件、PUBLIC／anonのEXECUTE剥奪、authenticatedだけにEXECUTEという制限を組み合わせる。SELECTはINVOKER＋RLSを通す。

user_idはクライアント値を使用せず、RPCのauth.uid()から決定。created_at／updated_at／revisionもサーバーが決める。新規はrevision 1、更新は現在値+1。バックアップ内の版番号や所有者、時刻でクラウド状態を上書きしない。初回クラウド移行の作成・更新時刻は移行実行時になる（元のローカル記録は残る）。古いrevision・重複・不正なラベル／URL等は拒否する。

`FleetRepository`はUIから分離済み。`SupabaseFleetRepository`はSDKでRPCを呼び、サーバーが返す版・時刻を表示用レコードへ変換する。ローカルadapterも同じ戻り値形式に揃えた。サーバーの詳細エラー・tokenを表示やログへ出さず、競合／認証／通信のメッセージへ変換する。新規登録と復元の新IDは再試行時も保持し、不明な通信結果に対して再送しても別IDの重複を自動作成しない。

## 明示的移行・バックアップ／復元（R13）

バックアップは現在の保存先から全件を取得し、format=`kancolle-fleet-library`／version=1／出力日時／recordsを含むJSONを作る。ownerやセッション情報は含めない。最大500件・32 MiBで、超過時は部分出力を成功扱いにせずエラーにする。raw deckの型・省略・未知項目・位置は従来どおり保持する。

復元は全件を検証してからプレビューし、件数とID重複を表示。既定は「同じIDをスキップ」、ほかに「すべて別IDの複製」「同じIDだけ置換」を選択可能。置換はプレビュー時の現在revisionを使用し、その後に変更されたデータを上書きしない。対象外の編成を削除する操作はない。不正JSONや途中失敗で部分復元しない。復元データのuser_id等はwhitelist変換で取り除き、SQLでも無視する。

ログイン後の「IndexedDBからの移行を確認」で、このoriginの既存ローカルDBを読み、クラウドのIDと照合する。ここでは送信せず、続く確認操作で初めてクラウドへ保存する。**ローカルの自動削除・暗黙の移行はない。** 端末やoriginが異なる場合は、元の画面で全ライブラリをバックアップしてから移行先で明示復元する。編集中の下書きがある間は移行・復元を止め、先に保存／取消を案内する。

## 実行した検証

| 検証 | 結果と範囲 |
|---|---|
| `npm test` | 61件成功（Phase 1・2の43件を含む）。型保持、保存adapter、バックアップ検証・重複対策、認証切れ、世代切替、遅延応答拒否、JWT固定等 |
| 組込みPostgreSQL SQL試験 | PGlite上で**実際のmigrationを適用**し、anonの全CRUD／RPC拒否、2ユーザー分離、WITH CHECK、複合FK、期待revision、既存データの置換を含むrollback、ラベルcascade、別ユーザーへの同一ID復元を検証。auth schema・JWT claim設定とDBロールは試験用に構築。Supabase GoTrue／PostgRESTを経由した試験ではない |
| `npm run typecheck`／`npm run build`／`npm run master:check` | 成功。SDKとゲームマスターを別chunkに分割 |
| `npm run test:ui` | PC1280×900／スマホ375×812で計14件成功。既存12件の回帰＋バックアップ・スキップ／複製復元・不正ファイル保護 |
| `npm run test:ui:cloud` | 同じ両幅で計6件成功。**Auth／API応答はPlaywrightの模擬応答**。実SDKのPKCE URL生成、明示移行と元DB保持、本人だけのバックアップ、復元失敗保護、ログアウト・別ユーザーへの切替、ログアウト通信失敗後の認証保存除去を検証。RLSの実HTTP成功とは見なさない |
| 開発URL | `npm run dev`を実際に起動し`http://127.0.0.1:5173/kancolle-fleet-library/`を確認。`--strictPort`で使用中ポートへの無言の繰上がりを防止 |
| 設定済みプロジェクトの公開Auth設定 | 公開キーによるGETのみ実行。HTTP 200、Google provider有効を確認。redirect許可リストは応答に含まれず確認不能。DB read/writeや設定変更はしていない |

両幅の模擬クラウド画面をスクリーンショットで目視確認。試験用データ・画面は合成データでありGitに登録しない。依存追加時のnpm auditは脆弱性0件。

## Docker起動後の追加結合試験（2026-12-03）

ユーザー指示に基づきWindowsで起動を実施。Docker client 24.0.2には`docker desktop start`がなく、既存の`C:\Program Files\Docker\Docker\Docker Desktop.exe`を`Start-Process -WindowStyle Hidden`で起動した。約10秒後の`docker info`でEngine 24.0.2／Linuxを確認。追加のGUI操作は不要だった。Docker設定へのアクセスにはCodexの制限外実行を使用したが、WindowsのRunAsによる管理者起動は行っていない。

`npm exec supabase -- start`でこのリポジトリ専用スタックを起動し、初期化時に既存migrationのローカル適用を確認。PostgreSQL 17.12.0.006、GoTrue v2.199.0、PostgREST v16.6、Kong 2.8.1を使用。初回のイメージ取得には一時的レート制限があったが、CLIの再試行で成功した。本番とのlinkや本番SQL実行はない。既存DBのresetも行っていない。

| 追加検証 | 実施結果 |
|---|---|
| `npm run test:api:local` | **実HTTP成功**。ローカル公開キーと合成2ユーザーで、anon全CRUD／RPC拒否、別ユーザーの直接REST読み取り不可・更新削除拒否、所有者のサーバー決定、原子的rollback、revision競合、cascadeを確認 |
| `npm run test:integration:local` | **4件成功**。実GoTrue＋PostgREST＋PostgreSQLと製品のSupabase adapterで、保存・読込・編集・raw保持・本人backup、復元競合・通信失敗保護・既存置換rollback、別ユーザーへの同一ID復元とスキップ／複製、refresh／logout／同一SDK clientのユーザー切替を確認 |
| `npm run test:ui:local` | **PC1280×900／スマホ375×812の2件成功**。実ローカルAPIを使用し、期限切れ扱いのセッションからの実refresh、明示IndexedDB移行、編集競合時の入力保持、編集後JSONの一致、バックアップ／復元と通信切断時の保護、logout・別ユーザーの空ライブラリ・明示的な別ユーザーへの復元、元IndexedDB非削除を確認 |

ブラウザの成功応答は模擬していない。通信切断・遅延だけを試験中に注入し、失敗前後の正本は実APIから再照合した。GoogleログインUIや本番Authへの接続は使用せず、Node側でローカルの合成emailユーザーの正規セッションを発行し、ブラウザへ渡している。製品にパスワードログインUIを追加したものではない。

遅い回線で保存直後の再取得が完了する前に古いJSONを出力し得る順序をコード確認で見つけ、編集画面を閉じるのを再取得完了後へ変更。実ブラウザ試験で再取得を500ms遅延させ、その間は出力が無効で、完了後は編集後のJSONになることを確認した。

試験の接続先はloopbackに制限し、CLI statusからローカルの公開キーだけを一時的に渡した。認証セッション・パスワード・キーをGitや試験レポートに記録しない。生成した合成編成は各試験の合成ユーザー本人として削除した。合成Authユーザーとローカルスタックは検証用領域に残る。

## ローカル再現手順

初回実装時にはDocker engineのnamed pipeがなく実スタックを起動できなかったが、上記の追加作業で解消した。Supabase CLI 3.5.0と`supabase/config.jsonc`を使用する。管理者キー・本番DBパスワードを試験に使用しない。実Google OAuthは引き続き未確認。

Dockerを利用できる環境で、ユーザーが次を実行する。CLIはlockfileのv3を使用する（旧版の`--local`等を混ぜない）。これはローカル専用スタックで、本番とのlinkは不要。

```powershell
npm ci
npm exec supabase -- start
# 以下はローカルのテストDBを消去してmigrationを再適用する。必要なローカルDBがある場合は先に退避する。
npm exec supabase -- db reset --no-seed
```

ローカルの公開anon／publishable keyだけを一時的な環境変数へ設定して実行する。ローカルキーはCLI statusの表示等でユーザーが確認する。secret／service_roleやDB passwordをコード・Git・試験ログへ保存しない。

```powershell
$env:LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:LOCAL_SUPABASE_ANON_KEY = '<ローカルの公開キー>'
npm run test:api:local
npm run test:integration:local
npm run test:ui:local
Remove-Item Env:LOCAL_SUPABASE_ANON_KEY
Remove-Item Env:LOCAL_SUPABASE_URL
```

スクリプトはloopback以外の接続先を拒否し、本番では実行できない。合成2ユーザーをローカルemail signupで作成し、未認証・別ユーザーの直接REST CRUD、RPC、競合、原子的rollback、cascadeを確認する。ローカルconfigだけでemail確認を無効にしており、製品にパスワード認証UIを追加していない。合成AuthユーザーはローカルDBに残るため、検証専用スタックを用いる。失敗時の編成レコードも残り得る。再実行は前記のローカルresetから行う。

## 本番SQL適用手順（ユーザーの明示承認後のみ）

1. このmigrationと権限設計をレビューし、適用対象のプロジェクトを確認する。既存DBとローカル編成を退避し、利用中のユーザーデータを移行処理で消さない。
2. Supabase SQL Editorで`select to_regclass('public.fleets'), to_regclass('public.fleet_labels');`を確認する。既存テーブルがある場合は本migrationをそのまま実行せず、差分を再設計する。DROPによる解決は行わない。
3. 対象が空で適用承認がある場合だけ、migration SQL全体をSQL Editorで実行する。BEGIN〜COMMITで一括適用。既に適用済みなら再実行しない。ローカルCLIの`db reset`や本番resetは使用しない。手動適用したmigration名・日時を運用記録へ残す。
4. 両表のRLS有効／ポリシー、authenticatedのSELECTと3 RPCのEXECUTE、直接DML／anon権限なし、RPCの固定search_pathと関数所有者を確認する。認証ユーザーを用いた検証環境の直接API試験を優先する。
5. アプリを公開する前に、承認された検証用2アカウントで全CRUD・ラベル所有者不一致・バックアップ／復元・競合・アカウント切替を実APIで確認する。今回のローカル専用スクリプトのhost制限を外して本番で流用しない。

## Googleログイン確認手順・URL

1. `.env.local`がまだなければ`.env.example`からコピーする。既存ファイルは上書きせず内容を確認する。公開URLとpublishable keyのみでよい。設定変更後はViteを再起動する。
2. `npm run dev`で表示されたoriginとbase pathを確認する。既定は`http://127.0.0.1:5173/kancolle-fleet-library/`。`localhost`とは別originでIndexedDBも別領域。ポートを明示変更する場合、そのURLにもredirect許可が必要。
3. Supabase AuthのRedirect URLsに、実際に使用する上記の**末尾スラッシュを含む完全URL**があるかユーザーが照合する。`http://localhost:5173/`だけではbase path付きのURLとの一致を保証できない。Site URLは設定済みの`https://dhc.github.io/kancolle-fleet-library/`を想定するが、今回は変更していない。
4. Google Cloud側のOAuth redirectはアプリの開発URLではなくSupabaseの`https://<project-ref>.supabase.co/auth/v1/callback`であることを確認する。ローカルSupabaseで実Googleログインを試すなら別途そのcallbackとprovider設定が必要。今回はローカルOAuth secretを設定していない。
5. Googleでログイン→同じorigin/baseへcodeが戻る→セッション確立→クラウド一覧取得を確認。認証失敗や空の一覧ではローカルデータを自動移行しない。SQL未適用なら取得エラーが出るため、ログイン成功とDB準備完了を混同しない。
6. 合成編成で登録・別画面再取得・更新競合・別端末・バックアップ／復元を確認し、ログアウトで編成・下書き・復元プレビューが消えることを確認。別Googleアカウントへ切り替え、前ユーザーの内容が出ないことを確認する。

参考: [Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)、[PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)、[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)、[CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)。

残課題は実Google OAuth／本番redirect許可リストの照合、実端末・他ブラウザ、本番プロジェクト実設定との組合せ、ネットワーク不明結果の運用確認。ローカルのHTTP・JWT／refresh・アカウント分離は追加検証済みだが、本番運用可能とは判定しない。Google OAuthのローカル往復には別途Google側のcallbackとローカルprovider設定が必要で、秘密情報取得・設定変更は行っていない。Phase 4以降へは進めていない。
