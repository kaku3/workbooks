# 教材共通サウンドの実装

## 再生の正本

`27_town/src/scripts/audio/audio-manager.js` をTOWN・教材・コイン連携で共有する。既存の街BGM・ガチャ・電車・入退店音も維持している。

- `sound-events.js`：意味イベントと固定SEの対応。正解・不正解・受付・カード操作・接続。
- `drill-profiles.js`：教材IDと場所別BGMの対応。独自BGM指定は共通プレイリストから除外。
- `drill-playlist.js`：場所ごとのシャッフルバッグ。曲の連続重複を防ぎ、タブ内の再生順だけを保存。音楽用乱数は問題・ガチャの乱数から分離。
- `drill-audio.js`：教材の開始・回答・新しい結果・オーバーレイ・設定UI。
- `typing-audio.js`：既存SoundManagerの音源を保持し、設定・ミュート・画面非表示・音声フォーカスを接続。
- `reading-audio.js`：learn-with-aiの閲覧ページ。自動採点・完了イベントを追加しない。

各教材は既存の処理が成立した箇所から意味イベントを発行する。DOM全クリックを監視して正誤を推測しない。コイン獲得SEは従来どおり共通付与処理からだけ発行する。

## 接続先

| 教材 | 内容 |
| --- | --- |
| 23 設計の階層 | 正誤SE、アトリエBGM、練習開始・新しい結果での曲送り |
| 22 順番のセンス | 並べ替え・正誤SE、アトリエBGM、5問・10問・今日の1問の開始と完了 |
| 24 図で整理 | 配置・つかむ・接続・正誤SE、アトリエBGM、セッションの開始と完了 |
| 21 視点 | 正誤・記述の受付SE、カフェBGM。全体の練習完了で曲を進める |
| 20 図解 | 解答確認・記入の受付SE、カフェBGM。既存の1題の完了境界で曲を進める |
| 25 設計ブロック | タイトル・会話・設計の専用BGM、ブロックとカードの編集・接続・検証操作・結果のSE、共通設定 |
| 26 確認して、回答します。 | 報告が受け付けられた時のSE、共通設定。独自BGMを使う方針を維持 |
| 28 もっと伝わる説明 | タイトル専用と問題テーマ別のBGM、返信確定の正誤SE、共通設定 |
| 13 タイピング | 元のBGM2種・打鍵5種・正誤2種・結果6種をすべて維持。旧音量設定の移行と共有設定への接続 |
| 19 コミュ力診断 | 診断回答の選択SE・診断受付SE。性格回答に正誤を付けない |
| 18 learn-with-ai | 既存の公開HTML3ページに共通モジュールを接続。フッタの設定、問題ダイアログの操作音。BGM・架空の採点は追加しない |
| 14 バグコード | サウンドの現状維持。今回の変更なし |

25はタイトル、ストーリー会話、設計・検証の間で専用曲を切り替える。曲ごとの再生ゲインは1.4倍（約3 dB）。会話・検証結果の表示中もBGMの音量を保つ。28はタイトル専用曲と問題一覧の6テーマ別の曲を使う。同じテーマの問題や返信後と結果では曲を続け、テーマが変わると1.8秒で切り替える。タイトルに戻ると専用曲に切り替える。26は共通SEと設定を使う。PLiCyなど独立配布版では既存のTOWN連携対象判定を維持する。

## 追加音源

| 場所 | ファイルID | 曲名・作者 |
| --- | --- | --- |
| アトリエ | `atelier_01` | Easy Lemon — Kevin MacLeod |
| アトリエ | `atelier_02` | Clear Air — Kevin MacLeod |
| アトリエ | `atelier_03` | Morning — Kevin MacLeod |
| カフェ | `cafe_01` | Bossa Antigua — Kevin MacLeod |
| カフェ | `cafe_02` | Local Forecast - Slower — Kevin MacLeod |
| カフェ | `cafe_03` | I Knew a Guy — Kevin MacLeod |
| タイトル | `reception_05` | Happy Alley — Kevin MacLeod |
| 読み手と主題 | `reception_01` | Carefree — Kevin MacLeod |
| 依頼・案内・引き継ぎ | `reception_03` | Life of Riley — Kevin MacLeod |
| 進捗・見積もり・遅延 | `reception_04` | The Builder — Kevin MacLeod |
| 不具合・障害・影響 | `reception_06` | Sneaky Adventure — Kevin MacLeod |
| 謝罪・訂正・対応の約束 | `reception_07` | Enchanted Valley — Kevin MacLeod |
| 炎上・認識違い・信頼の立て直し | `reception_02` | Wallpaper — Kevin MacLeod |
| 設計ブロックの設計・検証 | `design_block_01` | Workspace（オリジナル、95 BPM） |
| 設計ブロックのタイトル | `design_block_02` | Title（オリジナル、105 BPM） |
| 設計ブロックの会話 | `design_block_03` | Dialogue（オリジナル、100 BPM） |

