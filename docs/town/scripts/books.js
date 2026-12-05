export function createBooks(content,contentURL){
const catalog=document.querySelector("#catalog");
const volumes = content.readings;
const bookColors = ['#29455b', '#a85d45', '#536e58'];
function bookThumb(j) {
  const tile = document.createElement('div');
  tile.className = 'booktile';
  const cover = document.createElement('div');
  cover.className = 'mini-cover';
  cover.style.background = bookColors[j % bookColors.length];
  tile.setAttribute('aria-hidden','true');
  const imprint = document.createElement('small');imprint.textContent = 'WORKBOOKS';
  const title = document.createElement('b');title.textContent = volumes[j].title;
  const number = document.createElement('small');number.textContent = String(j + 1).padStart(2,'0');
  cover.append(imprint,title,number);
  tile.append(cover);
  return tile;
}
const reader=document.querySelector('#book'), volume=document.querySelector('#volume'), folio=document.querySelector('#folio'), prevPage=document.querySelector('#prevPage'), nextPage=document.querySelector('#flip');
const menu=document.querySelector('#book-menu'),tools=document.querySelector('#book-tools'),scrim=document.querySelector('#book-menu-scrim');
const exit=document.querySelector('#shut');
function closeMenu(restoreFocus=false) {
  tools.hidden=true;scrim.hidden=true;menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-label','記事の検索・絞り込みを開く');
  volume.inert=false;prevPage.inert=false;nextPage.inert=false;
  exit.inert=false;
  if(restoreFocus)menu.focus();
}
menu.onclick=()=>{
  if(!tools.hidden){closeMenu(true);return;}
  tools.hidden=false;scrim.hidden=false;menu.setAttribute('aria-expanded','true');
  menu.setAttribute('aria-label','記事の検索・絞り込みを閉じる');
  volume.inert=true;prevPage.inert=true;nextPage.inert=true;
  exit.inert=true;
  tools.querySelector('input,button')?.focus();
};
scrim.onclick=()=>closeMenu(true);
reader.addEventListener('cancel',event=>{if(!tools.hidden){event.preventDefault();closeMenu(true);}});
let selected=0,page=0;
let qiitaView=null,qiitaPending=null,revision=0;
function loadQiita() {
  if(qiitaView)return Promise.resolve(qiitaView);
  if(!qiitaPending)qiitaPending=import('./qiita-reader.js').then(module=>module.createQiitaReader()).then(view=>{
    view.mountMenu(tools,{goTo,showResults:()=>{page=1;renderVolume();},closeMenu:()=>{closeMenu();volume.querySelector('h2')?.focus({preventScroll:true});}});
    return qiitaView=view;
  }).catch(error=>{qiitaPending=null;throw error;});
  return qiitaPending;
}
function goTo(next) {
  qiitaView?.leaveResults();closeMenu();
  page=Math.max(volumes[selected].kind==='qiita'?1:0,Math.min(volumes[selected].pages.length,next));
  renderVolume(true);
}
function renderVolume(focus=false) {
  const version=++revision;
  const book = volumes[selected];
  const isQiita=book.kind==='qiita';
  menu.hidden=!isQiita;
  reader.classList.toggle('is-article-guide',isQiita);
  reader.style.setProperty('--book-color',bookColors[selected % bookColors.length]);
  volume.replaceChildren();
  if (page === 0) {
    const cover = document.createElement('div');
    cover.className = 'cover';
    cover.style.background = bookColors[selected % bookColors.length];
    const imprint = document.createElement('small');
    imprint.textContent = 'WORKBOOKS PRESS / ' + String(selected + 1).padStart(2, '0');
    const title = document.createElement('h2');
    title.textContent = book.title;
    const subtitle = document.createElement('p');
    subtitle.textContent = book.subtitle;
    cover.append(imprint, title, subtitle);
    volume.append(cover);
  } else {
    const leaf = document.createElement('div');
    leaf.className = 'leaf turn reading-copy';
    if(book.kind==='qiita') {
      const draw=view=>{
        if(version!==revision||!reader.open)return;
        leaf.replaceChildren();view.render(leaf,page,{book,goTo});
        if(focus){const heading=leaf.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
        updateNavigation();
      };
      if(qiitaView)qiitaView.render(leaf,page,{book,goTo});
      else {
        const status=document.createElement('p');status.setAttribute('role','status');status.textContent='記事集を読み込んでいます。';leaf.append(status);
        loadQiita().then(draw).catch(()=>{
          if(version!==revision||!reader.open)return;
          status.textContent='記事集を読み込めませんでした。もう一度お試しください。';
          const retry=document.createElement('button');retry.type='button';retry.className='qiita-button';retry.textContent='もう一度読み込む';retry.onclick=()=>renderVolume(true);leaf.append(retry);
          tools.replaceChildren(status.cloneNode(true),retry.cloneNode(true));tools.lastElementChild.onclick=()=>renderVolume(true);
        });
      }
    } else {
      // Authored HTML shared verbatim with the standard index page.
      leaf.innerHTML = book.pages[page - 1].html;
      leaf.querySelectorAll('[href]').forEach(link => {
        const href = link.getAttribute('href');
        link.href = href.startsWith('#') ? new URL('../index.html' + href, location.href).href : contentURL(href);
      });
    }
    volume.append(leaf);
  }
  reader.scrollTop = 0;
  volume.scrollTop = 0;
  updateNavigation();
  if(focus){const heading=volume.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
}
function updateNavigation() {
  const book=volumes[selected],searching=book.kind==='qiita'&&qiitaView?.isSearching();
  folio.textContent=searching?'検索結果':page===0?'表紙':`${page} / ${book.pages.length}`;
  prevPage.disabled=page===(book.kind==='qiita'?1:0);
  nextPage.disabled=searching||page===book.pages.length;
  nextPage.setAttribute('aria-label',page===0?'本を開く':'次のページ');
}
function openItem(item) {
  if (item.kind === 'book') {
    if (catalog.open) catalog.close();
    selected = item.bookIndex;
    closeMenu();qiitaView?.reset();
    page = volumes[selected].kind==='qiita'?1:0;
    if(!qiitaView){const status=document.createElement('p');status.textContent='記事を読み込んでいます。';tools.replaceChildren(status);}
    renderVolume();
    reader.showModal();
    if(volumes[selected].kind==='qiita')loadQiita().catch(()=>{});
  } else location.href = contentURL(item.href);
}
function turnPage(d) {
  if(volumes[selected].kind==='qiita'&&qiitaView?.isSearching())return;
  goTo(page+d);
}
prevPage.onclick=()=>turnPage(-1);
nextPage.onclick=()=>turnPage(1);
exit.onclick=()=>{if(!tools.hidden){closeMenu(true);return;}reader.close();};
reader.addEventListener('close',()=>{revision++;closeMenu();qiitaView?.reset();});
const editing=target=>target instanceof Element&&!!target.closest('input,select,textarea,[contenteditable],#volume a,#volume button,#volume summary');
reader.addEventListener('keydown',e=>{if(tools.hidden&&!editing(e.target)&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();turnPage(e.key==='ArrowRight'?1:-1)}});
let touch=null;
volume.addEventListener('touchstart',event=>{
  touch=event.touches.length===1&&!editing(event.target)?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
},{passive:true});
volume.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
volume.addEventListener('touchend',event=>{
  if(!touch||!event.changedTouches.length)return;
  const dx=event.changedTouches[0].clientX-touch.x,dy=event.changedTouches[0].clientY-touch.y;touch=null;
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.25)turnPage(dx<0?1:-1);
},{passive:true});

return {bookThumb,openItem};
}
