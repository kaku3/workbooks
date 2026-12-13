# 教材ポップアップの案内ページ

街のカードと教材一覧の「？」に表示する案内は、`27_town/src/help` の教材ごとのHTMLで編集できます。ファイル名には `docs/assets/content-data.js` の教材の `href` から末尾の `/` を取り除いた教材IDを使います。たとえば「AI時代のコードレビュー力試験」は [learn-with-ai.html](../../src/help/learn-with-ai.html) です。

```html
<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>教材名の案内</title>
  <link rel="stylesheet" href="help.css">
</head>
<body>
  <main>
    <h1>教材名</h1>
    <p>何を練習するかを書きます。</p>
    <h2>進め方</h2>
    <ol><li>最初に何をするか。</li></ol>
    <details>
      <summary>補足</summary>
      <p>必要なときだけ読む内容を書きます。</p>
    </details>
  </main>
</body>
</html>
```

ポップアップではHTMLをページごとiframeで表示します。共通の [help.css](../../src/help/help.css) を使うことも、教材固有の見出し、画像、CSS、JavaScriptを入れることもできます。別ファイルのCSS、JavaScript、画像はHTMLと同じフォルダーに置き、相対パスで参照します。画像はSVG・PNG・WebPを配置できます。

教材側の `help.html` や登録済みの案内ページを優先します。そのページが見つからないときは街の `help/<教材ID>.html` を使い、両方とも読み込めない場合は教材データの短い説明を表示します。

ゲームセンターの教材（教材データの `pickups`）には、ポップアップの下部に「やってみる」を表示します。各HTMLへのボタンの追加は不要で、サムネイルを押したときと同じ処理で教材を開きます。

編集後は、リポジトリのルートで `node 27_town/build.mjs` を実行すると公開用ファイルへ反映されます。
