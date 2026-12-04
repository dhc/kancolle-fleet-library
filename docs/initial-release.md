# 初期先行リリース記録

2026-12-04確定: 個人利用の先行リリースとしてPages公開済み。実スマートフォンでGoogle Aログイン・既存編成・3目的逆引き・艦娘装備参照・JSON実コピー貼付・ログアウトをユーザー確認。PCの公開先OAuth／既存データ／ログアウト確認はユーザー希望で後日実施とし、未実施を維持。別Google Bの本番分離も未実施。積極的な一般向け利用案内は行わない。公開正常確認後の停止承認に基づき、foreground Serveを起動元Ctrl+Cで終了し、serve status --json={}を確認。検証Vite 4182／5173も起動元から終了しlisten 0件。停止後もPages HTTPS 200。Tailscale自体・DB schema・既存データ・OAuth設定は変更していない。

以下の進行中・Serve未停止は過去時点の記録。最新結果は本節を優先する。

2026-12-04追記: 公開Pages URL上で、ユーザーが実スマートフォンの同一Google Aログイン・既存編成表示・海域1-1／任務あ号／遠征長距離練習航海の逆引き・艦娘装備参照・JSONコピーと本人用メモへの実貼付・ログアウトによる画面データ消去を確認し「スマホ確認OK」と報告。本人報告による実機結果で、AI直接観察ではない。残りはPCの公開URLでのログイン／既存データ／ログアウト確認。その後、承認済みのServe終了を実施する。現時点でServe未停止、別Google B未実施。

2026-12-04。ユーザーがMITライセンス・公開準備結果とGitHub Pages初期リリースを明示承認。当面は個人利用の先行リリースで、積極的な一般ユーザーへの利用案内は行わない。別Google Bの本番データ分離試験は未実施の残課題として継続する。

## 公開対象と設定

- 対象commit: `2e22a58f8cdf3d88df67e851c1e2855a9c160839`、main、アプリversion 0.1.0。
- 公開予定URL: https://dhc.github.io/kancolle-fleet-library/
- 手動workflow: [Run #1](https://github.com/dhc/kancolle-fleet-library/actions/runs/47231386604)、確認文字列DEPLOY_PAGES。push起動は追加しない。
- Pages source: disabled／branch NoneからGitHub Actionsへ変更し、保存完了表示を確認。HTTPS強制は既定ドメインの必須設定。
- Repository Variables: 空だったため`.env.example`と同一のVITE_SUPABASE_URL／VITE_SUPABASE_PUBLISHABLE_KEYを追加し、一覧で保存確認。管理者キー・秘密値なし。Environment Variablesによる上書きなし。
- Supabase: Site URL・Redirect URLsの両方に公開予定の完全URLを確認。設定は変更していない。DB schema・既存クラウドデータも変更していない。

## 確認状況（実行中）

workflow完了・公開HTTPS・OAuth・既存データ・実スマートフォンの結果は確認後に追記する。現時点では成功扱いにしない。Tailscale検証環境は、公開先の正常動作・受入確認後に今回のServeルールだけ終了する。

## 運用

日常バックアップ、保存失敗・競合・復元、更新・ロールバック、Serve停止は[運用手順](operations.md)。実データをGitへ追加せず、初回SQLを再実行しない。公開URLは別originなのでGoogleで改めてログインする。本人のクラウドデータは同一アカウントで再取得し、IndexedDBの自動移動や再登録で代用しない。

## 初回workflowの修正

Run #1はunit63・型/build・security/audit・master/licensesとChromium/FirefoxのUI36件成功後、WebKit18件がOS依存ライブラリ不足で起動失敗。公開はスキップ。npm execの引数区切りがなく--with-depsがnpm側に吸収されたことをログで特定し、npm exec -- playwright install --with-depsへ修正。製品コード・DB・既存データは変更なし。再実行で全54件の成功を確認してから公開する。

## デプロイ成功（2026-12-04）

修正commit b7d94caeae9d892d771930a11ce18b9c4b563c0dをRun #2（https://github.com/dhc/kancolle-fleet-library/actions/runs/47231821910）で公開。build・deployともsuccess、unit63・UI54件（3エンジン×PC/スマホ幅）成功。公開環境の型/build・audit・security・master/license・base URL検査も成功。artifact digest: bf177e24b2ab10f7dcd81610725dea68a4aa1a600a3b28e678b55a14edead2e7。

github-pages環境はmainのみ許可、required reviewers／wait timerなし、secrets／variablesなしを確認し変更なし。公開URLで未ログイン画面とGoogleログインボタンが表示され、Googleアカウント選択まで遷移。公開先への復帰・本人データ・ログアウト・実スマホは本人操作待ち。Serveは受入後に終了するため維持。証跡test-results/initial-release/deploy-success.pngはGit対象外。
