(() => {
  const embedded=window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
  const send=type=>parent.postMessage({type},location.origin);
  const focusables=()=>[...document.querySelectorAll('a[href],button:not(:disabled),textarea,input')].filter(el=>!el.closest('[hidden]')&&el.getClientRects().length);
  if(embedded){document.body.classList.add('is-embedded');document.querySelectorAll('[data-guide-start]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();send('guide-start');}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();send('guide-close');}if(event.key==='Tab'){const els=focusables(),edge=event.shiftKey?els[0]:els.at(-1);if(document.activeElement===edge){event.preventDefault();send('guide-tab-boundary');}}});window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==parent)return;const els=focusables();if(event.data?.type==='guide-focus-last')els.at(-1)?.focus();if(event.data?.type==='guide-focus-first')els[0]?.focus();});}
  const root=document.getElementById('guideExample'),feedback=document.getElementById('guideFeedback'),solution=document.getElementById('guideSolution');
  if(!root)return;
  let locked=false;
  function reveal(correct,example=false){if(locked)return;locked=true;root.querySelectorAll('[data-choice]').forEach(button=>button.disabled=true);feedback.hidden=false;feedback.classList.toggle('wrong',!correct&&!example);feedback.querySelector('h3').textContent=example?'解答例':correct?'○ 正解！':'× もう一歩！';solution.hidden=false;feedback.tabIndex=-1;feedback.focus({preventScroll:true});feedback.scrollIntoView({block:'nearest'});}
  root.querySelectorAll('[data-choice]').forEach(button=>button.onclick=()=>{if(locked)return;if(root.dataset.kind==='shiten'){button.setAttribute('aria-pressed','true');reveal(button.dataset.choice==='system');}else{button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));}});
  document.getElementById('guideAnswer')?.addEventListener('click',()=>{const selected=[...root.querySelectorAll('[data-choice][aria-pressed=true]')].map(button=>button.dataset.choice).sort().join(',');reveal(selected==='check,receive,reply');});
  document.getElementById('guideShow').onclick=()=>reveal(true,true);
  document.getElementById('guideReset').onclick=()=>{locked=false;root.querySelectorAll('[data-choice]').forEach(button=>{button.disabled=false;button.setAttribute('aria-pressed','false');});root.querySelectorAll('textarea').forEach(input=>input.value='');feedback.hidden=true;solution.hidden=true;root.querySelector('[data-choice]').focus();};
})();
