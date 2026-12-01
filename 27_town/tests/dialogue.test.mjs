import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateDialogue,matchingLines,chooseLine,recordVisit,VISIT_KEY} from '../../docs/town/scripts/dialogue.js';
const raw=JSON.parse(readFileSync(new URL('../../docs/town/data/dialogue.json',import.meta.url),'utf8'));
const lines=validateDialogue(raw);
const context={date:new Date('2026-12-06T10:00:00'),period:'day',visit:'first',events:['winter-lights'],news:false};
test('published dialogue contains valid unique entries',()=>{assert.equal(lines.length,raw.lines.length);assert.equal(new Set(lines.map(line=>line.id)).size,lines.length);});
test('conditions match real time, weekday, season and mounted events',()=>{
  const ids=matchingLines(lines,context).map(line=>line.id);
  assert(ids.includes('day-hello'));assert(ids.includes('weekend'));assert(ids.includes('winter'));assert(ids.includes('winter-tree'));
  assert(!ids.includes('night-hello'));assert(!ids.includes('market'));assert(!ids.includes('summer'));assert(!ids.includes('workbook-news'));
  const market=matchingLines(lines,{...context,events:['sunday-market'],news:true}).map(line=>line.id);
  assert(market.includes('market'));assert(market.includes('workbook-news'));assert(!market.includes('winter-tree'));
});
test('opening greets each visit type; weighted choices avoid the previous line',()=>{
  for(const visit of ['first','returning','same-day','long-away']){
    const first=chooseLine(lines,{...context,visit},null,()=>0,true);
    assert(first.when.visit.includes(visit));
    const next=chooseLine(lines,{...context,visit},first.id,()=>0,true);assert.notEqual(next.id,first.id);
  }
  const candidates=validateDialogue({version:1,lines:[{id:'a',text:'A',weight:1},{id:'b',text:'B',weight:3}]});
  assert.equal(chooseLine(candidates,context,null,()=>.2).id,'a');assert.equal(chooseLine(candidates,context,null,()=>.3).id,'b');
  assert.equal(chooseLine([],context,null),null);
});
test('visit history is local, bounded to valid past timestamps and writes only its own key',()=>{
  const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const now=new Date('2026-12-06T10:00:00');
  assert.equal(recordVisit(storage,now),'first');assert.equal(values.size,1);assert(values.has(VISIT_KEY));
  assert.equal(recordVisit(storage,new Date('2026-12-06T14:00:00'),false),'same-day');
  assert.equal(recordVisit(storage,new Date('2026-12-07T10:00:00'),false),'returning');
  assert.equal(recordVisit(storage,new Date('2027-02-01T10:00:00'),false),'long-away');
  const before=values.get(VISIT_KEY);recordVisit(storage,new Date('2030-01-01T10:00:00'),false);assert.equal(values.get(VISIT_KEY),before);
  values.set(VISIT_KEY,JSON.stringify({version:1,lastVisit:'2099-01-01T00:00:00Z'}));assert.equal(recordVisit(storage,now,false),'first');
  values.set(VISIT_KEY,'bad-json');assert.equal(recordVisit(storage,now,false),'first');
  assert.equal(recordVisit({getItem(){throw Error();},setItem(){throw Error();}},now),'first');
});
test('unknown conditions and invalid entries cannot become unconditional chatter',()=>{
  const valid={id:'good',text:'Hello',weight:1};
  assert.equal(validateDialogue({version:1,lines:[valid,{...valid},{...valid,id:'bad',when:{unknown:true}},
    {...valid,id:'empty',when:{event:[]}},{...valid,id:'invalid',when:{period:['afternoon']}},
    {...valid,id:'zero',weight:0}]}).length,1);
  assert.throws(()=>validateDialogue({version:2,lines:[]}));
});
