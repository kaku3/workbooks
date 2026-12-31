import {audioManager} from './audio/audio-manager.js';
import {createGacha} from './gacha-ui.js';
import {content, contentURL, shops} from './data.js';
import {createUI} from './ui.js';
import {createProgressPortal} from './progress-ui.js';
import {createTownTime} from './time.js';
import {createCalendarPortal} from './calendar-ui.js';
import {workbookId} from './progress-adapters.js';
import {returningShop,returningWorkbook} from './return-source.js';
import {rememberOpen} from './progress-history.js';
import {browserStorage,beginVisit,acknowledgeWelcome,readView,saveView,saveDeparture,takeDeparture,VIEW_KEY} from './visit-state.js';
import {createSettings} from './settings.js';
import {createJobCollection} from './job-collection-ui.js';
import {setupCloudSettings,setupParkRanking} from './cloud-ui.js';
import './pwa.js';

let navigate = index => ui.update(shops[index].x,false);
let enter = (index,open) => open();
let prepareParkBoard = () => {};
document.querySelectorAll('a[href="../index.html"]').forEach(link=>{link.href=contentURL('index.html');});
createSettings();
setupCloudSettings();
const local=browserStorage('localStorage'),session=browserStorage('sessionStorage');
// @development-start
// Direct Live Server sources receive this gift once; production never runs it.
if(new URL('../',import.meta.url).pathname.endsWith('/27_town/src/')&&new URLSearchParams(location.search).get('debugCoins')!=='0'){
  try{const {grantDebugCoins}=await import('./gacha-state.js');await grantDebugCoins();}
  catch(error){console.warn('TOWN debug coins:',error);}
}
// @development-end
const knownIds=shops.flatMap(shop=>shop.items.filter(item=>item.kind!=='book').map(item=>workbookId(item.href)));
const eastEdge=Math.max(...shops.map(shop=>shop.x));
const explicitReturn=new URL(location.href).searchParams.has('from');
const navigationType=performance.getEntriesByType('navigation')[0]?.type;
const source=returningWorkbook(),returnIndex=!explicitReturn&&navigationType==='reload'?-1:returningShop(shops,source);
const back=navigationType==='back_forward';
const departure=takeDeparture(session,explicitReturn?(source||'unknown'):returnIndex>=0?source:null,back,knownIds,eastEdge);
const returning=!!departure||returnIndex>=0||back;
const visit=beginVisit(local,new Date(),returning);
const previousView=readView(session,VIEW_KEY,knownIds,eastEdge);
const restored=departure||(!explicitReturn&&returnIndex<0&&back&&previousView?.day===visit.today?previousView:null);
let engine=null,leavingView=null;
const ui = createUI(content, contentURL, shops, index => navigate(index), () => prepareParkBoard(), (index,open) => enter(index,open));
ui.update(restored?.position??(returnIndex>=0?shops[returnIndex].x:0), false);
const gacha=createGacha(ui,shops,(index,position)=>engine&&Number.isFinite(position)?engine.goToPosition(position):navigate(index),contentURL);
ui.openGacha=gacha.open;
const progress=createProgressPortal(content, contentURL, ui.makeHelpButton);
// Ordinary entries play the station arrival before opening the revisit's gacha.
function snapshot(id=null){return {...ui.snapshot(id),position:engine?.getPosition()??ui.snapshot().position,day:visit.today};}
// Leave modified clicks, downloads and links to other tabs to the browser.
function openWorkbook(event){
  if(event.defaultPrevented||(event.type==='auxclick'?event.button!==1:event.button!==0))return;
  const link=event.target instanceof Element?event.target.closest('a[data-workbook-id]'):null;
  if(!link||link.hasAttribute('download')||!knownIds.includes(link.dataset.workbookId))return;
  if(event.type==='auxclick'||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||(link.target&&link.target!=='_self')){
    rememberOpen(local,knownIds,link.dataset.workbookId);return;
  }
  const index=shops.findIndex(shop=>shop.items.some(item=>item.kind!=='book'&&workbookId(item.href)===link.dataset.workbookId));
  if(index<0)return;
  event.preventDefault();
  const href=link.href,id=link.dataset.workbookId,state=snapshot(id);
  const open=()=>{
    leavingView=state;saveDeparture(session,state,id,knownIds,eastEdge);
    rememberOpen(local,knownIds,id);audioManager.pause();location.assign(href);
  };
  // The board opens workbooks directly, without a shop entrance animation.
  if(state.catalogOpen||state.screen==='catalog')open();else enter(index,open);
}
document.addEventListener('click',openWorkbook);
document.addEventListener('auxclick',openWorkbook);
addEventListener('pagehide',()=>saveView(session,VIEW_KEY,leavingView||snapshot()));
addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  leavingView=null;
  const state=takeDeparture(session,null,true,knownIds,eastEdge);
  progress.refresh();
  if(state){engine?.restorePosition(state.position);ui.update(state.position,false);ui.restore(state);}
});
const time = createTownTime();
audioManager.setMusicReady(returning||matchMedia('(prefers-reduced-motion: reduce)').matches);
audioManager.setPeriod(time.read().lighting.id);
time.subscribe(({lighting})=>audioManager.setPeriod(lighting.id));
// @development-start
if(new URLSearchParams(location.search).get('debug')==='1')import('./audio/audio-debug.js').then(({createAudioDebug})=>createAudioDebug());
// @development-end
const soundScreens=()=>audioManager.setScreen(document.querySelector('#gacha[open]')?'gacha':document.querySelector('#bookshop[open],#book[open]')?'shop':'street');
new MutationObserver(soundScreens).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
soundScreens();
let shopOpen=!!document.querySelector('#bookshop[open],#book[open]');
new MutationObserver(()=>{const next=!!document.querySelector('#bookshop[open],#book[open]');if(next!==shopOpen){if(!next||!engine?.takeShopEntranceSound())audioManager.effect(next?'shop_enter':'shop_exit');shopOpen=next;}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
const calendar = createCalendarPortal(time, content, contentURL);
const jobCollection = createJobCollection(local, session);
setupParkRanking();
prepareParkBoard = () => { calendar.prepareOpen(); jobCollection.refresh(); };
if(new URLSearchParams(location.search).get('park')==='cards')ui.openParkBoard();
const status = document.querySelector('#town-status');
try {
  const {startTown} = await import('./engine.js');
  const arrival=departure?.screen==='street'?returningShop(shops,departure.id):restored?-1:returnIndex;
  engine = startTown(shops, ui, time, calendar.service, arrival, restored?.position??null, gacha,{
    enabled:!returning,requireTicket:visit.welcomePending
  },jobCollection);
  gacha.setPresentation({approach:engine.approachGacha,leave:engine.leaveGacha,model:engine.getGachaModel,backdrop:engine.gachaBackdrop,visitVehicle:engine.visitVehicle});
  navigate = engine.goTo;
  enter = engine.enter;
  // Keep the loading screen until the engine has painted its first frame.
  await new Promise(requestAnimationFrame);
  status.hidden = true;
} catch (error) {
  status.textContent = '街の3D表示を読み込めませんでした。教材一覧、または通常版からご利用ください。';
  document.body.classList.add('town-unavailable');
  navigate=index=>{ui.update(shops[index].x,false);if(shops[index].kind==='station')gacha.open();else if(shops[index].kind==='park')ui.openParkBoard();else if(shops[index].href)location.assign(shops[index].href);else if(shops[index].kind!=='arcade'){ui.openCatalog();document.querySelector(`#catalog-stop-${index}`)?.scrollIntoView({block:'start'});}};
  document.querySelector('#park-tools').hidden = false;
  console.error('WORKBOOKS TOWN:', error);
} finally {
  document.body.classList.remove('town-loading');
  if(restored)ui.restore(restored);
  if(!engine)audioManager.setMusicReady(true);
  const completion=engine?.beginArrival()??Promise.resolve('unavailable');
  completion.then(async reason=>{
    if(engine&&visit.welcomePending&&!returning){
      const openBoard=document.querySelector('#ranking-board[open],#park-board[open]');
      if(openBoard)await new Promise(resolve=>openBoard.addEventListener('close',resolve,{once:true}));
      const welcome=document.querySelector('#guide-welcome');
      const ok=welcome.querySelector('button');
      const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
      welcome.addEventListener('cancel',event=>event.preventDefault());
      ok.onclick=()=>{
        acknowledgeWelcome(local);
        welcome.close();
      };
      if(animate){
        ok.disabled=true;
        welcome.classList.add('is-typing');
      }
      welcome.showModal();
      if(animate){
        const typed=welcome.querySelector('.guide-welcome-typed');
        const characters=Array.from(welcome.querySelector('#guide-welcome-text').innerText);
        let index=0,next=performance.now()+100;
        function type(now){
          if(!welcome.open)return;
          if(now>=next){
            const character=characters[index++];
            typed.textContent+=character;
            next=now+(character==='\n'?115:40);
          }
          if(index<characters.length)requestAnimationFrame(type);
          else setTimeout(()=>{
            if(!welcome.open)return;
            welcome.classList.remove('is-typing');
            ok.disabled=false;
            ok.focus({preventScroll:true});
          },350);
        }
        requestAnimationFrame(type);
      }
    }else if(visit.autoGacha&&['complete','reduced','unavailable'].includes(reason)&&!document.querySelector('dialog[open]'))gacha.open();
  });
}
