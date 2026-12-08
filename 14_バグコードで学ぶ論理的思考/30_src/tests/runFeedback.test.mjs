import test from 'node:test';
import assert from 'node:assert/strict';
import {getRunFeedback} from '../src/utils/runFeedback.ts';
const base={hasRun:true,stale:false,executionError:'',results:[]};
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
test('successful return-value and console comparisons show test success',()=>{
 const results=[{passed:true},{passed:true}];
 const success=getRunFeedback({...base,results});assert.equal(success.tone,'success');assert.match(success.title,/2\/2/);
 assert.equal(success.testStatus,'成功');assert.equal(success.outputStatus,'実行完了');
});
