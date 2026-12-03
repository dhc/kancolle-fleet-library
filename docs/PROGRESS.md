# 作業進捗

最終更新: 2026-12-03。再開時は本書と`git status --short`、`git diff`、`git log -5 --oneline`、実際の試験結果を照合し、未完了作業から継続する。当初の要求仕様・設計方針を変更しない。

## 現在の開発フェーズ

Phase 4: 総合試験・公開準備。Phase 1〜3はユーザー承認済み。開始時HEADは`195d34c`。Phase 4の実装・文書化・試験・最終監査は完了。成果物commit `d898461`をorigin/mainへpush済み。Pages workflowは起動していない。

本番SQL適用、OAuth設定変更、リポジトリPublic化、Pages実公開は未承認で実行禁止。Phase 5は未着手。Phase 4のコミット・pushは承認済み。

## 完了済みタスク

- AGENTS、README、要求仕様、設計、開発計画、Phase 1〜3記録を参照し、R01〜R15の対応／試験／制限をdocs/phase-4.mdへ記録。
- Chromium／Firefox／WebKit × PC1280px／スマホ375pxの試験設定、100／500件性能試験を追加。
- ログアウトの後処理完了前のアカウント操作競合を修正。アカウント操作を処理完了まで無効化し、遅延logout試験を追加。
- 原本と編集後の両形式を実作戦室／制空権シミュレータで確認する明示実行専用試験を追加。全艦隊を明示選択すれば欠番も表示される。途中の選択不足を非互換と誤認した記述は訂正済み。
- 手動workflow_dispatch＋main＋DEPLOY_PAGES限定のPages workflow。push起動・Pages自動有効化・SQL適用なし。公開値検証、Pages URL照合、SHA固定・最小権限。未起動。
- runtime12依存のMIT／0BSD通知を生成・同梱し画面からリンク。公開前のGit秘密情報パターン監査とworkflow構造試験を追加。
- README、開発計画、Phase 4記録に公開変数・SQL・OAuth照合・初回公開・確認・復旧・ユーザー作業を記載。READMEへ継続／再開方針も追加。

## 実装途中のタスク

なし。Phase 4成果物はコミット・push済み。本書は完了状態の引継ぎ更新。

## テスト実施状況

- npm test: 63件成功。Phase 1〜3回帰・実PostgreSQL migration／RLS・公開設定を含む。
- typecheck／build成功。master:check／licenses:check成功。
- ローカルUI54件、模擬クラウドUI24件、実ローカルAPI UI6件成功（3エンジン両幅）。
- 直接HTTP APIのanon／2ユーザー権限・RLS・原子的rollback・revision・cascade成功。実ローカルSDK4件成功。
- 401応答注入時の下書き保持・保存済みデータ無変更、通信abort・500・競合・復元失敗・JWT refresh・logout／切替分離を確認。
- 実外部サイト8件成功。合成2形式×原本／Lv編集後×作戦室v1.12.8／制空権シミュレータv2.55.2。艦娘・Lv・ドラム缶・機銃の表示。全形式・基地航空隊の網羅ではない。
- 100／500件の全12性能条件成功。PC・スマホ幅の画像を目視し、横はみ出しなし。
- npm audit: 最終ネットワーク許可環境で既知脆弱性0件。制限環境の接続失敗は成功扱いにせず再実行。
- security:repo: 新規ファイルを含む履歴／index119 blobのパターン監査成功。
- .env.exampleの公開接続値でrelease-config検証と公開build成功（dist/release-check、Git対象外）。本番への通信・設定変更はしていない。

## 既知の問題・未着手タスク

- R03・R10の基地航空隊表示／編集は未実装、JSON保持・出力のみ。任務周期の未確認分類・遠征B4も継続。全要求達成とは判定しない。
- 実Google OAuth、本番redirect許可リスト、本番DB設定、実スマートフォン／Safari、実OS clipboard／モバイルダウンロード、公開URL／Actions Linuxランナーは未確認。
- 本アプリ自身のLICENSEは未設定。Public化前にユーザーが配布方針を決める。秘密情報パターン監査は個人データや全秘密の検出保証ではなく、人の履歴レビューも必要。
- 外部ツールの追加形式・基地航空隊／連合情報・再出力保持、本番ネットワーク／低性能端末の性能は未確認。
- 各UI試験群はViteの同一プロジェクトpreview保護があるため順番に実行。制限環境のFirefox Target crashedは通常権限で解消した。試験失敗はPhase 4記録に原因と修正を記載。

## 次に実施すべき作業

1. 再開時はGitと本書を照合する。Phase 4の実装途中タスクはないため、完了済みの試験・実装を理由なくやり直さない。
2. ユーザーがPhase 4記録の部分対応・未確認事項をレビューし、実Google／実端末・LICENSE等の公開前作業を確認する。具体的手順はdocs/phase-4.mdを参照。
3. 本番SQL適用・設定変更・Public化・Pages実公開／Phase 5への着手はそれぞれ明示承認後のみ。承認なしにworkflowを起動しない。

ローカル結合の再現はPhase 3記録を参照。Supabase status全文には生成秘密値があるので表示・保存せず、API_URL／PUBLISHABLE_KEYだけ変数で受けLOCAL_SUPABASE_URL／LOCAL_SUPABASE_ANON_KEYへ一時設定する。試験はloopback以外を拒否。秘密鍵・DBパスワードは不要。
