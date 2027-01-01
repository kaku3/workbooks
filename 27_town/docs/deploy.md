# WORKBOOKS TOWN の公開手順

公開先は [WORKBOOKS TOWN](https://kaku3.github.io/workbooks/town/)。編集元は `27_town/src/`、GitHub Pages に配信する生成物は `docs/town/`。コマンドはリポジトリのルートで PowerShell から実行する。

## 1. 公開ファイルを生成する

```powershell
cd 27_town
node build.mjs
node build.mjs --check
git status --short
```

`--check` が `PASS` になったら、公開版をローカルで開いて変更箇所を確認する。

```powershell
node 27_town/tools/serve.cjs --public
```

[ローカルの公開版](http://127.0.0.1:4173/workbooks/town/)を開く。表示や教材へのリンクを確認し、確認後は `Ctrl+C` で停止する。

## 2. GitHub Pages に反映する

初回設定や配信元を確認するときは、GitHub の `kaku3/workbooks` で **Settings → Pages** を開く。**Source** を **Deploy from a branch**、ブランチを `main`、フォルダを `/docs` に設定する。[GitHub Pages の公開元の設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

今回の編集元と `docs/town/` の生成物を同じコミットに含める。次は Town の変更をまとめて公開する例。別作業の差分があるときは、`git add` に今回のファイルを指定する。共有教材も更新した場合は、該当する `docs/assets/content-data.js` や教材の公開ファイルも含める。Worker や D1 も更新する場合は、対応する `27_town/cloud/` の変更をコミットに含める。

```powershell
git add -- 27_town/src/ docs/town/
git diff --cached --stat
git diff --cached
git commit -m "Publish WORKBOOKS TOWN"
git push origin main
```

`main` で実行する。作業ブランチを使う場合は、そのブランチにコミットし、PR を `main` にマージする。API 側も変更する場合は、対応する Worker と D1 を手順 3 で先に反映してから `main` に反映する。

GitHub の **Actions** で Pages のデプロイが成功したことを確認し、[公開版](https://kaku3.github.io/workbooks/town/)で変更箇所を確認する。以前の表示が残る場合は、Town を開いているタブやホーム画面アプリをすべて閉じて開き直し、サービスワーカーの更新を確認する。

## 3. Worker と D1 を更新する場合

`27_town/cloud/` の Worker や D1 マイグレーション、Worker が参照する共有コードを変更したときに実施する。静的ファイルだけの更新は手順 1・2 で公開できる。

```powershell
Push-Location 27_town/cloud
npm ci
npx wrangler whoami
```

本番の Cloudflare アカウントを確認する。未ログインなら `npx wrangler login` を実行する。[wrangler.toml](../cloud/wrangler.toml) で Worker が `workbooks-town-api`、D1 の `DB` が `workbooks-town-save` を指していることを確認する。

```powershell
npx wrangler d1 migrations list DB --remote
```

未適用のマイグレーションを確認し、適用を終えてから Worker をデプロイする。各コマンドが成功してから次へ進む。[D1 のマイグレーションコマンド](https://developers.cloudflare.com/d1/cli-commands/)

```powershell
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
Pop-Location
```

Worker のデプロイ先が [cloud-config.js](../src/scripts/cloud-config.js) の API オリジン `https://workbooks-town-api.kaku3.workers.dev` と一致することを確認する。公開版で、変更に応じてクラウド保存、Google ログイン、ランキング、応募、通知を確認する。初回設定や認証情報の更新は [Google OAuth・Push 通知の設定手順](serialize/index.md#初回実装の有効化)を参照する。

## ドット堂の作品を掲載する場合

1. [作品管理画面の起動手順](../src/shops/gallery/_admin/README.md)に従って本番 D1 に接続し、承認後に「公開データを書き出す」を押す。
2. 手順 1・2 を実行する。`27_town/src/shops/gallery/` と `docs/town/shops/gallery/` の両方で、`published.json` と今回の PNG の差分を確認する。掲載終了の場合は、一覧からの削除と対応する PNG の削除を確認する。
3. [公開版のドット堂](https://kaku3.github.io/workbooks/town/shops/gallery/)で作品と表示名を確認してから、管理画面で該当作品の「配信済みにする」を押す。
