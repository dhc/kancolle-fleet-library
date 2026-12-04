# 初期リリースの公開準備

2026-12-04確定: 個人利用の先行リリースとしてPages公開済み。実スマートフォンでGoogle Aログイン・既存編成・3目的逆引き・艦娘装備参照・JSON実コピー貼付・ログアウトをユーザー確認。PCの公開先OAuth／既存データ／ログアウト確認はユーザー希望で後日実施とし、未実施を維持。別Google Bの本番分離も未実施。積極的な一般向け利用案内は行わない。公開正常確認後の停止承認に基づき、foreground Serveを起動元Ctrl+Cで終了し、serve status --json={}を確認。検証Vite 4182／5173も起動元から終了しlisten 0件。停止後もPages HTTPS 200。Tailscale自体・DB schema・既存データ・OAuth設定は変更していない。

以下の進行中・Serve未停止は過去時点の記録。最新結果は本節を優先する。

2026-12-04最新: ユーザーが個人利用の先行リリースを明示承認。GitHub Pagesの設定・公開Variables2件を反映し、b7d94caのRun #2（47231821910）でunit63・UI54等とbuild／deploy成功。https://dhc.github.io/kancolle-fleet-library/ を公開。本人OAuth・既存データ・実スマホ最終確認は進行中、Serve未停止。別Google Bは未実施の残課題、積極的な一般向け案内は行わない。[実行記録](initial-release.md)を参照。以下の未公開・承認待ちは過去の状態。

2026-12-04最新追記: ユーザーがMITライセンス・著作権者dhcを承認し、LICENSE（Copyright (c) 2026 dhc）とpackageメタデータへ反映した。Public化も完了済み。以下のライセンス未確定・承認待ちは過去の記録。Pages実公開は引き続き別承認待ち。上流・依存ライブラリの通知は維持する。

2026-12-04追記: ユーザーがリポジトリをPublic化し、GitHub APIでvisibility=publicを確認した。以下のPrivate／Public化承認待ちの記述は変更前の経緯・選択肢。ライセンス確定・Pages実公開は引き続き別承認待ちで、workflowは起動していない。

最終確認: 2026-12-04。基本機能とPhase 5主要シナリオはユーザー承認済み。今回は準備のみ。Public化、アプリ自身のライセンス確定、Pages実公開は、それぞれ別の明示承認を得る。追加の本番SQL・OAuth変更・課金も無断で実行しない。

## 決定すること

| 判断 | 選択肢・条件 | 現在 |
|---|---|---|
| ソースの公開範囲 | Privateを維持して個人アカウントのGitHub ProでPagesを使う／PublicにしてGitHub Freeで使う。組織ならTeam等も候補 | GitHub APIでPrivate・個人所有を確認。契約プラン・料金・利用枠は未確認、変更なし |
| Webサイトの公開範囲 | 通常のPagesはソースがPrivateでもサイトは公開。サイト自体の限定公開はEnterprise Cloud組織の条件を別途検討 | 現在はTailscale内限定。通常のPagesを同等の限定環境と誤認しない |
| アプリ自身のライセンス | 再利用・改変・商用利用を広く許すならMITが候補。再配布を許諾したくない場合はPrivate維持や別条件を検討 | LICENSE未設定。選択・著作権者表記の承認後に作成する |
| 公開実行 | 公開対象コミット、URL、承認範囲、手動workflow起動を個別に確認 | 未承認・未実施 |

ライセンス未設定をMIT許諾と扱わない。上流マスターMIT通知とruntime 12依存のMIT／0BSD通知は同梱済み。アプリに付けるライセンスは上流の表示義務を置き換えず、ゲームの名称・データ・素材等の権利を包括許諾するものではない。画像・音声の配布は対象外。

