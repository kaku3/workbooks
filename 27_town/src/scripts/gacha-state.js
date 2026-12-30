import {audioManager} from './audio/audio-manager.js';
import {coinNoticeConfiguration} from './rewards/coin-notice-config.js';
import {cloudEnabled,cloudSave,changeCloudWallet} from './cloud-save.js';
export {refreshCloudSave as refreshCloudWallet} from './cloud-save.js';
export {configureCoinNotice} from './rewards/coin-notice-config.js';
// A single browser-owned record. Every writer uses the same origin-wide Web Lock.
export const GACHA_KEY='workbooks-town:gacha-v1';
import {PRIZES,selectPrize} from './prize-catalog.js';
import {THINKLAB_REWARDS} from './thinklab-rewards.js';
export {THINKLAB_REWARDS} from './thinklab-rewards.js';
export {PRIZES} from './prize-catalog.js';
export const REWARD_RULES={
  'design-layer-drill':'練習を完了し、正答率60%以上',
  'jyunban-drill':'練習を完了し、正答率60%以上',
  'organize-drill':'練習を完了し、正答率60%以上',
  'clearer-explanation-drill':'5問・10問の業務を完了し、正答率60%以上',
  'shiten-drill':'「見分ける」の5問・10問練習を完了し、正答率60%以上',
  'think-lab-from-buggy-code':'全テスト成功で問題を初回クリア。初級1枚・中級2枚・上級3枚',
  'it-business-mail-typing':'メールを最後まで入力し、正確率60%以上',
  'design-block-drill':'各章の全ステージをストーリーモードで初回クリア（第0章を含む）',
  'report-drill':'各章を初回クリア',
};
export const REWARD_CHAPTERS={
  'design-block-drill':['0','1','2','3'],
  'report-drill':['watermark','approval-button','bulk-import'],
};
export const REWARD_WORKBOOKS=Object.keys(REWARD_RULES);
const legacyRewardCoins=Object.fromEntries(REWARD_WORKBOOKS.map(id=>[id,REWARD_CHAPTERS[id]?10:id==='it-business-mail-typing'?3:1]));
const dailyRewardOverrides={'clearer-explanation-drill':{amount:2,maximum:3}};
export const REWARD_COINS=Object.fromEntries(REWARD_WORKBOOKS.map(id=>[id,dailyRewardOverrides[id]?.amount??legacyRewardCoins[id]]));
export function maximumDailyRewardCoins(id){return dailyRewardOverrides[id]?.maximum??REWARD_COINS[id]*2;}
export function chapterRewardCount(state,id){return (REWARD_CHAPTERS[id]||[]).filter(chapter=>state?.chapterRewards?.[id]?.includes(chapter)).length;}
export function qualifiesForCoin({correct,count}={}){
  return Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(correct)&&correct>=0&&correct<=count&&correct/count>=.6;
}
export function localDay(date=new Date()){
  if(cloudEnabled&&typeof window!=='undefined')return new Date(+date+9*3600000).toISOString().slice(0,10);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

const mathCoinTargets = new Map([['modeSingle', {count:0,value:5000}]]);
for (const [mode, shortSeconds, longSeconds, endlessPoints] of [
  ['mode', 20, 60, 2000],
  ['minus', 25, 75, 2000],
  ['mul99', 25, 75, 2000],
  ['mul1x', 90, 270, 2500],
  ['mul9x', 150, 450, 3500],
  ['mix', 65, 195, 2500],
]) {
  mathCoinTargets.set(`${mode}Sprint-10`, {count:10,value:shortSeconds*1000});
  mathCoinTargets.set(`${mode}Sprint-30`, {count:30,value:longSeconds*1000});
  mathCoinTargets.set(`${mode}Endress`, {count:0,value:endlessPoints});
}

export function mathCoinTarget(mode){return mathCoinTargets.get(mode);}

export function qualifiesForMathCoin({mode,correct,value}={}){
  const target=mathCoinTarget(mode);
  if(!target||!Number.isSafeInteger(correct)||correct<1||!Number.isFinite(value)||value<0)return false;
  return target.count
    ? correct===target.count&&Number((value/1000).toFixed(2))<=target.value/1000
    : Number.isSafeInteger(value)&&value>=target.value;
}

export function workbookRewardedToday(state,id,date=new Date()){
  return state?.grants?.[localDay(date)]?.workbooks?.includes(id)===true;
}
export function dailyRewardCoins(state,id,date=new Date()){
  const grants=state?.grants?.[localDay(date)];
  return grants?.workbookCoins?.[id]??(grants?.workbooks?.includes(id)?legacyRewardCoins[id]:0);
}
export function workbookRewardInfo(state,id,date=new Date()){
  const chapters=REWARD_CHAPTERS[id],amount=REWARD_COINS[id];
  if(id==='think-lab-from-buggy-code'){
    const count=Object.keys(THINKLAB_REWARDS).filter(problem=>state?.thinkLabRewards?.includes(problem)).length,total=Object.keys(THINKLAB_REWARDS).length,received=count===total;
    return {received,status:received?'✓ 全問獲得済み':`${count}/${total}問受取済み・1〜3枚`,
      title:`${REWARD_RULES[id]}（${count}/${total}問受取済み・各問初回のみ）`,
      detail:`${REWARD_RULES[id]}。問題ごとに一度だけ獲得できます。クリア済みの記録も対象です。`};
  }
  if(chapters){
    const count=chapterRewardCount(state,id),received=count===chapters.length;
    return {received,status:received?'✓ 全章獲得済み':`${count}/${chapters.length}章受取済み・各${amount}枚`,
      title:`${REWARD_RULES[id]}で各${amount}枚（${count}/${chapters.length}章受取済み・各章初回のみ）`,
      detail:`${REWARD_RULES[id]}で${amount}枚。各章につき一度だけ獲得できます。クリア済みの記録も対象です。${received?'全章の初回報酬を受け取りました。':''}`};
  }
  const received=workbookRewardedToday(state,id,date);
  const earned=dailyRewardCoins(state,id,date),maximum=maximumDailyRewardCoins(id);
  const detail=`${REWARD_RULES[id]}で${amount}枚、100%なら${maximum}枚。その日の最高成績に応じて1日最大${maximum}枚。先に${amount}枚を受け取っても、満点で差額の${maximum-amount}枚を獲得できます。`;
  return {received,status:received?(earned>=maximum?`✓ 本日${earned}枚獲得済み`:`本日${earned}枚獲得・満点で＋${maximum-earned}枚`):`コイン${amount}〜${maximum}枚・未獲得`,
    title:received?`本日のコイン獲得済み（${earned}/${maximum}枚）。${earned>=maximum?'明日また獲得できます。':`満点であと${maximum-earned}枚獲得できます。`}`:detail,
    detail};
}
export function readGacha(storage){
  if(cloudEnabled&&storage===globalThis.localStorage&&cloudSave()?.wallet)return cloudSave().wallet;
  const raw=storage.getItem(GACHA_KEY);
  if(raw===null)return null;
  const state=JSON.parse(raw);
  if(state?.thinkLabRewards!==undefined&&(!Array.isArray(state.thinkLabRewards)||state.thinkLabRewards.some(id=>typeof id!=='string')))throw new Error('問題報酬の保存データを読み取れません。');
  if(state?.grants&&Object.values(state.grants).some(grants=>grants.workbookCoins!==undefined&&(!grants.workbookCoins||typeof grants.workbookCoins!=='object'||Array.isArray(grants.workbookCoins)||Object.values(grants.workbookCoins).some(amount=>!Number.isSafeInteger(amount)||amount<0))))throw new Error('日次報酬の保存データを読み取れません。');
  if(state?.grants&&Object.values(state.grants).some(grants=>grants.mathModes!==undefined&&(!Array.isArray(grants.mathModes)||grants.mathModes.some(mode=>typeof mode!=='string'))))throw new Error('ゲーム報酬の保存データを読み取れません。');
  if(state?.jumpClears!==undefined&&(!Array.isArray(state.jumpClears)||state.jumpClears.some(clear=>typeof clear!=='string'||!/^\d+:\d+$/.test(clear))))throw new Error('JUMP MANの初クリア報酬を読み取れません。');
  if(state?.zombieClears!==undefined&&(!Array.isArray(state.zombieClears)||!state.zombieClears.every(validZombieStage)))throw new Error('ZOMBIE CITYの初クリア報酬を読み取れません。');
  if(state?.grants&&Object.values(state.grants).some(grants=>grants.jumpStages!==undefined&&(!Array.isArray(grants.jumpStages)||grants.jumpStages.some(stage=>!Number.isSafeInteger(stage)||stage<0))))throw new Error('JUMP MANの日次報酬を読み取れません。');
  if(state?.grants&&Object.values(state.grants).some(grants=>
    (grants.towerClear!==undefined&&typeof grants.towerClear!=='boolean')||
    (grants.towerFirstRun!==undefined&&!validTowerRunId(grants.towerFirstRun))||
    (grants.towerPurchase!==undefined&&(!validTowerPurchase(grants.towerPurchase)||typeof grants.towerPurchase.claimed!=='boolean'||
      (grants.towerPurchase.floors!==undefined&&(!Array.isArray(grants.towerPurchase.floors)||!grants.towerPurchase.floors.length||
        !grants.towerPurchase.floors.every(validTowerFloor)))))
  ))throw new Error('20階の塔の日次報酬を読み取れません。');
  if(state?.chapterRewards!==undefined&&(!state.chapterRewards||typeof state.chapterRewards!=='object'||Array.isArray(state.chapterRewards)||Object.values(state.chapterRewards).some(chapters=>!Array.isArray(chapters)||chapters.some(chapter=>typeof chapter!=='string'))))throw new Error('章報酬の保存データを読み取れません。');
  if(state?.version!==1||!Number.isSafeInteger(state.coins)||state.coins<0||
    !/^\d{4}-\d{2}-\d{2}$/.test(state.firstDay)||!state.grants||!state.owned||!Array.isArray(state.history)||
    Object.values(state.owned).some(n=>!Number.isSafeInteger(n)||n<0))throw new Error('保存データを読み取れません。');
  return state;
}
export function initialGacha(date=new Date()){
  return {version:1,firstDay:localDay(date),coins:2,introSeen:false,bonusLineDay:null,grants:{},owned:{},history:[]};
}
const validTowerRunId=id=>typeof id==='string'&&id.length>0;
const validZombieStage=stage=>Number.isInteger(stage)&&stage>=0&&stage<4;
export const qualifiesForZombieClear=action=>action.id==='zombie-city'&&action.completed===true&&validZombieStage(action.stage);
const validTowerFloor=floor=>Number.isInteger(floor)&&floor>=1&&floor<=20;
const validTowerPurchase=purchase=>validTowerRunId(purchase?.runId)&&validTowerFloor(purchase.floor);
export const towerFirstRun=grants=>grants?.towerFirstRun??grants?.towerPurchase?.runId;
export const towerPurchaseFloors=purchase=>purchase?.floors??(purchase?[purchase.floor]:[]);

export function changeGacha(state,action,date=new Date(),random=Math.random){
  const next=structuredClone(state),day=localDay(date);
  const grants=next.grants[day]??={workbooks:[]};
  let result=null;
  if(action.type==='visit'&&day>next.firstDay&&!grants.login){next.coins++;grants.login=true;}
  if(action.type==='reward'&&qualifiesForCoin(action)&&REWARD_WORKBOOKS.includes(action.id)&&!REWARD_CHAPTERS[action.id]&&action.id!=='think-lab-from-buggy-code'){
    const desired=action.correct===action.count?maximumDailyRewardCoins(action.id):REWARD_COINS[action.id];
    const previous=dailyRewardCoins(next,action.id,date);
    if(desired>previous){
      if(!grants.workbooks.includes(action.id))grants.workbooks.push(action.id);
      (grants.workbookCoins??={})[action.id]=desired;next.coins+=desired-previous;
    }
  }
  if(action.type==='problem-reward'&&action.id==='think-lab-from-buggy-code'&&action.completed===true&&Object.hasOwn(THINKLAB_REWARDS,action.problem)){
    const problems=next.thinkLabRewards??=[];
    if(!problems.includes(action.problem)){problems.push(action.problem);next.coins+=THINKLAB_REWARDS[action.problem];}
  }
  if(action.type==='chapter-reward'&&action.completed===true&&REWARD_CHAPTERS[action.id]?.includes(action.chapter)){
    const rewards=next.chapterRewards??={},chapters=rewards[action.id]??=[];
    if(!chapters.includes(action.chapter)){chapters.push(action.chapter);next.coins+=REWARD_COINS[action.id];}
  }
  if(action.type==='math-reward'&&qualifiesForMathCoin(action)){
    const modes=grants.mathModes??=[];
    if(!modes.includes(action.mode)){
      if(!Number.isSafeInteger(next.coins+1))throw new Error('コイン残高が上限に達しています。');
      modes.push(action.mode);
      next.coins++;
    }
  }
  if(action.type==='jump-clear-reward'&&action.completed===true&&
    Number.isSafeInteger(action.stage)&&action.stage>=0&&Number.isSafeInteger(action.character)&&action.character>=0){
    const clears=next.jumpClears??=[];
    const stages=grants.jumpStages??=[];
    const clear=`${action.stage}:${action.character}`;
    const firstClear=!clears.includes(clear),dailyClear=!stages.includes(action.stage);
    const amount=Number(firstClear)+Number(dailyClear);
    if(!Number.isSafeInteger(next.coins+amount))throw new Error('コイン残高が上限に達しています。');
    if(firstClear)clears.push(clear);
    if(dailyClear)stages.push(action.stage);
    next.coins+=amount;
  }
  if(action.type==='zombie-clear-reward'&&qualifiesForZombieClear(action)){
    const clears=next.zombieClears??=[];
    if(!clears.includes(action.stage)){
      if(!Number.isSafeInteger(next.coins+10))throw new Error('コイン残高が上限に達しています。');
      clears.push(action.stage);
      next.coins+=10;
    }
  }
  if(action.type==='tower-start'&&action.day===day&&validTowerRunId(action.runId)){
    grants.towerFirstRun??=towerFirstRun(grants)??action.runId;
  }
  if(action.type==='tower-purchase'&&action.day===day&&validTowerPurchase(action)&&towerFirstRun(grants)===action.runId){
    const purchase=grants.towerPurchase;
    const floors=towerPurchaseFloors(purchase);
    if((!purchase||purchase.runId===action.runId&&!purchase.claimed)&&action.index===floors.length&&action.floor>=(floors.at(-1)??1)){
      grants.towerPurchase={runId:action.runId,floor:floors[0]??action.floor,floors:[...floors,action.floor],claimed:false};
    }
  }
  if(action.type==='tower-finish'){
    const purchasesByDay=new Map();
    for(const day of action.purchaseDays)purchasesByDay.set(day,(purchasesByDay.get(day)??0)+1);
    let purchased=0;
    for(const [purchaseDay,quantity] of purchasesByDay){
      const purchase=Object.hasOwn(next.grants,purchaseDay)?next.grants[purchaseDay].towerPurchase:null;
      if(purchase&&purchase.runId===action.runId&&!purchase.claimed){
        purchase.claimed=true;
        purchased+=Math.min(quantity,towerPurchaseFloors(purchase).length);
      }
    }
    const clear=action.cleared===true&&!grants.towerClear?10:0;
    if(clear)grants.towerClear=true;
    const amount=purchased+clear;
    if(!Number.isSafeInteger(next.coins+amount))throw new Error('コイン残高が上限に達しています。');
    next.coins+=amount;
    result={purchased,clear};
  }
  if(action.type==='open'){
    result={intro:!next.introSeen,bonus:!!grants.login&&next.bonusLineDay!==day};
    next.introSeen=true;
    if(result.bonus)next.bonusLineDay=day;
  }
  if(action.type==='draw'){
    if(next.coins<3)throw new Error('コインが足りません。');
    const prize=next.history.length?selectPrize(random()):PRIZES[0];
    const count=(next.owned[prize.id]||0)+1;
    next.coins-=3;next.owned[prize.id]=count;
    result={id:prize.id,rarity:prize.rarity,at:date.toISOString(),first:count===1,count};
    next.history.unshift(result);
  }
  return {state:next,result};
}
const balanceListeners=new Set();
export function subscribeGachaBalance(listener){balanceListeners.add(listener);return ()=>balanceListeners.delete(listener);}
export function readCoinBalance(){return readGacha(globalThis.localStorage)?.coins??null;}
let receiptSequence=0;
export async function transactGacha(action,{storage=globalThis.localStorage,locks=globalThis.navigator?.locks,date=new Date(),random=Math.random,notify=true}={}){
  const useCloud=cloudEnabled&&storage===globalThis.localStorage&&typeof window!=='undefined';
  if(!useCloud&&!locks?.request)throw new Error('この環境では安全に保存できません。対応ブラウザで開いてください。');
  const changed=useCloud?await changeCloudWallet(action):await locks.request(GACHA_KEY,()=>{
    const previous=readGacha(storage)||initialGacha(date);
    const changed=changeGacha(previous,action,date,random);
    storage.setItem(GACHA_KEY,JSON.stringify(changed.state));
    const amount=changed.state.coins-previous.coins;
    changed.reward=['reward','chapter-reward','problem-reward','math-reward','jump-clear-reward','zombie-clear-reward','tower-finish'].includes(action.type)&&amount>0
      ?{eventId:globalThis.crypto?.randomUUID?.()??`${Date.now()}-${++receiptSequence}`,workbookId:action.id,amount,balanceAfter:changed.state.coins,kind:action.type}:null;
    return changed;
  });
  // Presentation runs after persistence and outside the wallet lock.
  for(const listener of balanceListeners){try{listener();}catch{/* A view must never invalidate a saved transaction. */}}
  if(notify&&changed.reward&&globalThis.document?.visibilityState!=='hidden'){
    try{audioManager?.effect('coin_get');}catch{/* Audio is optional. */}
    const configuration=coinNoticeConfiguration();
    if(configuration?.workbookId===changed.reward.workbookId){
      const reward=changed.reward;
      void import('./rewards/coin-notice.js').then(module=>module.showCoinNotice(reward)).catch(()=>{/* Saved rewards remain valid if the view cannot load. */});
    }
  }
  return changed;
}
export function rewardWorkbook(id,score,date=new Date(),{notify=true}={}){
  return transactGacha({type:'reward',id,correct:score?.correct,count:score?.count},{date,notify});
}
export function rewardChapter(id,chapter,{notify=true}={}){return transactGacha({type:'chapter-reward',id,chapter:String(chapter),completed:true},{notify});}
export function rewardThinkLabProblem(problem,{notify=true}={}){return transactGacha({type:'problem-reward',id:'think-lab-from-buggy-code',problem,completed:true},{notify});}
export function rewardMathMode({mode,correct,value},date=new Date()){
  return transactGacha({type:'math-reward',id:'brain-number-game',mode,correct,value},{date,notify:false});
}
export function rewardJumpClear({stage,character},date=new Date()){
  return transactGacha({type:'jump-clear-reward',id:'jump-man',stage,character,completed:true},{date,notify:false});
}
export function rewardZombieClear(stage){
  return transactGacha({type:'zombie-clear-reward',id:'zombie-city',stage,completed:true});
}
export function registerTowerPlay(runId,date=new Date()){
  return transactGacha({type:'tower-start',runId,day:localDay(date)},{date,notify:false});
}
export function reserveTowerCoin({runId,floor,index},date=new Date()){
  return transactGacha({type:'tower-purchase',runId,floor,index,day:localDay(date)},{date,notify:false});
}
export function rewardTowerRun({runId,purchaseDays,cleared},date=new Date()){
  return transactGacha({type:'tower-finish',id:'tower-of-20',runId,purchaseDays,cleared},{date,notify:false});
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
