import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateCalendar,parseDay,dayKey,calendarSnapshot,monthDays,occurrences} from '../../docs/town/scripts/calendar.js';
const data=validateCalendar(JSON.parse(readFileSync(new URL('../../docs/town/data/events.json',import.meta.url),'utf8')));
const at=value=>new Date(value);
const active=value=>calendarSnapshot(data,at(value)).active.map(item=>item.id).sort();
const event=schedule=>({id:'test',title:'Test',description:'Test event',kind:'special',schedule});
test('winter and new year use inclusive local all-day boundaries',()=>{
  assert.deepEqual(active('2026-11-30T23:59:59'),['autumn-colors']);
  assert.deepEqual(active('2026-12-01T00:00:00'),['winter-lights']);
  assert.deepEqual(active('2026-12-25T23:59:59'),['winter-lights']);
  assert.deepEqual(active('2026-12-26T00:00:00'),[]);
  assert.deepEqual(active('2027-01-01T00:00:00'),['new-year']);
  assert.deepEqual(active('2027-01-07T23:59:59'),['new-year']);
  assert.deepEqual(active('2027-01-08T00:00:00'),[]);
});
test('weekly market starts at nine and ends at noon on Sunday only',()=>{
  assert.deepEqual(active('2026-12-06T08:59:59'),['winter-lights']);
  assert.deepEqual(active('2026-12-06T09:00:00'),['sunday-market','winter-lights']);
  assert.deepEqual(active('2026-12-06T11:59:59'),['sunday-market','winter-lights']);
  assert.deepEqual(active('2026-12-06T12:00:00'),['winter-lights']);
  assert.deepEqual(active('2026-12-07T10:00:00'),['winter-lights']);
});
test('cross-year annual events and overnight weekly events overlap both days',()=>{
  const cross=event({type:'annual',start:'12-28',end:'01-03'});
  assert.equal(occurrences(cross,parseDay('2027-01-01'),parseDay('2027-01-02')).length,1);
  const overnight=event({type:'weekly',weekday:6,start:'23:00',end:'02:00'});
  const result=occurrences(overnight,parseDay('2026-12-06'),parseDay('2026-12-07'));
  assert.equal(result.length,1);assert.equal(dayKey(result[0].start),'2026-12-05');assert.equal(result[0].end.getHours(),2);
});
test('one-off dates and leap day yearly events remain strict',()=>{
  assert.equal(parseDay('2026-02-29'),null);assert.equal(dayKey(parseDay('2028-02-29')),'2028-02-29');
  const leap=event({type:'annual',start:'02-29',end:'02-29'});
  assert.equal(occurrences(leap,parseDay('2026-01-01'),parseDay('2027-01-01')).length,0);
  assert.equal(occurrences(leap,parseDay('2028-02-01'),parseDay('2028-03-01')).length,1);
  const once=event({type:'once',start:'2026-12-05',end:'2026-12-06'});
  assert.equal(occurrences(once,parseDay('2026-12-06'),parseDay('2026-12-07')).length,1);
  assert.equal(occurrences(once,parseDay('2027-12-05'),parseDay('2027-12-07')).length,0);
});
test('calendar month and upcoming event order survive year rollover',()=>{
  assert.equal(monthDays(data,parseDay('2026-12-01')).length,31);
  assert.equal(monthDays(data,parseDay('2028-02-01')).length,29);
  const upcoming=calendarSnapshot(data,at('2026-12-26T15:00')).upcoming;
  assert.deepEqual(upcoming.map(item=>item.id),['sunday-market','new-year','spring-blossoms']);
  assert.equal(new Set(upcoming.map(item=>item.id)).size,upcoming.length);
});
test('bad entries are isolated and arbitrary model paths and hrefs are discarded',()=>{
  const valid=event({type:'once',start:'2026-12-01',end:'2026-12-01'});
  const result=validateCalendar({version:1,events:[valid,{...valid},{...valid,id:'bad',model:'https://example.com/x.js'}],updates:[
    {id:'news',title:'News',description:'Text',date:'2026-12-01',kind:'release',workbook:'design-layer-drill',href:'javascript:alert(1)'},
    {id:'bad-date',title:'Invalid',description:'Bad',date:'2026-02-29',kind:'update'}]});
  assert.equal(result.events.length,1);assert.equal(result.updates.length,1);assert.equal(result.errors.length,3);
  assert.equal(result.updates[0].href,undefined);
  assert.equal(monthDays(result,parseDay('2026-12-01'))[0].updates.length,1);
  assert.throws(()=>validateCalendar({version:2,events:[],updates:[]}));
});
test('spring and autumn stay inside their dates and coexist with the weekly market',()=>{
  assert.deepEqual(active('2027-03-31T23:59:59'),[]);
  assert.deepEqual(active('2027-04-01T00:00:00'),['spring-blossoms']);
  assert.deepEqual(active('2027-04-04T10:00:00'),['spring-blossoms','sunday-market']);
  assert.deepEqual(active('2027-04-20T23:59:59'),['spring-blossoms']);
  assert.deepEqual(active('2027-04-21T00:00:00'),[]);
  assert.deepEqual(active('2027-11-01T00:00:00'),['autumn-colors']);
  assert.deepEqual(active('2027-11-30T23:59:59'),['autumn-colors']);
  assert.equal(data.errors.length,0);
});
