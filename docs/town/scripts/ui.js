import {createBooks} from './books.js';
import {directSource} from './content-base.js';
import {workbookId} from './progress-adapters.js';
import {REWARD_RULES,REWARD_COINS,REWARD_CHAPTERS,maximumDailyRewardCoins,workbookRewardInfo} from './gacha-state.js';
import {createWorkbookHelp} from './workbook-help.js';
export function createUI(content,contentURL,shops,goTo,onParkOpen=()=>{},onSelect=(index,open)=>open()){
const books=createBooks(content,contentURL);
const makeHelpButton=createWorkbookHelp(contentURL,content.pickups);
const catalogItems=document.querySelector('#catalogItems');
const catalogGroups=document.querySelector('#catalog-groups');
const catalogClose=document.querySelector('#catalogClose');
let lastCategory=-1,lastMoving=null,lastStation=null,lastPark=null,lastParkTools=null;
const park=shops.find(shop=>shop.kind==='park');
const parkTools=document.querySelector('#park-tools');
const parkBoard=document.querySelector('#park-board');
function openParkBoard(){onParkOpen();parkBoard.showModal();}
document.querySelector('#park-board-open').onclick=openParkBoard;
document.querySelector('#park-menu-open').onclick=openParkBoard;
document.querySelector('#catalog-park-open').onclick=openParkBoard;
document.querySelector('#park-board-close').onclick=()=>parkBoard.close();
document.querySelector('#park-catalog-open').onclick=()=>{parkBoard.close();document.querySelector('#catalog').showModal();};
function thumb(i,j){const c=['#d9ae62','#d78e76','#78aaa8','#aaa1c8','#e2a85b','#9db78a'][i], ink='#23334d';let shapes='';if(i===0||i===1){for(let k=0;k<3;k++){let x=28+k*50,y=j===0?20+k*8:24+(k%2)*12;shapes+=`<rect x="${x}" y="${y}" width="38" height="25" rx="2" fill="${k===1?c:'#f8f6f0'}" stroke="${ink}"/><path d="M${x+7} ${y+8}h24m-24 6h17" stroke="${ink}" stroke-width="2"/>`;if(k<2)shapes+=`<path d="M${x+39} ${y+12}h10" stroke="${ink}" stroke-width="2"/>`}}else if(i===2||i===4){shapes=`<rect x="45" y="10" width="110" height="53" rx="4" fill="${ink}"/><rect x="52" y="17" width="96" height="38" fill="${c}"/><path d="M66 28h40m-40 8h60m-60 8h28" stroke="${ink}" stroke-width="3"/><path d="M88 64h24l8 7H80z" fill="${ink}"/>`}else{shapes=`<path d="M100 22Q68 7 39 19v42q32-10 61 3 29-13 61-3V19q-29-12-61 3z" fill="#f8f6f0" stroke="${ink}" stroke-width="2"/><path d="M100 22v42M50 30h36m-36 9h36m-36 9h25m28-18h36m-36 9h36m-36 9h25" stroke="${ink}" stroke-width="2"/>`};return `<svg viewBox="0 0 200 76" aria-hidden="true"><rect width="200" height="76" fill="${c}"/><circle cx="174" cy="12" r="35" fill="#fff" opacity=".15"/>${shapes}</svg>`}
function makeProduct(i,j) {
  const item = shops[i].items[j];
  const isBook = item.kind === 'book';
  const product = document.createElement(isBook ? 'button' : 'a');
  product.className = 'product';
  if (isBook) {
    product.type = 'button';
    product.append(books.bookThumb(item.bookIndex));
    product.onclick = () => onSelect(i,() => books.openItem(item));
  } else {
    const image = document.createElement('img');
    image.className = 'real-thumb';
    image.loading = 'lazy';
    image.alt = item.imageAlt || '';
    image.src = contentURL(item.image);
    image.onerror = function () { this.outerHTML = thumb(shops[i].kind==='pickups'?4:shops[i].model,j); };
    product.append(image);
    product.href = contentURL(item.href);
    product.dataset.workbookId = workbookId(item.href);
    const rule=REWARD_RULES[product.dataset.workbookId];
    if(rule){
      const badge=document.createElement('span');badge.className='coin-reward-badge';
      const amount=REWARD_COINS[product.dataset.workbookId];
      badge.title=workbookRewardInfo(null,product.dataset.workbookId).title;badge.setAttribute('role','img');badge.setAttribute('aria-label',badge.title);
      const received=document.createElement('span');received.className='coin-reward-received';received.textContent='✓';received.hidden=true;received.setAttribute('aria-hidden','true');
      badge.append(document.querySelector('#town-coins svg').cloneNode(true),received);product.append(badge);
      const problemReward=product.dataset.workbookId==='think-lab-from-buggy-code';
      if(amount>1||problemReward){const bonus=document.createElement('span');bonus.className='coin-reward-amount';bonus.textContent=problemReward?'+1〜3':REWARD_CHAPTERS[product.dataset.workbookId]?`+${amount}`:`+${amount}〜${maximumDailyRewardCoins(product.dataset.workbookId)}`;bonus.setAttribute('aria-hidden','true');badge.append(bonus);badge.classList.add('has-bonus');}
    }
  }
  const title = document.createElement('strong');
  title.textContent = item.title;
  product.append(title);
  if(isBook)return product;
  const card=document.createElement('div');card.className='product-card';
  card.append(product,makeHelpButton(item,product));
  return card;
}
function makeEntrance(tag,label) {
  const entrance=document.createElement(tag);entrance.className='shop-entry';
  const icon=document.createElement('span');icon.className='bookshop-entry-icon';icon.setAttribute('aria-hidden','true');
  icon.innerHTML='<svg viewBox="0 0 64 64" fill="none"><path d="M13 55V9h27v46M40 16h10v39H13M21 9v46m6-22h3M44 26h10m-4-4 4 4-4 4"/><path d="M7 55h50"/></svg>';
  const copy=document.createElement('span'),title=document.createElement('strong');
  title.textContent=label;
  copy.append(title);entrance.append(icon,copy);
  return entrance;
}
function makeBookshopEntry(index) {
  const entrance=makeEntrance('button','書房に入る');
  entrance.classList.add('bookshop-entry');entrance.type='button';
  entrance.setAttribute('aria-haspopup','dialog');entrance.setAttribute('aria-controls','bookshop');
  const hint=document.createElement('small');
  hint.textContent='SES・IT・教育・AIに関するQiita・note記事';
  entrance.onclick=()=>onSelect(index,books.openShop);
  const entry=document.createElement('div');entry.className='bookshop-entrance';hint.className='bookshop-entry-caption';entry.append(entrance,hint);
  return entry;
}
function makeExternalEntry(index,href) {
  const entrance=makeEntrance('a',shops[index].name+'に入る');
  entrance.href=href;
  entrance.onclick=event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    onSelect(index,()=>location.assign(entrance.href));
  };
  return entrance;
}
function addRoomArtwork(card,shop){
  card.dataset.room=shop.en.toLowerCase();
  const artwork=document.createElement('div');artwork.className='room-art';artwork.setAttribute('aria-hidden','true');
  card.prepend(artwork);
}
const shopCaption=shop=>shop.kind==='arcade'?'ゲームセンター':shop.company;
function setShopTitle(heading,shop){
  const caption=shopCaption(shop);
  if(caption){
    const label=document.createElement('small');label.className='shop-company';label.textContent=caption;
    heading.append(label,' ');
  }
  heading.append(shop.name);
}
const nav=document.querySelector('#nav'),mapToggle=document.querySelector('#map-open');
mapToggle.onclick=()=>{const open=mapToggle.getAttribute('aria-expanded')!=='true';mapToggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('map-open',open);};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('map-open')){nav.classList.remove('map-open');mapToggle.setAttribute('aria-expanded','false');mapToggle.focus();}});
const mapLabels={STATION:['駅'],WORKSHOP:['学びの','アトリエ'],CAFE:['喫茶','じっくり'],LAB:['町の','研究所'],PARK:['まちの','広場'],HALL:['市民会館'],BOOKS:['うんちく','書房']};
shops.forEach((shop,index)=>{
  const button=document.createElement('button');button.type='button';
  const lines=mapLabels[shop.en]||[shop.name];
  const caption=shop.kind==='gallery'?'ギャラリー':shopCaption(shop);
  for(const text of [...(caption?[caption]:[]),...lines]){const line=document.createElement('span');line.className=text===caption?'map-label-line shop-company':'map-label-line';line.textContent=text;line.setAttribute('aria-hidden','true');button.append(line);}
  button.title=caption?caption+' '+shop.name:shop.name;
  button.style.setProperty('--label-length',Math.max(...lines.map(line=>line.length)));
  button.style.setProperty('--block-width',(shop.width*7)+'px');
  button.dataset.destination=shop.en;button.setAttribute('aria-label',button.title);
  if(shop.kind==='park')button.id='job-park-map-marker';
  button.onclick=()=>{goTo(index);mapToggle.setAttribute('aria-expanded','false');nav.classList.remove('map-open');};nav.append(button);
});
const mapGacha=document.createElement('button');mapGacha.type='button';mapGacha.id='map-gacha';mapGacha.className='map-gacha';mapGacha.textContent='ガチャ';
mapGacha.setAttribute('aria-label','ガチャを開く');mapGacha.setAttribute('aria-haspopup','dialog');mapGacha.setAttribute('aria-controls','gacha');
mapGacha.onclick=()=>{mapToggle.setAttribute('aria-expanded','false');nav.classList.remove('map-open');api.openGacha?.();};nav.append(mapGacha);
const fixedPlate=document.createElement('div');fixedPlate.id='fixedPlate';document.body.append(fixedPlate);const ribbon=document.createElement('div');ribbon.className='ribbon';fixedPlate.append(ribbon);const panels=shops.map((s,i)=>{
  const panel=document.createElement('div');panel.dataset.shop=s.en;
  panel.className='plate ribbon-panel'+(s.items.length===3?' has-three-items':s.items.length===2?' has-two-items':'');
  panel.innerHTML=`<div class="plate-head"><h2></h2></div><div class="products"></div>`;
  setShopTitle(panel.querySelector('h2'),s);
  const products=panel.querySelector('.products');
  if(s.kind==='books'){panel.classList.add('is-shop-entry');products.append(makeBookshopEntry(i));}
  else if(s.href||s.kind==='arcade'){
    panel.classList.add('is-shop-entry');
    products.append(makeExternalEntry(i,s.href||(directSource?'../../30_game-center/src/':'../game-center/')));
  }
  else s.items.forEach((_,j)=>products.append(makeProduct(i,j)));
  if(s.items.length||s.kind==='arcade')addRoomArtwork(panel,s);
  else if(!s.href){panel.classList.add('is-scenic','is-'+s.kind);panel.inert=true;}
  return {panel,x:s.x};
}).sort((a,b)=>a.x-b.x);
ribbon.append(...panels.map(({panel})=>panel));
let ribbonCenters=[],ribbonViewportWidth=0,lastRibbon=-1;
function measureRibbon(){
  ribbonCenters=panels.map(({panel})=>panel.offsetLeft+panel.getBoundingClientRect().width/2);
  ribbonViewportWidth=document.documentElement.clientWidth;
  lastRibbon=-1;
}
function moveRibbon(p){
  if(p===lastRibbon)return;
  lastRibbon=p;
  const position=Math.max(0,Math.min((p-panels[0].x)/12,panels.length-1));
  const index=Math.floor(position),next=Math.min(index+1,panels.length-1);
  const center=ribbonCenters[index]+(ribbonCenters[next]-ribbonCenters[index])*(position-index);
  ribbon.style.transform=`translate3d(${ribbonViewportWidth/2-center}px,0,0)`;
}
measureRibbon();
const catalog=document.querySelector('#catalog');
function openCatalog(){if(!catalog.open)catalog.showModal();}
document.querySelector('#job-park-bookshop').onclick=()=>{
  parkBoard.close();
  if(catalog.open)catalog.close();
  goTo(shops.findIndex(shop=>shop.kind==='books'));
};
shops.forEach((shop,index)=>{
  if(!shop.items.length)return;
  const stop=document.createElement('div');stop.className='catalog-stop';stop.setAttribute('role','group');
  const heading=document.createElement('h3');heading.id=`catalog-stop-${index}`;stop.setAttribute('aria-labelledby',heading.id);
  setShopTitle(heading,shop);
  const grid=document.createElement('div');grid.className='products';
  if(shop.kind==='books')grid.append(makeBookshopEntry(index));
  else shop.items.forEach((_,item)=>grid.append(makeProduct(index,item)));
  stop.append(heading,grid);addRoomArtwork(stop,shop);catalogGroups.append(stop);
});
const search=document.querySelector('#catalog-search');
function filterCatalog(){
  const query=search.value.normalize('NFKC').toLocaleLowerCase().trim();
  let matches=0;
  for(const group of catalogGroups.children){
    const cards=group.querySelectorAll('.product-card,.bookshop-entrance');
    let visible=0;
    for(const card of cards){
      const title=card.querySelector('strong')?.textContent||card.textContent;
      const bookText=card.classList.contains('bookshop-entrance')?shops.find(shop=>shop.kind==='books').items.map(item=>item.title).join(' '):'';
      card.hidden=!!query&&!`${title} ${bookText}`.normalize('NFKC').toLocaleLowerCase().includes(query);
      if(!card.hidden)visible++;
    }
    group.hidden=visible===0;matches+=visible;
  }
  document.querySelector('#catalog-empty').hidden=matches>0;
  const status=document.querySelector('#catalog-search-status');status.hidden=!query;status.textContent=`${matches}件見つかりました`;
}
search.addEventListener('input',()=>{filterCatalog();catalogItems.scrollTop=Math.max(0,document.querySelector('.catalog-all').offsetTop-20);});
filterCatalog();
document.querySelector('#all').onclick=openCatalog;catalogClose.onclick=()=>catalog.close();const api={fixedPlate,measureRibbon,moveRibbon,openParkBoard,openCatalog,makeHelpButton,
 refreshCoinRewards(state){
  const date=new Date();
  document.querySelectorAll('.product .coin-reward-badge').forEach(badge=>{
   const id=badge.parentElement.dataset.workbookId,info=workbookRewardInfo(state,id,date),received=info.received;
   badge.classList.toggle('is-received',received);badge.querySelector('.coin-reward-received').hidden=!received;
   const bonus=badge.querySelector('.coin-reward-amount');if(bonus)bonus.hidden=received;
   badge.title=info.title;
   badge.setAttribute('aria-label',badge.title);
  });
 },
 snapshot(focusId=null){return {version:1,position:lastRibbon<0?0:lastRibbon,
   screen:document.querySelector('#records').open?'records':parkBoard.open?'park-board':catalog.open?'catalog':'street',
   catalogOpen:catalog.open,query:document.querySelector('#catalog-search')?.value||'',scroll:catalogItems.scrollTop,focusId};},
 restore(state){
   if(state.catalogOpen||state.screen==='catalog')openCatalog();
   const search=document.querySelector('#catalog-search');
   if(search){search.value=state.query;search.dispatchEvent(new Event('input'));}
   if(state.screen==='park-board')openParkBoard();
   if(state.screen==='records'&&!document.querySelector('#records').open)document.querySelector('#records').showModal();
   const restoreScroll=()=>{if(state.focusId&&catalog.open)[...catalogItems.querySelectorAll('[data-workbook-id]')].find(link=>link.dataset.workbookId===state.focusId&&!link.closest('[hidden]'))?.focus({preventScroll:true});catalogItems.scrollTop=state.scroll;};
   restoreScroll();requestAnimationFrame(restoreScroll);
 },
 update(position,moving){
  moveRibbon(position);
  if(moving!==lastMoving){fixedPlate.classList.toggle('is-travelling',moving);lastMoving=moving;}
  const atStation=Math.abs(position)<5;
  if(atStation!==lastStation){fixedPlate.classList.toggle('is-at-station',atStation);lastStation=atStation;}
  const atPark=!!park&&Math.abs(position-park.x)<5;
  if(atPark!==lastPark){fixedPlate.classList.toggle('is-at-park',atPark);lastPark=atPark;}
  const showPark=atPark&&!moving;
  if(showPark!==lastParkTools){parkTools.hidden=!showPark;lastParkTools=showPark;}
  const category=Math.round(position/12)*12;
  if(category===lastCategory)return;
  lastCategory=category;
  document.querySelectorAll('#nav [data-destination]').forEach((button,index)=>{
   const current=shops[index].x===category;
   button.classList.toggle('active',current);
   if(current)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current');
  });
 }};
return api;
}
