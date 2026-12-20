import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buy, canBreakWall, enterFloor, isRockWall, LANTERN, LAMP_STEPS, move, newSave, open,
  OPEN_CHEST1, OPEN_CHEST2, TILE, sightRadius, tileKey, updateSight, validSave,
} from '../dev/tower20/rules.js';
import { enterFloor as originalFloor } from '../src/games/game-tower-20/rules.js';
import { enterFloor as enterPublicFloor, open as openPublicChest } from '../src/games/game-tower-20/tower-rules.js';

test('picking up a lantern lights it immediately and only successful steps burn fuel', () => {
  const game = enterFloor(newSave(7));
  assert.equal(sightRadius(game), 2.5);
  assert.equal(move(game, 'right').light, true);
  assert.equal(game.map[1][2], TILE.FLOOR);
  assert.equal(sightRadius(game), 4);
  assert.equal(game.save.lantern, 0);
  move(game, 'up');
  open(game);
  assert.equal(game.fuel, LAMP_STEPS);
  for (let step = 0; step < LAMP_STEPS; step++) move(game, step % 2 ? 'right' : 'left');
  assert.equal(game.fuel, 0);
  assert.equal(sightRadius(game), 2.5);
});

test('lantern pickups add fuel and a spare lights when the current lantern runs out', () => {
  const game = enterFloor(newSave(7));
  move(game, 'right');
  game.map[1][1] = LANTERN;
  assert.equal(move(game, 'left').light, true);
  assert.equal(game.fuel, LAMP_STEPS * 2 - 1);
  game.save.lantern = 1;
  game.fuel = 1;
  assert.equal(move(game, 'right').light, true);
  assert.equal(game.fuel, LAMP_STEPS);
  assert.equal(game.save.lantern, 0);
});