公式条件（2026-12-04確認）: [Pages利用可能プラン](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)、[非公開サイトの条件](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/about-privately-published-github-pages-sites)、[MITの許諾・条件](https://choosealicense.com/licenses/mit/)。料金契約は本人がBillingで確認し、AIは契約変更しない。

## 公開前セキュリティ確認

| 確認 | 今回の結果・限界 |
|---|---|
| Gitの秘密情報 | `security:repo`で追跡パス・履歴・ステージの秘密鍵、Supabase管理キー、AWSキー、service_role JWTパターンを検査。検出なし。網羅的な秘密・個人情報検出の保証ではない |
| 個人データ | 追跡fixtureは合成2形式のみ。実編成原本、バックアップ、実email・token、端末固有DNS名を追加しない。test-results／.env.local等はignore。Public化直前に全履歴・添付物を本人も確認する |
| 依存関係 | `npm audit --audit-level=moderate`: 0 vulnerabilities。lockfile維持、更新なし。master／runtime通知の整合性成功 |
| アプリ・DB | Reactのテキスト描画、参考URLのhttp/https制限、アカウント世代と応答の所有者検証を確認。SQLはRLS／FORCE RLS、所有者policy、直接書込禁止、固定search_path付きRPC。本番の権限確認は[適用記録](production-migration.md)参照 |
| 回帰 | 今回unit63件、型チェックを含むbuild成功。過去の3エンジンUI・ローカル2ユーザーAPI試験は[Phase 4](phase-4.md)、Linux再現は[Phase 5](phase-5-acceptance.md)。今回UI／本番障害試験を再実行したとは扱わない |
| 公開workflow | dispatchのみ・main・DEPLOY_PAGESの確認文字列。push起動なし。ActionsはSHA固定、権限をbuild/deployで分離、認証情報をcheckoutに残さない。今回未起動 |

第三者の侵入試験・網羅的監査は未実施。**別Google Bでの本番データ分離試験は未実施で、個人利用を妨げないが一般公開前の確認事項**。模擬試験やローカル2ユーザー成功で代用しない。

## Pages公開の順序（承認後に実行）

1. ソース公開範囲・プラン・アプリライセンスを決める。Public化とLICENSE追加はそれぞれ承認後。一般公開前にBによる不可視性・操作拒否を[受入操作票](acceptance-operator.md)で確認する。
2. 本人アカウントでJSONバックアップを取得し保管する。ローカル／限定HTTPS／Pagesは別originであり、IndexedDBとログイン状態は自動移動しない。クラウドは同じGoogleアカウントで再取得する。バックアップ復元で不要な重複を作らない。
3. 承認された公開設定作業としてSettings → Pages → SourceをGitHub Actionsにする。Repository Variablesに`.env.example`の公開値だけを設定する: `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。service_role、secret key、DB password、OAuth secretを入れない。
4. 対象URLは`https://dhc.github.io/kancolle-fleet-library/`、Vite baseは`/kancolle-fleet-library/`。Supabase Site URLと既存Redirect URLsの当該完全URLを再照合。GoogleのcallbackはSupabaseの`/auth/v1/callback`で、Pages URLと混同しない。変更が必要なら停止し個別承認を得る。Enterprise限定Pagesや別ドメインは現workflowのURL検査を通らないため、先にbase／OAuth／検査条件をレビューする。
5. SQLは既に適用済み。初回migrationを再実行しない。追加SQLは別承認。手動適用とCLI履歴が未整合であることを確認する。
6. github-pages environmentの対象main・承認保護とActions利用枠を確認。実際の設定・課金プラン・GitHub-hosted runner動作は未確認。公開対象commitを確認し、**Pages実公開の明示承認後だけ**Actions → Publish GitHub Pages (manual only) → Run workflow → main → `DEPLOY_PAGES`。失敗したら検査を無効化せず原因を確認する。
7. Actionsの成功だけで受入完了にせず、実URLのHTTPS／再読込／Google復帰／PC保存／実iPhoneの3目的・構成参照・コピー・Aデータ保持を再確認する。Bの分離も一般公開前に確認する。現時点ではPages上のOAuth・動作は未確認。
8. 公開後のバックアップ・更新・復旧は[運用手順](operations.md)。確認完了後に限定HTTPSを終了する。終了自体やRedirect URL削除は今回行っていない。

## 残るユーザー作業

- Private＋Proか、Public＋Freeか、限定利用を続けるかを選ぶ（プラン自体は未確認）。
- アプリのMIT等のライセンスと著作権者表記を決め、確定を承認する。
- 一般公開前に別Google Bの試験を行う。必要なGoogleテストユーザー設定変更も別承認とする。
- 本人用バックアップを保管し、公開対象・設定・URL照合後にPages公開を個別承認する。

現在の本番DBを変更したり、秘密鍵を取得したりする必要はない。
