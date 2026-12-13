import { useEffect, useRef, useState } from 'react';
import {Icon} from './Icon';

interface HowToPlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowToPlay({ isOpen, onClose }: HowToPlayProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=dialog.current;
    if(isOpen&&!element?.open)element?.showModal();
    else if(!isOpen&&element?.open)element.close();
  },[isOpen]);

  return <dialog className="howto-dialog" ref={dialog} aria-labelledby="howto-title"
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="modal-content">
      <div className="modal-header">
        <div className="modal-header-title"><h2 id="howto-title">ThinkLabのプレイ方法</h2><span className="modal-header-subtitle">バグコードで学ぶ論理的思考</span></div>
        <button className="modal-close" onClick={onClose} aria-label="プレイ方法を閉じる">×</button>
      </div>
      <div className="modal-body"><HowToPlayContent isOpen={isOpen}/></div>
      <div className="modal-footer"><button className="modal-button-primary" onClick={onClose}>はじめる</button></div>
    </div>
  </dialog>;
}

export function HowToPlayContent({ isOpen }: Pick<HowToPlayProps, 'isOpen'>) {
  const demo=useRef<HTMLElement>(null);
  const observer=useRef<IntersectionObserver|null>(null),played=useRef(false);
  const [fixed,setFixed]=useState(false);
  const input=10,boundary=10;
  const actual=fixed?input>=boundary:input>boundary;
  useEffect(()=>{
    if(!isOpen||played.current||matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
    observer.current=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){played.current=true;setFixed(true);observer.current?.disconnect();}
    },{threshold:.7});
    if(demo.current)observer.current.observe(demo.current);
    return ()=>observer.current?.disconnect();
  },[isOpen]);
  function toggleExample(){played.current=true;observer.current?.disconnect();setFixed(value=>!value);}

  return <>
        <section className="howto-first-view">
          <p className="howto-kicker">READ · FIX · TEST</p>
          <h3>動くコードが、<br/>正しいとは限らない。</h3>
          <p className="howto-lead">期待する結果と実際の結果を見比べ、コードを直して確かめる練習です。</p>
          <figure className="bug-demo" ref={demo} data-fixed={fixed}>
            <figcaption>「10以上なら true」のはずなのに、10を入れると？</figcaption>
            <div className="bug-demo-code">
              <div className={!fixed?'is-current':''}><span>修正前</span><code>n &gt; 10</code></div>
              <span className="bug-demo-arrow" aria-hidden="true">→</span>
              <div className={fixed?'is-current':''}><span>修正後</span><code>n &gt;= 10</code></div>
            </div>
            <div className="bug-demo-values">
              <div><span>入力</span><strong>{input}</strong></div>
              <div><span>期待する結果</span><strong>true</strong></div>
              <div className={actual?'demo-pass':'demo-fail'}><span>実際の結果</span><strong><Icon name={actual?'check':'close'}/>{String(actual)}</strong></div>
            </div>
            <div className="bug-demo-controls"><button type="button" onClick={toggleExample}>{fixed?'修正前に戻す':'条件を直して確かめる'}<Icon name={fixed?'code':'play'}/></button>
              <p role="status">{actual?'一致しました。10も条件に含まれます。':'不一致です。10が条件から外れています。'}</p>
            </div>
          </figure>
          <ol className="howto-short-flow"><li>期待と実際を見る</li><li>コードを直す</li><li>もう一度テスト</li></ol>
          <p className="howto-demo-note">この実演は試行回数やクリア記録に加算されません。</p>
        </section>
        <details className="howto-details"><summary>画面の見方・進め方</summary>
          <ol className="how-to-list">
            <li><strong>問題とテストケースを読む</strong><p>左の一覧から問題を選び、問題の内容と期待する結果を確かめます。最初のコードは自動で実行されます。</p></li>
            <li><strong>コードを直して「実行・テスト」</strong><p>コードを編集するだけでは結果は更新されません。実行して、修正した内容を確かめます。</p></li>
            <li><strong>テストと出力を確認</strong><p>「テスト」で失敗ケースを選び、期待する値・実際の値を見比べます。「出力」ではconsole.logと実行時のメッセージを確認できます。</p></li>
            <li><strong>理由を確かめて次へ</strong><p>困ったら「ヒント」、考え方は「解説」で確認できます。全テスト成功後は「次の問題へ」進めます。</p></li>
          </ol>
        </details>
        <details className="howto-details"><summary>成功・失敗・エラーの違い</summary>
          <p>緑のテストタブは期待する結果との一致、橙は結果の不一致、赤は実行エラーを示します。コードを編集した後は「未検証」に戻ります。</p>
          <p>出力タブは、正常に実行できれば青、エラーがあれば赤になります。出力の消去はテスト結果を変えません。</p>
          <p>console.logの出力一致は自動判定していません。「出力要確認」の場合は、ケース詳細の期待する出力と実際の出力を見比べてください。</p>
        </details>
        <details className="howto-details"><summary>何を練習する？・学習記録</summary>
          <p>期待と現象の違いから原因を考え、修正して確かめる流れを練習します。コードを闇雲に変えるのではなく、「なぜ直るか」を説明できることを目指しましょう。</p>
          <p>問題一覧のチェックがクリア状況を示します。試行回数・ヒント利用などの学習記録は、このブラウザに保存します。</p>
        </details>
  </>;
}