全16曲をOGG・MP3で配布する。アトリエ・カフェ・もっと伝わる説明の曲はIncompetech公式のCC BY 4.0音源を抜粋し、2秒のループ接合と音量調整を行った。設計ブロックの3曲は `tools/prepare-design-block-music.py` で16小節のループを合成した。共通の正解SEは三段で上昇し、最後の音を少し長く鳴らす。不正解SEは三段で下降し、最後に低い和音を鳴らす。
クレジットは `src/assets/sounds/CREDITS.md`。曲ごとの出典やテンポは `drills/credits.json` に記録する。教材のサウンド設定にもクレジットへのリンクを表示する。

ブロックドリルでは、個別検証でも一括検証でも、入力が別のブロックに遷移すると移動音、ケースを判定するとPass・Fail音を鳴らす。一括検証の全体結果音は最後の判定音に続けて鳴らす。会話は文字送りに合わせ、話者・文末・強調でピコピコ音の音程を変える。

共通SE12種は `tools/prepare-drill-audio.py` で生成した短いオリジナル音源。ファイルは `shared/answer_correct.wav`・`answer_incorrect.wav`・`answer_accepted.wav`・`card_pick.wav`・`card_place.wav`・`connect.wav`・`test_start.wav`・`test_step.wav`・`test_move.wav`・`test_pass.wav`・`test_fail.wav`・`dialogue_tick.wav`。

音源準備は `python 27_town/tools/prepare-drill-audio.py`（imageio-ffmpegが必要）。元のダウンロードはOSの一時フォルダに保持し、公開するのは配信用音源とクレジットだけ。
MP3の再測定結果は [`sound-asset-levels.json`](sound-asset-levels.json)。統合ラウドネスは-21 LUFS前後、true peakは-1.5 dB以下。

## 動作と設定

入場時に曲Aを選び、練習中は維持する。新しい結果に入った時に曲Bへ1.8秒で切り替え、結果から再挑戦しても曲Bを継続する。完了IDの重複、結果の再表示では曲を進めない。
次曲が読み込めるまで前曲を維持し、欠損時は別の曲へ進む。OFF時は再生・新規取得をせず、次に使う曲IDだけ保持できる。非表示時のSEは持ち越さない。

設定キーは既存の `workbooks-town:sound-v1`。ONが初期値で、保存済みのOFFを優先する。BGM20%・SE40%を初期値とし、同じオリジンのTOWN・教材・別タブ間で共有する。複数タブでは最後に操作した画面が音声フォーカスを持つ。フォーカス喪失で保存値をOFFに書き換えない。
タイピングの旧 `typingGameVolumeSettings` は共通キーが未作成の場合だけ移行する。音源・登録ID・打鍵の段階変化を維持し、正誤音を共通音へ置換しない。

通常は既存メニューまたはフッタの「サウンド」から設定する。確認ボタンは「テスト」。音を鳴らすためだけの強制案内は追加しない。
自動再生が拒否される環境では、既存の開始・回答などの操作を使って再開する。

## 確認

- `node --test 27_town/tests/*.test.mjs`：88件通過。プレイリストの一巡・境界・保存不可・音源欠損と従来の付与・街の動作。
- `node 27_town/tests/drill-audio.browser.cjs`：5教材の実完了操作、非ゼロのBGM音声信号、回答SEの実再生、結果切替、再表示・再挑戦、OFF、欠損曲のフォールバック。
- `node 27_town/tests/typing-audio.browser.cjs`：既存15音源の登録と参照先、メイン・ゲームBGM、元の正解SE、音量移行、OFF/ON、保存値。
- `node 27_town/tests/audio.browser.cjs`：街・ガチャ音、再生信号、設定、遷移、欠損SEの再試行。
- `node 27_town/tests/coin-workbooks.browser.cjs`、`coin-notice-apps.browser.cjs`：従来の教材完了・報酬・通知を維持。後者はソース・公開版と320px・390px・PC幅。

PC版Edgeで確認。iPhone Safari・Android実機、スピーカーでの音量バランス・ループ接合の聴感確認は未実施。
各教材のビルドと `node 27_town/build.mjs` で公開用ファイルへ反映し、対応する `--check` で整合性を確認する。
