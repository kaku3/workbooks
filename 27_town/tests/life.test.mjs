import test from 'node:test';
import assert from 'node:assert/strict';
import {parkLifeAt,wardrobeAt} from '../../docs/town/scripts/life.js';
const at=value=>new Date('2027-01-04T'+value);
test('lunch is only present from noon until fourteen',()=>{
  assert.equal(parkLifeAt(at('11:59')).lunch,false);
  assert.equal(parkLifeAt(at('12:00')).lunch,true);
  assert.equal(parkLifeAt(at('13:59')).lunch,true);
  assert.equal(parkLifeAt(at('14:00')).lunch,false);
});
test('park population follows local opening, daylight and quiet hours',()=>{
  for(const [hour,seated,walking] of [['04:59',0,false],['05:00',1,true],['09:00',2,true],['16:59',2,true],
    ['17:00',1,true],['19:00',1,false],['21:59',1,false],['22:00',0,false]]){
    const life=parkLifeAt(at(hour));assert.equal(life.seated,seated,hour);assert.equal(life.walking,walking,hour);
  }
});
test('wardrobe handles all twelve months and the December to January boundary',()=>{
  const expected=['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'];
  for(let month=1;month<=12;month++){
    const outfit=wardrobeAt(new Date(2027,month-1,1));assert.equal(outfit.id,expected[month-1]);
    assert.equal(outfit.scarf,outfit.id==='winter');assert(Number.isInteger(outfit.coat));
  }
  assert.equal(wardrobeAt(new Date(2026,11,31)).id,wardrobeAt(new Date(2027,0,1)).id);
});
