# 艦これ編成ライブラリ / kancolle-fleet-library

再利用価値の高い艦隊・装備構成を選択的に蓄積し、海域・任務・遠征などの目的から素早く取り出す個人制作の非公式 Web アプリ。

全出撃の履歴管理や戦闘シミュレーションではなく、一度解決した攻略上の問題を繰り返し調査・検討する負担を減らす。フォルダ整理を要求せず、フラットな編成と複数ラベルで管理する。

## 開発
- React + TypeScript + Vite、GitHub Pages、Supabase (PostgreSQL / Auth / RLS)、Google OAuth。
- PC・スマートフォン共通のオンラインライブラリ。無料枠を前提に開始。
- 航海日誌拡張版・kcanotify のデッキビルダー v4 JSON を取り込み、作戦室・制空権シミュレータへ再出力する。
- 設計: [要求仕様](docs/requirements.md)、[基本設計](docs/design.md)、[開発計画](docs/development-plan.md)。
- 実装担当者は [AGENTS.md](AGENTS.md) を最初に読むこと。

Phase 1 のローカル試作を実装済み。JSONの貼り付け・ファイル入力、艦隊選択、艦娘と装備のプレビュー、v4 JSONのダウンロードが可能。ブラウザのメモリ内だけで動作し、再読み込みすると入力は消える。ライブラリ保存・編集・認証・DB接続は後続段階。

2026-12-03にPhase 1の完了条件を再確認済み。ユニットテスト31件、型チェック、production build、マスター整合性チェック、PC／スマートフォン幅のブラウザ試験4件が成功。要求仕様全体の受入条件（保存・目的別検索・編集・端末間同期等）の達成は後続段階で確認する。[完了判定と要求仕様の対応](docs/development-plan.md#phase-1-完了確認2026-12-03)を参照。

## 現在の制限

- 入力はv4のみ、最大1 MiB、JSONの深さ32・総ノード50,000。艦位置はs1〜s24、装備位置はi1〜i24とix。
- 原本出力はJSONの値・型・位置を保持するが、空白・改行・キー順序の一致は保証しない。
- 基地航空隊・連合情報は保持のみで表示・編集しない。関連が不明な艦隊外メタデータがある場合、部分出力を抑止し、全艦隊または原本全体の出力を案内する。
- マスターは固定版で、最新の全ID・任務周期の網羅性は未確認。不明IDは削除せず表示する。
- 実スマートフォン、Safari／Firefox、作戦室・制空権シミュレータへの実取り込みは未確認。保存・編集・ラベル・検索・コピーはPhase 2以降、認証・クラウド・バックアップ復元はPhase 3以降。

## 起動・検証
Node.js 22.12以上（検証環境: 24.14.0）、npmを使用する。

```sh
npm ci
npm run dev
```

表示されたURLの `/kancolle-fleet-library/` を開く（通常は `http://127.0.0.1:5173/kancolle-fleet-library/`）。ポート使用中はViteが別ポートを案内する。Phase 1では `.env.local` やSupabaseの設定は不要。

```sh
npm test
npm run typecheck
npm run build
npm run master:check
npm exec playwright install chromium
npm run test:ui
```

ブラウザ試験はproduction buildを専用ポート4178で起動し、PC幅1280px・スマホ幅375pxを確認する。他プロセスのサーバーを流用しない。`test-results/` のスクリーンショットはGit対象外。`npm run preview` でビルド済みアプリをローカル確認できる。公開用ワークフローは含めない。

## マスター
生成済みデータを同梱しており、通常の開発・ビルド時に上流取得は不要。

```sh
npm run master:update
npm run master:check
```

`data/master-sources.json` のcommit SHAを使い再生成する（ネットワーク接続が必要）。上流の最新版へ追随する場合だけ `npm run master:update -- --refresh-sources` を実行し、出典・件数・差分・ライセンスをレビューする。

取り扱う形式と制限、取得元の選定理由、検証結果・残課題は [Phase 1実装記録](docs/phase-1.md) を参照。

ゲーム運営・各外部ツールとは無関係。ゲーム画像・音声の再配布は初期実装の対象外。
