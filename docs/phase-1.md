# Phase 1 実装記録（2026-12-03）

## 範囲と判断

README、AGENTS、要求仕様・基本設計・開発計画を確認して実装。React / TypeScript / ViteのSPAとし、画面は単一stateで構成。base pathは `/kancolle-fleet-library/`。ライブラリCRUD、複製、ラベル、目的別ナビ、編集、Supabase SDK・認証・DB migration、公開は未実装。入力はReact state内のみで、localStorage等には保存しない。

画面は日本語。貼り付け／JSONファイル入力 → 検証 → 艦隊選択とプレビュー → ダウンロード。Phase 1の往復検証用に出力を用意し、クリップボードコピーや登録機能は後続段階に残す。ファイルの読み込み失敗はメッセージを表示し、既存の入力を消さない。入力を修正したときは古いプレビューを外す。

## v4データの扱い

- 原本JSONと表示用ビューを分離。値の型、未知フィールド、艦・装備位置、欠番、空オブジェクト、司令部Lv等の省略を維持。JSONの空白・改行・キー順序の完全一致は保証しない。意味的なJSON等価性で往復を検証する。
- `f1`〜`f4`、`s1`〜`s24`、`i1`〜`i24`、`ix`に対応。`s7`、`i5`も保持。上限外の位置は明示エラーにし原本入力を残す。装備なしの `{}`、`id: 0` を空枠として扱う。
- 数値と数字の文字列を表示用に解釈するが、原本の値は変更しない。`rf`省略は表示上★0、`mas/hp/asw/lv/luck`省略は未指定。
- 艦名は改造段階込みのマスター名を使う。不明IDは数値とともに表示し削除しない。マスターの通常枠数で未指定装備枠を補って表示するが、JSONには書き戻さない。
- 艦327（朝雲改）はマスターの通常装備枠数が3。航海日誌の`i4`はその位置のまま警告表示し、kcanotifyの`ix`へ推測変換しない。
- 部分出力は未選択の`fN`を外し、艦隊番号を詰めない。艦隊外メタデータ（基地航空隊・連合情報・未知項目等）が存在すると関連を断定できないため、全艦隊選択時のみ出力可能。原本全体の出力は常に可能。基地航空隊の表示・編集は未対応。
- 最大1 MiB、深さ32、総ノード50,000。既知の数値フィールドの不正型、非有限数値、安全に扱えない整数、非v4、破損JSONを拒否。入力文字列をHTMLに挿入しない。外部URLの登録機能はない。

## マスター調査と生成

基本設計の取得元を調査し、以下の理由で実際の生成元を変更した。

| 調査元 | 結果・採用方針 |
|---|---|
| [kcwiki/kancolle-data](https://github.com/kcwiki/kancolle-data) | 指定された`api/api_start2.json`の提供を確認。リポジトリAPIのlicenseはnullで、ライセンスファイルも確認できず、配布条件が未確認のため生成物には採用しない |
| [antest1/kcanotify-gamedata](https://github.com/antest1/kcanotify-gamedata) | MITのLICENSEあり。gzip形式の`api_start2`から艦娘・装備・艦種・方面・海域・遠征、`files/quests-jp.json`から任務ID／日本語名／コードを抽出 |
| [KC3Kai/kc3-translations](https://github.com/KC3Kai/kc3-translations) | MITのLICENSEあり。`data/jp/quests.json`で数値IDを突き合わせ、kcanotify未収録任務だけ補完。`eof`終端は除外 |
| [既存遠征計算機](https://github.com/dhc/kancolle-expedition-calculator/blob/main/scripts/update-master.cjs) | 抽出処理を読んで`api_slot_num`、遠征の表示番号とAPI ID、生成・検証方式を参照。計算・装備可否・改造グラフは本アプリに不要なのでコードの直接流用は行わない |
| [既存任務計算機](https://github.com/dhc/kancolle-quest-calculator/blob/main/data/THIRD-PARTY-LICENSES.txt) | 上流2件のライセンス記録を確認。定期任務143件の限定データには依存せず、上流の数値IDを直接利用 |

出典のcommit SHAは `data/master-sources.json`、各取得URL・SHA-256・件数・生成物ハッシュは `data/master-manifest.json` に記録。MIT全文を `public/licenses/` に同梱し、UIから参照可能。画像・音声・攻略条件・報酬は含めない。

生成結果は艦娘1,759件（上流の敵艦等も含む）、装備742件、艦種22件、方面7件、海域37件、遠征63件、任務785件。これは固定版の収録数で、ゲームの最新網羅性を保証しない。欠けたマスターIDはプレビューで不明IDとして残す。

遠征はAPI IDを永続キーとし、画面番号（例: API 132 → D2）を別フィールドに格納。`damageType`の1と2はどちらも上流の説明文で交戦遠征の例を確認（D2=1、D3=2）。`resetType: 1`は両例で月一回実施可能と一致。値は生のまま保持し、全値域の意味や将来値の分類はPhase 2前に追加確認する。

任務は数値ID文字列を正本とし、コミュニティのコードを別途保持。コード2文字目のd/w/m/qのみdaily/weekly/monthly/quarterly候補として抽出。それ以外は`unknown`とし、単発・年次・季節任務を推測しない。周期の完全性、和名・コードの食い違い、退役任務・イベント海域の扱いは未確定で、目的別UIは実装していない。

生成スクリプトは固定SHAから取得し、不要項目を落としてID順で決定的に出力。重複ID・必須テーブル欠落等はエラー。`master:check`はオフラインで出力・ライセンスのハッシュ、収録件数、ソースlockとの一致を検査。最新版更新時は自動削除の妥当性や配布条件を差分レビューする。

## 検証結果

- `npm test`: 31件成功。両入力元フィクスチャの意味的往復、型揺れ、省略、欠番、i4/ix、未来スロット、空枠、未知データ、部分出力、異常入力とサイズ／深さ／ノード数制限、マスター解決・生成を検証。
- `npm run typecheck`: 成功。
- `npm run build`: 成功。base pathを設定した静的成果物をローカル生成。
- `npm run master:check`: 成功。
- `npm run master:update`: 固定SHAから再取得し、再生成前後のマスターSHA-256が一致することを確認。
- `npm run test:ui`: ChromiumでPC幅1280×900、スマホ幅375×812の計4件成功。貼付、ファイル入力、艦隊選択、未知ID、エラー時の入力維持、原本ダウンロードの内容一致、部分出力の抑止、再読み込み時の消去、横はみ出しなし、取り込み時の外部HTTP通信なしを検証。スクリーンショットを目視確認。
- 初回ブラウザ試験では5173が使用中だったため専用4178へ変更。複数の`i4`表示を拾う試験ロケータを第3艦隊に限定して修正。最終試験はproduction previewで実施する。
- 依存関係はnpm lockfileで固定。初回インストール時のnpm auditは脆弱性0件。

## 未確認・後続事項

実スマートフォン、Safari／Firefox、作戦室・制空権シミュレータへの実取り込みは未確認。基地航空隊・連合情報の追加フィクスチャ、部分選択時の関連付けと外部互換性、任務周期と網羅性、上流の最新性は後続調査が必要。Google OAuth・RLS・2アカウント分離はPhase 3以降。初回実装時点では本番Supabaseの変更、GitHubへのpush、GitHub Pages公開は実施していない。その後の完了再確認と要求仕様の対応は[開発計画](development-plan.md#phase-1-完了確認2026-12-03)を参照。