test('enemy collisions identify attack types and require enough swords for a perfect win', () => {
  for (const swords of [0, 1, 2]) {
    const game = enterFloor(newSave(7));
    game.save.sword = swords;
    game.map[1][2] = TILE.ENEMY2;
    const result = move(game, 'right');
    assert.deepEqual(result.combat, { tile: TILE.ENEMY2, weapon: swords ? 'sword' : 'bare' });
    assert.equal(result.perfectCombat, swords === 2);
    assert.equal(game.save.hp, 99 - (2 - swords) * 10);
    assert.equal(game.save.sword, 0);
    assert.equal(game.map[1][2], TILE.FLOOR);
    assert.equal(game.x, 2);
  }
  const game = enterFloor(newSave(7));
  game.save.hp = 1;
  game.map[1][2] = TILE.ENEMY0;
  assert.equal(move(game, 'right').perfectCombat, false);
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

test('public chest rewards report the full quantity, including keys used to open the chest', () => {
  const game = enterPublicFloor(newSave(7));
  game.map[1][1] = TILE.CHEST2;
  game.save.key1 = 1;
  const rolls = [.9, .9, .1];
  assert.deepEqual(openPublicChest(game, () => rolls.shift()).chestLoot, { key: 'key1', amount: 3 });
  assert.equal(game.save.key1, 3);
  assert.equal(game.map[1][1], OPEN_CHEST2);
  assert.equal(openPublicChest(game).chestLoot, undefined);
  assert.equal(game.save.key1, 3);

  game.map[1][1] = TILE.CHEST1;
  assert.equal(openPublicChest(game, () => .99).chestLoot, undefined);
  assert.equal(game.map[1][1], OPEN_CHEST1);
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

test('a lit lantern reveals objects through a thin wall but not through thick walls or a sealed corner', () => {
  const game = enterFloor(newSave(1));
  game.map = [
    [TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL],
    [TILE.WALL, TILE.FLOOR, TILE.WALL, TILE.KEY2, TILE.WALL, TILE.COIN, TILE.WALL],
    [TILE.WALL, TILE.WALL, TILE.MATTOCK, TILE.FLOOR, TILE.FLOOR, TILE.FLOOR, TILE.WALL],
    [TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL, TILE.WALL],
  ];
  updateSight(game);
  assert(!game.visible.has(tileKey(3, 1)));
  game.fuel = 1;
  updateSight(game);
  assert(game.visible.has(tileKey(3, 1)));
  assert(!game.lit.has(tileKey(5, 1)));
  assert(!game.lit.has(tileKey(2, 2)));
  game.fuel = 0;
  updateSight(game);
  assert(!game.visible.has(tileKey(3, 1)));
  assert.equal(game.seen.get(tileKey(3, 1)), false);
});

test('lantern light reaches nearby gaps along a wall before more distant cells', () => {
  const game = enterFloor(newSave(1));
  game.x = game.y = 4;
  game.fuel = 1;
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    game.map = Array.from({ length: 9 }, () => Array(9).fill(TILE.FLOOR));
    const position = (forward, side) => [game.x + dx * forward - dy * side, game.y + dy * forward + dx * side];
    for (const side of [-1, 1]) {
      for (let forward = -3; forward <= 3; forward++) {
        const [x, y] = position(forward, side);
        game.map[y][x] = TILE.WALL;
      }
    }
    updateSight(game);
    for (const side of [-2, 2]) {
      for (const forward of [0, 1, 2]) {
        assert(game.visible.has(tileKey(...position(forward, side))));
      }
      assert(!game.visible.has(tileKey(...position(3, side))));
    }
    assert(game.visible.has(tileKey(...position(4, 0))));
  }
});

test('each generated floor has a lantern placed only on a free tile outside the starting position', () => {
  for (const seed of [7, 19, 1234]) {
    for (let floor = 1; floor <= 20; floor++) {
      const save = { ...newSave(seed), floor };
      const { map } = enterFloor(save);
      const original = originalFloor(save).map;
      assert(map.flat().includes(LANTERN));
      assert.equal(map[1][1], TILE.FLOOR);
      assert.deepEqual(map.map(row => row.map(tile => tile === LANTERN ? TILE.FLOOR : tile)), original);
      assert.deepEqual(enterFloor(save).map, map);
    }
  }
});

test('the pickaxe hint follows breakable inner walls and the number of tools left', () => {
  const game = enterFloor(newSave(1));
  game.x = 13;
  assert.equal(canBreakWall(game, 14, 1), false);
  game.save.mattock = 1;
  assert.equal(canBreakWall(game, 14, 1), true);
  assert.equal(canBreakWall(game, 13, 0), false);
  game.x = 12;
  assert.equal(isRockWall(game, 12, 2), true);
  assert.equal(canBreakWall(game, 12, 2), false);
  move(game, 'down');
  assert.equal(game.y, 1);
  assert.equal(game.map[2][12], TILE.WALL);
  assert.equal(game.save.mattock, 1);
  game.x = 13;
  assert.equal(isRockWall(game, 14, 1), false);
  move(game, 'right');
  assert.equal(game.save.mattock, 0);
  assert.equal(canBreakWall(game, 14, 2), false);
});

test('shops do not sell lanterns and older saves keep their spare lanterns', () => {
  const save = newSave(7);
  save.floor = 1;
  save.coin = 20;
  assert.equal(buy(save, 'lantern'), false);
  assert.equal(save.coin, 20);
  assert.equal(save.lantern, 0);
  assert(validSave(structuredClone(save)));
  save.lantern = 1;
  save.purchases.lantern = 1;
  assert(validSave(structuredClone(save)));
  const first = enterFloor(save);
  const tiles = first.map.flat();
  assert.equal(tiles.filter(tile => tile === TILE.KEY2).length, 1);
  assert.equal(tiles.filter(tile => tile === TILE.DOOR).length, 1);
  assert.equal(first.fuel, LAMP_STEPS);
  assert.equal(enterFloor(save).fuel, 0);
});
