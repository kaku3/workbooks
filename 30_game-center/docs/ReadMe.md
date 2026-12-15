# ゲームセンターの移植方針

移植元は、兄弟ディレクトリ `03_e1_math_plus_10/00_git/frontend` の「小１からのさんすうゲーム」。子どもがゲームを選び、その場で遊んで結果を見られるページを workbooks のゲームセンターに作る。元の遊び方、出題、採点、ステージ構成を引き継ぎ、画面の配色や操作は workbooks に合わせる。

## 移植するコンテンツ

| コンテンツ | 移植元 | 方針 |
| --- | --- | --- |
| たして１０、ヒトケタス、ひきざん２０ | `pages/game-plus-10`、`pages/game-plus-single`、`pages/game-minus-20`、`components/e1` | 1年生向け。10の補数、1桁の足し算、20までの引き算を、それぞれ元の出題・入力方式で遊べるようにする。 |
| かけざん９９ | `pages/game-mul-99`、`components/e2` | 2年生向け。九九の練習。 |
| かけざん１ｘ、かけざん９ｘ | `pages/game-mul-1x`、`pages/game-mul-9x`、`components/e3`、`content/e3` | 3年生向け。10〜19、91〜99の数を使うかけ算。元の解き方を静的 HTML にまとめる。 |
| JUMP MAN | `pages/game-jump-man`、`components/jumpMan`、`models/JumpSave.ts` | ステージ選択、ワンタップのジャンプ、判定、再挑戦を移す。キャラクターの定義や解放条件を取り出し、簡易記録で扱える範囲でコレクションを残す。 |
| めいろ２０ | `pages/game-maze-20`、`components/maze`、`models/MazeSave.ts` | 20階の探索、移動、戦闘、買い物、クリア・ゲームオーバーを移す。`Maze.ts` と `utils/Random.ts` の生成ロジックを先に取り出し、描画や保存を別に実装する。 |

作成途中のトップの塔ミニゲームは移植対象外とする。チャット、アカウント・ログイン、公開ランキング、クラウド同期も対象外。`pixel16` は初回の移植対象外とし、作品の投稿・ギャラリー・編集データの保存は作らない。後から遊びとして入れる場合は、その場で描いて消せる16×16のらくがきに絞る。

## 実装と公開

- HTML、CSS、JavaScript の ES Modules を使い、静的配信だけで動かす。Nuxt、Vue、Vuetify、Vuex、Firebase の実行環境は持ち込まない。`frontend/dist` は元の動作を確認するために使い、実装は `pages`、`components`、`models`、`utils` のソースを参照する。
- 算数は HTML のボタンと数字パッドで操作し、`components/game` の進行、各ゲームのモード・問題数・採点、`utils/star.ts` の★の計算を JavaScript に移す。乱数や経過時間を描画から切り離し、元と同じ入力で結果を照合できるようにする。
- 一覧、操作、得点、結果は HTML で表示する。アクション2種は Three.js r160 の正投影カメラで描画する。ゲームを始めたときに同梱の Three.js を読み込み、WebGL を使えない場合は Canvas 2D で同じゲームを動かす。
- プレイ中の状態はメモリに置く。算数の自己ベスト・達成回数・当日の★、JUMP MAN のステージ別ハイスコア、めいろ２０の到達階と各階のお店からの再開データを `localStorage` に保存する。JUMP MAN のキャラクター解放は端末内の算数・迷路の記録から判定する。保存できない環境でもプレイできる。旧アカウントや Firebase の記録移行は対象外とする。
- 原作の写真・スプライト・BGMに代わり、移植版では図形で描いたドット絵と Web Audio で合成した効果音を使う。クレジットと Three.js の MIT ライセンスは一覧から確認できる。

## フォルダ構成

