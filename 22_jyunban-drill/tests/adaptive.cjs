const assert=require('node:assert/strict');
const adaptive=require('../src/js/adaptive.js');
const everyday=require('../src/data/everyday.json').problems,work=require('../src/data/problems.json').problems;
assert.equal(everyday.length,50);assert.deepEqual([1,2,3].map(level=>everyday.filter(q=>q.difficulty===level).length),[20,20,10]);
assert.equal(new Set([...work,...everyday].map(q=>q.id)).size,work.length+50);
for(const q of everyday){assert.equal(q.sentences.length,4);assert.equal(new Set(q.sentences.map(s=>s.id)).size,4);assert(q.sentences.every(s=>s.text));assert(q.explanation&&q.scene);}
let profile=adaptive.normalize(),event=0;
const answer=(correct,hintUsed=false)=>profile=adaptive.applyAnswer(profile,'everyday',{eventId:String(++event),correct,hintUsed});
answer(true);answer(true);assert.equal(profile.collections.everyday.targetLevel,1);answer(true);assert.equal(profile.collections.everyday.targetLevel,2);
answer(false);assert.equal(profile.collections.everyday.targetLevel,2);answer(false);assert.equal(profile.collections.everyday.targetLevel,1);
answer(true);answer(false);answer(true);answer(false);assert.equal(profile.collections.everyday.targetLevel,1);
answer(true);answer(true);answer(true,true);assert.equal(profile.collections.everyday.correctStreak,0);assert.equal(profile.collections.everyday.targetLevel,1);
for(let i=0;i<12;i++)answer(true);assert.equal(profile.collections.everyday.targetLevel,3);assert.equal(profile.collections.everyday.correctStreak,0);
const snapshot=JSON.stringify(profile);profile=adaptive.applyAnswer(profile,'everyday',{eventId:String(event),correct:false});assert.equal(JSON.stringify(profile),snapshot,'duplicate answer event does not change the level');
assert.equal(profile.collections.work.targetLevel,1,'collection levels remain independent');
for(let i=0;i<8;i++)answer(false,true);assert.equal(profile.collections.everyday.targetLevel,1);assert.equal(profile.collections.everyday.wrongStreak,0);
const used=[],levels=[];profile=adaptive.normalize();
for(const [index,correct] of [true,true,true,false,false,true,true,true,false,true].entries()){
 const q=adaptive.pick(everyday,profile,'everyday',used,()=>0);assert(q&&!used.includes(q.id));used.push(q.id);levels.push(q.difficulty);
 profile=adaptive.noteQuestion(profile,'everyday',q);profile=adaptive.applyAnswer(profile,'everyday',{eventId:'run-'+index,correct});
}
assert.deepEqual(levels,[1,1,1,2,2,1,1,1,2,2]);assert.equal(new Set(used).size,10);
profile=adaptive.normalize();profile.collections.everyday.recent=everyday.slice(0,20).map(q=>q.id);
assert.equal(adaptive.pick(everyday,profile,'everyday',[],()=>0).id,everyday[0].id,'oldest recent exclusion is relaxed first');
profile.collections.everyday.targetLevel=2;
const pool=[{id:'lower',difficulty:1},{id:'higher',difficulty:3}];
assert.equal(adaptive.pick(pool,profile,'everyday',[],()=>0).id,'lower');assert.equal(profile.collections.everyday.targetLevel,2);
assert.equal(adaptive.pick(pool,profile,'everyday',['lower'],()=>0).id,'higher');assert.equal(adaptive.pick(pool,profile,'everyday',['lower','higher']),null);
assert.equal(adaptive.normalize({collections:{everyday:{targetLevel:99,correctStreak:-1,recent:[null,'E001']}}}).collections.everyday.targetLevel,1);
console.log('PASS: 50 problems, adaptation thresholds/bounds/hints/events, separate collections, lazy 10-question selection, no repeats, recent/fallback rules.');
