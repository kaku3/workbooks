# Town の収集物・ゲーム記録のクラウド保存設計

## 利用者の流れ

最初はログインなしで遊べる。初回の保存時にサーバーが匿名プレイヤーを作り、そのブラウザで収集物と自己ベストを引き継ぐ。設定の「Google アカウントと連携」で既存のプレイヤーに Google をひも付け、スマホや別の PC では「Google でログイン」から同じ収集物と自己ベストを開く。匿名のままブラウザデータを消すとクラウド保存にアクセスできなくなることを設定に表示する。

ランキングは公園だよりとゲームの結果画面から誰でも閲覧できる。初期案では、Google 連携済みの利用者がニックネームを設定し、掲載を有効にすると、公開対象ゲームの自己ベストが載る。匿名プレイ中にオンラインで記録した対象スコアも、連携と掲載設定のあとから載せられる。

## 現在の保存と導入先

| 現在の保存・表示 | クラウド導入後 |
| --- | --- |
| [職業カード](../../src/scripts/job-collection.js) の `workbooks-town:job-collection-v1` | カード ID ごとの枚数、拾得・日曜ボーナスの利用状況、コンプリート日時を同期 |
| [ガチャ](../../src/scripts/gacha-state.js) の `workbooks-town:gacha-v1` | 景品 ID ごとの個数、コイン残高、報酬の受取済み状態を同期。抽選とコイン決済は同じトランザクションで確定 |
| [ゲーム共通ストレージ](../../../30_game-center/src/common/storage.js) の `workbooks-game-center:v1:*` | ゲームごとの自己ベストを同期。途中再開、装備、操作設定、履歴、ゲーム固有の図鑑は初期の同期対象外 |
| [設定](../../src/scripts/settings.js)・[公園だより](../../src/scripts/calendar-ui.js) | 設定に「アカウントと同期」を追加。公園の前のメニューから「公園だより」と「ランキング」をそれぞれ開く |

### 配信構成

```text
ブラウザ ── GitHub Pages（kaku3.github.io/workbooks/）── Town・ゲームセンター・教材
         └─ Cloudflare Worker（別オリジンの /api/v1/）── D1
                              └─ Google OpenID Connect
```

**静的サイトは現在の GitHub Pages で公開を続ける。** Town とゲームセンターの既存ビルド、URL、教材への相対リンクをそのまま使い、共通 SDK に API のベース URL を設定する。Cloudflare には Worker と D1 を用意し、API の HTTPS ホストには初期段階で `workers.dev` URL を使える。Google のクライアントシークレットと D1 バインディングは Worker 側で管理する。 [Cloudflare workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)・[Cloudflare D1 Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/)

Worker の CORS は本番の `https://kaku3.github.io` と環境ごとの検証用オリジンを完全一致で許可し、`OPTIONS` と `Authorization`・`Content-Type` を扱う。オリジンには `/workbooks/` が含まれないため、同じ `kaku3.github.io` 配下のページはブラウザ上で同じ信頼範囲になる。認証と所有権は各 API で確認し、書き込みは許可オリジンと JSON の入力形式も検査する。個人データと認証レスポンスは `Cache-Control: no-store` とし、サービスワーカーは API ホストへの通信をキャッシュから除外する。 [MDN の CORS ガイド](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)

## アカウントと同期

