import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JOB_COLLECTION_KEY as key, PICKUP_INTERVAL, acquireJob, bonusPool, bonusRarity, createJobTransactions,
  drawPickup, jobAvailability, readJobCollection} from '../src/scripts/job-collection.js';

const {JOBS:jobs} = JSON.parse(readFileSync(new URL('../src/data/workbooks-town-jobs-2026-v3.json',import.meta.url),'utf8'));
const sunday = Date.parse('2026-12-20T00:00:00+09:00');
const first = () => 0;
function storage() {
  return {value:null,
    getItem(name) { assert.equal(name,key); return this.value; },
    setItem(name,value) { assert.equal(name,key); this.value=value; }
  };
}
const empty = () => readJobCollection(storage());
const all = () => ({...empty(),countsById:Object.fromEntries(jobs.map(job=>[job.id,1]))});

test('all 54 cards retain unique IDs, valid links, correct weights and probabilities', () => {
  assert.equal(jobs.length,54);
  assert.equal(new Set(jobs.map(job=>job.id)).size,54);
  assert.equal(new Set(jobs.map(job=>job.no)).size,54);
  const names = new Set(jobs.map(job=>job.name));
  const total = jobs.reduce((sum,job)=>sum+job.drawWeight,0);
  let boundary = 0;
  for (const job of jobs) {
    const people = Math.round(job.v.workers*10000);
    assert(job.related.every(name=>names.has(name)));
    assert.equal(job.rarity,1+[500000,200000,50000,10000].filter(min=>people<min).length);
    assert(job.drawWeight>0 && Number.isInteger(job.drawWeight));
    assert.equal(job.drawWeight,Math.round(Math.sqrt(people)*1000));
    assert(Math.abs(job.drawPercent - job.drawWeight/total*100)<1e-8);
    assert.equal(drawPickup(jobs,()=>(boundary+.01)/total),job);
    boundary+=job.drawWeight;
    assert.equal(drawPickup(jobs,()=>(boundary-.01)/total),job);
  }
  assert.deepEqual([1,2,3,4,5].map(star=>jobs.filter(job=>job.rarity===star).length),[6,11,22,12,3]);
  assert(Math.abs(jobs.reduce((sum,job)=>sum+job.drawPercent,0)-100)<1e-6);
  assert.equal(drawPickup([{drawWeight:1},{drawWeight:3}],()=>.25).drawWeight,3);
  assert.equal(drawPickup(jobs,first),jobs[0]);
  assert.equal(drawPickup(jobs,()=>1-Number.EPSILON),jobs.at(-1));
});

test('pickup waits six hours from the last successful pickup, without stockpiling', () => {
  const nextPickup = sunday + 6 * 60 * 60 * 1000;
  const picked = acquireJob(jobs,empty(),'pickup',sunday,first);
  assert.equal(picked.copies,1);
  assert.equal(jobAvailability(picked.state,nextPickup-1).pickup,false);
  assert.equal(jobAvailability(picked.state,nextPickup).pickup,true);
  const later = sunday+10*PICKUP_INTERVAL;
  const again = acquireJob(jobs,picked.state,'pickup',later,first);
  assert.equal(again.copies,2);
  assert.equal(again.state.lastPickupAtMs,later);
  assert.equal(acquireJob(jobs,again.state,'pickup',later,first),null);
});

