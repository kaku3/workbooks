// index ページの教材データ。HTML や main.js の編集は不要です。
// categories: 表示順。id はカテゴリ間で重複しない半角英数字・ハイフン。
// items: 追加すると一覧・カルーセル・ドット・件数が自動で増えます。
// imageFit: "contain" で画像全体を表示。省略時は切り抜き表示。
// pickups: 紹介動画付きの教材。description は改行ごとの文字列の配列。
// href / image / poster / video は docs/index.html からの相対パスです。
// readings: 通常版の下部コピーとうんちく書房で共有する本とページ。
// pages[].html は管理者が編集する HTML（見出し・強調・改行を含む）です。
window.workbooksContent = {
  "categories": [
    {
      "id": "casual",
      "title": "カジュアル",
      "items": [
        {
          "title": "設計の階層ドリル",
          "tag": "設計・仕様整理",
          "description": "文章が何を決めているのかを考え、要求・要件・外部仕様・詳細設計に分類する。",
          "href": "design-layer-drill/",
          "image": "design-layer-drill/assets/ogp.png",
          "imageAlt": "設計の階層ドリル。要求・要件・外部仕様・詳細設計の4つの箱",
          "imageFit": "contain"
        },
        {
          "title": "順番のセンス",
          "tag": "構成・順番",
          "description": "4行の文章を並べ替えて、説明や文章の伝わる順番を身につける。",
          "href": "jyunban-drill/",
          "image": "jyunban-drill/assets/ogp.png",
          "imageAlt": "順番のセンスのイメージ",
          "imageFit": "contain"
        },
        {
          "title": "図で整理ドリル",
          "tag": "整理・設計",
          "description": "メモから必要な情報を集めて、並べて、つなぐ。散らかった頭の中を、図でととのえる。",
          "href": "organize-drill/",
          "image": "organize-drill/assets/ogp.png",
          "imageAlt": "図で整理ドリル。散らかった頭の中を、図でととのえる。"
        }
      ]
    },
    {
      "id": "deep",
      "title": "じっくり",
      "items": [
        {
          "title": "視点ドリル",
          "tag": "読解・視点",
          "description": "文章の中にある「向き」や視点の違いを見つける。",
          "href": "shiten-drill",
          "image": "assets/thumbnail-shiten-drill.png",
          "imageAlt": "視点ドリルのイメージ"
        },
        {
          "title": "図解ドリル",
          "tag": "整理・図解",
          "description": "文章を読み、情報を整理して「伝わる図」にする。",
          "href": "zukai-drill",
          "image": "assets/thumbnail-zukai-drill.png",
          "imageAlt": "図解ドリルのイメージ"
        }
      ]
    },
    {
      "id": "thinking",
      "title": "AI・思考",
      "items": [
        {
          "title": "AI時代のコードレビュー力試験",
          "tag": "レビュー・AI",
          "description": "AIが作った成果物を、そのまま受け取らずに読み、考え、レビューする。",
          "href": "learn-with-ai",
          "image": "assets/thumbnail-learn-with-ai.png",
          "imageAlt": "AI時代のコードレビュー力試験のイメージ"
        },
        {
          "title": "ThinkLab from Buggy Code",
          "tag": "論理・デバッグ",
          "description": "現象から原因を推測し、切り分けて考える。",
          "href": "think-lab-from-buggy-code",
          "image": "assets/thumbnail-think-lab-from-buggy-code.png",
          "imageAlt": "ThinkLab from Buggy Codeのイメージ"
        }
      ]
    },
    {
      "id": "basics",
      "title": "基礎・社会人力",
      "items": [
        {
          "title": "香ばしビジメ ― 極タイピング",
          "tag": "日本語・実務",
          "description": "IT現場のちょっと香ばしい文面を題材に、日本語を鍛える。",
          "href": "it-business-mail-typing",
          "image": "assets/thumbnail-it-business-mail-typing.png",
          "imageAlt": "香ばしビジメ ― 極タイピングのイメージ"
        },
        {
          "title": "コミュ力診断",
          "tag": "観察・コミュニケーション",
          "description": "相手を観察し、伝え方や次の一手を考える。",
          "href": "commu-checker",
          "image": "assets/thumbnail-commu-checker.png",
          "imageAlt": "コミュ力診断のイメージ"
        }
      ]
    }
  ],
  "pickups": [
    {
      "id": "wb-report-title",
      "title": "確認して、回答します。",
      "description": [
        "退職した社員の名前が、PDFの透かしに。",
        "手がかりを集め、顧客に報告する調査・報告アドベンチャー。"
      ],
      "href": "report-drill/",
      "poster": "report-drill/assets/ogp.png",
      "video": "report-drill/assets/promo.mp4#t=0.267"
    },
    {
      "id": "wb-design-title",
      "title": "設計ブロックドリル",
      "description": [
        "つないで、動かして、設計を身につける。",
        "ブロックを組み立て、テストで確かめるブラウザゲーム。"
      ],
      "href": "design-block-drill/",
      "poster": "design-block-drill/assets/ogp.png",
      "video": "design-block-drill/assets/promo.mp4#t=0.267"
    }
  ],
  "readings": [
    {
      "id": "qiita-education",
      "kind": "qiita",
      "title": "学ぶ人も、教える人も。",
      "subtitle": "学び方、伝え方、教え方に迷ったときのQiita記事集。",
      "pages": [
        {
          "id": "about",
          "html": "<h2><small>QIITA READING GUIDE</small><span class=\"type-target\">学ぶ人も、教える人も。</span></h2><p>学び方、伝え方、教え方。仕事の中で「もう少し練習できたら」と思ったときに読む、13本の記事を集めました。</p><p>気になる記事を一つだけ。先輩や後輩と一緒に読むのもおすすめです。本文はQiitaで開きます。</p><details><summary>収録記事をすべて見る（Qiita）</summary><ul><li><a href=\"https://qiita.com/kaku3/items/9ef5ad3a4df0d7be9c32\" target=\"_blank\" rel=\"noopener noreferrer\">学習のモチベーションの上げ方は人によって違う</a></li><li><a href=\"https://qiita.com/kaku3/items/fb158d0e68ec69ac3140\" target=\"_blank\" rel=\"noopener noreferrer\">AIで最適化するプログラミング学習法</a></li><li><a href=\"https://qiita.com/kaku3/items/b1c94328f273c750286b\" target=\"_blank\" rel=\"noopener noreferrer\">異次元の教育効率なバグコード教育メソッド</a></li><li><a href=\"https://qiita.com/kaku3/items/c360da86be04ac119ed5\" target=\"_blank\" rel=\"noopener noreferrer\">2026年、エンジニアに必要なのは「動かないコード」と向き合う力かもしれない。 —— バグコードから始める論理的思考の旅</a></li><li><a href=\"https://qiita.com/kaku3/items/abe98001f74025cec422\" target=\"_blank\" rel=\"noopener noreferrer\">新人Web系職業プログラマーのための「丁度よいサイズの課題集」</a></li><li><a href=\"https://qiita.com/kaku3/items/fb949aa1a53f1f71c796\" target=\"_blank\" rel=\"noopener noreferrer\">新卒エンジニアが最初に学ぶとよいことは…</a></li><li><a href=\"https://qiita.com/kaku3/items/de785424ae86b6c79db6\" target=\"_blank\" rel=\"noopener noreferrer\">伝わらないのは構成が悪いから？写経メソッドのススメ</a></li><li><a href=\"https://qiita.com/kaku3/items/b4e038f5e91895aae163\" target=\"_blank\" rel=\"noopener noreferrer\">図で説明するのは難しい</a></li><li><a href=\"https://qiita.com/kaku3/items/71c389c0cc5e89463ce9\" target=\"_blank\" rel=\"noopener noreferrer\">レビューで跡形なく直されるのはなぜ</a></li><li><a href=\"https://qiita.com/kaku3/items/be52433ebcb19a4485f6\" target=\"_blank\" rel=\"noopener noreferrer\">アンリーダブルコード</a></li><li><a href=\"https://qiita.com/kaku3/items/656e8a144c98e7209ad9\" target=\"_blank\" rel=\"noopener noreferrer\">よきメンターになろう : 共感力とメンタライジング力</a></li><li><a href=\"https://qiita.com/kaku3/items/d1cf631e804b58ca2c62\" target=\"_blank\" rel=\"noopener noreferrer\">よきメンターになろう：ネタに困らない1on1</a></li><li><a href=\"https://qiita.com/kaku3/items/1d681bc16d7c09c55cab\" target=\"_blank\" rel=\"noopener noreferrer\">【脱・感情的レビュー】若手育成のストレスは「AIメンター」でショートカットできるという話＋プロンプトの作り方</a></li></ul></details>"
        },
        {
          "id": "qiita-learning",
          "html": "<h2>学び方を考える</h2><p>うまく続かない。何から始めればいいか分からない。まずは、自分に合う学び方から。</p>"
        },
        {
          "id": "qiita-practice",
          "html": "<h2>練習して身につける</h2><p>読んで分かった、の次へ。小さな課題や動かないコードを、練習のきっかけに。</p>"
        },
        {
          "id": "qiita-explain",
          "html": "<h2>整理して伝える</h2><p>文章も、図も、コードも。相手に伝わる形にするために、どこから練習するか。</p>"
        },
        {
          "id": "qiita-together",
          "html": "<h2>一緒に学ぶ・教える</h2><p>教える側だけで抱え込まない。相手を知り、一緒に考える時間をつくる。</p>"
        }
      ]
    },
    {
      "id": "thinking",
      "title": "AIが来たから、始めたわけではない。",
      "subtitle": "AIに聞く前に、ひと呼吸。",
      "pages": [
        {
          "id": "story-main",
          "html": "<h2><span class=\"type-target\">AIが来たから、<br>始めたわけではない。</span></h2><div class=\"line\"></div><p>この問題集を作り始めた理由は、もっと前にあります。</p><p>仕事の中で「もう少し練習できたら」と思ったことを、気軽に試せる場所がほしかった。</p><p>AIがコードを書けるようになった今も、読む・考える・整理する・伝えることは、人間の仕事として残ります。</p>"
        },
        {
          "id": "story-side",
          "html": "<h3><span class=\"type-target\">AIに聞く前に、ひと呼吸。</span></h3><p>「いい感じに」では「思った通り」にはなりません。相手がAIでも人でもやることは同じです。</p><div class=\"mini-list\"><span>読む</span><span>考える</span><span>疑う</span><span>伝える</span></div>"
        }
      ]
    },
    {
      "id": "usage",
      "title": "使い方も、ゆるく。",
      "subtitle": "「勉強しなきゃ」ではなく、「ちょっとやってみよう」から。",
      "pages": [
        {
          "id": "usage",
          "html": "<div class=\"section-title\"><h2><span class=\"type-target\">使い方も、ゆるく。</span></h2><div class=\"number\">TOGETHER</div></div>\n        <p class=\"section-intro fade\">正解に価値はない。考えたり話したりするきっかけとして使ってください。</p>\n        <div class=\"use\"><article><strong>一人で</strong><p>仕事の合間に、気になった問題を一つだけ。</p></article><article><strong>メンターと</strong><p>新人だけに解かせず、先輩も一緒に考えてみる。</p></article><article><strong>AIと</strong><p>先に答えを聞くのではなく、自分の考えと比べてみる。</p></article></div>"
        },
        {
          "id": "closing",
          "html": "<h2><span class=\"notebook-phrase\">「勉強しなきゃ」</span><span class=\"notebook-phrase\">ではなく、</span><br><span class=\"notebook-phrase\">「ちょっとやってみよう」</span><span class=\"notebook-phrase\">から。</span></h2>\n        <p>仕事の「ちょっとうまくいかない」を、まずは5分。</p>\n        <a class=\"button\" href=\"#workbooks\">はじめる</a>"
        }
      ]
    }
  ]
};
