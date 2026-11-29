# promo-game.mp4

- 撮影日：2026-11-29
- 対象：第2章 02-02「差戻しなのに完了メール」 (`approval-return`)
- ソース：ローカルの `src/index.html`。コミット `d0272be` を基点とした撮影時の作業ツリー。
- 形式：1920×1080、25fps、H.264 / MP4、音声なし、約99秒。
- 内容：初期設計の全ケース検証 → 遷移先の編集 → 差戻しブロックの追加・移動 → 接続の修正 → 再検証で3 / 3成功。
- ブラウザ上の実操作を録画。ポインターとクリック位置を表示。アプリ本体への撮影用の変更はなし。
- 確認：録画中のJavaScriptエラーなし、修正後のExcellentを確認、MP4の全編デコードと抜き出しフレームを確認済み。

再撮影：`node 25_desgin-block-drill/docs/promo/capture-promo-game.mjs`

実行環境は既存のPlaywright / Chromium / FFmpegを使用。元のWebMと時刻情報は `artifacts/design-block-promo-game/` に保存。
