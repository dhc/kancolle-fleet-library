# 艦これ編成ライブラリ / kancolle-fleet-library

再利用価値の高い艦隊・装備構成を選択的に蓄積し、海域・任務・遠征などの目的から素早く取り出す個人制作の非公式 Web アプリ。

全出撃の履歴管理や戦闘シミュレーションではなく、一度解決した攻略上の問題を繰り返し調査・検討する負担を減らす。フォルダ整理を要求せず、フラットな編成と複数ラベルで管理する。

## 開発
- React + TypeScript + Vite、GitHub Pages、Supabase (PostgreSQL / Auth / RLS)、Google OAuth。
- PC・スマートフォン共通のオンラインライブラリ。無料枠を前提に開始。
- 航海日誌拡張版・kcanotify のデッキビルダー v4 JSON を取り込み、作戦室・制空権シミュレータへ再出力する。
- 設計: [要求仕様](docs/requirements.md)、[基本設計](docs/design.md)、[開発計画](docs/development-plan.md)。
- 実装担当者は [AGENTS.md](AGENTS.md) を最初に読むこと。

Phase 4は承認済みで、Phase 5は受入準備だけを実施。認証・クラウド保存・明示的移行・バックアップ復元を実装。v4 JSONを取り込み、選択艦隊をセット／個別に登録して、海域・任務・遠征から取り出せる。複数ラベル、未分類、検索、編集、複製、削除、メモ・参考URL、コピー・JSON出力は共通UIで利用する。

公開接続情報を設定するとGoogleログインと本人用Supabaseライブラリを使用する。既存IndexedDBは別領域として残し、自動送信・削除しない。未設定時は従来のローカル試作。登録前の入力・下書きは再読み込みやアカウント切替で消える。

**2026-12-04に本番SQLを個別承認後に適用済み。** PCの実Googleログイン・再読込維持、本番RLS／権限と匿名読取拒否、本人の一覧取得を確認した。実登録・別アカウント・実スマホの本番受入は未確認。[適用記録](docs/production-migration.md)を参照。同じ初回migrationを再実行しない。 Docker Desktop起動後、実ローカルSupabaseで直接HTTP API・RLS、SDK結合4件、PC／スマホ幅の実APIブラウザ2件を追加検証済み。[Phase 3の検証結果・適用／確認手順](docs/phase-3.md)を参照。

## クラウド設定

```powershell
# 既存の.env.localは上書きしない
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

`.env.local`には公開URLとpublishable keyだけを設定する。管理者キー・DB password・OAuth secretは不要。設定済みプロジェクトの公開Auth APIでGoogle provider有効を確認したが、redirect許可リストは公開されていないため未確認。

Viteの実起動URLは `http://127.0.0.1:5173/kancolle-fleet-library/` を確認済み。Supabase Redirect URLsにこの完全URLがあるかユーザーが照合する。`localhost`やbase pathなしのURLとは異なる。ポート使用中は起動を失敗させ、別ポートへ無言で切り替えない。SQLは[マイグレーション](supabase/migrations/202612030001_fleet_library.sql)をレビューし、ユーザーが適用を明示承認してから実行する。アプリ起動・ビルド・pushではSQLを適用しない。

