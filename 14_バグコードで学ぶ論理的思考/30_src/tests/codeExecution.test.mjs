import test from 'node:test';
import assert from 'node:assert/strict';
import {runTestCase} from '../src/utils/codeExecution.ts';

test('missing or incorrect console output cannot pass a console-output problem',()=>{
  const testCase={input:['Taro'],expectedOutput:null,expectedConsoleOutput:'Hello, Taro'};
  assert.equal(runTestCase(()=>0,testCase,'',0).result.passed,false);
  assert.equal(runTestCase(()=>console.log('wrong greeting'),testCase,'',0).result.passed,false);
});

test('console output belongs to its case, without changing return-value judgment', () => {
  const originalLog=console.log;
  const greet=name=>console.log('Hello, '+name);
  const first=runTestCase(greet,{input:['Taro'],expectedOutput:null,expectedConsoleOutput:'Hello, Taro'},'',0);
  const second=runTestCase(greet,{input:['Alice'],expectedOutput:null,expectedConsoleOutput:'Hello, Alice'},'',1);
  assert.equal(first.result.consoleOutput,'Hello, Taro');
  assert.equal(second.result.consoleOutput,'Hello, Alice');
  assert.equal(first.result.actual,undefined);
  assert.equal(first.result.passed,true);
  assert.equal(first.log,'\n=== Test Case 1 ===\nHello, Taro\n');
  assert.equal(console.log,originalLog);
});

test('output before an error is retained and console.log is restored', () => {
  const originalLog=console.log;
  const {result,log}=runTestCase(()=>{console.log('before error');throw new Error('sample');},{input:[],expectedOutput:1},'',0);
  assert.equal(result.passed,false);
  assert.equal(result.error,'sample');
  assert.equal(result.consoleOutput,'before error');
  assert.match(log,/before error\n\[Test Case 1 - Error\] sample/);
  assert.equal(console.log,originalLog);
});

test('expression cases, empty output, and return-value comparisons are preserved', () => {
  const code='function sample() { console.log("one"); console.log("two"); return 3; }';
  const {result}=runTestCase(()=>{}, {input:'sample()',expectedOutput:3},code,0);
  assert.equal(result.consoleOutput,'one\ntwo');
  assert.equal(result.passed,true);
  const silent=runTestCase(()=>0,{input:[],expectedOutput:1},'',1).result;
  assert.equal(silent.consoleOutput,'');
  assert.equal(silent.passed,false);
});
