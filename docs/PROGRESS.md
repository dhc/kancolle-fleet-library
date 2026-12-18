# 作業進捗

## 登録クリアの公開完了（2026-12-18）

ユーザーの反映承認により12923330e5a4a066679a7c61ce35a83fbc757868を[Run 50285218120](https://github.com/dhc/kancolle-fleet-library/actions/runs/50285218120)でPages公開。unit63・型/build・UI74件成功、Chromium専用共有の他ブラウザ4件はスキップ。audit脆弱性0。ローカル模擬クラウド32件成功・4スキップ。簡易登録URLと修正版JSはHTTP200、取り消し・保存完了コードを配信assetで確認。実スマートフォンの今回修正版操作は未確認。保存済み編成・DB・OAuth設定の変更なし。以下の未公開記述は過去時点。

公開前最終確認: 上記統合後の模擬クラウド32件も成功、Chromium専用共有の他ブラウザ4件はスキップ。本番APIの試験ではない。通常・簡易登録を保持した最新mainへ統合済み。Pages公開承認に基づき手動workflowを実行する。

2026-12-18公開前統合: push時にorigin/mainのPWA簡易登録更新（6218776まで）が判明し取り込んだ。通常登録は共通useRegistrationを維持し、PWA簡易登録も保存後にJSON・艦隊選択・ラベル・共有IDをクリアするよう修正。許可済みクリップボードの起動時自動再読込を廃止し、明示ボタンのみで取得する。取り消し後の再起動でも旧JSONを再投入しない。unit63・型/build成功、通常＋簡易登録の3ブラウザPC/スマホ試験44成功・Chromium専用共有の他ブラウザ4スキップ。模擬クラウド回帰と公開は進行中。

## PWA の既定の起動先（2026-12-08）

ホーム画面のアプリアイコンから簡易登録を開くよう manifest の `start_url` を変更。アプリ ID と通常ライブラリのショートカットを維持した。ユニット63件、型チェック込みビルド、Chromium スマホ幅の簡易登録3件が成功。公開版への反映と既存インストールの更新、iPhone／Android の実機起動は未確認。

## PWA・簡易登録（2026-12-06、実装・自動試験完了）

- 起点は `979aed3`。既存の Pages ベースパスに manifest・アイコン・Service Worker と2つのショートカットを追加。クリップボード／貼付、艦隊選択、自動名、任意ラベル付きの簡易登録を通常と同じ Repository に接続した。
- 最近使用したラベルはブラウザ内でユーザーごとに最大12件。共有 POST の原本は15分の有効期限付きで IndexedDB に保管し、OAuth 復帰・保存・取消・期限切れを処理する。共有 ID を保存 ID と共用して再読み込みや保存応答紛失時の重複を防ぐ。
- ユニット63件、型チェック、production build、マスター・ライセンス・リポジトリ監査が成功。Chromium／Firefox／WebKit の PC・スマホ幅で通常 UI 68件、クラウド模擬 UI 32件が成功。各グループの4スキップは Chromium 専用の共有シナリオに対する Firefox／WebKit 分。Chromium で Clipboard API、Manifest のインストール要件エラーなし、Service Worker の scope、テキスト／JSON ファイル POST を確認した。
- ローカル Supabase は Docker イメージ取得のレート制限と容量不足で起動できず、実スタック用の追加 UI 試験は未実施。Android 実機のインストール・ショートカット・各共有元からの共有、実 Google OAuth、本番 Supabase 保存は未確認。[Android 受入手順](pwa-acceptance.md)に記載した。Pages 公開 workflow は承認待ち。
## 登録フォームのクリア修正（2026-12-18）

登録成功・確認済みの取り消しで入力／プレビューと再試行用データを破棄し、次回追加は空フォームにする。取り消しボタンを追加し、保存処理中は無効。取り消し確認拒否・保存失敗では入力を保持する。ユニット63件、型チェック、ビルド成功。3ブラウザ×PC／スマホ幅で登録・取り消し・失敗時保持・既存編集出力の回帰30件を確認。初回sandbox内のVite一時ファイルEPERMは権限付き再実行で解消。今回Pages未公開、実スマホ未確認。DB・保存済み編成データの変更なし。

2026-12-04公開完了: ユーザー承認により18119835e1e4244a5c4cc880ae715cc5a07ea1c8をRun #3（https://github.com/dhc/kancolle-fleet-library/actions/runs/47316889391）でPagesへ公開。GitHub上のunit・型/build・UI・security/audit等とbuild／deployが成功。公開HTML／CSS／JSはHTTP200、新しいdetail-identity／detail-item-contentと背景色を配信assetで確認。実スマホでの今回新UIの最終目視はユーザー確認待ち。DB・既存データ・OAuth設定は変更なし。以下のPages未公開は過去時点の記録。

2026-12-04: ユーザーが参考画像に寄せた詳細UIのデプロイを承認。18119835e1e4244a5c4cc880ae715cc5a07ea1c8をmainへcommit・pushし、手動Run #3（47316889391）を起動。現時点で完了は未確認。DB・既存データ・OAuth設定の変更なし。

2026-12-04参考画像反映: 艦種と艦名を同一行、Lv・HPを次行、速力／対潜／運をコンパクトな行にまとめた。艦・装備IDの常時表示と改修0の表示を省き、装備名＋改修／熟練を中心に配置。未指定値は—（未指定）、元位置・明示ix・不明ID・枠外注意は維持。暗い紫寄りの背景と青い区切り線へ調整。型/build成功、最終調整後は3ブラウザ×PC/スマホ幅の登録→逆引き→編集→コピー／出力6件を再実行して全成功。直前版の全54件・模擬24件成功と区別する。スマホ幅キャプチャ目視確認済み。実スマホ・Pages反映は未実施。

## 詳細閲覧UI改善（実装・ローカル検証完了）

2026-12-04: DetailDeck／ShipRowで1隻1行、左に艦情報、右に展開済み装備の詳細専用表示へ変更。上部に主要操作を集約し、詳細をダーク配色・スマホ左右配置に調整。速力は現行データにないため未指定。未知項目・装備位置を保持し、パーサ・モデル・保存・編集ロジック・DB・基地航空隊は変更なし。

型・unit63・build成功。3ブラウザ×PC1280／スマホ375のUI54件、模擬クラウド24件成功。初回sandbox内Firefoxクラッシュは起動権限の切り分け後に全件再実行して成功。左右／縦配置と編集→JSONコピー／出力の保持を検証。PC・スマホの合成キャプチャを目視確認。docs/detail-ui.md参照。

残り: 今回新UIの実スマホ確認とPages公開は未実施。公開workflowは起動しない。今回の実装差分はgit status／diffで照合する。以下はリリース履歴。

2026-12-04確定: 個人利用の先行リリースとしてPages公開済み。実スマートフォンでGoogle Aログイン・既存編成・3目的逆引き・艦娘装備参照・JSON実コピー貼付・ログアウトをユーザー確認。PCの公開先OAuth／既存データ／ログアウト確認はユーザー希望で後日実施とし、未実施を維持。別Google Bの本番分離も未実施。積極的な一般向け利用案内は行わない。公開正常確認後の停止承認に基づき、foreground Serveを起動元Ctrl+Cで終了し、serve status --json={}を確認。検証Vite 4182／5173も起動元から終了しlisten 0件。停止後もPages HTTPS 200。Tailscale自体・DB schema・既存データ・OAuth設定は変更していない。

以下の進行中・Serve未停止は過去時点の記録。最新結果は本節を優先する。

2026-12-04追記: 公開Pages URL上で、ユーザーが実スマートフォンの同一Google Aログイン・既存編成表示・海域1-1／任務あ号／遠征長距離練習航海の逆引き・艦娘装備参照・JSONコピーと本人用メモへの実貼付・ログアウトによる画面データ消去を確認し「スマホ確認OK」と報告。本人報告による実機結果で、AI直接観察ではない。残りはPCの公開URLでのログイン／既存データ／ログアウト確認。その後、承認済みのServe終了を実施する。現時点でServe未停止、別Google B未実施。

最新: Run #1はWebKit OS依存不足で失敗（36成功／18起動失敗、公開なし）。npm exec --の区切りを修正したb7d94caのRun #2（47231821910）はunit63・UI54等とbuild／deploy成功。公開URLでログイン前表示・Google選択画面まで確認。本人認証・既存クラウド参照・PCログアウト・実スマホ最終確認待ち。Google認証はtab11で本人操作へhandoff。Serveは未停止。詳細initial-release.md。

## 初期先行リリース実行中（2026-12-04）

ユーザーが個人利用目的のGitHub Pages初回公開、必要なPages／Variables設定、公開workflow、公開先OAuth・既存データ・PC／スマホ確認、確認後のServe終了を承認。積極的な利用案内は行わない。B試験は未実施のまま。DB変更・既存データ削除・機能追加なし。

Pages sourceをGitHub Actionsに設定・保存確認。Repository Variablesが空だったため、.env.exampleの公開値2件を追加・一覧で確認。mainの2e22a58に対してDEPLOY_PAGESで手動workflowを起動。完了・公開動作はまだ未確認。次はActions成否→公開HTTPS→本人Google操作→クラウド参照→実スマホ確認→Serve停止。以下は実行前の履歴。

最終更新: 2026-12-04。再開時は本書、当初指示・AGENTS・要求・設計とgit status／diff／logを照合し、未完了から継続する。

## 現在のフェーズ

Phase 5主要実環境シナリオ承認済み。初期リリースに向けた基本機能の実装完了、公開作業の準備へ移行。新規機能は追加しない。今回開始時HEADは0b0ed96、作業ツリーclean。成果物commitはgit logで照合する。

## 完了済み

- Phase 1〜4の実装・総合試験・公開準備と、f057b35の隔離Linux回帰検証。
- 本番初回SQLは個別承認後に適用。RLS／権限・anon拒否・本人一覧取得を確認。SQL Editor適用でCLI migration履歴は未調整。初回SQLを再適用しない。
- PCの実Googleログイン・復帰・再読込維持。実編成の登録、1-1／あ号／長距離練習航海の3ラベル、再読込保持。
- 個別承認後のTailscale Serve tailnet限定HTTPSとSupabase完全Redirect URL1件追加。Google Cloudの設定は変更していない。
- 実iPhoneの同一Google Aで3目的逆引き・構成参照・JSONコピーと実貼付、A再ログイン後の保持（ユーザー報告）。主要シナリオの受入をユーザー承認。
- 別Google Bは未実施とし、個人利用非阻害・一般公開前の確認事項にする判断をユーザー承認。
- 今回README／計画／Phase 5結果を同期。公開の判断・手順・セキュリティをrelease-readiness.md、保全・復旧・更新・Serve終了をoperations.mdに整理。

## 実装途中・未着手

製品コードの実装途中はなし。リポジトリはユーザー操作でPublic化済み（2026-12-04、GitHub APIで確認）。MITライセンス（著作権者dhc）はユーザー承認後に反映済み。Pages実公開は個別承認待ちで未実施。契約プラン・Pages source・Variables・environment保護・Actions本番実行は未確認。Tailscale環境は終了手順のみ作成、停止していない。

## テスト

- 今回: unit63件、型を含むbuild、master整合性、runtime12依存の通知整合性成功。Git追跡パス・全参照履歴／ステージの秘密情報パターン検査成功。npm auditは脆弱性0件（初回sandbox内の通信失敗後、承認済みネットワークで再実行成功）。
- 既存: Windowsの3エンジン×PC／スマホ幅UI54・模擬24、実ローカルSupabase直接API／2ユーザーRLS・SDK4・API UI6、外部実サイト8、100／500件性能。Linux f057b35もunit63・UI54・模擬24等成功。詳細Phase 3〜5参照。今回UIを再実行したとは扱わない。
- 実環境: 前記PC・実iPhoneフロー成功。本番B分離、実端末編集／障害／競合／復元、原本とコピーの全フィールド照合、PagesでのOAuth／運用復旧は未確認。

## 既知の問題・限界

B01基地航空隊表示編集、B02任務周期一部、B03遠征B4区分は初期公開非阻害として承認済み。未知情報を原本保持し推測変換しない。P01本番B分離は個人利用非阻害・一般公開前確認。要求を削除したり全達成扱いにしない。backlog.md参照。

アプリ自身はMITライセンス（[LICENSE](../LICENSE)、Copyright (c) 2026 dhc）。Privateリポジトリでも通常Pagesサイトは公開になる。個人データ・token・実原本・バックアップ・個人端末DNSをGitに追加しない。パターン監査は網羅的な秘密／個人情報検査ではない。

## 次に行うこと

1. Public化とMITライセンス（著作権者dhc）の確定は完了。Pages実公開は別承認待ち。
2. 本人がJSONバックアップを保管。一般公開前にBで不可視性・操作拒否を確認する（一般公開まで未実施として維持）。
3. 承認範囲内でPages設定・Variables・保護・実URL／OAuthを確認。初回SQLは再実行しない。公開承認後だけmainの手動workflowを起動する。
4. 公開先でPC／実iPhoneの受入を再確認し、代替先の確認後に限定Serve停止を調整する。Redirect URL削除も別承認。

根拠: phase-5-acceptance.md、acceptance-operator.md、production-migration.md、release-readiness.md、operations.md。AIは今回外部環境・公開範囲・ライセンスを変更していない。ユーザーによるPublic化と、MITライセンス（著作権者dhc）への承認・反映を記録した。製品コード変更なし。
