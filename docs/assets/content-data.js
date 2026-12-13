// index ページの教材データ。HTML や main.js の編集は不要です。
// categories: 表示順。id はカテゴリ間で重複しない半角英数字・ハイフン。
// items: 追加すると一覧・カルーセル・ドット・件数が自動で増えます。
// imageFit: "contain" で画像全体を表示。省略時は切り抜き表示。
// pickups: ゲームセンターの教材。video を省略するとポスターだけを表示する。
// href / image / poster / video は docs/index.html からの相対パスです。
// help は教材の案内ページが help.html 以外にある場合の相対パスです。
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
          "help": "design-layer-drill/howto.html",
          "image": "design-layer-drill/assets/ogp.png",
          "imageAlt": "設計の階層ドリル。要求・要件・外部仕様・詳細設計の4つの箱",
          "imageFit": "contain"
        },
        {
          "title": "順番のセンス",
          "tag": "構成・順番",
          "description": "4行の文章を並べ替えて、説明や文章の伝わる順番を身につける。",
          "href": "jyunban-drill/",
          "help": "jyunban-drill/howto.html",
          "image": "jyunban-drill/assets/ogp.png",
          "imageAlt": "順番のセンスのイメージ",
          "imageFit": "contain"
        },
        {
          "title": "図で整理ドリル",
          "tag": "整理・設計",
          "description": "メモから必要な情報を集めて、並べて、つなぐ。散らかった頭の中を、図でととのえる。",
          "href": "organize-drill/",
          "help": "organize-drill/howto.html",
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
          "help": "shiten-drill/howto.html",
          "image": "assets/thumbnail-shiten-drill.png",
          "imageAlt": "視点ドリルのイメージ"
        },
        {
          "title": "図解ドリル",
          "tag": "整理・図解",
          "description": "文章を読み、情報を整理して「伝わる図」にする。",
          "href": "zukai-drill",
          "help": "zukai-drill/howto.html",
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
          "help": "it-business-mail-typing/guide.html",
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
      "id": "wb-clearer-explanation-title",
      "title": "もっと伝わる説明ドリル",
      "description": [
        "日報や議事録、仕様書を読み、相手が知りたいことを捉えてチャットの返信を選ぶ。"
      ],
      "href": "clearer-explanation-drill/",
      "poster": "clearer-explanation-drill/assets/ogp.png",
      "imageFit": "contain"
    },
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
      "id": "note-mf8d64e89cfcf",
      "kind": "note",
      "magazineId": "mf8d64e89cfcf",
      "title": "AIと未来の働き方",
      "spineTitle": "AIと未来の働き方",
      "subtitle": "AIツールの具体的な活用方法、AIがIT業界にもたらす変化、そしてAI時代におけるITエンジニアのキャリアや働き方に焦点を当てたマガジンです。",
      "dataURL": "town/data/note-mf8d64e89cfcf.json",
      "pages": [
        {
          "id": "note-mf8d64e89cfcf-map",
          "html": "<h2>AIと働く、その先へ</h2>"
        },
        {
          "id": "note-mf8d64e89cfcf-tools",
          "html": "<h2>AIを使う</h2>"
        },
        {
          "id": "note-mf8d64e89cfcf-thinking",
          "html": "<h2>伝える・決める</h2>"
        },
        {
          "id": "note-mf8d64e89cfcf-future",
          "html": "<h2>働き方の変化</h2>"
        }
      ]
    },
    {
      "id": "note-m71154b009fe9",
      "kind": "note",
      "magazineId": "m71154b009fe9",
      "title": "ITエンジニアの成長とキャリア",
      "spineTitle": "成長とキャリア",
      "subtitle": "ITエンジニアとしてのスキルアップ、キャリア形成、日々の業務における心構えや実践的なアドバイスなど、個人の成長に焦点を当てたマガジンです。",
      "dataURL": "town/data/note-m71154b009fe9.json",
      "pages": [
        {
          "id": "note-m71154b009fe9-map",
          "html": "<h2>仕事の力を、育てる</h2>"
        },
        {
          "id": "note-m71154b009fe9-learn",
          "html": "<h2>学びと設計</h2>"
        },
        {
          "id": "note-m71154b009fe9-career",
          "html": "<h2>働き方と市場</h2>"
        },
        {
          "id": "note-m71154b009fe9-dialogue",
          "html": "<h2>対話と育成</h2>"
        }
      ]
    },
    {
      "id": "note-mf10df4c36c6d",
      "kind": "note",
      "magazineId": "mf10df4c36c6d",
      "title": "IT開発係の日誌",
      "spineTitle": "IT開発係の日誌",
      "subtitle": "これは、あるIT開発係が書き留めた日誌です。日々のプロジェクトで直面する課題、試行錯誤の記録や考察などが綴られたものです。",
      "dataURL": "town/data/note-mf10df4c36c6d.json",
      "pages": [
        {
          "id": "note-mf10df4c36c6d-map",
          "html": "<h2>ある開発係の、日々</h2>"
        },
        {
          "id": "note-mf10df4c36c6d-making",
          "html": "<h2>つくる・試す</h2>"
        },
        {
          "id": "note-mf10df4c36c6d-work",
          "html": "<h2>仕事を進める</h2>"
        },
        {
          "id": "note-mf10df4c36c6d-memory",
          "html": "<h2>キャリアの記憶</h2>"
        },
        {
          "id": "note-mf10df4c36c6d-life",
          "html": "<h2>暮らしの気づき</h2>"
        }
      ]
    },
    {
      "id": "note-me60ab39e4af4",
      "kind": "note",
      "magazineId": "me60ab39e4af4",
      "title": "上司・顧客にスッと伝わる。現場で役立つ実践プロンプト集",
      "spineTitle": "実践プロンプト集",
      "subtitle": "一生懸命に書いた報告書やメールを出して、「なんか違うんだよなあ」と突き返されたことはありませんか？\n\nこのマガジンでは、AIに文章を丸投げするのではなく、上司やお客様の「期待値」を正しく読み解き、一発OKを勝ち取るための実践的なプロンプトをまとめています。\n\n報告や返信、難しい交渉まで、AIを「コーチ」として使いこなし、自分の評価を上げながら日々のストレスを減らすための具体的なTipsをお届けします。もう相手の顔色を伺いながら送信ボタンを押すのは、終わりにしましょう。",
      "dataURL": "town/data/note-me60ab39e4af4.json",
      "pages": [
        {
          "id": "note-me60ab39e4af4-map",
          "html": "<h2>伝わる仕事の、練習帳</h2>"
        },
        {
          "id": "note-me60ab39e4af4-report",
          "html": "<h2>報告をまとめる</h2>"
        },
        {
          "id": "note-me60ab39e4af4-proposal",
          "html": "<h2>提案を通す</h2>"
        },
        {
          "id": "note-me60ab39e4af4-reply",
          "html": "<h2>応答の線引き</h2>"
        }
      ]
    },
    {
      "id": "note-m94489d8bd44d",
      "kind": "note",
      "magazineId": "m94489d8bd44d",
      "title": "2026年版-SES業界の観測ログ",
      "spineTitle": "SES業界の観測ログ",
      "subtitle": "SES業界は、なぜここまで息苦しくなったのか。\n答えは「あなた個人の責任」ではなく「業界の構造」にあります。\n\n2026年現在、AIの台頭や「中間案件」の消失により、SES業界は過去30年で最大の地殻変動を迎えています。本マガジンでは、単価の二極化、機能不全に陥った教育システム、そしてスキルシートしか見ない営業手法まで、業界が抱える「不都合な真実」を現場の観測データと構造論から徹底的に解剖します。\n\n「今の現場に漠然とした不安があるエンジニア」\n「スキルアップの方向性に迷っている若手」\n「なぜ自社の組織が回らないのか悩む管理層・営業」\n\n誰かを責めるためではなく、この沈みゆく船の上で「",
      "dataURL": "town/data/note-m94489d8bd44d.json",
      "pages": [
        {
          "id": "note-m94489d8bd44d-map",
          "html": "<h2>SES業界を、ほどく</h2>"
        },
        {
          "id": "note-m94489d8bd44d-structure",
          "html": "<h2>業界の構造</h2>"
        },
        {
          "id": "note-m94489d8bd44d-personal",
          "html": "<h2>個人の備え</h2>"
        },
        {
          "id": "note-m94489d8bd44d-sales",
          "html": "<h2>営業の課題</h2>"
        }
      ]
    },
    {
      "id": "note-m37fa5eab5c7f",
      "kind": "note",
      "magazineId": "m37fa5eab5c7f",
      "title": "観測者の箱",
      "spineTitle": "観測者の箱",
      "subtitle": "本マガジン『観測者の箱』は、社会構造、歴史のうねり、そして人間の本能という多角的な視点から「私たちがなぜ同じ過ちを繰り返すのか」を紐解く考察集です。\n\nバブル以降の停滞やAI狂騒曲といった「現代社会のバグ」から、DNAに刻まれた生存戦略や『平家物語』に見る諸行無常といった「人類史のOS」まで。一見バラバラに見える事象の根底に流れる、逃れられない構造を静かに観測します。\n\nしかし、ただ絶望を語る場ではありません。答えのない時代にどう「問い」を立て、思考のバトンを次世代へどう手渡していくか。現場での並走や知恵の伝承を通じて、構造の中でもがく「個」の生存戦略を模索します。\n\n日々の喧騒から一",
      "dataURL": "town/data/note-m37fa5eab5c7f.json",
      "pages": [
        {
          "id": "note-m37fa5eab5c7f-map",
          "html": "<h2>見えている世界を、疑う</h2>"
        },
        {
          "id": "note-m37fa5eab5c7f-relations",
          "html": "<h2>人とAI</h2>"
        },
        {
          "id": "note-m37fa5eab5c7f-questions",
          "html": "<h2>問いと学び</h2>"
        },
        {
          "id": "note-m37fa5eab5c7f-society",
          "html": "<h2>働く環境</h2>"
        }
      ]
    }
  ],
  "siteReadings": [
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
