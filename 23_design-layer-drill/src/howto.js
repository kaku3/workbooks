(() => {
  const embedded=new URLSearchParams(location.search).get('embedded')==='1' && window.parent!==window;
  document.documentElement.classList.toggle('is-embedded',embedded);
  const notify=type=>{if(embedded)parent.postMessage({type},location.origin);};
  document.querySelectorAll('[data-howto-action]').forEach(link=>link.addEventListener('click',event=>{
    if (embedded) { event.preventDefault();notify(`layer-howto-${link.dataset.howtoAction}`); }
    else {
      try{localStorage.setItem('workbooks-howto-design-layer-drill-v1','seen');}catch{}
      try{sessionStorage.setItem('workbooks-howto-design-layer-drill-v1','seen');}catch{}
    }
  }));
  const problem={text:'予約を取り消すと、確認メッセージを表示する。',answer:'外部仕様'};
  let done=false;
  const feedback=document.getElementById('tutorialFeedback');
  const exercise=LayerClassification.create({
    tray:document.getElementById('tutorialTray'),zones:document.getElementById('tutorialZones'),
    levels:[{id:'要求',description:'業務上の目的・利用者の希望'},{id:'要件',description:'システムに必要な能力・条件'},{id:'外部仕様',description:'利用者に見える振る舞い'},{id:'詳細設計',description:'内部の処理・データ構造・方式'}],
    isLocked:()=>done,onAnswer:answer=>reveal(answer)
  });
  function reveal(selected) {
    if(done)return;done=true;exercise.reveal(problem.answer,selected);
    const correct=LayerClassification.isCorrect(problem,selected);
    feedback.hidden=false;
    LayerClassification.showFeedback(feedback,{
      outcome:!selected?'skipped':correct?'correct':'wrong',
      title:!selected?'解答例：外部仕様':correct?'正解！ 外部仕様です。':'不正解。もう一歩！',
      reason:`${selected&&!correct?`「${selected}」を選びました。`:''}この例題の正解は「外部仕様」。利用者に見える、取り消し操作後の振る舞いを決めているからです。何のために作るか、内部でどう処理するかは、この文章では決めていません。`
    });
    document.getElementById('showExample').hidden=true;document.getElementById('retryExample').hidden=false;
    document.getElementById('retryExample').focus({preventScroll:true});
  }
  function reset() {
    done=false;feedback.hidden=true;exercise.render(problem.text);
    document.getElementById('showExample').hidden=false;document.getElementById('retryExample').hidden=true;
  }
  document.getElementById('showExample').onclick=()=>reveal('');
  document.getElementById('retryExample').onclick=()=>{reset();document.querySelector('#tutorialTray .card').focus({preventScroll:true});};
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && embedded){event.preventDefault();notify('layer-howto-close');}
    if(event.key==='Tab' && embedded){
      const focusable=[...document.querySelectorAll('a[href],button:not(:disabled),summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
      if((event.shiftKey && document.activeElement===focusable[0])||(!event.shiftKey && document.activeElement===focusable.at(-1))){event.preventDefault();notify('layer-howto-tab-boundary');}
    }
  });
  window.addEventListener('message',event=>{
    if(!embedded||event.origin!==location.origin||event.source!==parent||event.data?.type!=='layer-howto-focus-last')return;
    [...document.querySelectorAll('a[href],button:not(:disabled),summary,[tabindex="0"]')].filter(node=>node.getClientRects().length).at(-1)?.focus();
  });
  reset();notify('layer-howto-ready');
})();
