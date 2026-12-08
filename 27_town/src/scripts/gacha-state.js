// A single browser-owned record. Every writer uses the same origin-wide Web Lock.
export const GACHA_KEY='workbooks-town:gacha-v1';
import {PRIZES} from './prize-catalog.js';
export {PRIZES} from './prize-catalog.js';
export const REWARD_WORKBOOKS=['design-layer-drill','jyunban-drill','organize-drill'];
export function qualifiesForCoin({correct,count}={}){
  return Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(correct)&&correct>=0&&correct<=count&&correct/count>=.6;
}
export function localDay(date=new Date()){
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function readGacha(storage){
  const raw=storage.getItem(GACHA_KEY);
  if(raw===null)return null;
  const state=JSON.parse(raw);
  if(state?.version!==1||!Number.isSafeInteger(state.coins)||state.coins<0||
    !/^\d{4}-\d{2}-\d{2}$/.test(state.firstDay)||!state.grants||!state.owned||!Array.isArray(state.history)||
    Object.values(state.owned).some(n=>!Number.isSafeInteger(n)||n<0))throw new Error('保存データを読み取れません。');
  return state;
}
export function initialGacha(date=new Date()){
  return {version:1,firstDay:localDay(date),coins:2,introSeen:false,bonusLineDay:null,grants:{},owned:{},history:[]};
}
export function changeGacha(state,action,date=new Date(),random=Math.random){
  const next=structuredClone(state),day=localDay(date);
  const grants=next.grants[day]??={workbooks:[]};
  let result=null;
  if(action.type==='visit'&&day>next.firstDay&&!grants.login){next.coins++;grants.login=true;}
  if(action.type==='reward'&&qualifiesForCoin(action)&&REWARD_WORKBOOKS.includes(action.id)&&!grants.workbooks.includes(action.id)){
    grants.workbooks.push(action.id);next.coins++;
  }
  if(action.type==='open'){
    result={intro:!next.introSeen,bonus:!!grants.login&&next.bonusLineDay!==day};
    next.introSeen=true;
    if(result.bonus)next.bonusLineDay=day;
  }
  if(action.type==='draw'){
    if(next.coins<3)throw new Error('コインが足りません。');
    const prize=next.history.length?PRIZES[Math.min(PRIZES.length-1,Math.max(0,Math.floor(random()*PRIZES.length)))]:PRIZES[0];
    const count=(next.owned[prize.id]||0)+1;
    next.coins-=3;next.owned[prize.id]=count;
    result={id:prize.id,at:date.toISOString(),first:count===1,count};
    next.history.unshift(result);
  }
  return {state:next,result};
}
export async function transactGacha(action,{storage=globalThis.localStorage,locks=globalThis.navigator?.locks,date=new Date(),random=Math.random}={}){
  if(!locks?.request)throw new Error('この環境では安全に保存できません。対応ブラウザで開いてください。');
  return locks.request(GACHA_KEY,()=>{
    const previous=readGacha(storage)||initialGacha(date);
    const changed=changeGacha(previous,action,date,random);
    storage.setItem(GACHA_KEY,JSON.stringify(changed.state));
    return changed;
  });
}
export function rewardWorkbook(id,score,date=new Date()){
  return transactGacha({type:'reward',id,correct:score?.correct,count:score?.count},{date});
}

// @development-start
// A one-off local gift requested for testing. Stripped from the publication.
export async function grantDebugCoins({storage=globalThis.localStorage,locks=globalThis.navigator?.locks,date=new Date()}={}){
  if(!locks?.request)throw new Error('Debug coins require Web Locks.');
  return locks.request(GACHA_KEY,()=>{
    const state=readGacha(storage)||initialGacha(date);
    if(state.debugGift100===true)return {state,granted:false};
    const next=structuredClone(state);
    if(!Number.isSafeInteger(next.coins+100))throw new Error('Coin balance is too large.');
    next.coins+=100;next.debugGift100=true;
    storage.setItem(GACHA_KEY,JSON.stringify(next));
    return {state:next,granted:true};
  });
}
// @development-end
