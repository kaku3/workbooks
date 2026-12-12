import test from 'node:test';
import assert from 'node:assert/strict';
import {trainAudioMix} from '../src/scripts/audio/train-audio.js';
import {AUDIO_CONFIG} from '../src/scripts/audio/audio-config.js';

test('rolling audio follows the train distance and stops when the train stops',()=>{
  const {near,far,cruiseSpeed}=AUDIO_CONFIG.train;
  assert.equal(trainAudioMix(near,cruiseSpeed).gain,1);
  assert.equal(trainAudioMix(far,cruiseSpeed).gain,0);
  assert.equal(trainAudioMix(near,0).gain,0);
  assert.equal(trainAudioMix((near+far)/2,cruiseSpeed).gain,.5);
  const slow=trainAudioMix(near,cruiseSpeed/2),fast=trainAudioMix(near,cruiseSpeed);
  assert(slow.gain<fast.gain&&slow.rate<fast.rate);
  assert.equal(trainAudioMix(near,cruiseSpeed,true).gain,0);
  assert.equal(trainAudioMix(Infinity,cruiseSpeed).gain,0);
  assert.equal(trainAudioMix(near,NaN).gain,0);
});

test('audio falloff has no abrupt edge when the train passes out of range',()=>{
  const {far,cruiseSpeed}=AUDIO_CONFIG.train;
  assert(trainAudioMix(far-.1,cruiseSpeed).gain<.001);
  assert.equal(trainAudioMix(far+.1,cruiseSpeed).gain,0);
});
