import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration } from '../src/utils/formatDuration.ts';

test('elapsed time switches units at minute/hour boundaries without rounding up', () => {
  for (const [milliseconds, expected] of [
    [0, '0秒'], [999, '0秒'], [59000, '59秒'], [59999, '59秒'],
    [60000, '1分'], [61000, '1分1秒'], [3599999, '59分59秒'],
    [3600000, '1時間'], [3661000, '1時間1分'], [90000000, '25時間'],
    [-1, '—'], [NaN, '—'], [Infinity, '—'],
  ]) assert.equal(formatDuration(milliseconds), expected);
});