```text
14_workbooks/
├─ 30_game-center/
│  ├─ docs/
│  │  └─ ReadMe.md                  # 移植方針
│  ├─ build.mjs                     # src/ を公開先へ反映
│  └─ src/                          # 編集元
│     ├─ index.html                 # ゲーム一覧
│     ├─ credits.html               # 画像・音・ライブラリの出典とライセンス
│     ├─ common/
│     │  ├─ styles.css              # 配色・一覧カード・共通ボタン
│     │  ├─ storage.js、audio.js   # 端末内の記録と効果音
│     │  ├─ math-game.js           # 算数の進行・数字パッド・結果表示
│     │  ├─ math-rules.js          # 算数6種の出題・モード・制限時間
│     │  ├─ random.js              # ステージ生成用の乱数
│     │  └─ stage.js               # Three.js・Canvas 2D の描画
│     └─ games/
│        ├─ game-plus-10/
│        │  ├─ index.html           # たして１０の入口
│        │  └─ game.js              # 共通の算数ゲームを起動
│        ├─ game-plus-single/       # ヒトケタス
│        ├─ game-minus-20/          # ひきざん２０
│        ├─ game-mul-99/            # かけざん９９
│        ├─ game-mul-1x/            # かけざん１ｘ。howto.html を併設
│        ├─ game-mul-9x/            # かけざん９ｘ。howto.html を併設
│        ├─ game-jump-man/          # JUMP MAN。ステージ・操作・キャラクター定義
│        └─ game-maze-20/           # めいろ２０
│           ├─ index.html          # ゲームの入口
│           ├─ game.js             # 画面・入力・再開処理
│           ├─ layout.js           # 原作の迷路生成
│           ├─ rules.js            # 移動・戦闘・買い物・アイテム
│           └─ scene.js            # 描画
└─ docs/                            # GitHub Pages の公開元
   └─ game-center/                  # src/ の中身を同じ階層で配置
```

- 各ゲームは `index.html` と `game.js` を入口とする。算数では `common/math-rules.js` のゲーム定義を `common/math-game.js` が読み込む。JUMP MAN とめいろ２０は各ゲームの `rules.js` で状態を更新し、`scene.js` がその状態を描画する。
- 既存の `27_town/src/` → `docs/town/` に倣い、`node 30_game-center/build.mjs` で `src/` から `docs/game-center/` へ反映する。`--check` を付けると、公開したファイルと編集元に差分がないか確認できるようにする。方針書とビルドスクリプトはプロジェクト側に置く。
- 公開時は workbooks 配下の `game-center/` が一覧、`game-center/games/game-plus-10/` などが直接開けるゲーム入口になる。リンクやアセットには相対パスを使う。「まち」との往復は、リポジトリ直下の `docs/` をローカルの静的 HTTP サーバーで配信して確認する。

## workbooks に合わせる UI

サイトの一覧は [workbooks のスタイル](../../docs/assets/style.css) を基準にする。背景は紙色 `#f7f7f2`、文字は墨緑 `#26352f`、補助色はくすんだ緑と薄い罫線を使う。ゲームの一覧は「さんすう」「アクション」に分け、算数は学年を添える。各カードにはゲーム名、何をするかの短い説明、「あそぶ」へのリンクを置く。ゲーム内のドット絵や効果音でゲームセンターらしさを出す。

画面の流れは「えらぶ → あそぶ → けっか」。算数では残りの問題数や正誤、アクションでは操作方法やスコアをプレイ画面のそばに置く。結果から「もういちど」「ゲームいちらん」に進める。ボタンの押しやすさや結果表示は [ドリル共通UI](../../27_town/docs/drills/design-system/README.md) を参照し、操作領域は44px以上、正誤は文字と記号でも示す。タッチとキーボードで操作できるようにし、入力のフォーカスが見える状態にする。

「まち」のゲームセンターは建物のパネルと施設一覧から開ける。ゲームセンターの「まちにもどる」で戻れる。`ARCADE` の定義とパネルの表示は [data.js](../../27_town/src/scripts/data.js) と [ui.js](../../27_town/src/scripts/ui.js) を参照する。

## 確認項目

- 算数の開始・回答・結果・再挑戦。タッチの数字パッド、キーボード、タイムや★の記録。
- JUMP MAN のステージ選択、ジャンプ、再挑戦。めいろ２０の移動、鍵と扉、ショップ、再読み込みからの再開。
- 320px・390px・PC幅での表示、ゲームへの直接アクセス、「まち」との往復、音のオン・オフ、保存不可時と WebGL 非対応時の動作。
