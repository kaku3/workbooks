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
