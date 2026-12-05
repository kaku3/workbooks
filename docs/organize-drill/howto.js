(()=>{
 const embedded=new URLSearchParams(location.search).get('embedded')==='1'&&parent!==window;document.documentElement.classList.toggle('is-embedded',embedded);
 const send=type=>{if(embedded)parent.postMessage({type},location.origin);};
 const problem={items:[{id:'receive',label:'問い合わせを受け付ける',kind:'required'},{id:'check',label:'内容を確認する',kind:'required'},{id:'reply',label:'回答する',kind:'required'},{id:'monthly',label:'月次集計',kind:'extra'}],connections:[['receive','check'],['check','reply']]};
 const exercise=DiagramPractice.tutorial(document.querySelector('#tutorial'),problem);
 const feedback=document.querySelector('#exampleFeedback'),solution=document.querySelector('#exampleSolution'),answer=document.querySelector('#exampleAnswer'),show=document.querySelector('#exampleShow'),retry=document.querySelector('#exampleRetry');
 let done=false;
 function reveal(example=false){
  if(done)return;done=true;const result=exercise.answer();feedback.hidden=false;feedback.className=`feedback outcome-feedback ${example?'outcome-example':result.correct?'outcome-correct':'outcome-wrong'}`;
  const heading=document.createElement('h3');heading.textContent=example?'解答例を確かめよう。':result.correct?'正解！':'不正解。もう一歩！';heading.tabIndex=-1;
  const reason=document.createElement('p');reason.textContent=example?'メモに書かれた作業の順序を、図で確かめてみましょう。':result.correct?'「受付のあとに確認し、確認後に回答する」というメモの内容が、図で表せています。':'今回図にする範囲と、作業の前後関係を見直してみましょう。下の解答例と比べて確認できます。';
  feedback.replaceChildren(...(example?[]:[DiagramPractice.icon(result.correct)]),heading,reason);solution.hidden=false;answer.hidden=true;show.hidden=true;retry.hidden=false;
  heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:'instant'});
 }
 answer.onclick=()=>reveal();show.onclick=()=>reveal(true);retry.onclick=()=>{done=false;exercise.reset();feedback.hidden=true;solution.hidden=true;answer.hidden=false;show.hidden=false;retry.hidden=true;document.querySelector('#tutorial h2').scrollIntoView({block:'start'});};
 document.querySelectorAll('[data-howto-action]').forEach(link=>link.onclick=event=>{if(embedded){event.preventDefault();send(`organize-howto-${link.dataset.howtoAction}`);}else{try{localStorage.setItem('workbooks-howto-organize-drill-v1','seen');}catch{}try{sessionStorage.setItem('workbooks-howto-organize-drill-v1','seen');}catch{}}});
 const focusables=()=>[...document.querySelectorAll('a[href],button:not(:disabled),summary,[tabindex="0"]')].filter(node=>node.getClientRects().length);
 document.addEventListener('keydown',event=>{if(!embedded||event.defaultPrevented)return;if(event.key==='Escape'){event.preventDefault();send('organize-howto-close');}if(event.key==='Tab'){const nodes=focusables();if((event.shiftKey&&document.activeElement===nodes[0])||(!event.shiftKey&&document.activeElement===nodes.at(-1))){event.preventDefault();send('organize-howto-tab-boundary');}}});
 window.addEventListener('message',event=>{if(embedded&&event.origin===location.origin&&event.source===parent&&event.data?.type==='organize-howto-focus-last')focusables().at(-1)?.focus();});
 send('organize-howto-ready');
})();
