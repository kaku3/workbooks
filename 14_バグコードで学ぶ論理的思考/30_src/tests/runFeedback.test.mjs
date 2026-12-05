import test from 'node:test';
import assert from 'node:assert/strict';
import {getRunFeedback} from '../src/utils/runFeedback.ts';
const base={hasRun:true,stale:false,executionError:'',results:[],needsConsoleReview:false};
test('unrun and edited code never inherit a previous success or error color',()=>{
 assert.equal(getRunFeedback({...base,hasRun:false}).tone,'neutral');
 const stale=getRunFeedback({...base,stale:true,executionError:'old error',results:[{passed:true}]});
 assert.equal(stale.tone,'neutral');assert.equal(stale.testStatus,'未検証');
});
test('mismatch and execution failure are distinguished on test/output tabs',()=>{
 const mismatch=getRunFeedback({...base,results:[{passed:true},{passed:false}]});
 assert.equal(mismatch.tone,'failure');assert.equal(mismatch.outputTone,'info');assert.match(mismatch.title,/1件/);
 const syntax=getRunFeedback({...base,executionError:'SyntaxError'});assert.equal(syntax.tone,'error');assert.equal(syntax.outputTone,'error');
 const runtime=getRunFeedback({...base,results:[{passed:false,error:'throw'},{passed:true}]});assert.equal(runtime.tone,'error');assert.equal(runtime.outputTone,'error');
});
test('return-value success is green, but ungraded console output is never called correct',()=>{
 const results=[{passed:true},{passed:true}];
 const success=getRunFeedback({...base,results});assert.equal(success.tone,'success');assert.match(success.title,/2\/2/);
 const consoleOnly=getRunFeedback({...base,results,needsConsoleReview:true});assert.equal(consoleOnly.tone,'info');assert.equal(consoleOnly.testStatus,'出力要確認');assert.equal(consoleOnly.outputStatus,'目視確認');
});
