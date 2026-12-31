import assert from 'node:assert/strict';
import test from 'node:test';
import {copyPalettePixels, paintSlot, pickedSlot, preparePalette, replaceColor, samePaint} from '../src/shops/gallery/indexed-palette.js';

test('palette edits recolor the selected slot even when another slot has the same RGB', () => {
  const work = {pixels: new Uint8ClampedArray(16)};
  preparePalette(work);
  replaceColor(work, 2, work.palette[0]);
  paintSlot(work, 0, 1);
  paintSlot(work, 1, 2);
  assert.equal(samePaint(work, 0, 1), false);

  replaceColor(work, 1, '#ff0000');
  assert.deepEqual([...work.pixels], [255, 0, 0, 255, 37, 50, 74, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(pickedSlot(work, 0), 1);
  assert.equal(pickedSlot(work, 1), 2);
  assert.equal(pickedSlot(work, 2), 0);
  const copy = copyPalettePixels(work);
  paintSlot(copy, 0, 0);
  replaceColor(copy, 2, '#abcdef');
  assert.deepEqual([...work.slots], [1, 2, 0, 0]);
  assert.equal(work.palette[1], '#25324a');
});

test('legacy RGBA drawings open without losing colors beyond the 16 editable slots', () => {
  const original = Uint8ClampedArray.from({length: 20 * 4}, (_, offset) =>
    [120, 20, Math.floor(offset / 4), offset < 19 * 4 ? 255 : 0][offset % 4]);
  const work = {pixels: original.slice()};
  preparePalette(work);
  assert.equal(work.palette.length, 16);
  assert.deepEqual(work.pixels, original);
  assert.equal(work.slots[19], 0);
  assert.equal(pickedSlot(work, 0), work.slots[0]);
  assert(pickedSlot(work, 18) >= 1 && pickedSlot(work, 18) <= 16);
  assert.equal(samePaint(work, 17, 18), false);
  replaceColor(work, work.slots[0], '#112233');
  assert.deepEqual(work.pixels.slice(18 * 4, 19 * 4), original.slice(18 * 4, 19 * 4));
});