1. **匿名で開始する。** 最初の書き込み時に Worker が `player_id` と推測困難なセッショントークンを発行する。共通 SDK は GitHub Pages 側の IndexedDB にトークンを保存し、`Authorization: Bearer` ヘッダーで送る。API の `fetch` は `credentials: 'omit'` とし、サードパーティー Cookie の許可に依存しない。D1 にはトークンのハッシュ、所有者、有効期限を保存する。利用中の有効期限は延長し、期限切れの Google 連携済みセッションは再ログインで復帰できる。ログアウトや削除では該当セッションを失効させ、端末上の認証情報を消す。トークンは URL やログに含めず、ニックネームなど利用者入力はテキストとして描画する。
2. **初めて Google と連携する。** 現在の匿名プレイヤーに `(provider, subject)` を追加する。収集物や記録は同じ `player_id` に残る。認証後にセッションを再発行する。
3. **別端末でログインする。** 同じ Google アカウントで連携済みのプレイヤーを開く。端末側に匿名の進捗がある場合は、統合プレビューで内容を確認してから「引き継いでログイン」か「既存アカウントを開く」を選ぶ。後者では匿名データを保持し、期限付きの別セッションとして「この端末のゲストに戻る」から再開できるようにする。
4. **匿名データを統合する。** Google 側を統合先とする。カード・景品は同じ ID の個数の多い方を採用し、片方だけの ID はそのまま残す。コイン残高も多い方を採用し、受取済み報酬のキーは和集合、拾得・日曜ボーナスの利用履歴は新しい方を採用する。コンプリート日時は実績があれば早い方を引き継ぎ、統合で初めて達成した場合は統合時に記録する。自己ベストは同じ競技区分・同じ記録種別内で優れた方を採用する。枚数・残高の扱いはプレビューに明記する。
5. **統合を確定する。** 両アカウントの所有権・状態・更新番号を確認し、データ反映、統合元の無効化、旧セッション失効を一度の D1 トランザクションで行う。プレビュー後の更新を検出したら再確認を求める。統合完了時に送信待ちのスコアは、統合元を確認できるものだけ引き継ぐ。

### GitHub Pages から Google 連携する手順

1. Town が Worker の認証開始 API を呼び、ログインか連携か、連携なら現在の匿名セッションを認証要求にひも付ける。Town は認証完了時に使う一時的な検証値を同じタブの `sessionStorage` に保持し、開始時にそのチャレンジを送る。
2. 同じタブで Google の認証画面へ遷移する。Google に登録するリダイレクト URI は Worker のコールバック URL。Worker が認可コードを交換し、一度限りの `state`、`nonce`、ID トークンの署名・発行者・宛先・期限を検証する。Google 側の永続キーには OIDC の `sub` を使う。
3. Worker は固定の GitHub Pages の完了画面へ戻し、URL フラグメントで短命・一度限りの引換コードを渡す。完了画面はフラグメントを取り除き、そのコードと検証値を Worker に POST する。Worker は一致を確認してコードを消費し、アカウントを確定してから新しいセッショントークンを返す。連携時は元のセッションの有効性も再確認する。統合が必要なら確認画面に進む。

