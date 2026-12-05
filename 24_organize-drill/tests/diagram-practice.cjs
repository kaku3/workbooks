const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/diagram-practice.js'),'utf8'),context);
const compare=context.window.DiagramPractice.compare;
const problems=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/data/problems.json'),'utf8')).problems;
for(const problem of problems){
 const required=problem.items.filter(item=>item.kind==='required').map(item=>item.id);
 for(const solution of [problem.connections,...(problem.connectionAlternatives||[])]){
  const edges=solution.map(([from,to])=>({from,to}));
  assert.equal(compare(problem,required,edges).correct,true,`${problem.id}: valid solution`);
  assert.equal(compare(problem,required.slice(1),edges).correct,false,`${problem.id}: missing required card`);
  const extra=problem.items.find(item=>item.kind==='extra');if(extra)assert.equal(compare(problem,[...required,extra.id],edges).correct,false,`${problem.id}: out-of-scope card`);
 }
 assert.equal(compare(problem,required,[]).correct,false,`${problem.id}: missing relations`);
}
console.log(`PASS: ${problems.length} problems and all alternative graphs, missing cards/edges and out-of-scope cards.`);
