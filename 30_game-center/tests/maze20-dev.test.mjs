import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buy, canBreakWall, enterFloor, LANTERN, LAMP_STEPS, lightLamp, move, newSave, open,
  OPEN_CHEST1, OPEN_CHEST2, TILE, sightRadius, tileKey, updateSight, validSave,
} from '../dev/maze20/rules.js';

test('picking up and lighting a lantern consumes one item and only successful steps burn fuel', () => {
  const game = enterFloor(newSave(7));
  assert.equal(sightRadius(game), 2.5);
  move(game, 'right');
  assert.equal(game.map[1][2], TILE.FLOOR);
  assert.equal(game.save.lantern, 1);
  lightLamp(game);
  assert.equal(sightRadius(game), 4);
  assert.equal(game.save.lantern, 0);
  move(game, 'up');
  open(game);
  lightLamp(game);
  assert.equal(game.fuel, LAMP_STEPS);
  for (let step = 0; step < LAMP_STEPS; step++) move(game, step % 2 ? 'right' : 'left');
  assert.equal(game.fuel, 0);
  assert.equal(sightRadius(game), 2.5);
});

test('both types of chest remain open after use and cannot award their contents twice', () => {
  for (const [closed, opened] of [[TILE.CHEST1, OPEN_CHEST1], [TILE.CHEST2, OPEN_CHEST2]]) {
    const game = enterFloor(newSave(7));
    game.x = 11;
    game.map[1][11] = closed;
    open(game, () => .5);
    assert.equal(game.map[1][11], closed);
    game.save.key1 = 2;
    open(game, () => .5);
    assert.equal(game.save.key1, 1);
    assert.equal(game.map[1][11], opened);
    const afterOpening = structuredClone(game.save);
    open(game, () => .5);
    assert.deepEqual(game.save, afterOpening);
    move(game, 'right');
    move(game, 'left');
    assert.equal(game.map[1][11], opened);
  }
});

test('walls block hidden objects and remembered terrain does not keep their identities', () => {
  const game = enterFloor(newSave(1));
  game.map = [
    [TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL],
    [TILE.WALL, TILE.FLOOR, TILE.WALL, TILE.KEY2, TILE.FLOOR, TILE.WALL],
    [TILE.WALL, TILE.WALL, TILE.FLOOR, TILE.FLOOR, TILE.FLOOR, TILE.WALL],
    [TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL],
  ];
  updateSight(game);
  assert(game.visible.has(tileKey(2, 1)));
  assert(!game.visible.has(tileKey(3, 1)));
  assert(!game.visible.has(tileKey(2, 2)));
  game.x = 3;
  game.y = 2;
  updateSight(game);
  assert(game.visible.has(tileKey(3, 1)));
  assert.equal(game.seen.get(tileKey(3, 1)), false);
  game.x = 1;
  game.y = 1;
  updateSight(game);
  assert(!game.visible.has(tileKey(3, 1)));
  assert.equal(game.seen.get(tileKey(3, 1)), false);
});

test('the pickaxe hint follows breakable inner walls and the number of tools left', () => {
  const game = enterFloor(newSave(1));
  game.x = 13;
  assert.equal(canBreakWall(game, 14, 1), false);
  game.save.mattock = 1;
  assert.equal(canBreakWall(game, 14, 1), true);
  assert.equal(canBreakWall(game, 13, 0), false);
  move(game, 'right');
  assert.equal(game.save.mattock, 0);
  assert.equal(canBreakWall(game, 14, 2), false);
});

test('shop saves keep spare lanterns, and an entered floor starts unlit', () => {
  const save = newSave(7);
  save.floor = 1;
  save.coin = 20;
  assert.equal(buy(save, 'lantern'), true);
  assert.equal(buy(save, 'lantern'), false);
  assert.equal(save.coin, 0);
  assert.equal(save.purchases.lantern, 1);
  assert(validSave(structuredClone(save)));
  const first = enterFloor(save);
  const tiles = first.map.flat();
  assert.equal(tiles.filter(tile => tile === TILE.KEY2).length, 1);
  assert.equal(tiles.filter(tile => tile === TILE.DOOR).length, 1);
  lightLamp(first);
  assert(first.fuel > 0);
  assert.equal(enterFloor(save).fuel, 0);
});
