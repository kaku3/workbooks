import test from 'node:test';
import assert from 'node:assert/strict';
import {beginVisit,acknowledgeWelcome,DAILY_KEY,DEPARTURE_KEY,VIEW_KEY,saveDeparture,takeDeparture,readView,saveView} from '../src/scripts/visit-state.js';
import {recentOpens,rememberOpen,recentWorkbooks,compactDate,RECENT_KEY} from '../src/scripts/progress-history.js';
import {readLowPower,QUALITY_KEY} from '../src/scripts/settings.js';
import {contentBaseFor} from '../src/scripts/content-base.js';
import {LEFT_EDGE} from '../src/scripts/movement.js';
const store=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};};
const date=(day,hour=12)=>new Date(2026,11,day,hour);
test('shared content paths work with direct Live Server sources and hosted town paths',()=>{
  for(const [moduleURL,expected] of [
    ['https://127.0.0.1:5501/27_town/src/scripts/data.js','https://127.0.0.1:5501/docs/'],
    ['http://localhost:5500/workbooks/27_town/src/scripts/data.js','http://localhost:5500/workbooks/docs/'],
    ['https://kaku3.github.io/workbooks/town/scripts/data.js','https://kaku3.github.io/workbooks/'],
    ['http://localhost:5500/docs/town/scripts/data.js','http://localhost:5500/docs/']
  ])assert.equal(contentBaseFor(moduleURL).href,expected);
});
test('first arrival stays in the street; every ordinary revisit opens gacha, while workbook returns restore',()=>{
  const storage=store();
  assert.deepEqual(beginVisit(storage,date(6)),{first:true,welcomePending:true,autoGacha:false,today:'2026-12-06'});
  assert.deepEqual(beginVisit(storage,date(6,23)),{first:false,welcomePending:true,autoGacha:false,today:'2026-12-06'});
  acknowledgeWelcome(storage);
  assert.equal(beginVisit(storage,date(6,23)).autoGacha,true);
  assert.equal(beginVisit(storage,date(7,0)).autoGacha,true);
  assert.equal(beginVisit(storage,date(7)).autoGacha,true);
  assert.equal(beginVisit(storage,date(8),true).autoGacha,false);
  assert.equal(beginVisit(storage,date(8)).autoGacha,true);
  assert.equal(JSON.parse(storage.getItem(DAILY_KEY)).day,'2026-12-08');
});
test('existing visit timestamps migrate without relying on 3D or mutating speech history',()=>{
  const storage=store(),legacy=JSON.stringify({version:1,lastVisit:date(6).toISOString()});
  storage.setItem('workbooks-town:visit-v1',legacy);
  assert.equal(beginVisit(storage,date(7)).autoGacha,true);
  assert.equal(storage.getItem('workbooks-town:visit-v1'),legacy);
  assert.doesNotThrow(()=>beginVisit({getItem(){throw Error('denied');},setItem(){throw Error('denied');}},date(7)));
});
test('same-tab departure matches the returning workbook, ignores age and is consumed once',()=>{
  const storage=store(),ids=['a','b'],eastEdge=84;
  const view={version:1,screen:'catalog',position:26.5,catalogOpen:true,query:'設計',scroll:573,focusId:'a',day:'2026-12-06'};
  saveDeparture(storage,view,'a',ids,eastEdge);
  assert.equal(takeDeparture(storage,'b',false,ids,eastEdge),null);
  assert.deepEqual(takeDeparture(storage,'a',false,ids,eastEdge),{...view,id:'a'});
  assert.equal(takeDeparture(storage,'a',false,ids,eastEdge),null);
  saveDeparture(storage,view,'a',ids,eastEdge);
  assert.equal(takeDeparture(storage,null,false,ids,eastEdge),null);
  assert.equal(takeDeparture(storage,null,true,ids,eastEdge).scroll,573);
  saveView(storage,VIEW_KEY,{...view,position:Infinity});
  assert.equal(readView(storage,VIEW_KEY,ids,eastEdge),null);
  saveView(storage,VIEW_KEY,{...view,position:LEFT_EDGE});
  assert.equal(readView(storage,VIEW_KEY,ids,eastEdge).position,LEFT_EDGE);
  saveView(storage,VIEW_KEY,{...view,position:LEFT_EDGE-1});
  assert.equal(readView(storage,VIEW_KEY,ids,eastEdge),null);
  saveView(storage,VIEW_KEY,{...view,position:eastEdge+1});
  assert.equal(readView(storage,VIEW_KEY,ids,eastEdge),null);
  storage.setItem(DEPARTURE_KEY,'{"screen":"catalog"}');
  assert.equal(takeDeparture(storage,null,true,ids,eastEdge),null);
});
test('a single old opening migrates and merges by workbook ID without inventing play times',()=>{
  const storage=store(),ids=['a','b','c','d'];
  storage.setItem(RECENT_KEY,JSON.stringify({id:'a',openedAt:1000}));
  rememberOpen(storage,ids,'b',2000);rememberOpen(storage,ids,'a',3000);
  assert.deepEqual(recentOpens(storage,ids),[{id:'a',openedAt:3000},{id:'b',openedAt:2000}]);
  const records=[{id:'a',lastPlayed:{time:500,precision:'time'}},{id:'b',lastPlayed:null},{id:'c',lastPlayed:{time:400,precision:'time'}}];
  const recent=recentWorkbooks(records,recentOpens(storage,ids));
  assert.deepEqual(recent.map(item=>item.record.id),['a','b','c']);
  assert.equal(recent[0].date.time,500);assert.equal(recent[0].label,'最終プレイ');
  assert.equal(recent[1].date.time,2000);assert.equal(recent[1].label,'前回開いた日時');
});
test('human-readable dates use the local day and quality has a persisted fallback',()=>{
  assert.equal(compactDate({time:+date(7),precision:'time'},date(7)),'今日 12:00');
  assert.equal(compactDate({time:+date(6,21),precision:'time'},date(7)),'昨日 21:00');
  assert.equal(compactDate({time:+date(3,18),precision:'time'},date(7)),'12/3 18:00');
  const storage=store();storage.setItem(QUALITY_KEY,'true');
  assert.equal(readLowPower(storage),true);assert.equal(readLowPower(storage,'?quality=normal'),false);
  assert.equal(readLowPower(null,'?quality=low'),true);
});
