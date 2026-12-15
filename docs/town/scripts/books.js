export function createBooks(content,contentURL){
const catalog=document.querySelector("#catalog");
const volumes = content.readings;
const shop=document.querySelector('#bookshop'),shelves=document.querySelector('#bookshopGrid');
let returnToShop=false,shelfScroll=0;
const bookColors = ['#29455b', '#a85d45', '#536e58'];
const bookLabels={
  'qiita-education':{cover:['学ぶ人も、','教える人も。'],shelf:['学ぶ人も、','教える人も。']},
  'note-mf8d64e89cfcf':{cover:['AIと未来の','働き方'],shelf:['AIと未来の働き方']},
  'note-m71154b009fe9':{cover:['成長と','キャリア'],shelf:['ITエンジニアの','成長とキャリア']},
  'note-mf10df4c36c6d':{cover:['IT開発係の','日誌'],shelf:['IT開発係の日誌']},
  'note-me60ab39e4af4':{cover:[{text:'上司・顧客にスッと伝わる。',size:'6cqw'},{text:'現場で役立つ',size:'10cqw'},{text:'実践プロンプト集',size:'11cqw'}],shelf:[{text:'上司・顧客にスッと伝わる。',size:'min(14px,6cqw)'},{text:'現場で役立つ',size:'min(16px,8cqw)'},{text:'実践プロンプト集',size:'min(17px,8cqw)'}]},
  'note-m94489d8bd44d':{cover:['SES業界の','観測ログ'],shelf:['2026年版','SES業界の観測ログ']},
  'note-m37fa5eab5c7f':{cover:['観測者の箱'],shelf:['観測者の箱']}
};
function titleLines(node,lines) {
  for(const text of lines){const line=document.createElement('span');line.textContent=typeof text==='string'?text:text.text;if(text.size)line.style.fontSize=text.size;node.append(line);}
}
function bookThumb(j) {
  const tile = document.createElement('div');
  tile.className = 'booktile';
  const cover = document.createElement('div');
  cover.className = 'mini-cover';
  cover.style.background = bookColors[j % bookColors.length];
  tile.setAttribute('aria-hidden','true');
  const imprint = document.createElement('small');imprint.textContent = 'WORKBOOKS';
  const title = document.createElement('b');
  titleLines(title,bookLabels[volumes[j].id]?.cover||[volumes[j].spineTitle||volumes[j].title]);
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
let activeView=null,revision=0;
const views=new Map(),pending=new Map();
const isArticle=book=>book.kind==='qiita'||book.kind==='note';
function loadView(book) {
  if(views.has(book.id))return Promise.resolve(views.get(book.id));
  if(!pending.has(book.id)) {
    const promise=(book.kind==='qiita'?import('./qiita-reader.js').then(module=>module.createQiitaReader()):import('./note-reader.js').then(module=>module.createNoteReader(book)))
      .then(view=>{views.set(book.id,view);pending.delete(book.id);return view;})
      .catch(error=>{pending.delete(book.id);throw error;});
    pending.set(book.id,promise);
  }
  return pending.get(book.id);
}
function activateView(view,book) {
  if(activeView===view&&tools.dataset.bookId===book.id)return;
  activeView=view;tools.dataset.bookId=book.id;
  view.mountMenu(tools,{goTo,showResults:()=>{page=1;renderVolume();},closeMenu:()=>{closeMenu();volume.querySelector('h2')?.focus({preventScroll:true});}});
}
function goTo(next) {
  activeView?.leaveResults();closeMenu();
  page=Math.max(isArticle(volumes[selected])?1:0,Math.min(volumes[selected].pages.length,next));
  renderVolume(true);
}
function renderVolume(focus=false) {
  const version=++revision;
  const book = volumes[selected];
  reader.setAttribute('aria-label',book.title);
  const articleBook=isArticle(book);
  menu.hidden=!articleBook;
  reader.classList.toggle('is-article-guide',articleBook);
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
    if(isArticle(book)) {
      const draw=view=>{
        if(version!==revision||!reader.open)return;
        activateView(view,book);leaf.replaceChildren();view.render(leaf,page,{book,goTo});
        if(focus){const heading=leaf.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
        updateNavigation();
      };
      if(views.has(book.id)){activateView(views.get(book.id),book);activeView.render(leaf,page,{book,goTo});}
      else {
        const status=document.createElement('p');status.setAttribute('role','status');status.textContent='記事集を読み込んでいます。';leaf.append(status);
        loadView(book).then(draw).catch(()=>{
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
        link.href = contentURL(href.startsWith('#') ? 'index.html' + href : href);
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
  const book=volumes[selected],searching=isArticle(book)&&activeView?.isSearching();
  folio.textContent=searching?'検索結果':page===0?'表紙':`${page} / ${book.pages.length}`;
  prevPage.disabled=page===(isArticle(book)?1:0);
  nextPage.disabled=searching||page===book.pages.length;
  nextPage.setAttribute('aria-label',page===0?'本を開く':'次のページ');
}
function openItem(item) {
  if (item.kind === 'book') {
    if (catalog.open) catalog.close();
    returnToShop=shop.open;
    if(shop.open){shelfScroll=shelves.scrollTop;shop.close();}
    selected = item.bookIndex;
    closeMenu();activeView?.reset();activeView=null;delete tools.dataset.bookId;
    page = isArticle(volumes[selected])?1:0;
    if(!activeView){const status=document.createElement('p');status.textContent='記事を読み込んでいます。';tools.replaceChildren(status);}
    renderVolume();
    exit.setAttribute('aria-label',returnToShop?'本棚へ戻る':'書房へ戻る');
    exit.title=returnToShop?'本棚へ戻る':'書房へ戻る';
    reader.showModal();
    reader.querySelector('.book-opening')?.remove();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const opening=document.createElement('div');opening.className='book-opening';opening.setAttribute('aria-hidden','true');
      opening.append(bookThumb(selected));reader.append(opening);
      opening.addEventListener('animationend',()=>opening.remove(),{once:true});
    }
  } else location.href = contentURL(item.href);
}
function turnPage(d) {
  if(isArticle(volumes[selected])&&activeView?.isSearching())return;
  goTo(page+d);
}
prevPage.onclick=()=>turnPage(-1);
nextPage.onclick=()=>turnPage(1);
exit.onclick=()=>{if(!tools.hidden){closeMenu(true);return;}reader.close();};
reader.addEventListener('close',()=>{
  reader.querySelector('.book-opening')?.remove();
  revision++;closeMenu();activeView?.reset();
  if(returnToShop&&!document.body.classList.contains('is-entering')){
    shop.showModal();shelves.scrollTop=shelfScroll;
    shelfBooks[selected]?.focus({preventScroll:true});
  }
});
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

function openShop() {
  if(catalog.open)catalog.close();
  returnToShop=true;
  if(!shop.open){shop.showModal();shelves.scrollTop=shelfScroll;}
}
const shelfBooks=volumes.map((book,bookIndex)=>{
  const card=document.createElement('button');card.type='button';card.className='bookshop-card';card.dataset.bookId=book.id;
  card.setAttribute('aria-label',book.title);card.title=book.title;
  const label=document.createElement('div');label.className='bookshop-label';
  const title=document.createElement('strong');titleLines(title,bookLabels[book.id]?.shelf||[book.title]);
  const source=document.createElement('small');source.textContent=book.kind==='note'?'note / マガジン':'Qiita / 記事集';
  label.append(source,title);card.append(bookThumb(bookIndex),label);
  card.onclick=()=>openItem({kind:'book',bookIndex});shelves.append(card);
  return card;
});
const shelfCount=shelves.childElementCount;
shelves.dataset.fillDesktop=String((3-shelfCount%3)%3);
shelves.dataset.fillMobile=String((2-shelfCount%2)%2);
document.querySelector('#bookshop-exit').onclick=()=>{returnToShop=false;shelfScroll=shelves.scrollTop;shop.close();};
shop.addEventListener('cancel',()=>{returnToShop=false;shelfScroll=shelves.scrollTop;});
return {bookThumb,openItem,openShop};
}
