import test from 'node:test';
import assert from 'node:assert/strict';
import {lightingAt,parsePreviewDate,initialTime} from '../../docs/town/scripts/time.js';
import {clockAngles} from '../../docs/town/scripts/clocks.js';
import {actorVisibility} from '../../docs/town/scripts/traffic.js';

const at=(hour,minute=0,second=0)=>new Date(2026,11,1,hour,minute,second);
const channels=hex=>[16,8,0].map(shift=>(hex>>shift)&255);

test('period labels follow the device-local clock at every boundary',()=>{
  for(const [hour,minute,id]of [[0,0,'deep'],[4,59,'deep'],[5,0,'morning'],[8,59,'morning'],
    [9,0,'day'],[15,59,'day'],[16,0,'evening'],[18,59,'evening'],[19,0,'night'],[23,59,'night']]){
    assert.equal(lightingAt(at(hour,minute)).id,id);
  }
});

test('sky and lighting are continuous across boundaries, including midnight',()=>{
  for(const boundary of [0,5,9,16,19]){
    const before=at(boundary);before.setSeconds(-1);
    const left=lightingAt(before),right=lightingAt(at(boundary));
    for(const key of ['sky','skyLight','groundLight','sun']){
      assert(channels(left[key]).every((value,index)=>Math.abs(value-channels(right[key])[index])<=2));
    }
    for(const key of ['sunPower','ambient','sunX','sunY','night','cars','people','shadow']){
      assert(Math.abs(left[key]-right[key])<.1);
    }
  }
});

test('daylight and late night have bounded intensities and different traffic targets',()=>{
  const day=lightingAt(at(12)),deep=lightingAt(at(3));
  assert.equal(day.night,0);assert.equal(deep.night,1);
  assert(deep.cars<day.cars);assert(deep.people<day.people);
  for(let minute=0;minute<24*60;minute++){
    const state=lightingAt(at(Math.floor(minute/60),minute%60));
    assert(state.ambient>0&&state.sunPower>=0);
    assert(state.night>=0&&state.night<=1);
    assert(state.cars>0&&state.cars<=1&&state.people>0&&state.people<=1);
  }
});

test('preview dates validate calendar days and time components',()=>{
  assert(parsePreviewDate('2026-12-01T20:30'));
  assert(parsePreviewDate('2024-02-29T05:00:15+09:00'));
  for(const invalid of [null,'','2026-02-29T12:00','2026-11-31T12:00','2026-12-01T24:00',
    '2026-12-01T12:60','2026-12-01T12:00:60','2026-12-01','<script>'])assert.equal(parsePreviewDate(invalid),null);
});

test('production ignores date overrides; debug previews are explicit and invalid input falls back',()=>{
  const device=at(12,34);
  assert.equal(initialTime('?at=2026-12-01T20:30',device).source,'device');
  assert.equal(initialTime('?debug=0&at=2026-12-01T20:30',device).date,device);
  const preview=initialTime('?debug=1&at=2026-12-01T20:30',device);
  assert.equal(preview.source,'debug');assert.equal(preview.date.getHours(),20);
  assert.equal(initialTime('?debug=1&at=bad',device).source,'device');
});

test('analog hands show the same local hour and minute, with continuous hour position',()=>{
  const angles=clockAngles(at(15,30));
  assert(Math.abs(angles.hour-(-3.5*Math.PI/6))<1e-10);
  assert(Math.abs(angles.minute+Math.PI)<1e-10);
  assert(Math.abs(clockAngles(at(12)).hour)<1e-10);
  assert(Math.abs(clockAngles(at(23,59)).hour-clockAngles(at(11,59)).hour)<1e-10);
});

test('population changes do not make initialized actors appear or disappear inside the camera view',()=>{
  assert.equal(actorVisibility(true,false,true,true),true);
  assert.equal(actorVisibility(false,true,true,true),false);
  assert.equal(actorVisibility(true,false,true,false),false);
  assert.equal(actorVisibility(false,true,true,false),true);
  assert.equal(actorVisibility(true,false,false,true),false);
});
