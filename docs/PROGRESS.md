# 作業進捗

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
