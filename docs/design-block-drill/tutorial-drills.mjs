import { initialGraph, tests } from './data.mjs';

const practiceTest = () => ({ ...structuredClone(tests[0]), id: 'MANUAL-01', title: '練習用の注文を出荷する', description: '社内マニュアルの練習環境です。在庫を確保し、決済してから出荷してください。', perspective: '在庫引当 → 決済 → 出荷指示の順に実行されるかを確認します。' });
const routes = structuredClone(initialGraph);
routes.entries = { order: 'stock' };
routes.nodes = routes.nodes.filter(n => ['stock', 'payment', 'shipping'].includes(n.id));
routes.nodes[0].success = 'END';
routes.nodes.forEach(n => { n.failure = 'END'; });

export const tutorialDrills = [
  {
    id: 'tutorial-system', title: '設計ブロックシステム', summary: 'マニュアル00：ブロック、荷物、テスト、デバッガーの見方を学びます。まずは完成済みの練習用設計を動かしてみましょう。',
    initialGraph: (() => { const graph = structuredClone(routes); graph.nodes[0].success = 'payment'; return graph; })(),
    manual: {
      inspectOnly: true,
      concept: '設計ブロックシステムは、ブロックに「何をするか」、接続に「次にどこへ進むか」を設定して動きを確かめる練習環境です。●の荷物は入力された注文などのイベントを表し、接続に沿って進みます。このページの設計は完成済みなので、修正は不要です。',
      observation: '「Step」で処理カードを1枚ずつ実行します。もう一度押して荷物の位置と実行ログの変化を見てください。「Play」は連続実行、「Pause」は一時停止、「Reset」は設計を保ったまま実行を最初に戻します。この実行操作がデバッガーです。',
      editTitle: 'ブロックの中を確認する',
      edit: '「在庫を確保」のブロック名をクリックして中を見てみましょう。「処理」には操作カード、「遷移先」には次に進む先が書かれています。この項目では読むだけで大丈夫です。操作後は画面下部の［確認した］で続きを読みます。',
      verification: '「全ケース検証」で設計を最初からテストします。テストケースは入力と終了時の期待値の組です。Passは期待どおり、Failは期待と違う結果です。期待値と現在値を比べ、実行ログで何が起きたかを調べます。',
      takeaway: 'ブロック・接続・荷物で動きを表し、デバッガーとテストで確かめます。次のページから、接続と処理を一つずつ直してみましょう。',
    },
  },
  {
    id: 'tutorial-transition', title: '遷移', summary: 'マニュアル01：ブロックをつなぐ「遷移」を学びます。「在庫を確保」で終わってしまう練習用の設計を直しましょう。',
    initialGraph: routes,
    manual: {
      concept: '遷移は、ブロックの処理が終わったあと、次にどこへ進むかを決める接続です。緑の線は成功時、オレンジの線は失敗時。「(完了)」を選ぶと正常終了します。「(未設定)」は接続がない状態で、正常終了とは違い、テストでは停止として検出されます。',
      observation: '「全ケース検証」を押します。初期設計では在庫だけ確保して終了するため、決済と出荷の項目がFailになります。結果画面が閉じたら、実行ログで通ったブロックを確認しましょう。',
      edit: '「在庫を確保」のブロック名を押します。編集欄の「遷移先」→「成功時」の「編集」を押して、「決済する」を選びます。「決済する」から「出荷する」への接続は設定済みです。失敗時の接続はこの練習では変更しません。',
      takeaway: 'ブロックが正しくても、接続されていなければ実行されません。遷移は「次にどのブロックへ進むか」です。',
    },
  },
  {
    id: 'tutorial-processing', title: '処理', summary: 'マニュアル02：ブロックの中で実行する「処理」を学びます。カードを並べ替え、実行順を直しましょう。',
    initialGraph: { entries: { order: 'practice' }, nodes: [{ id: 'practice', label: '注文を処理', x: 330, y: 70, operations: ['pay', 'reserve', 'ship'], success: 'END', failure: 'END' }] },
    manual: {
      concept: '処理は、ブロックの中にある操作カードです。上から順に実行します。途中で失敗すると、残りのカードを飛ばして失敗時の遷移先へ進みます。処理済みの変更は自動で元には戻りません。',
      observation: '「全ケース検証」を押します。実行ログには「決済」の失敗と「有効な引当がありません」が表示されます。在庫を確保する前に決済しようとしているためです。',
      edit: '「注文を処理」のブロック名を押します。編集欄の「処理」で「在庫引当」の「↑」を1回押し、「在庫引当 → 決済 → 出荷指示」の順にします。カード名に触れると前提条件も確認できます。',
      takeaway: '同じカードでも、順序によって結果が変わります。処理は「ブロックの中で何をどの順に行うか」です。',
    },
  },
].map(drill => ({ ...drill, chapter: 0, difficulty: 'チュートリアル', allowMove: false, allowPlace: false, availableBlocks: [], allowedOperations: ['reserve', 'pay', 'ship'], tests: [practiceTest()] }));
