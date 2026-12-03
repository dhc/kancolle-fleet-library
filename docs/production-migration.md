# 本番SQL適用記録

## 2026-12-04 初回適用

- 対象: Supabase `kancolle-fleet-library`、project ref `fujrnqdtgjkgtpekgcyx`、main。
- ユーザーが対象・2表／3関数・本人限定権限の作成を個別承認し、管理画面へ本人ログインした後に実施。
- 適用SQL: `supabase/migrations/202612030001_fleet_library.sql`。適用時のソースHEADは`7d2430a`。SHA-256は`6b48ec7b57e62116e3ccf3c750ddb7bc783bad7ae349c54afd5c62652ff2b3e5`。
- ファイルのハッシュを確認し、SQL Editorへ貼り付けた全文をコピーして、改行正規化後に元ファイルと一致することを確認した。
- SQL EditorでBEGIN〜COMMIT全体を一度実行し、`Success. No rows returned`を確認。再実行しない。

## 適用前の確認

ユーザーは新規専用プロジェクトで、他用途や保護対象の既存編成データがないことを確認した。Table Editorのpublicに表／viewがない画像、対象3関数の件数0をユーザーから確認。適用直前にAIがSQL EditorでmetadataだけをSELECTし、次を確認した。

| 項目 | 結果 |
|---|---|
| 同名の表・索引4種 | 0件 |
| 同名型2種 | 0件 |
| 同名関数3種（overload含む） | 0件 |
| anon／authenticatedロール | 両方存在 |

既存Authユーザーは変更・削除しないSQLであることを確認。DB backupの取得・復元検証をしたわけではなく、その成功は主張しない。新規専用での追加作成という前提と、既存物があれば停止する条件で承認を受けた。

## 適用後の確認

`supabase/checks/post-migration.sql`の読み取り確認と、3関数の設定を別途SELECTして確認した。

| 項目 | 結果 |
|---|---|
| fleets／fleet_labelsのRLS・FORCE RLS | 両方有効 |
| authenticatedの表権限 | SELECTあり、直接INSERT／UPDATE／DELETE等なし |
| anonの表権限 | 読み取り・書き込み等なし |
| 所有者policy | 両表にauthenticated向け、auth.uid()とuser_idの条件・WITH CHECKあり |
| 外部キー | 3件（Authへの2件、編成とラベルの複合FK） |
| RPC実行権限 | authenticatedに3関数のEXECUTE、anonにはなし |
| 読み取り関数 | SECURITY INVOKER、空の固定search_path |
| 保存／削除関数 | SECURITY DEFINER、空の固定search_path |
| 匿名の実HTTP SELECT | fleets／fleet_labels／fleet_read_snapshotすべて401・42501で拒否 |
| 実Google Aのアプリ読み取り | 「一覧を再読み込み」でエラーが消え、0件のライブラリを正常取得。「編成を追加」が有効 |

匿名HTTP確認は公開publishable keyだけを使った読み取りで、書き込みはしていない。アプリのログイン情報・実email・tokenをGitへ記録しない。画面証跡は`test-results/production-migration/verified-functions.jpg`（Git対象外）。

## 適用直後時点の未実施・運用上の注意（履歴）

以下はSQL適用直後の記録。その後、PC登録・実iPhone逆引き／コピー・限定HTTPS開通・当該Redirect URL追加は確認済み。[最新のPhase 5結果](phase-5-acceptance.md#最新の判定2026-12-04)を参照。別Google B・本番復元は引き続き未実施。初回SQLを再適用しないという制約は現在も有効。

- 実ユーザーの編成登録・ラベル保存・更新・複製・削除・移行・復元、別のGoogle Bによる本番分離確認、実スマートフォンでの取得／コピーは未実施。
- 2ユーザーの直接API書き込み・競合・原子性等の既存成功結果はローカルSupabaseでの結果。本番でも成功したとは扱わない。
- SQL Editorでの手動適用であり、Supabase CLIのmigration履歴は変更していない。将来CLI管理へ移す際は既適用schemaと履歴を照合し、この初回SQLを再実行しない。
- HTTPS検証の開通、OAuth設定変更、リポジトリPublic化、GitHub Pages公開は実施しておらず、引き続き各々の個別承認が必要。
- 次は[受入操作票](acceptance-operator.md)に沿うPC登録を確認し、HTTPS開通承認後に実スマートフォンと別アカウントの優先シナリオへ進む。
