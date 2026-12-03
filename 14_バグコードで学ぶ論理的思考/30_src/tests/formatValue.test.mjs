import test from 'node:test';
import assert from 'node:assert/strict';
import {formatValue} from '../src/utils/formatValue.ts';

test('display preserves primitive values and string spaces',()=>{
  for(const [value,expected] of [[undefined,'undefined'],[null,'null'],[false,'false'],[0,'0'],['','""'],['a,  [ b','"a,  [ b"'],[NaN,'NaN'],[1n,'1n']])assert.equal(formatValue(value),expected);
  assert.equal(formatValue([[1,2]],false),'[[1,2]]');
});
test('shared references are shown normally; actual cycles stay printable',()=>{
  const item={x:1};assert.equal(formatValue([item,item],false),'[{"x":1},{"x":1}]');
  item.self=item;assert(formatValue(item).includes('[Circular]'));
});
