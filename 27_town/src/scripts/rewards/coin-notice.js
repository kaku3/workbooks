import {GACHA_KEY,readCoinBalance,subscribeGachaBalance} from '../gacha-state.js';
import {coinNoticeConfiguration} from './coin-notice-config.js';

const seen=new Set();
let root,card,status,closeButton,body,unsubscribe,observer,amount=0,configuration;
const icon='<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#e3b45c" stroke="#987135" stroke-width="1.5"/><circle cx="16" cy="16" r="10.5" fill="none" stroke="#f8e7b1" stroke-width="1.5"/><path d="m16 8 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8Z" fill="#a87d35"/></svg>';

function currentBalance(){try{return readCoinBalance();}catch{return null;}}
function update(){
  if(!root)return;
  const balance=currentBalance(),canVisit=balance!==null&&balance>=3;
  const linked=body?.tagName==='A';
  if(!body||linked!==canVisit){
    const focused=body?.contains(document.activeElement);
    const replacement=document.createElement(canVisit?'a':'div');
    replacement.className='town-coin-notice-body';
    if(canVisit){
      replacement.href=configuration.townURL;
      replacement.addEventListener('click',event=>{
        const latest=currentBalance();
        if(latest===null||latest<3){event.preventDefault();update();}
      });
    }
    body?.remove();body=replacement;card.prepend(body);
    if(focused)closeButton.focus({preventScroll:true});
  }
  const title=document.createElement('strong');title.className='town-coin-notice-title';
  const coin=document.createElement('span');coin.innerHTML=icon;
  title.append(coin,document.createTextNode(`ガチャコイン ${amount} 枚入手`));
  const count=document.createElement('span');count.className='town-coin-notice-balance';
  count.textContent=balance===null?'所持数を確認できません':`現在の所持コイン：${balance}枚`;
  const action=document.createElement('span');action.className='town-coin-notice-action';
  action.textContent=canVisit?'town へ行く →':balance===null?'':`あと${3-balance}枚でガチャを回せます`;
  body.replaceChildren(title,count,action);
}
function storageChanged(event){if(event.key===GACHA_KEY||event.key===null)update();}
function positionNotice(){
  if(!root)return;
  const explicit=typeof configuration.mount==='function'?configuration.mount():configuration.mount;
  const modal=[...document.querySelectorAll('dialog:modal')].at(-1);
  const mount=explicit??modal??document.body;
  if(root.parentElement!==mount)mount.append(root);
  const offset=typeof configuration.bottomOffset==='function'?configuration.bottomOffset():configuration.bottomOffset;
  if(offset)root.style.setProperty('--town-coin-notice-bottom',offset);
}
export function closeCoinNotice(){
  const focused=root?.contains(document.activeElement);
  root?.remove();root=card=status=closeButton=body=null;amount=0;
  unsubscribe?.();unsubscribe=null;
  observer?.disconnect();observer=null;
  window.removeEventListener('storage',storageChanged);
  window.removeEventListener('resize',positionNotice);
  window.removeEventListener('pagehide',closeCoinNotice);
  if(focused&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=null;
}
let returnFocus;
export function showCoinNotice(reward){
  configuration=coinNoticeConfiguration();
  if(!configuration||configuration.workbookId!==reward?.workbookId||document.visibilityState==='hidden'||seen.has(reward.eventId)||!reward.eventId||!Number.isSafeInteger(reward.amount)||reward.amount<=0)return;
  seen.add(reward.eventId);
  if(!document.querySelector('link[data-town-coin-notice-style]')){
    const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./coin-notice.css',import.meta.url).href;
    stylesheet.dataset.townCoinNoticeStyle='';document.head.append(stylesheet);
  }
  if(!root){
    returnFocus=document.activeElement;
    root=document.createElement('aside');root.className='town-coin-notice';root.setAttribute('aria-label','ガチャコイン入手通知');
    card=document.createElement('div');card.className='town-coin-notice-card';
    status=document.createElement('div');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
    closeButton=document.createElement('button');closeButton.type='button';closeButton.className='town-coin-notice-close';
    closeButton.textContent='×';closeButton.setAttribute('aria-label','コイン入手通知を閉じる');closeButton.addEventListener('click',closeCoinNotice);
    // The live region contains the text/link, with the close button as its sibling.
    status.append(card);root.append(status,closeButton);
    positionNotice();
    // Native modal dialogs occupy the top layer. Follow their open/close state
    // rather than trying to put a body-mounted notice above them with z-index.
    observer=new MutationObserver(positionNotice);
    observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','hidden']});
    window.addEventListener('resize',positionNotice);
    unsubscribe=subscribeGachaBalance(update);window.addEventListener('storage',storageChanged);window.addEventListener('pagehide',closeCoinNotice);
  }
  amount+=reward.amount;update();positionNotice();
}
