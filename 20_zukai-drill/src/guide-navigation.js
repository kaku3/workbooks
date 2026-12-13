/* Guide dialogs do not re-render or reset the running exercise. */
(() => {
  const name=document.body.dataset.drill;
  const title=name==='shiten'?'視点ドリル':'図解ドリル';
  const key=`workbooks-howto-${name}-drill-v1`;
  const mount=document.getElementById('drillNavigation');
  const brandMark=name==='shiten'
    ? '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>'
    : '<span class="guide-brand-mark" aria-hidden="true">図</span>';
  mount.innerHTML=`<header class="guide-topbar"><a class="guide-brand" href="./">${brandMark}${title}</a><button class="guide-menu-button" id="guideMenuOpen" aria-haspopup="dialog">☰ メニュー</button></header>
    <dialog class="guide-dialog guide-menu-dialog" id="guideMenu" aria-labelledby="guideMenuTitle"><div class="guide-dialog-head"><h2 id="guideMenuTitle" tabindex="-1">メニュー</h2><button class="guide-close" data-guide-close>閉じる</button></div><nav class="guide-menu-items"><button id="guideMenuHowto">このドリルについて・使い方</button><button id="guideQuestionList">問題一覧・進捗</button><a href="../town/?from=${name}-drill">街へ戻る ↗</a></nav></dialog>
    <dialog class="guide-dialog guide-howto-dialog" id="guideHowto" aria-labelledby="guideHowtoTitle"><div class="guide-dialog-head"><h2 id="guideHowtoTitle" tabindex="-1">${title}の使い方</h2><button class="guide-close" data-guide-close>閉じる</button></div><div class="guide-fallback" id="guideFallback"><p id="guideLoadStatus" role="status">使い方を読み込んでいます。</p><button class="guide-close" id="guideRetry">再読み込み</button> <a class="guide-link" href="howto.html" target="_blank" rel="noopener">別のページで読む ↗</a></div><iframe id="guideFrame" title="${title}の使い方と例題" hidden></iframe></dialog>`;
  const menu=document.getElementById('guideMenu'),dialog=document.getElementById('guideHowto'),frame=document.getElementById('guideFrame');
  const menuButton=document.getElementById('guideMenuOpen'),fallback=document.getElementById('guideFallback');
  let returnFocus=menuButton,timer,loaded=false;
  function markSeen(){try{localStorage.setItem(key,'seen');}catch{}try{sessionStorage.setItem(key,'seen');}catch{}}
  function close(target){if(!target.open)return;if(target===dialog)markSeen();target.close();(returnFocus?.isConnected?returnFocus:menuButton).focus({preventScroll:true});}
  function open(target,opener){returnFocus=opener||document.activeElement;if(menu.open)menu.close();target.showModal();target.querySelector('h2').focus({preventScroll:true});}
  function load(){loaded=false;frame.hidden=true;fallback.hidden=false;document.getElementById('guideLoadStatus').textContent='使い方を読み込んでいます。';clearTimeout(timer);timer=setTimeout(()=>{if(!loaded)document.getElementById('guideLoadStatus').textContent='読み込めませんでした。再読み込みするか、別のページでお読みください。';},7000);frame.src='howto.html?embedded=1';}
  function show(opener){open(dialog,opener);if(!frame.hasAttribute('src'))load();}
  frame.addEventListener('load',()=>{try{if(!frame.contentDocument?.body.matches('[data-guide-page]'))return;loaded=true;clearTimeout(timer);fallback.hidden=true;frame.hidden=false;}catch{}});
  menuButton.onclick=()=>open(menu,menuButton);
  document.getElementById('guideMenuHowto').onclick=()=>show(menuButton);
  document.querySelectorAll('[data-guide-open]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();show(button);}));
  document.getElementById('guideQuestionList').onclick=()=>{close(menu);const target=document.querySelector(name==='shiten'?'#all':'.side-menu');if(target.tagName==='DETAILS')target.open=true;target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});};
  document.getElementById('guideRetry').onclick=load;
  [menu,dialog].forEach(target=>{target.querySelector('[data-guide-close]').onclick=()=>close(target);target.addEventListener('cancel',event=>{event.preventDefault();close(target);});});
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame.contentWindow||!dialog.open)return;if(event.data?.type==='guide-close'||event.data?.type==='guide-start')close(dialog);if(event.data?.type==='guide-tab-boundary')dialog.querySelector('[data-guide-close]').focus();});
  dialog.querySelector('[data-guide-close]').addEventListener('keydown',event=>{if(event.key==='Tab'&&loaded){event.preventDefault();frame.contentWindow.postMessage({type:event.shiftKey?'guide-focus-last':'guide-focus-first'},location.origin);}});
  let seen=false;try{seen=localStorage.getItem(key)==='seen'||sessionStorage.getItem(key)==='seen';}catch{}
  if(!seen)show(document.querySelector('[data-guide-open]')||menuButton);
})();
