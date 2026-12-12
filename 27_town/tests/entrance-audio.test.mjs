import test from 'node:test';
import assert from 'node:assert/strict';
import {createEntranceAudio} from '../src/scripts/audio/entrance-audio.js';

function setup(){const sounds=[],stops=[];return {sounds,stops,controller:createEntranceAudio({effect:(name,options)=>sounds.push({name,...options}),stopEffects:group=>stops.push(group)})};}
test('door and three footsteps follow entry, then close once during the fade',()=>{
  const {controller,sounds}=setup();controller.start('enter');
  for(const progress of [0,.08,.1,.38,.4,.68,.8,1])controller.update({phase:'zoom',progress});
  controller.update({phase:'fade',progress:1});controller.update({phase:'fade',progress:1});controller.stop(true);
  assert.deepEqual(sounds.map(sound=>sound.name),['door_open','footstep_a','footstep_b','footstep_a','door_close']);
  assert.equal(sounds[3].gain,.7);
  assert.equal(controller.snapshot(),null);
});
test('cancel stops walking sounds and closes the door without leaving queued steps',()=>{
  const {controller,sounds,stops}=setup();controller.start('enter');controller.update({phase:'zoom',progress:.1});controller.stop(true);
  controller.update({phase:'zoom',progress:.7});
  assert.deepEqual(sounds.map(sound=>sound.name),['door_open','footstep_a','door_close']);
  assert(stops.includes('entrance-steps'));assert(stops.includes('entrance-door'));
});
test('a delayed frame produces one current step instead of a backlog',()=>{
  const {controller,sounds}=setup();controller.start('enter',false);controller.update({phase:'zoom',progress:.8});controller.update({phase:'zoom',progress:.9});controller.stop(true);
  assert.deepEqual(sounds.map(sound=>sound.name),['footstep_a']);
});
test('returning guide gets closing sound only after the door starts to close',()=>{
  const {controller,sounds}=setup();controller.start('exit');controller.update({phase:'exit',progress:.4,closing:0});
  assert(!sounds.some(sound=>sound.name==='door_close'));
  controller.update({phase:'exit',progress:.7,closing:.5});controller.update({phase:'exit',progress:1,closing:1});
  assert.equal(sounds.filter(sound=>sound.name==='door_close').length,1);
});
