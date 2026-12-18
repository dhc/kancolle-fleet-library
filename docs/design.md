# 基本設計 v0.1

## 1. 構成
React + TypeScript + Vite の SPA。GitHub Pages 配置を想定し base path は /kancolle-fleet-library/、ページ遷移はリロード時に 404 にならない構成（初期は画面 state または hash routing）。Supabase JS SDK で Auth / PostgreSQL Data API を利用。クラウドを正本にし、ログイン後取得、保存時更新、再表示時再取得。オフライン編集は対象外。ローカルの試作ストアと本番ストアを明確に分離し、切替時に誤ってデータを破棄しない。

## 2. UI
- 上部の共通ナビゲーション: 海域 / 任務 / 遠征 / 全編成。編成追加・検索・バックアップ・アカウント操作への入口。
- 海域: 方面から番号、件数を示す。任務: 周期とテキスト検索。遠征: 方面・月次・交戦型等。登録なしも参照可能。
- 結果は編成名、艦隊の概要（艦名・艦数）、ラベル、更新日、メモ概要。詳細では艦娘と装備をスロット順に表示。モバイルは横スクロール前提にしない。
- インポート: 貼付 → バリデーション → 艦隊選択・プレビュー → 個別/セット → 名前・ラベル・メモ → 保存。現在の海域/任務/遠征から開いた場合は初期ラベル自動設定。
- 未分類保存と後からのラベル追加を許可。削除は確認。コピー・複製・軽微な編集を簡潔にする。

## 3. データモデル（提案）
auth.users をユーザー正本とし独自パスワード・個人情報テーブルを作らない。
- fleets: id UUID PK、user_id UUID NOT NULL FK auth.users、name、deck JSONB NOT NULL、memo、reference_urls JSONB、created_at、updated_at、revision BIGINT。必要なら取り込み時の原本（選択対象のみ）と元形式ヒントを保つ。未選択の艦隊や無関係なデータをクラウドに保存しない。
- fleet_labels: user_id、fleet_id、kind (map / quest / expedition / custom)、label_key、任意の表示名スナップショット。複合 FK (fleet_id,user_id) → fleets (id,user_id) と一意制約 (fleet_id,kind,label_key)。ゲームマスターはアプリ配布データを参照する。custom は旧データとバックアップの互換用に保持する。
- 各表に RLS。SELECT/INSERT/UPDATE/DELETE を authenticated の auth.uid() = user_id のみに限定し、INSERT/UPDATE WITH CHECK を含む。anon にユーザーデータ権限を付与しない。アクセスは DB 側で強制する。API 公開/GRANT は必要なものをマイグレーションで明示。
- 編成とラベルの保存・復元は可能な限りトランザクション化（必要なら SECURITY INVOKER RPC）。revision で更新競合を検出し、無条件上書きを回避。所有者・revision の改ざん防止と索引を検討する。
- クライアントは publishable key のみ使用。秘密鍵をブラウザや Git に置かない。別ユーザー・未認証での直接 API アクセスを試験する。エラーに秘密情報を出さない。
- ログアウト・アカウント切替で画面とキャッシュをクリアする。バックアップはログイン済み本人のデータのみ対象。復元データの user_id は信頼せず現在ユーザーに設定する。

## 4. 編成形式
デッキビルダー v4 を内部保持・外部出力の基本形式とする。元の JSON を保持しつつ UI 用の型付きビューで ID・改修値等の文字列/数値混在を扱う。未知フィールド、欠番、空スロット、司令部Lv等の省略を保存・出力時に保持し、推測した値で上書きしない。欠けた rf は表示上★0、欠けた mas/hp/asw は未指定。
- f1〜f4、sN、items.iN、items.ix を扱う。s7、i5 等も将来互換の観点で保持。
- 航海日誌の実例: rf や mas は文字列の場合があり、艦ID 327 で装備 i4 が kcanotify の ix と一致した。艦娘マスターと上流仕様により通常枠数・出力元を確認し、補強増設と断定できない場合は位置を保持し注意表示。無条件に i4 を ix に変換しない。
- kcanotify の実例: hqlv、hp、asw、ix を持つ。rf は省略され得る。
- 基地航空隊・連合艦隊等の詳細仕様は追加フィクスチャと上流仕様で確認。編集未対応の情報も失わない。艦隊選択時に関連するメタデータ・基地航空隊の取り扱いを確認し、再番号付けが必要なら外部互換性を試験する。
- 入力サイズ・構造に上限を設け、危険な文字列を HTML として描画しない。外部 URL は http/https のみ。

