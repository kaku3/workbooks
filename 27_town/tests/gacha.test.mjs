import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GACHA_KEY,PRIZES,REWARD_WORKBOOKS,REWARD_RULES,REWARD_CHAPTERS,REWARD_COINS,THINKLAB_REWARDS,dailyRewardCoins,workbookRewardInfo,workbookRewardedToday,initialGacha,changeGacha,readGacha,transactGacha,grantDebugCoins,subscribeGachaBalance} from '../src/scripts/gacha-state.js';
import {RARITIES} from '../src/scripts/prize-catalog.js';
const first=new Date(2026,11,8,23,59),tomorrow=new Date(2026,11,9,0,1);
const step=(state,type,date=first,extra={},random=()=>0)=>changeGacha(state,{type,...extra},date,random);
function memory(){const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};}
function serialLock(){let pending=Promise.resolve();return {request(key,fn){const result=pending.then(fn);pending=result.catch(()=>{});return result;}};}

test('only the first tower play can buy coins, even if it ends without buying any',async()=>{
  const storage=memory(),locks=serialLock();
  const act=(type,action,date=first)=>transactGacha({type,...action},{storage,locks,date,notify:false});
  const purchaseDay='2026-12-08',nextDay='2026-12-09';
  const start=(runId,day=purchaseDay,date)=>act('tower-start',{runId,day},date);
  const buy=(runId,floor,index,day=purchaseDay,date)=>act('tower-purchase',{runId,floor,index,day},date);
  const finish=(runId,purchaseDays,cleared,date)=>act('tower-finish',{runId,purchaseDays,cleared},date);
  await Promise.all([start('first-run'),start('second-run')]);
  await buy('first-run',0,0);
  await buy('second-run',2,0);
  assert.equal(readGacha(storage).grants[purchaseDay].towerFirstRun,'first-run');
  assert.equal(readGacha(storage).grants[purchaseDay].towerPurchase,undefined);
  assert.equal((await finish('second-run',[],true)).reward.amount,10);
  assert.equal((await finish('second-run',[],true)).reward,null);
  await buy('third-run',1,0,nextDay,tomorrow);
  assert.equal(readGacha(storage).grants[nextDay].towerPurchase,undefined);
  await start('third-run',nextDay,tomorrow);
  await buy('third-run',1,0,nextDay,tomorrow);
  await buy('third-run',1,0,nextDay,tomorrow);
  await buy('third-run',2,1,nextDay,tomorrow);
  assert.deepEqual(readGacha(storage).grants[nextDay].towerPurchase.floors,[1,2]);
  assert.equal((await finish('second-run',[nextDay],false,tomorrow)).reward,null);
  assert.equal((await finish('third-run',[nextDay,nextDay,nextDay],true,tomorrow)).reward.amount,12);
  assert.equal((await finish('third-run',[nextDay,nextDay],false,tomorrow)).reward,null);
  await buy('third-run',2,2,nextDay,tomorrow);
  assert.deepEqual(readGacha(storage).grants[nextDay].towerPurchase.floors,[1,2]);
  assert.equal(readGacha(storage).coins,24);
});

test('Zombie City pays ten coins once per chapter across days and concurrent claims',async()=>{
  const storage=memory(),locks=serialLock();
  const claim=(stage,date=first,completed=true)=>transactGacha({
    type:'zombie-clear-reward',id:'zombie-city',stage,completed,
  },{storage,locks,date,notify:false});
  assert.equal((await claim(0,first,false)).reward,null);
  for(const stage of [-1,4,1.5,'1'])assert.equal((await claim(stage)).reward,null);
  const results=await Promise.all([claim(0),claim(0),claim(1),claim(2),claim(3)]);
  assert.deepEqual(results.map(({reward})=>reward?.amount??0),[10,0,10,10,10]);
  assert.equal((await claim(0,tomorrow)).reward,null);
  assert.deepEqual(readGacha(storage).zombieClears,[0,1,2,3]);
  assert.equal(readGacha(storage).coins,42);
});

