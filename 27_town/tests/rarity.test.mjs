import test from 'node:test';
import assert from 'node:assert/strict';
import {PRIZES,RARITIES,selectPrize} from '../src/scripts/prize-catalog.js';
import {changeGacha,initialGacha} from '../src/scripts/gacha-state.js';
test('rarity rates total 100%, every prize has one tier, effects increase with rarity',()=>{
  assert.equal(RARITIES.reduce((sum,tier)=>sum+tier.rate,0),1);
  assert.deepEqual(RARITIES.map(tier=>PRIZES.filter(prize=>prize.rarity===tier.id).length),[12,10,6,2]);
  for(let i=1;i<RARITIES.length;i++){
    assert(RARITIES[i].duration>RARITIES[i-1].duration);assert(RARITIES[i].sparkles>RARITIES[i-1].sparkles);
  }
});
test('stratified uniform rolls match tier rates and each prize probability exactly',()=>{
  const frequencies=new Map(PRIZES.map(prize=>[prize.id,0])),samples=120000;
  for(let i=0;i<samples;i++){const prize=selectPrize((i+.5)/samples);frequencies.set(prize.id,frequencies.get(prize.id)+1);}
  for(const tier of RARITIES){const pool=PRIZES.filter(prize=>prize.rarity===tier.id);
    for(const prize of pool)assert.equal(frequencies.get(prize.id),samples*tier.rate/pool.length,prize.id);
  }
  assert.equal(selectPrize(.60).rarity,'R');assert.equal(selectPrize(.85).rarity,'SR');assert.equal(selectPrize(.97).rarity,'SSR');
  for(const roll of [0,1,-1,NaN,Infinity])assert(PRIZES.includes(selectPrize(roll)));
});
test('first draw stays guaranteed; old history without rarity keeps ownership and uses weighted draws',()=>{
  const state=initialGacha();state.coins=9;
  const first=changeGacha(state,{type:'draw'},new Date(),()=>.99);
  assert.equal(first.result.id,'construction');assert.equal(first.result.rarity,'N');
  delete first.state.history[0].rarity;
  const second=changeGacha(first.state,{type:'draw'},new Date(),()=>.99);
  assert.equal(second.result.rarity,'SSR');assert.equal(second.state.owned.construction,1);
  const third=changeGacha(second.state,{type:'draw'},new Date(),()=>.99);
  assert.equal(third.result.first,false);assert.equal(third.result.count,2);assert.equal(third.state.coins,0);
});
