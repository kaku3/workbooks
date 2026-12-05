(()=>{
  const embedded=new URLSearchParams(location.search).get('embedded')==='1'&&parent!==window;
  document.documentElement.classList.toggle('is-embedded',embedded);
  const send=type=>{if(embedded)parent.postMessage({type},location.origin);};
  const sentences=[{text:'「お問い合わせ」ページを開きます。'},{text:'開いたフォームに名前と相談内容を入力します。'},{text:'確認画面で内容を確認し、「送信」を押します。'},{text:'受付完了メッセージが表示されたら終了です。'}];
  let order=[2,0,3,1],done=false;
  const board=JunbanBoard.create({list:document.getElementById('tutorial-list'),onChange:next=>order=next,isLocked:()=>done});
  const answer=document.getElementById('example-answer'),show=document.getElementById('example-show'),retry=document.getElementById('example-retry'),feedback=document.getElementById('example-feedback');
  function reveal(example=false){if(done)return;done=true;const correct=order.every((value,index)=>value===index);board.lock(correct,example);JunbanBoard.feedback(feedback,{correct,example,sentences,explanation:'ページを開く → 入力する → 確認して送信する → 完了を確認する、という操作の前後関係です。'});answer.hidden=true;show.hidden=true;retry.hidden=false;retry.focus({preventScroll:true});}
  function reset(){done=false;order=[2,0,3,1];feedback.hidden=true;answer.hidden=false;show.hidden=false;retry.hidden=true;board.render(sentences,order);}
  answer.onclick=()=>reveal();show.onclick=()=>reveal(true);retry.onclick=()=>{reset();document.querySelector('#tutorial-list .sentence-card').focus();};
  document.querySelectorAll('[data-howto-action]').forEach(link=>link.onclick=event=>{if(embedded){event.preventDefault();send(`junban-howto-${link.dataset.howtoAction}`);}else{try{localStorage.setItem('workbooks-howto-jyunban-drill-v1','seen');}catch{}try{sessionStorage.setItem('workbooks-howto-jyunban-drill-v1','seen');}catch{}}});
  const focusables=()=>[...document.querySelectorAll('a[href],button:not(:disabled),summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
  document.addEventListener('keydown',event=>{if(!embedded)return;if(event.key==='Escape'){event.preventDefault();send('junban-howto-close');}if(event.key==='Tab'){const nodes=focusables();if((event.shiftKey&&document.activeElement===nodes[0])||(!event.shiftKey&&document.activeElement===nodes.at(-1))){event.preventDefault();send('junban-howto-tab-boundary');}}});
  window.addEventListener('message',event=>{if(embedded&&event.origin===location.origin&&event.source===parent&&event.data?.type==='junban-howto-focus-last')focusables().at(-1)?.focus();});
  reset();send('junban-howto-ready');
})();