test('Zombie City pays ten coins once per chapter across days and concurrent claims',async()=>{
  const storage=memory(),locks=serialLock();
  const claim=(stage,date=first,completed=true)=>transactGacha({
    type:'zombie-clear-reward',id:'zombie-city',stage,completed,
  },{storage,locks,date,notify:false});
  assert.equal((await claim(0,first,false)).reward,null);
  for(const stage of [-1,4,1.5,'1'])assert.equal((await claim(stage)).reward,null);
  const results=await Promise.all([claim(0),claim(0),claim(1),claim(2),claim(3)]);
  assert.deepEqual(results.map(({reward})=>reward?.amount??0),[10,0,10,10,10]);
  assert.equal((await claim(0,tomorrow)).reward,null);
  assert.deepEqual(readGacha(storage).zombieClears,[0,1,2,3]);
  assert.equal(readGacha(storage).coins,42);
});

test('Jump Man rewards the first clear per character and stage, and one daily clear per stage',async()=>{
  const storage=memory();
  storage.setItem(GACHA_KEY,JSON.stringify(initialGacha(first)));
  const locks=serialLock();
  const claim=(stage,character,date=first,completed=true)=>transactGacha({
    type:'jump-clear-reward',id:'jump-man',stage,character,completed,
  },{storage,locks,date,notify:false});
  assert.equal((await claim(0,0,first,false)).reward,null);
  const results=await Promise.all([claim(0,0),claim(0,0),claim(0,1)]);
  assert.deepEqual(results.map(result=>result.reward?.amount??0),[2,0,1]);
  assert.equal((await claim(1,0)).reward.amount,2);
  assert.equal((await claim(0,1,tomorrow)).reward.amount,1);
  assert.equal((await claim(0,0,tomorrow)).reward,null);
  assert.equal(readGacha(storage).coins,8);
});

test('receipts describe persisted increments only; subscribers run outside the lock',async()=>{
  const storage=memory();let locked=false,calls=0;
  const locks={async request(key,fn){locked=true;try{return fn();}finally{locked=false;}}};
  const options={storage,locks,date:first,notify:false};
  const off=subscribeGachaBalance(()=>{assert.equal(locked,false);assert.ok(readGacha(storage));calls++;});
  try{
    const action={type:'reward',id:'design-layer-drill',correct:3,count:5};
    const one=await transactGacha(action,options);
    assert.equal(one.reward.amount,1);assert.equal(one.reward.balanceAfter,3);
    assert.equal(one.reward.workbookId,action.id);assert.equal(one.result,null);
    assert.equal((await transactGacha(action,options)).reward,null);
    const two=await transactGacha({...action,correct:5},options);
    assert.equal(two.reward.amount,1);assert.notEqual(two.reward.eventId,one.reward.eventId);
    assert.equal((await transactGacha({type:'draw'},options)).reward,null);
    assert.equal((await transactGacha({type:'visit'},{...options,date:tomorrow})).reward,null);
    assert.equal(calls,5);
    storage.setItem=()=>{throw Error('quota');};
    await assert.rejects(transactGacha({...action,id:'shiten-drill'},options));
    assert.equal(calls,5,'failed persistence does not publish a balance change');
  }finally{off();}
});

test('received badges reflect each workbook on the local day, independent of spending',()=>{
  assert.equal(workbookRewardedToday(null,'shiten-drill',first),false);
  let state=step(initialGacha(first),'reward',first,{id:'shiten-drill',correct:3,count:5}).state;
  assert.equal(workbookRewardedToday(state,'shiten-drill',first),true);
  assert.equal(workbookRewardedToday(state,'organize-drill',first),false);
  state=step(state,'draw').state;
  assert.equal(state.coins,0);assert.equal(workbookRewardedToday(state,'shiten-drill',first),true);
  assert.equal(workbookRewardedToday(state,'shiten-drill',tomorrow),false);
});

