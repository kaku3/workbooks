import test from 'node:test';
import assert from 'node:assert/strict';
import {arrivalAt} from '../src/scripts/arrival.js';

test('train stops at the station before the guide leaves, with a brief town title',()=>{
  assert(arrivalAt(0).trainX<-20);
  assert.equal(arrivalAt(0).guide,false);
  assert.equal(arrivalAt(1).title,false);
  assert.equal(arrivalAt(2.19).arrived,false);
  assert.equal(arrivalAt(2.2).arrived,true);
  assert.equal(arrivalAt(2.2).trainX,4.65);
  assert.equal(arrivalAt(2.2).title,true);
  assert.equal(arrivalAt(2.2).guide,false);
  assert.equal(arrivalAt(3).trainX,4.65);
  assert.equal(arrivalAt(3).guide,true);
  assert.equal(arrivalAt(4.8).title,false);
  assert.equal(arrivalAt(5.3).done,true);
});

test('arrival braking is continuous and approaches rest without overshooting',()=>{
  let previous=arrivalAt(0).trainX;
  for(let t=.01;t<3;t+=.01){const value=arrivalAt(t).trainX;assert(value>=previous&&value<=4.65);previous=value;}
  assert(arrivalAt(2.2).trainX-arrivalAt(2.1).trainX<.01);
});
