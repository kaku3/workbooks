window.createOrganizeNavigation = function({pause, resume, home, hasProgress,afterHowtoClose}) {
  const find = id => document.getElementById(id);
  const menu=find('drillMenu'), howto=find('howtoDialog'), records=find('recordsDialog'), frame=find('howtoFrame');
  const recordsPanel=find('recordsPanel'),inlineRecords=find('inlineRecords');
  inlineRecords.append(recordsPanel);
  const key='workbooks-howto-organize-drill-v1';
  let seen=false, returnFocus, loadingTimer, ready=false;
  try { seen=localStorage.getItem(key)==='seen'; } catch {}
  try { seen=seen || sessionStorage.getItem(key)==='seen'; } catch {}
  function markSeen() {
    seen=true;
    try { localStorage.setItem(key,'seen'); } catch {}
    try { sessionStorage.setItem(key,'seen'); } catch {}
  }
  function close(dialog) {
    if (!dialog.open) return;
    if (dialog===howto) markSeen();
    dialog.close(); resume();
    if(dialog===records)inlineRecords.append(recordsPanel);
    (returnFocus?.isConnected ? returnFocus : find('menuOpen')).focus({preventScroll:true});
    if(dialog===howto)afterHowtoClose?.();
  }
  function open(dialog, opener) {
    returnFocus=opener || document.activeElement;
    if (menu.open) menu.close();
    pause(); dialog.showModal(); dialog.querySelector('h2').focus();
  }
  function loadHowto() {
    ready=false; find('howtoFallback').hidden=false; frame.hidden=true;
    find('howtoStatus').textContent='使い方を読み込んでいます。';
    clearTimeout(loadingTimer);
    loadingTimer=setTimeout(()=>{if(!ready)find('howtoStatus').textContent='使い方を読み込めませんでした。再読み込みするか、別のページでお読みください。';},7000);
    frame.src='howto.html?embedded=1';
  }
  function showHowto(opener) {
    open(howto,opener);
    if (!frame.hasAttribute('src')) loadHowto();
  }
  find('menuOpen').onclick=()=>open(menu,find('menuOpen'));
  find('howtoOpen').onclick=()=>showHowto(find('howtoOpen'));
  find('mobileHowto').onclick=()=>showHowto(find('mobileHowto'));
  find('menuHowto').onclick=()=>showHowto(find('menuOpen'));
  find('menuRecords').onclick=()=>{records.append(recordsPanel);open(records,find('menuOpen'));};
  find('menuHome').onclick=()=>{
    if (hasProgress() && !confirm('開始画面に戻ると、今回の回答は保存されません。戻りますか？')) return;
    close(menu); home();
  };
  find('howtoRetry').onclick=loadHowto;
  document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>close(find(button.dataset.close)));
  [menu,howto,records].forEach(dialog=>dialog.addEventListener('cancel',event=>{event.preventDefault();close(dialog);}));
  window.addEventListener('message',event=>{
    if (event.origin!==location.origin || event.source!==frame.contentWindow) return;
    if (event.data?.type==='organize-howto-ready') {
      ready=true;clearTimeout(loadingTimer);find('howtoFallback').hidden=true;frame.hidden=false;
    }
    if (!howto.open) return;
    if (event.data?.type==='organize-howto-close' || event.data?.type==='organize-howto-start') close(howto);
    // Tab at an iframe boundary must remain inside the modal, including Shift+Tab.
    if (event.data?.type==='organize-howto-tab-boundary') howto.querySelector('[data-close]').focus();
  });
  howto.querySelector('[data-close]').addEventListener('keydown',event=>{
    if (event.key==='Tab' && event.shiftKey && ready) {
      event.preventDefault();frame.contentWindow.postMessage({type:'organize-howto-focus-last'},location.origin);
    }
  });
  if (!seen) showHowto(find(innerWidth<=850?'mobileHowto':'start3'));
  return {isOpen:()=>menu.open||howto.open||records.open};
};