test('30 permanent prize IDs preserve existing ownership and carry category/model/placement metadata',()=>{
  assert.equal(PRIZES.length,30);assert.equal(new Set(PRIZES.map(prize=>prize.id)).size,30);
  assert.deepEqual(PRIZES.slice(0,5).map(prize=>prize.id),['construction','mob-a','guide','kei-truck','yellow-bus']);
  for(const prize of PRIZES){assert(prize.name&&prize.description&&prize.place&&prize.model);assert(['vehicles','people','objects'].includes(prize.category));if(prize.added&&prize.category!=='vehicles'){assert(Number.isFinite(prize.position));assert(Number.isInteger(prize.shop));}}
  const state=initialGacha(first);state.coins=30;state.owned={'yellow-bus':2,'guide':1};
  const restored=step(state,'visit').state;assert.deepEqual(restored.owned,state.owned);assert.equal(restored.coins,30);
});

test('only completed scores at or above 60 percent qualify; low scores do not consume a daily reward',()=>{
  let state=initialGacha(first);
  for(const score of [{},{correct:0,count:0},{correct:2,count:5},{correct:59,count:100},{correct:119,count:200},{correct:-1,count:5},{correct:6,count:5}]){
    state=step(state,'reward',first,{id:'design-layer-drill',...score}).state;
    assert.equal(state.coins,2);assert.deepEqual(state.grants['2026-12-08'].workbooks,[]);
  }
  state=step(state,'reward',first,{id:'design-layer-drill',correct:3,count:5}).state;
  assert.equal(state.coins,3);
  assert.equal(step(state,'reward',first,{id:'design-layer-drill',correct:5,count:5}).state.coins,4);
});

test('debug gift adds 100 once across reloads and concurrent tabs, preserving existing records',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first};
  await transactGacha({type:'reward',id:'design-layer-drill',correct:3,count:5},options);
  await transactGacha({type:'draw'},options);
  const previous=readGacha(storage);
  const results=await Promise.all(Array.from({length:5},()=>grantDebugCoins(options)));
  const state=readGacha(storage);
  assert.equal(results.filter(result=>result.granted).length,1);
  assert.equal(state.coins,previous.coins+100);
  assert.deepEqual(state.history,previous.history);assert.deepEqual(state.owned,previous.owned);assert.deepEqual(state.grants,previous.grants);
  assert.equal((await grantDebugCoins(options)).granted,false);
});
test('failed debug gift does not mark the gift as received or change the balance',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first};
  await transactGacha({type:'visit'},options);const previous=storage.getItem(GACHA_KEY),write=storage.setItem;
  storage.setItem=()=>{throw Error('quota');};await assert.rejects(grantDebugCoins(options));
  assert.equal(storage.getItem(GACHA_KEY),previous);
  storage.setItem=write;assert.equal((await grantDebugCoins(options)).state.coins,102);
});