test('Sunday boundaries use JST and each source has its own cooldown in either order', () => {
  const monday = sunday+24*60*60*1000;
  assert(!jobAvailability(empty(),sunday-1).sunday);
  assert(jobAvailability(empty(),sunday).bonus);
  assert(jobAvailability(empty(),monday-1).bonus);
  assert(!jobAvailability(empty(),monday).sunday);
  assert(jobAvailability(empty(),sunday).nextMidnight===monday);
  for (const [a,b] of [['pickup','bonus'],['bonus','pickup']]) {
    const start = acquireJob(jobs,empty(),a,sunday,first);
    const end = acquireJob(jobs,start.state,b,sunday,first);
    assert(end);
    assert.equal(end.state.lastPickupAtMs,sunday);
    assert.equal(end.state.lastBonusDateJst,'2026-12-20');
    assert.deepEqual(jobAvailability(end.state,sunday),{sunday:true,pickup:false,bonus:false,
      nextMidnight:monday,nextPickup:sunday+PICKUP_INTERVAL,dateJst:'2026-12-20'});
    assert(jobAvailability(end.state,sunday+7*(monday-sunday)).bonus);
  }
});

test('Sunday pools unlock by collected copies and prefer eligible new rare cards', () => {
  for (const [total,ceiling] of [[0,2],[4,2],[5,3],[14,3],[15,4],[29,4],[30,5]]) {
    assert.equal(bonusRarity(total),ceiling);
    const state = {...empty(),countsById:{[jobs[0].id]:total}};
    const expected = jobs.filter(job=>job.id!==jobs[0].id && job.rarity<=ceiling && (ceiling<4 || job.rarity>=4));
    assert.deepEqual(bonusPool(jobs,state),expected);
    assert.equal(acquireJob(jobs,state,'bonus',sunday,()=>.999999).job,expected.at(-1));
  }
  const ownedRare = {...empty(),countsById:Object.fromEntries(jobs.filter(job=>job.rarity>=4).map(job=>[job.id,2]))};
  assert.deepEqual(bonusPool(jobs,ownedRare),jobs.filter(job=>job.rarity<=3));
  const sample = jobs.filter(job=>job.rarity===2).slice(0,1).concat(jobs.find(job=>job.rarity===5));
  assert.deepEqual(bonusPool(sample,{...empty(),countsById:{[sample[0].id]:1}}),sample.slice(0,1));
  const almost = all();
  delete almost.countsById[jobs[0].id];
  assert.deepEqual(bonusPool(jobs,almost),[jobs[0]]);
  const completed = acquireJob(jobs,almost,'bonus',sunday,first);
  assert.equal(completed.completed,true);
  assert.equal(completed.state.completedAtMs,sunday);
  assert.deepEqual(bonusPool(jobs,completed.state),jobs.filter(job=>job.rarity>=4));
  assert.deepEqual(bonusPool([jobs[0]],completed.state),[jobs[0]]);
  assert.equal(acquireJob(jobs,completed.state,'pickup',sunday,first).completed,false);
});

test('claims serialize across tabs, reread storage, and ignore repeat clicks',async () => {
  const store = storage();
  store.value = JSON.stringify({...empty(),countsById:{'old-job':2}});
  let tail = Promise.resolve();
  const locks = {request(name,action) { assert.equal(name,key); return tail=tail.then(action); }};
  const newTab = () => createJobTransactions({storage:store,jobs,locks,now:()=>sunday,random:first});
  const a = newTab(), b = newTab();
  const [claimed,repeat,other] = await Promise.all([a('pickup'),a('pickup'),b('pickup')]);
  assert.equal(claimed.job,jobs[0]);
  assert.equal(repeat,null);
  assert.equal(other,null);
  assert.equal((await b('bonus')).copies,1);
  const saved = readJobCollection(store);
  assert.equal(saved.countsById[jobs[0].id],1);
  assert.equal(saved.countsById['old-job'],2);
  assert.equal(await newTab()('bonus'),null);
});

test('corrupt saves and write failures never spend a claim',async () => {
  const store = storage();
  const claim = createJobTransactions({storage:store,jobs,locks:null,now:()=>sunday,random:first});
  store.value = '{';
  await assert.rejects(claim('pickup'));
  assert.equal(store.value,'{');
  store.value = null;
  store.setItem = () => { throw Error('quota'); };
  await assert.rejects(claim('pickup'));
  assert(jobAvailability(readJobCollection(store),sunday).pickup);
});
