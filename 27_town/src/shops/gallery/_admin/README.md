# ドット堂の作品管理

リポジトリのルートで起動し、ブラウザで `http://127.0.0.1:4174/` を開く。

```powershell
cd 27_town/src/shops/gallery/_admin/
node server.mjs --remote
```

本番 D1 を操作する場合は、デプロイ時と同じ Wrangler のログインを使用する。Wrangler はインストール済みか npm のキャッシュにあるものを使う。別の Wrangler を使う場合は、環境変数 `WRANGLER_JS` に `wrangler/bin/wrangler.js` のパスを設定する。ローカル D1 を試す場合は `--local` で起動する。

## 審査と掲載

1. 「審査待ち」で作品と表示名を確認し、承認または却下する。審査メモは作成したPCの `_admin/.local/notes.json` に保存する。
2. 「公開データを書き出す」を押す。承認済みと掲載中の作品から、`gallery/published.json` と `gallery/published/` の PNG を生成する。
3. リポジトリのルートで `node 27_town/build.mjs` を実行し、通常の方法でサイトへ配信する。
4. 配信完了後に、該当作品の「配信済みにする」を押す。

掲載を終了した場合も、書き出し・ビルド・サイト配信で反映する。公開データの書き出しはサイト配信の準備までを行う。管理画面と審査メモは町の公開ビルド対象外。

## 本日の応募枠を解除する

今日の枠を使っている応募の行で「本日の応募枠を解除」を選ぶ。対象の応募者は、日本時間で今日中にもう一度応募できる。元の応募作品と審査状態は保持する。翌日以降は通常の1日1回の判定に戻る。

本番で使う前に `27_town/cloud/` で `npx wrangler d1 migrations apply DB --remote` を実行し、続いて `npx wrangler deploy` で Worker を更新する。マイグレーションは既存の応募から応募済み判定を引き継ぐ。