test('first day starts with two; return and reload do not grant login coins',()=>{
  let state=initialGacha(first);
  for(let i=0;i<3;i++)state=step(state,'visit').state;
  assert.equal(state.coins,2);
  assert.throws(()=>step(state,'draw'));
  state=step(state,'reward',first,{id:'design-layer-drill',correct:3,count:5}).state;
  const draw=step(state,'draw');
  assert.equal(draw.state.coins,0);assert.equal(draw.result.id,'construction');assert.equal(draw.result.first,true);
  assert.equal(draw.state.owned.construction,1);
});
test('daily workbook rewards; deduplication, full-score upgrade and local midnight',()=>{
  let state=initialGacha(first);
  assert.equal(REWARD_WORKBOOKS.length,9);
  for(const id of REWARD_WORKBOOKS.filter(id=>!REWARD_CHAPTERS[id]&&id!=='think-lab-from-buggy-code')){
    assert(REWARD_RULES[id]);
    state=step(state,'reward',first,{id,correct:119,count:200}).state;
    for(let i=0;i<2;i++)state=step(state,'reward',first,{id,correct:3,count:5}).state;
  }
  assert.equal(state.coins,11);
  state=step(state,'reward',tomorrow,{id:'organize-drill',correct:3,count:5}).state;
  assert.equal(state.coins,12);
  state=step(state,'visit',tomorrow).state;assert.equal(state.coins,13);
  state=step(state,'visit',tomorrow).state;assert.equal(state.coins,13);
  state=step(state,'reward',tomorrow,{id:'it-business-mail-typing',correct:3,count:5}).state;
  assert.equal(state.coins,16);
  state=step(state,'reward',tomorrow,{id:'it-business-mail-typing',correct:5,count:5}).state;
  assert.equal(state.coins,19);
  assert.equal(step(state,'reward',tomorrow,{id:'it-business-mail-typing',correct:5,count:5}).state.coins,19);
});

test('100 percent grants the daily maximum; lower scores, replay and legacy saves cannot overpay',()=>{
  for(const id of REWARD_WORKBOOKS.filter(id=>!REWARD_CHAPTERS[id]&&id!=='think-lab-from-buggy-code')){
    const amount=REWARD_COINS[id];let state=initialGacha(first);
    const explanation=id==='clearer-explanation-drill';
    const maximum=explanation?3:amount*2,legacyAmount=explanation?1:amount;
    state=step(state,'reward',first,{id,correct:5,count:5}).state;assert.equal(state.coins,2+maximum);
    state=step(state,'reward',first,{id,correct:3,count:5}).state;assert.equal(state.coins,2+maximum);
    state=step(state,'reward',first,{id,correct:5,count:5}).state;assert.equal(state.coins,2+maximum);
    assert.equal(dailyRewardCoins(state,id,first),maximum);
    const legacy=initialGacha(first);legacy.coins+=legacyAmount;legacy.grants['2026-12-08']={workbooks:[id]};
    const upgrade=step(legacy,'reward',first,{id,correct:5,count:5}).state;
    assert.equal(upgrade.coins,2+maximum);assert.equal(upgrade.grants['2026-12-08'].workbooks.length,1);
    assert.match(workbookRewardInfo(legacy,id,first).status,/満点で/);
  }
});

test('simultaneous low and perfect daily scores serialize to twice the base reward',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first};
  await Promise.all([3,5,3,5,5].map(correct=>transactGacha({type:'reward',id:'it-business-mail-typing',correct,count:5},options)));
  assert.equal(readGacha(storage).coins,8);
});

test('math rewards use the mode target and count only complete timed runs',()=>{
  const short={mode:'modeSprint-10',correct:10,value:20000};
  const endless={mode:'modeSingle',correct:4,value:5000};
  const state=initialGacha(first);
  for(const score of [
    {...short,value:20006}, {...short,correct:9}, {...short,mode:'modeSingleSprint-10'},
    {...endless,value:4999}, {...endless,correct:0}, {...endless,value:Infinity},
  ])assert.equal(step(state,'math-reward',first,score).state.coins,2);
  assert.equal(step(state,'math-reward',first,short).state.coins,3);
  assert.equal(step(state,'math-reward',first,{...short,value:20004}).state.coins,3);
  assert.equal(step(state,'math-reward',first,endless).state.coins,3);
  assert.equal(step(state,'math-reward',first,{mode:'mixSprint-30',correct:30,value:195000}).state.coins,3);
});

