import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceVehicle} from '../../docs/town/scripts/vehicle-motion.js';
import {coffeeLift,alleyCatPose,terraceOpen,walkingLane} from '../../docs/town/scripts/life.js';
test('car and longer bus both stop their noses before red and yellow crossings',()=>{
  for(const halfLength of [1.05,2.35])for(const direction of [-1,1])for(const signal of [1,2]){
    const x=advanceVehicle(-direction*10,direction,20,signal,[0],halfLength);
    assert(Math.abs(x+direction*halfLength+direction*1.45)<1e-9);
    assert.equal(advanceVehicle(x,direction,1,signal,[0],halfLength),x);
  }
});
test('green lights and vehicles already committed to the crossing can clear it',()=>{
  assert.equal(advanceVehicle(-10,1,20,0,[0],2.35),10);
  assert.equal(advanceVehicle(-3,1,1,2,[0],2.35),-2);
});
test('following distance accounts for the length of both leading and following vehicles',()=>{
  for(const follower of [1.05,2.35])for(const leader of [1.05,2.35])for(const direction of [-1,1]){
    const x=advanceVehicle(0,direction,20,0,[],follower,10,leader);
    assert(Math.abs(Math.abs(x)-(10-follower-leader-.9))<1e-9);
    assert.equal(advanceVehicle(0,direction,5,0,[],follower,follower+leader,leader),0);
  }
});
test('cat patrol reverses without teleporting and pauses at both ends',()=>{
  for(const boundary of [0,12,16,28,32])assert(Math.abs(alleyCatPose(boundary-.0001).z-alleyCatPose(boundary+.0001).z)<.001);
  assert.equal(alleyCatPose(13).moving,false);assert.equal(alleyCatPose(29).moving,false);
  assert.equal(alleyCatPose(6).direction,1);assert.equal(alleyCatPose(20).direction,-1);
  for(let t=0;t<64;t+=.1){const pose=alleyCatPose(t);assert(pose.z>=-4.4&&pose.z<=2.351);}
});
test('coffee cup lifts, holds and returns smoothly; terrace is occupied only by day',()=>{
  assert.equal(coffeeLift(0),0);assert.equal(coffeeLift(6),0);assert.equal(coffeeLift(7),1);assert.equal(coffeeLift(8),1);assert.equal(coffeeLift(10),0);
  for(const boundary of [0,6,7,9,10,12])assert(Math.abs(coffeeLift(boundary-.0001)-coffeeLift(boundary+.0001))<.001);
  for(const [hour,open] of [['08:59',false],['09:00',true],['18:59',true],['19:00',false]])assert.equal(terraceOpen(new Date('2027-07-05T'+hour)),open);
});
test('guide and pedestrians pass behind terrace furniture without lane jumps',()=>{
  for(const lane of [3.05,3.65,4.15]){
    assert.equal(walkingLane(24,lane),3.05);assert.equal(walkingLane(0,lane),lane);
    for(const boundary of [18,20,28,30])assert(Math.abs(walkingLane(boundary-.0001,lane)-walkingLane(boundary+.0001,lane))<.001);
  }
});
