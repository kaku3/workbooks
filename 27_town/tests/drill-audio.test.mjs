import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrillPlaylist,PLAYLIST_KEY} from '../src/scripts/audio/drill-playlist.js';
import {DRILL_PROFILES,PLAYLISTS} from '../src/scripts/audio/drill-profiles.js';
import {SOUND_EVENTS} from '../src/scripts/audio/sound-events.js';
test('shuffle bags visit every song exactly once, including cycle boundaries and navigation',()=>{
 const saved=new Map(),storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
 let playlist=createDrillPlaylist({storage,random:()=>.2}),previous=null;
 for(let round=0;round<30;round++){
  const cycle=[];
  for(let i=0;i<3;i++){
   playlist=createDrillPlaylist({storage,random:()=>.2});
   const id=playlist.next('atelier',PLAYLISTS.atelier);assert.notEqual(id,previous);previous=id;cycle.push(id);
  }
  assert.equal(new Set(cycle).size,3);
 }
 assert.ok(saved.has(PLAYLIST_KEY));
});
test('bad or denied storage, missing tracks and one-song playlists remain usable',()=>{
 for(const storage of [undefined,{getItem(){throw Error();},setItem(){throw Error();}},{getItem:()=>'{"atelier":{"bag":["missing","atelier_01","atelier_01"]}}',setItem(){}}]){
  const p=createDrillPlaylist({storage});assert.equal(p.next('atelier',['atelier_01']),'atelier_01');assert.equal(p.next('atelier',['atelier_01']),'atelier_01');assert.equal(p.next('cafe',[]),null);
 }
});
test('only five workbook IDs use place music; legacy games retain their own sound',()=>{
 assert.deepEqual(Object.entries(DRILL_PROFILES).filter(([,p])=>p).map(([id])=>id).sort(),['design-layer-drill','jyunban-drill','organize-drill','shiten-drill','zukai-drill'].sort());
 assert.equal(DRILL_PROFILES['clearer-explanation-drill'],null);assert.equal(DRILL_PROFILES['design-block-drill'],null);assert.equal(DRILL_PROFILES['report-drill'],null);
 assert.equal(Object.hasOwn(DRILL_PROFILES,'think-lab-from-buggy-code'),false);assert.equal(Object.hasOwn(DRILL_PROFILES,'it-business-mail-typing'),false);
 assert.equal(SOUND_EVENTS['answer.correct'],'answer_correct');assert.equal(SOUND_EVENTS['answer.incorrect'],'answer_incorrect');assert.equal(SOUND_EVENTS['answer.skip'],null);assert.equal(SOUND_EVENTS['coin.received'],undefined);
});