test('math rewards share the wallet and serialize once per mode and local day',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first,notify:false};
  const short={type:'math-reward',id:'brain-number-game',mode:'modeSprint-10',correct:10,value:20000};
  await transactGacha({type:'visit'},options);
  const write=storage.setItem;
  storage.setItem=()=>{throw Error('quota');};
  await assert.rejects(transactGacha(short,options));
  assert.equal(readGacha(storage).coins,2);
  storage.setItem=write;
  const results=await Promise.all(Array.from({length:5},()=>transactGacha(short,options)));
  assert.deepEqual(results.map(result=>result.reward?.amount??0),[1,0,0,0,0]);
  assert.equal(readGacha(storage).coins,3);
  await transactGacha({type:'draw'},options);
  assert.equal((await transactGacha(short,options)).reward,null);
  assert.equal((await transactGacha({...short,mode:'modeSprint-30',correct:30,value:60000},options)).reward.amount,1);
  assert.equal((await transactGacha(short,{...options,date:tomorrow})).reward.amount,1);
  const state=readGacha(storage);
  assert.equal(state.coins,2);
  assert.equal(state.owned.construction,1);
});

test('ThinkLab catalog matches all published problem levels',async()=>{
  const constants=await readFile(new URL('../../14_バグコードで学ぶ論理的思考/30_src/src/constants/index.ts',import.meta.url),'utf8');
  const files=[...constants.matchAll(/'problems\/([^']+)\.json'/g)].map(match=>match[1]);
  assert.equal(files.length,Object.keys(THINKLAB_REWARDS).length);
  for(const file of files){
    const problem=JSON.parse(await readFile(new URL(`../../14_バグコードで学ぶ論理的思考/30_src/public/problems/${file}.json`,import.meta.url),'utf8'));
    assert.equal(THINKLAB_REWARDS[problem.id],{beginner:1,intermediate:2,advanced:3}[problem.level]);
  }
});

test('ThinkLab pays only the first complete clear of each known problem, across days',()=>{
  let state=initialGacha(first);
  for(const action of [{type:'reward',id:'think-lab-from-buggy-code',correct:5,count:5},{type:'problem-reward',id:'think-lab-from-buggy-code',problem:'unknown',completed:true},{type:'problem-reward',id:'think-lab-from-buggy-code',problem:'syntax_error',completed:false}])state=changeGacha(state,action,first).state;
  assert.equal(state.coins,2);
  for(const problem of ['syntax_error','callback_bug','chained_errors']){
    state=step(state,'problem-reward',first,{id:'think-lab-from-buggy-code',problem,completed:true}).state;
    state=step(state,'problem-reward',tomorrow,{id:'think-lab-from-buggy-code',problem,completed:true}).state;
  }
  assert.equal(state.coins,8);assert.equal(state.thinkLabRewards.length,3);
  assert.match(workbookRewardInfo(state,'think-lab-from-buggy-code',tomorrow).status,/3\/31問/);
});

test('chapter rewards grant ten once per chapter across days, retaining legacy saves and daily rewards',()=>{
  let state=initialGacha(first);
  for(const id of Object.keys(REWARD_CHAPTERS)){
    state=step(state,'reward',first,{id,correct:5,count:5}).state;
    state=step(state,'chapter-reward',first,{id,chapter:'unknown',completed:true}).state;
    state=step(state,'chapter-reward',first,{id,chapter:REWARD_CHAPTERS[id][0],completed:false}).state;
  }
  assert.equal(state.coins,2);
  for(const [id,chapters] of Object.entries(REWARD_CHAPTERS)){
    for(const chapter of chapters){
      state=step(state,'chapter-reward',first,{id,chapter,completed:true}).state;
      state=step(state,'chapter-reward',tomorrow,{id,chapter,completed:true}).state;
    }
    const info=workbookRewardInfo(state,id,tomorrow);assert(info.received);assert.match(info.status,/全章獲得済み/);assert.doesNotMatch(info.detail,/明日/);
  }
  assert.equal(state.coins,72);
  state=step(state,'reward',first,{id:'shiten-drill',correct:3,count:5}).state;assert.equal(state.coins,73);
});