## 5. マスター
- ゲームマスターは https://github.com/kcwiki/kancolle-data の api/api_start2.json を取得し、必要項目を抽出。艦娘・装備・艦種・遠征・海域。既存 dhc/kancolle-expedition-calculator の data/game-master.js および scripts/update-master.cjs を参照し生成処理を再利用できるか確認。遠征の apiId と画面表示ID、damageType/resetType の意味を検証する。
- 任務は https://github.com/antest1/kcanotify-gamedata と https://github.com/KC3Kai/kc3-translations を利用し、必要に応じ既存 dhc/kancolle-quest-calculator/data/quests.json（定期任務143件、数値ID文字列）を参照。単発含む網羅性・日本語名・周期・ID対応を検証する。
- マスターIDをラベルの永続キーに用いる。上流取得はビルド/更新用スクリプトで再現可能にし、版・commit SHA・出典・ライセンスを記録。生成物の配布条件を確認。マスター未収録 ID を理由に過去データを消さない。
- 攻略条件・報酬等は不要。ゲーム画像・音声は初期対象外。

## 6. 認証・設定
Supabase / Google OAuth / URL 設定は利用者が設定済み。実動作未検証。Site URL は https://dhc.github.io/kancolle-fleet-library/、開発用は http://localhost:5173/ を想定。環境変数 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY を使用。ローカル .env.local と GitHub Actions の公開可能な設定値を利用し、Google client secret や DB password を要求・保存しない。実際のログイン・RLS・本番 DB 適用は別途検証する。公開時はリポジトリ可視性・Pages の条件を確認する（現在 Private）。

## 7. 試験
- 型チェック、ユニット、production build、モバイル幅 UI。
- JSON: 型揺れ、欠番、補強増設、未指定値、空装備、複数艦隊の選択・保存、未知フィールド、異常入力、変更なし往復、編集後の出力。
- ラベル: 複数付与、逆引き、未分類、文脈からの自動付与、削除、編成複製。
- クラウド: 2アカウント、anon、直接 API 操作で全 CRUD の拒否、ラベル所有者不一致の拒否、競合、別端末、復元、ログアウト。
- 実際の外部シミュレータへの取り込みと Google OAuth は手動確認項目として残す。

## 8. PWA・簡易登録
- Manifest の相対 URL と Vite の base を使い、Service Worker の制御範囲を既存 Pages アプリ配下に限定する。Worker が処理する fetch は共有用 POST のみ。アプリ本体・認証・API を Cache Storage に保存しない。更新された Worker は待機を省略し、登録時の `updateViaCache: 'none'` で HTTP キャッシュを介さず更新確認する。
- `?action=quick-import` で専用画面を起動する。通常入力では複数選択時に個別保存も選べる。共有からの入力は共有 UUID に対応する1件の編成セットとして保存し、元番号と未知フィールドに対する既存ルールを維持する。名前・パーサ・ラベル UI・登録処理・Repository を通常登録と共用する。
- 最近使用したラベルは成功した新規登録から最大12件、ブラウザ内にユーザー ID 別で保存する。ローカル試作は独立領域とし、端末間同期は行わない。
- Worker が multipart POST でテキストまたは JSON ファイル1件を受け取り、上限1 MiBの原本を IndexedDB に15分間だけ保持する。303 で UUID だけを渡し、開いた認証済みアカウントに下書きを固定する。未ログイン時は同じブラウザタブの sessionStorage に UUID を控え、既存 OAuth の戻り URL で復元する。ログイン後に表示されたアカウントで利用者が保存を明示する。
- 共有 UUID を保存 ID に再利用する。再読込・応答紛失・別タブが同じ共有を保存する場合も、既存の新規挿入と ID 一意性で二重登録を防ぐ。保存・取消で下書きを削除し、期限切れは表示中のタイマーと Worker 起動・受信・照会時に回収する。ブラウザ終了中は次回アクセス時に回収する。

## 9. 編成の閲覧と登録（2026-12-19）

- 一覧の下に詳細を追加すると、比較のたびに元の位置を探すことになる。981px以上では目的・編成一覧・詳細を独立してスクロールできる3列にし、980px以下では一覧と詳細を切り替える。「詳細を閉じる」で検索条件と一覧の位置を復元する。
- 通常登録と簡易登録で入力・確認・保存を共用する。入力が正常な場合だけ確認へ進む。貼り付け、クリップボード、ファイル、ドロップによる自動解析では保存を行わない。艦隊ごとに装備の詳細を開ける。
- 登録・編集で入力する属性は編成名、ラベル、メモ。ラベル選択ダイアログの変更は反映まで下書きとする。候補は海域・任務・遠征に限定し、最近使用したラベルから未選択のものを最大4件表示する。旧自由ラベルは保持し、未分類の判定から外す。
- 以前の参考URLは閲覧と検索でメモに含める。編集開始時に同一行の重複を避けて結合し、保存時に旧URL欄を空にする。20,000文字を超える場合は旧URL欄を保持し、別途リンクを表示する。移行SQLや起動時の書き込みは不要。