要求スコープは `openid` とし、Google の氏名・メールアドレス・トークンをランキングや保存データに使わない。二つの連携済みアカウント間の統合は対象外とする。 [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

## D1 のデータモデル

下記は論理スキーマ。日時は UTC で保存し、日曜ボーナス、日次報酬、期間ランキングの境界はサーバー側の日本時間（JST）で判定する。既存のガチャの日次判定は端末の現地日付を使うため、切り替え時に JST へそろえる。

| テーブル | キー・主な列 |
| --- | --- |
| `players` | `player_id`、状態（有効・統合済み）、更新番号、ニックネーム、公開設定 |
| `player_identities` | 一意キー `(provider, subject)`、`player_id`。初期はプレイヤーごとに Google 連携 1 件 |
| `sessions`、`auth_attempts` | セッションのハッシュと失効情報、OIDC の短命な再利用防止情報 |
| `collection_items` | 主キー `(player_id, collection_id, item_id)`、個数。種類はまず `job-card` と `gacha-prize` |
| `collection_state` | 主キー `(player_id, collection_id)`、更新番号、次回拾得可能時刻、日曜ボーナス利用日、コンプリート日時など |
| `wallets`、`wallet_events` | 残高、増減の台帳。日次報酬は `(player_id, JST日付, 報酬元, 条件ID)` などの一意キーで管理。同一日の報酬に段階差がある場合は差分だけ支給 |
| `game_boards` | `board_id`、`game_id`、モード・ステージ等の区分、`ruleset_version`、表示名、単位、掲載状態、比較方法。実装上はリポジトリの定義から D1 へ同期 |
| `score_submissions` | 一意の `run_id`、所有者、競技区分、正規化した記録、受付日時、受付結果・検証区分 |
| `score_bests` | 主キー `(board_id, period_id, record_class, player_id)`、順位比較値、表示値、達成時刻、`run_id` |
| `operation_receipts` | `(player_id, operation_id)` を一意にし、処理種別、入力のハッシュ、確定結果、保存日時を保持。再送時は同じ結果を返す |

カードと景品のカタログは既存の ID を使う。枚数、残高、利用状況を更新する処理は Worker のサーバー時刻とルールで計算する。カード拾得の 6 時間間隔や日曜ボーナス、ガチャの消費・当選など、競合する処理は D1 の `batch()` で一緒に確定する。事前に状態を読んで計算する場合は、書き込み時に更新番号とプレイヤーの状態を照合し、合わなければバッチ全体を取り消して再計算する。条件に合わず更新が 0 行になっただけではロールバックされないため、ガードの不成立を制約違反にするか、後続の書き込みすべてを同じ条件で抑止する。通信切断で結果が不明なときも同じ操作 ID で再送できる。 [D1 のトランザクションと batch()](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)

## ゲームの追加とランキング

ゲームごとのテーブルは作らず、**競技区分の定義とゲーム終了時のアダプター**を追加する。区分には比較可能な条件を含める。競技ルールを変更して互換性がなくなった場合は `ruleset_version` を上げ、新しい `board_id` を割り当てる。過去の記録は旧ルールの区分で閲覧できる。

初回のランキング対象は JUMP MAN、脳トレ数字ゲーム（math）、TOWER 20。開発中の ZOMBIE CITY は、ゲームとスコアの仕様が固まった段階で追加する。

| ゲーム | 区分と比較の初期案 | 接続点 |
| --- | --- | --- |
| JUMP MAN | ステージ別の得点。大きいほど上位。キャラクター別は必要になった時点で独立した区分を追加 | [`finishRun()`](../../../30_game-center/src/games/game-jump-man/game.js) |
| 脳トレ数字ゲーム | 現行 `modeKey` ごとに分け、固定問題数は全問正解までの時間をミリ秒で保存して小さい順、得点モードは大きい順 | [`finish()`](../../../30_game-center/src/games/math/game.js) の記録成立時 |
| TOWER 20 | 獲得コインの多い順、同数なら到達階の高い順。現行の自己ベスト比較と同順 | [結果確定処理](../../../30_game-center/src/games/game-tower-20/game.js) |
| 砂漠のひつじ | 30秒の1プレイで獲得した得点の多い順 | [結果確定処理](../../../30_game-center/src/games/game-sheep-in-the-desert/game.js) |

### 共通の記録ルール

- 終了時にクライアントの共通 SDK が自己ベストの表示を更新し、公開対象のプレイはサーバー発行の `run_id` で 1 回の結果を送る。Worker は所有者、開始時に登録した競技区分、終了条件、値の型・範囲、経過時間、提出期限を検査し、受付と自己ベスト更新を同時に確定する。一度受理した結果の再送は、期限後でも同じ受付結果を返す。
- 比較方向は登録側で定義する。小さいほど上位の値は符号を反転して内部の比較値に変換し、TOWER 20 のような複数条件は主値と副値の列として保存する。ランキングは比較値の降順、同記録ならサーバーが受け付けた時刻の昇順、同時なら内部 ID の昇順とし、同じ順序を自己ベストの更新判定に使う。公開取得向けに区分・期間・記録種別・比較値の複合インデックスを用意する。
- 初期は通算ランキングだけを公開する。月間やイベントを導入するときは、同じ提出から該当 `period_id` の自己ベストも書き込む。対象期間はサーバーの受付時刻で確定する。
- 初期の公開ランキングはブラウザからの申告を基本検査した**参考記録**として表示する。厳密な順位が必要なゲームは、サーバーでゲーム結果を検証できるようにしてから、検証済みの区分を公開する。旧端末の取り込みやオフラインで開始したプレイは個人記録として同期できる。個人記録と掲載可能な記録を両方保持し、高い個人記録で公開用の自己ベストが上書きされないようにする。
- 連続投稿はプレイヤー・接続元単位で制限し、異常値の非掲載とニックネームの変更に対応する。公開 API は順位、ニックネーム、表示値、区分などの公開情報を返す。掲載をオフにした際は公開キャッシュも無効化する。

### 公園のランキングとゲーム画面

公園の前の「ランキング」は、公園だよりとは別の画面で開く。ゲームとモード・ステージをタブで選び、上位 20 件と本人の順位・記録を確認できる。公開記録が空の区分には、アーケードゲーム風の初期スコアを 10 件表示する。初期スコアは画面側で表示し、D1 の保存や順位の集計には含めない。ゲームのリザルトからは該当区分を直接開ける。公開集計と本人順位は別の API で取得し、読み込みに失敗した場合は画面から再試行できる。

最初に脳トレ数字ゲームの「たし１０ / SHORT 10」を開く。脳トレ数字ゲームは種目名をタブにし、`SHORT 10` などのプレイモードは順位表内で切り替える。初期スコアは JUMP MAN が 10 点、TOWER 20 が 10 枚・1 階、タイム競技が 999.99 秒。JUMP MAN の新しい記録は使用キャラを表示し、既存の記録でキャラ情報がない場合は「—」を表示する。

順位表の「遊ぶ」から、脳トレ数字ゲームの選択中の種目・プレイモード、JUMP MAN の選択中のステージ、TOWER 20 の開始画面を開ける。JUMP MAN の未解放ステージは解放条件を表示する。

Live Server などで `localhost` や `127.0.0.1` から開いた際、本番 API が設定されていれば同梱の競技区分と初期スコアでレイアウトを確認できる。接続先にローカル Worker を指定したときは、その API を使って保存・表示を検証できる。

## API の境界

| API（`/api/v1` 配下） | 用途 |
| --- | --- |
| `POST /session/guest`、`GET /me` | 匿名セッションの発行、現在のユーザーと同期・掲載状態 |
| `POST /auth/google/start`、`GET /auth/google/callback`、`POST /auth/google/complete` | Google ログイン・連携の開始、コールバック、GitHub Pages からの引換コードの交換 |
| `POST /account/merge`、`POST /session/logout` | 確認済みの統合の確定、ログアウト |
| `PATCH /me/profile`、`DELETE /me` | ニックネーム・公開設定、アカウントと保存データの削除 |
| `GET /me/save`、`POST /me/imports` | 所有数・残高・自己ベスト・更新番号の取得、旧版データの取り込み |
| `POST /collections/job-card/claims`、`POST /collections/gacha-prize/draws` | 職業カードの受取・ガチャ抽選。操作 ID と操作種別を受け取り、確定結果と更新番号を返す |
| `POST /rewards/claims` | 教材・ゲームの報酬条件を確認し、報酬元と条件 ID ごとにコイン付与を確定 |
| `POST /games/{gameId}/runs`、`POST /games/{gameId}/runs/{runId}/result` | プレイの開始と結果登録 |
| `POST /me/personal-records` | オフライン結果の自己ベスト同期 |
| `GET /leaderboards`、`GET /leaderboards/{boardId}`、`GET /me/leaderboards/{boardId}` | 区分一覧・上位一覧・本人の記録と順位 |

残高・カード枚数・ランキングの比較値は API に直接上書きさせず、各操作のサーバールールから計算する。更新後の同期はログイン直後、ページの再表示、操作完了時に行い、取得結果には更新番号を付ける。別タブへの反映には `BroadcastChannel` を利用できる。スコア送信の待ち行列は IndexedDB に保存し、元のプレイヤーにひも付ける。再ログインした別アカウントへの誤送信を防ぎ、通信が戻ったら同じ `run_id` または操作 ID で再送する。オフラインでも記録の閲覧とゲームプレイを続けられる。クラウド移行後のカード拾得とガチャ決済はオンライン確定とし、結果が取れない場合は保留表示から照会・再送する。

## 既存セーブの移行

1. **現在の GitHub Pages でそのまま引き継ぐ。** 設定から同じブラウザの `localStorage` にある旧保存キーを読み取り、対象と件数を表示する。利用者が確認したら版付きの移行データを Worker に送り、現在のプレイヤーに取り込む。通常の移行はファイルの書き出しや再アップロードなしで完了する。別端末にも旧セーブがある場合は、その端末で Google ログイン後に同じ取り込みを実行する。
2. **収集物と自己ベストを取り込む。** カタログ ID、値の型と範囲、対応するゲーム・モードを Worker 側で検証する。収集物はアカウント統合と同じ規則で反映し、旧スコアは個人記録として保存する。取り込み ID と正規化したデータのハッシュで再送・重複を判定する。
3. **ガチャの経済状態を切り替える。** 景品と一緒に残高・受取済み報酬を確認する。残高は版付きの移行枠でプレイヤーごとに一度だけ審査・反映し、台帳に記録する。旧データ由来の残高には上限を設け、上限を超えるセーブは確認待ちにする。移行後に複数端末のセーブを取り込んだ場合、追加コインの発行はせず、景品と受取済み情報を反映する。受取済み情報を適用してから、新規コイン支給を始める。
4. **クラウド保存を確認する。** 取り込み結果を設定に表示し、元ブラウザの旧セーブは復旧用に残す。切り替え後に旧版が同じクラウドアカウントの収集物やコインを更新する経路は設けない。

## 実装順と確認項目

| 段階 | 完了条件 |
| --- | --- |
| 1. 保存基盤と職業カード | GitHub Pages から Worker への CORS、匿名セッション、D1 スキーマ、職業カード取得・移行を実装。既存 URL で旧セーブを読み取れ、2 タブや端末間で同時取得しても 6 時間制限・日曜ボーナスが重複しない |
| 2. Google 連携・ガチャ | PC で匿名取得して連携し、スマホで同じ収集物と残高を確認できる。スマホの Safari、サードパーティー Cookie を無効にしたブラウザ、既存アカウントへの統合、コイン同時消費、日次報酬の再送、ログアウト・削除を確認 |
| 3. スコア・ランキング | JUMP MAN、脳トレ数字ゲーム（math）、TOWER 20 のランキングを公開する。math はタイム順と得点順の両方を確認し、全ゲームで結果送信、ランキングへの掲載、本人順位、同点、オフライン復帰、旧記録の移行、掲載の撤回を確認 |
| 4. 運用 | 開発・検証・本番で D1 と Google 設定を分ける。D1 のマイグレーション・復旧手順、API エラー率、同期失敗、ランキング取得時の読み取り量を監視する |

公開前に確認する項目は、Worker の本番 API URL と Google 側のリダイレクト URI、旧ガチャ残高の取り込み上限、参考ランキングの掲載方針。新作の追加時は `game_id` と競技区分、終了時アダプター、値と成立条件の検証、掲載設定を登録する。同じ形式を使える限り、新作追加のたびに D1 のテーブルを追加する必要はない。

## 初回実装の有効化

実装は [Cloudflare Worker](../../cloud/worker.js)、[D1 のマイグレーション](../../cloud/migrations/0001_save.sql)、Town とゲームセンターの共通クライアントで構成する。初回実装では職業カードとガチャの保存形式を再利用し、D1 のプレイヤー行に JSON で保持する。操作の受付、更新番号、コインの増減履歴とランキングは D1 のテーブルで管理する。ランキングは通算のみで、公開順位の取得時はその時点の掲載設定を反映する。旧ガチャ残高の暫定上限は 100 枚。超過時は収集物と記録の取り込み結果を表示し、残高の扱いは運用で確認する。

1. Cloudflare アカウントで `npx wrangler d1 create workbooks-town-save` を実行する。[Worker 設定](../../cloud/wrangler.toml) に `[[d1_databases]]`、`binding = "DB"`、発行された `database_name` と `database_id` を追加する。ローカル検証時は `SITE_ORIGIN` に検証サイトのオリジン、`TOWN_PATH` にその Town のパスを指定する。
2. `27_town/cloud` で `npx wrangler d1 migrations apply DB --local` と `npx wrangler dev` を実行する。本番は同じディレクトリから `npx wrangler d1 migrations apply DB --remote` と `npx wrangler deploy` を実行する。
3. [Google Cloud で OAuth を設定](#3-1-google-cloud-で-oauth-を設定)し、発行されたクライアント ID とシークレットを Worker に登録する。
4. [クラウド設定](../../src/scripts/cloud-config.js) の `CLOUD_API_ORIGIN` に Worker の HTTPS オリジンを設定し、リポジトリルートで `node 27_town/build.mjs` と `node 30_game-center/build.mjs` を実行する。GitHub Pages で普段どおりに公開し、設定から匿名保存・Google 連携、旧データ取り込み、公園のメニューからランキング表示を確認する。設定値が空の間は端末保存で動く。

API のローカルテストは `node --test 27_town/tests/cloud-save.test.mjs` で実行できる。

### 3-1. Google Cloud で OAuth を設定

**3-1-1. プロジェクトを選ぶ。** Google Cloud コンソールの上部にあるプロジェクト選択欄から Town 用のプロジェクトを選ぶ。既存の専用プロジェクトがなければ「新しいプロジェクト」で作成する。名前の例は `Workbooks Town`。

**3-1-2. Google Auth Platform を開く。** 左上メニューの「API とサービス」→「OAuth 同意画面」から入れる。メニューに「Google Auth Platform」が表示されていれば、そちらから「概要」を開いてもよい。 [Google の OAuth 設定手順](https://developers.google.com/workspace/marketplace/configure-oauth-consent-screen)

**3-1-3. 同意画面を初期設定する。** 未設定なら「開始」を押す。アプリ名に `WORKBOOKS TOWN`、ユーザー サポートメールに問い合わせを受け取るアドレスを指定する。対象ユーザーは「外部」（External）を選ぶ。連絡先メールを入力し、ポリシーを確認して「作成」を押す。最初は「テスト中」で接続確認する。Town は Google ログインのための `openid` を使用するので、Drive や Gmail などの API を有効にしたり、追加の権限を登録したりする必要はない。 [Google Auth Platform の対象ユーザー設定](https://support.google.com/cloud/answer/15549945)

**3-1-4. OAuth クライアントを作成する。** Google Auth Platform の「クライアント」→「クライアントを作成」を押し、アプリケーションの種類で「ウェブ アプリケーション」を選ぶ。名前の例は `Workbooks Town Worker`。 [Google のクライアント作成手順](https://developers.google.com/workspace/guides/create-credentials#web)

**3-1-5. 承認済みのリダイレクト URI を登録する。** 「承認済みのリダイレクト URI」の「URI を追加」で次の URL をそのまま入力し、「作成」を押す。Google との認可コード交換は Worker が行うため、「承認済みの JavaScript 生成元」は空欄でよい。 [Google のウェブサーバー OAuth 手順](https://developers.google.com/identity/protocols/oauth2/web-server)

```text
https://workbooks-town-api.kaku3.workers.dev/api/v1/auth/google/callback
```

**3-1-6. クライアント ID とクライアント シークレットを控える。** 作成後の画面で両方を確認し、シークレットは安全な場所に保管して、手順 3-2 で Cloudflare に登録する。チャット、GitHub、公開ファイルへの貼り付けは避ける。 [Google OAuth の認証情報の扱い](https://developers.google.com/identity/protocols/oauth2/resources/best-practices)

### 3-2. Cloudflare Worker に認証情報を登録

`27_town/cloud` で次のコマンドを実行し、それぞれの入力欄に Google Cloud で発行された値を入力する。ローカル検証用の値は `27_town/cloud/.dev.vars` に保存する。 [Cloudflare Workers の Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

```powershell
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

### JUMP MAN の使用キャラを本番で有効にする

`27_town/cloud` で次のコマンドを実行する。既存の D1 に使用キャラ用の列を追加し、対応する Worker をデプロイする。

```powershell
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

### ブラウザへのプッシュ通知を有効にする

Town の設定で「通知を受け取る」をオンにして、通知の種類を選んで保存する。設定とブラウザの許可は端末ごとに行う。iPhone・iPad ではホーム画面に追加した Town から設定する。 [ブラウザのプッシュ購読](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)・[Apple の Web Push 資料](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)

- **公園のカード**は、カードを拾えるようになった時間帯につき 1 回通知する。日曜の配布もその日に 1 回通知する。通知を開くと公園だよりへ移動する。
- **ランキング**は、そのプレイヤーの自己ベストを上回る新しい公開記録が同じ競技区分に入ったときに通知する。タイム競技は短い記録ほど上位とする。通知を開くと該当区分へ移動する。
- Worker は 5 分ごとに通知を配信する。購読を解除すると、そのブラウザへの配信待ちも取り消す。

本番を有効にするには `27_town/cloud` で `npm ci` を実行し、`npx web-push generate-vapid-keys --json` でこの Worker 用の鍵ペアを一度だけ作る。生成した `publicKey` と `privateKey` をそれぞれ下記の Secrets に登録し、`VAPID_SUBJECT` にはアプリの連絡先として使う `mailto:` URI または HTTPS の連絡先 URL を設定する。秘密鍵はリポジトリに入れず、継続運用のため安全な場所にも保管する。 [Cloudflare Workers の Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

```powershell
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

公開用の Town を再生成して GitHub Pages に反映したあと、既に開いていた Town のタブを閉じてから開き直す。新しいサービスワーカーが有効になったら、設定から通知の許可と実機での配信を確認する。