test('concurrent chapter claims serialize; failed saves leave rewards available',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first};
  const action={type:'chapter-reward',id:'report-drill',chapter:'watermark',completed:true};
  await Promise.all(Array.from({length:8},()=>transactGacha(action,options)));
  assert.equal(readGacha(storage).coins,12);
  const previous=storage.getItem(GACHA_KEY),write=storage.setItem;
  storage.setItem=()=>{throw Error('quota');};
  await assert.rejects(transactGacha({...action,chapter:'approval-button'},options));assert.equal(storage.getItem(GACHA_KEY),previous);
  storage.setItem=write;await transactGacha({...action,chapter:'approval-button'},options);assert.equal(readGacha(storage).coins,22);
  const info=workbookRewardInfo(readGacha(storage),'report-drill',tomorrow);assert.equal(info.received,false);assert.match(info.status,/2\/3章/);
});
test('carryover, login line once per day, no unviewed line carried forward',()=>{
  let state=step(initialGacha(first),'open').state;
  state=step(state,'visit',tomorrow).state;
  assert.equal(state.coins,3);
  const open=step(state,'open',tomorrow);assert.equal(open.result.bonus,true);
  assert.equal(step(open.state,'open',tomorrow).result.bonus,false);
  const later=new Date(2026,11,10);
  assert.equal(step(state,'open',later).result.bonus,false);
  state.coins=101;assert.equal(step(state,'open',tomorrow).result.bonus,true);
});
test('duplicates, weighted tiers, completion and continuing after completion',()=>{
  let state=initialGacha(first);state.coins=(PRIZES.length+5)*3;
  state=step(state,'draw').state;
  const duplicate=step(state,'draw');assert.equal(duplicate.result.first,false);assert.equal(duplicate.state.owned.construction,2);
  state=duplicate.state;
  let start=0;
  for(const tier of RARITIES){
    const pool=PRIZES.filter(prize=>prize.rarity===tier.id);
    for(let index=0;index<pool.length;index++)state=step(state,'draw',first,{},()=>start+tier.rate*(index+.5)/pool.length).state;
    start+=tier.rate;
  }
  assert.equal(Object.keys(state.owned).length,PRIZES.length);
  assert.equal(step(state,'draw').state.history.length,PRIZES.length+3);
});
test('failed persistence leaves coins, collection and history unchanged',async()=>{
  const storage=memory(),locks=serialLock();
  await transactGacha({type:'reward',id:'design-layer-drill',correct:3,count:5},{storage,locks,date:first});
  const before=storage.getItem(GACHA_KEY);
  storage.setItem=()=>{throw Error('quota');};
  await assert.rejects(transactGacha({type:'draw'},{storage,locks,date:first}));
  assert.equal(storage.getItem(GACHA_KEY),before);
});
test('concurrent tabs serialize rewards, login, spending and persisted restore',async()=>{
  const storage=memory(),locks=serialLock(),options={storage,locks,date:first};
  await Promise.all(Array.from({length:10},()=>transactGacha({type:'reward',id:'design-layer-drill',correct:3,count:5},options)));
  assert.equal(readGacha(storage).coins,3);
  const draws=await Promise.allSettled(Array.from({length:10},()=>transactGacha({type:'draw'},options)));
  assert.equal(draws.filter(result=>result.status==='fulfilled').length,1);
  assert.equal(readGacha(storage).coins,0);assert.equal(readGacha(storage).history.length,1);
  await Promise.all(Array.from({length:5},()=>transactGacha({type:'visit'},{...options,date:tomorrow})));
  assert.equal(readGacha(storage).coins,1);
  assert.equal(readGacha(storage).owned.construction,1);
});
test('corrupted saves and missing lock support never overwrite a saved balance',async()=>{
  const storage=memory();storage.setItem(GACHA_KEY,'broken');
  await assert.rejects(transactGacha({type:'visit'},{storage,locks:serialLock()}));
  assert.equal(storage.getItem(GACHA_KEY),'broken');
  await assert.rejects(transactGacha({type:'draw'},{storage,locks:{}}));
});