2026-12-03にPhase 1の完了条件を再確認済み。ユニットテスト31件、型チェック、production build、マスター整合性チェック、PC／スマートフォン幅のブラウザ試験4件が成功。要求仕様全体の受入条件（保存・目的別検索・編集・端末間同期等）の達成は後続段階で確認する。[完了判定と要求仕様の対応](docs/development-plan.md#phase-1-完了確認2026-12-03)を参照。

## 基本の使い方

1. 海域／任務／遠征を開き、方面・周期・区分・検索で目的を選ぶ。登録件数が0件の目的も選択可能。
2. 「編成を追加（この目的）」からJSONを取り込むと、目的のラベルが自動で付く。全編成からは未分類のまま登録できる。
3. 艦隊を選び、名前の自動候補を確認して保存。複数艦隊はセットまたは個別登録を選べる。ラベル・運用メモ・参考URLは必要な場合だけ追加する。
4. 同じ編成に海域・任務・遠征・自由ラベルを複数付け、どの目的からも参照する。全編成では名前・ラベル・メモを検索し、ラベルや未分類で絞り込める。
5. 詳細から編集。艦娘・装備欄はフォーカスを外すと下書きに反映し、「変更を保存」で確定する。艦ID・装備IDの候補にはマスター名を表示。並べ替えは指定位置との交換／空き位置への移動。コピー・出力は保存済みの内容を対象とする。

ローカル保存領域は `kancolle-fleet-library-local-v1`。保存失敗では入力を残し、既存データが不正な場合はリセットしない。クラウドの取得失敗を、ローカルの空ライブラリへ暗黙切替しない。

## 移行・バックアップ・復元

ログイン後に「バックアップ・復元・ローカルデータ移行」を開き、「IndexedDBからの移行を確認」で件数・重複を確認する。次の確認操作で初めてクラウドへ送信し、元のIndexedDBは削除しない。元データと同じoriginから開く必要があり、別originなら元画面でJSONバックアップして移行先で復元する。

全ライブラリのバックアップは現在の保存先／ログイン中の本人だけが対象。復元は全件検証し、既定は同じIDをスキップする。「別IDの複製」または「同じIDだけ置換」も明示選択できる。全削除は行わず、途中失敗・更新競合ではバッチ全体を中止する。現在の一括上限は500件・32 MiBで、上限超過時は部分バックアップを作らずエラーにする。

## 現在の制限

- 入力はv4のみ、最大1 MiB、JSONの深さ32・総ノード50,000。艦位置はs1〜s24、装備位置はi1〜i24とix。
- 原本出力はJSONの値・型・位置を保持するが、空白・改行・キー順序の一致は保証しない。
- 基地航空隊・連合情報は保持のみで表示・編集しない。関連が不明な艦隊外メタデータがある場合、部分出力を抑止し、全艦隊または原本全体の出力を案内する。
- マスターは固定版で、最新の全ID・任務周期の網羅性は未確認。不明IDは削除せず表示する。
- 任務周期は確認できたコードだけを分類し、単発・季節・コード不一致は未確認とする。遠征B4も根拠の食い違いがあるため交戦区分は未確認。[分類調査・制限事項](docs/phase-2.md)を参照。
- 艦ID差し替え時も装備・Lv等を保持する。艦娘や装備の削除は当該オブジェクトの未知項目も削除するため確認が必要。基地航空隊は編集対象外。適合装備・遠征成功・制空等の計算は行わない。
- Chromium・Firefox・WebKitのPC／スマホ幅を確認済み。実スマートフォン・実Safariは未確認。外部ツールの対応範囲は[Phase 4記録](docs/phase-4.md)を参照。PCローカルURLでの実Google往復・再読込維持は確認済み。本番redirect許可リスト全体とHTTPS検証URLでの往復は未確認。実ローカルSupabase HTTP経由のRLS・JWT更新・アカウント分離は追加検証済み。本番適用・公開は別途承認が必要。

## 起動・検証
Node.js 22.12以上（検証環境: 24.14.0）、npmを使用する。

```sh
npm ci
npm run dev
```

表示されたURLの `/kancolle-fleet-library/` を開く（既定は `http://127.0.0.1:5173/kancolle-fleet-library/`）。ローカル試作だけなら `.env.local` は不要。ローカル保存先はoriginごとなので、同じポート・ホスト名で開く。

```sh
npm test
npm run typecheck
npm run build
npm run master:check
npm exec playwright install chromium firefox webkit
npm run test:ui
npm run test:ui:cloud
npm run licenses:check
npm run security:repo
npm audit --audit-level=moderate
```

ブラウザ試験はproduction buildを専用ポート4178で起動し、PC幅1280px・スマホ幅375pxを確認する。他プロセスのサーバーを流用しない。`test-results/` のスクリーンショットはGit対象外。`npm run preview` でビルド済みアプリをローカル確認できる。試験群はViteのpreview競合を避けるため順番に実行する。公開用workflowは手動起動だけで、pushでは公開しない。

Phase 2検証結果（2026-12-03）: Phase 1を含むユニット43件、UI12件、型チェック・ビルド・マスター整合性チェック成功。UI試験はテスト用の独立したブラウザ領域に保存するので、通常の利用データは変更しない。

Phase 3検証結果（2026-12-03）: ユニット61件（実PostgreSQLのmigration・RLS試験を含む）、ローカルUI14件、クラウド模擬UI6件、型チェック・ビルド・マスター整合性成功。`test:ui:cloud`は模擬応答の試験。さらにDocker Desktopを起動し、実ローカルSupabaseへの`test:api:local`、`test:integration:local`4件、`test:ui:local`2件が成功。後者2つはローカルAPI URLと公開キーの一時環境変数が必要で、[再現手順](docs/phase-3.md)を参照。どの結合試験も本番を接続先にしない。

## マスター
生成済みデータを同梱しており、通常の開発・ビルド時に上流取得は不要。

```sh
npm run master:update
npm run master:check
```

`data/master-sources.json` のcommit SHAを使い再生成する（ネットワーク接続が必要）。上流の最新版へ追随する場合だけ `npm run master:update -- --refresh-sources` を実行し、出典・件数・差分・ライセンスをレビューする。

取り扱う形式と取得元は [Phase 1実装記録](docs/phase-1.md)、ローカル保存・分類調査は [Phase 2実装記録](docs/phase-2.md)、認証・DB・RLS・移行／復元・適用手順は [Phase 3実装記録](docs/phase-3.md) を参照。

ゲーム運営・各外部ツールとは無関係。ゲーム画像・音声の再配布は初期実装の対象外。

## Phase 4・公開準備

ユニット63件、ローカルUI54件、模擬クラウドUI24件、実ローカルSDK4件・API UI6件、外部実サイト8件、直接API/RLS、型チェック・build・マスター／ライセンス整合性が成功。ブラウザはChromium／Firefox／WebKit、1280px／375px幅。100／500件の合成編成で性能も確認した。要求R01〜R15の対応と未確認事項は[Phase 4記録](docs/phase-4.md)に記載。基地航空隊の表示・編集は未実装で、全要求達成とは判定していない。

[Pages workflow](.github/workflows/pages.yml)は`workflow_dispatch`、main、確認文字列`DEPLOY_PAGES`が必要。今回未起動。公開接続値はActionsのRepository Variables `VITE_SUPABASE_URL`／`VITE_SUPABASE_PUBLISHABLE_KEY`からbuild時に埋め込む。管理者キー・秘密値は設定しない。詳しいSQL適用・Google/OAuth URL照合・初回公開・確認・復旧手順とユーザー作業は[公開前チェック](docs/phase-4.md#ユーザーが公開前に実施する作業)を参照。

**本番SQL適用・OAuth設定変更・Public化・Pages実公開は別途明示承認が必要。** 実Google往復・本番redirect許可リスト・実端末・Actions実行は未確認。本アプリ自身のLICENSEは未設定のため公開前に配布方針を決める。依存runtime12件のMIT／0BSD通知は`public/licenses/npm-notices.txt`に同梱。

外部実サイト試験は合成JSONだけを使用し、明示実行する。公開workflowでは実行しない。

```sh
npm exec playwright test -- --config playwright.external.config.ts
```

## 作業継続・再開

[docs/PROGRESS.md](docs/PROGRESS.md)に現在のフェーズ、完了／途中／未着手、試験結果、既知の問題、次の作業を記録する。タスク完了や重要な実装判断時に更新する。使用量上限・セッション終了後は、当初の依頼と仕様・設計、本書、進捗記録を読み、`git status --short`／`git diff`／`git log -5 --oneline`で実際の状態と照合する。完了作業を不用意にやり直さず未完了から継続し、仕様・設計方針を変更しない。状況確認で止まらず実装・試験まで進め、完了・未完了・残問題を報告する。

## Phase 5・受入準備のみ

`f057b35`を隔離Linux（Ubuntu24.04／Node24.14.0）で検証し、unit63件・UI54件・模擬クラウドUI24件、型・build・マスター・ライセンス整合性が成功。公開workflowは使っていない。再現用の`scripts/linux/`と、読み取り専用のSQL適用前確認`supabase/checks/pre-migration.sql`を用意した。後者の実行確認もローカルDBのみ。

[受入準備・確認手順](docs/phase-5-acceptance.md)では、DB未適用でも可能なGoogleログイン→元URLへの復帰→セッション確立と、SQL適用後の保存受入を分離した。最優先は**PC登録→実iPhoneで同じアカウントから目的逆引き・参照・実コピー→別アカウントで不可視**。実Google・実iPhoneは未確認。

実iPhone用の限定HTTPSはTailscale Serveを候補に、URL・許可Host・終了手順を記載したが未開通。Privateリポジトリで使える配信先の条件、既存DB／backup確認、アプリ自身のライセンス選択肢も整理済み。本番SQL適用、OAuth設定変更、Public化、Pages公開は各々の個別承認まで実施しない。基地航空隊などの機能追加も行っていない。

Phase 5受入準備は承認済み。現在の操作手順は[PC・実スマートフォン受入操作票](docs/acceptance-operator.md)を参照。実Googleのアカウント選択まで到達し、ユーザーによる認証・復帰確認待ち。Tailscaleは接続済み・MagicDNS有効・Serve未設定を確認したが、HTTPSは開通していない。基地航空隊表示・編集、任務周期の一部、遠征B4の未確認は[初期公開の非阻害残課題](docs/backlog.md)として承認済みで、今回機能追加は行わない。
