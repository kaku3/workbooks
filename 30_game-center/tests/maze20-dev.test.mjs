import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buy, canBreakWall, enterFloor, isRockWall, LANTERN, LAMP_STEPS, move, newSave, open,
  OPEN_CHEST1, OPEN_CHEST2, TILE, sightRadius, tileKey, updateSight, validSave,
} from '../dev/tower20/rules.js';
import { enterFloor as originalFloor } from '../src/games/game-tower-20/rules.js';
import { explorationTrack } from '../src/games/game-tower-20/music.js';
import { chestTiming, combatAnimation, mazePoint } from '../src/games/game-tower-20/scene.js';
import * as tower from '../src/games/game-tower-20/tower-rules.js';

test('exploration music follows map size, including the practice floor and overrides', () => {
  for (const [floor, track] of [[0, 'small'], [4, 'small'], [8, 'medium'], [11, 'medium'], [5, 'large'], [20, 'large']]) {
    assert.equal(explorationTrack(tower.enterFloor({ ...tower.newSave(7), floor }).map), track);
  }
});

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
  for (const swords of [0, 1, 2, 3]) {
    const game = enterFloor(newSave(7));
    game.save.sword = swords;
    game.map[1][2] = TILE.ENEMY2;
    const result = move(game, 'right');
    assert.deepEqual(result.combat, { tile: TILE.ENEMY2, weapon: swords ? 'sword' : 'bare' });
    assert.equal(result.perfectCombat, swords === 3);
    assert.equal(game.save.hp, 99 - (3 - swords) * 10);
    assert.equal(game.save.sword, 0);
    assert.equal(game.map[1][2], TILE.FLOOR);
    assert.equal(game.x, 2);
  }
  const game = enterFloor(newSave(7));
  game.save.hp = 1;
  game.map[1][2] = TILE.ENEMY0;
  assert.equal(move(game, 'right').perfectCombat, false);
});

test('public combat shows one strike per sword spent, and only five trigger the longer attack', () => {
  for (const carried of [0, 1, 2, 3, 4, 5, 9]) {
    const game = tower.enterFloor({ ...tower.newSave(7), floor: 20, sword: carried });
    game.map[1][2] = TILE.ENEMY4;
    const { combat } = tower.move(game, 'right');
    const used = Math.min(carried, 5);
    assert.equal(combat.swordsUsed, used);
    assert.equal(game.save.sword, carried - used);
    const animation = combatAnimation(combat.swordsUsed);
    assert.equal(animation.strikes.length, used);
    assert.equal(animation.special, used === 5);
    assert(animation.strikes.every((time, index) => time < animation.duration && (!index || time > animation.strikes[index - 1])));
    if (used) assert(animation.strikes[0] - animation.lead >= 110);
    if (used === 5) {
      const [first, second, , fourth, fifth] = animation.strikes;
      assert.equal(fifth - fourth, second - first + animation.finisherCharge);
      assert(animation.finisherCharge >= 150);
      assert(animation.finishHold >= 600);
      assert(animation.duration > fifth + animation.finishHold);
    }
  }
});

test('combat, trap and chest zoom shift map markers and return to the normal camera', () => {
  const game = tower.enterFloor({ ...tower.newSave(7), floor: 20 });
  const position = { x: 2, y: 1 };
  const tile = { x: 4, y: 1 };
  const combat = { ...combatAnimation(5), x: position.x, y: position.y, dx: 1, dy: 0 };
  const normal = mazePoint(game, 5, { camera: position, tile });
  const zoomed = mazePoint(game, 5, { camera: position, tile, combat: { ...combat, elapsed: 400 } });
  assert(zoomed.x > normal.x);
  assert.deepEqual(mazePoint(game, 5, { camera: position, tile, combat: { ...combat, elapsed: combat.duration } }), normal);
  const trap = { ...position, progress: .25 };
  const trapZoomed = mazePoint(game, 5, { camera: position, tile, trap });
  assert(trapZoomed.x > normal.x);
  assert.deepEqual(mazePoint(game, 5, { camera: position, tile, trap: { ...trap, progress: 1 } }), normal);
  const chestPoint = elapsed => mazePoint(game, 5, { camera: position, tile, chest: { ...position, elapsed } });
  assert.deepEqual(chestPoint(0), normal);
  assert(chestPoint(chestTiming.lid).x > normal.x);
  assert(chestPoint(chestTiming.closeUp).x > chestPoint(chestTiming.lid).x);
  assert.deepEqual(chestPoint(chestTiming.closeUp), chestPoint(chestTiming.pullBack));
  assert(chestTiming.end - chestTiming.pullBack < chestTiming.closeUp);
  assert.deepEqual(chestPoint(chestTiming.end), normal);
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
  const game = tower.enterFloor(tower.newSave(7));
  game.map[1][1] = TILE.CHEST2;
  assert.equal(tower.open(game).openedChest, undefined);
  game.save.key1 = 1;
  const rolls = [.9, .9, .1];
  const opened = tower.open(game, () => rolls.shift());
  assert.equal(opened.openedChest, true);
  assert.equal(opened.goldChest, true);
  assert.deepEqual(opened.chestLoot, { key: 'key1', amount: 3 });
  assert.equal(game.save.key1, 3);
  assert.equal(game.map[1][1], OPEN_CHEST2);
  assert.equal(tower.open(game).openedChest, undefined);
  assert.equal(game.save.key1, 3);

  game.map[1][1] = TILE.CHEST1;
  const empty = tower.open(game, () => .99);
  assert.equal(empty.openedChest, true);
  assert.equal(empty.goldChest, false);
  assert.equal(empty.chestLoot, undefined);
  assert.equal(game.map[1][1], OPEN_CHEST1);
});

test('only the gold key pickup triggers its dedicated presentation', () => {
  const game = tower.enterFloor(tower.newSave(7));
  game.map[1][2] = TILE.KEY2;
  game.map[1][3] = TILE.KEY1;
  assert.equal(tower.move(game, 'right').goldKeyPickup, true);
  assert.equal(game.save.key2, 1);
  assert.equal(tower.move(game, 'right').goldKeyPickup, false);
  assert.equal(game.save.key1, 1);
});

test('coin bundles preserve the amount in descending denominations plus any remainder', () => {
  assert.deepEqual(tower.coinBundles(0), []);
  assert.deepEqual(tower.coinBundles(500), [{ value: 500, count: 1 }]);
  assert.deepEqual(tower.coinBundles(1273), [
    { value: 500, count: 2 }, { value: 100, count: 2 }, { value: 50, count: 1 },
    { value: 10, count: 2 }, { value: 3, count: 1 },
  ]);
  for (const amount of [7, 10, 50, 100, 499, 3000, 3689]) {
    assert.equal(tower.coinBundles(amount).reduce((sum, { value, count }) => sum + value * count, 0), amount);
  }
});

test('the score counts coin pickups, treasure and fights without subtracting shop costs', () => {
  const save = { ...tower.newSave(7), floor: 3, coin: 3500, earnedCoins: 3500, sword: 1, key1: 1 };
  const game = tower.enterFloor(save);
  game.map[1][2] = TILE.COIN;
  game.map[1][3] = TILE.CHEST2;
  game.map[1][4] = TILE.ENEMY0;
  tower.move(game, 'right');
  tower.move(game, 'right');
  tower.open(game, () => .5);
  tower.move(game, 'right');
  assert.equal(save.earnedCoins, 3925);
  assert.equal(tower.buy(save, 'mattock'), true);
  assert.equal(tower.buy(save, 'gachaCoin', '2026-12-23'), true);
  assert.equal(save.coin, 915);
  assert.equal(save.earnedCoins, 3925);
  assert.equal(tower.validSave(structuredClone(save)), true);

  const legacy = { ...save, coin: 2500 };
  delete legacy.earnedCoins;
  assert.equal(tower.validSave(legacy), true);
  assert.equal(tower.buy(legacy, 'mattock'), true);
  assert.equal(legacy.earnedCoins, 2500);
});

test('public walking costs one HP until 9F and two HP from 10F, including after combat', () => {
  for (const [floor, damage] of [[0, 1], [9, 1], [10, 2], [20, 2]]) {
    const save = { ...tower.newSave(7), floor };
    const game = tower.enterFloor(save);
    game.map[1][2] = TILE.FLOOR;
    game.map[1][3] = TILE.ENEMY0;
    const blocked = tower.move(game, 'up');
    assert.equal(blocked.walkDamage, undefined);
    assert.equal(blocked.plainStep, undefined);
    tower.open(game);
    assert.equal(save.hp, 100);
    const empty = tower.move(game, 'right');
    assert.equal(empty.walkDamage, damage);
    assert.equal(empty.plainStep, true);
    assert.equal(save.hp, 100 - damage);
    const battle = tower.move(game, 'right');
    assert.equal(battle.walkDamage, damage);
    assert.equal(battle.plainStep, false);
    assert.equal(save.hp, 90 - damage * 2);
    tower.move(game, 'left');
    assert.equal(save.hp, 90 - damage * 3);
    save.hp = 1;
    assert.equal(tower.move(game, 'left').walkDamage, 1);
    assert.equal(save.hp, 0);
  }
});

test('public movement previews show visible tool costs and use the same sword count as combat', () => {
  const game = tower.enterFloor({ ...tower.newSave(7), floor: 20 });
  const { map, save } = game;
  map[1][2] = TILE.ENEMY4;
  assert.equal(tower.movementTool(game, 2, 1), null);
  tower.updateSight(game);
  assert.equal(tower.movementTool(game, 2, 1), null);
  for (const [enemy, count, damagePerMissingSword] of [[TILE.ENEMY2, 3, 10], [TILE.ENEMY3, 4, 20], [TILE.ENEMY4, 5, 18]]) {
    for (const swords of [count - 1, count]) {
      map[1][2] = enemy;
      save.sword = swords;
      assert.deepEqual(tower.movementTool(game, 2, 1), { key: 'sword', count });
      save.hp = 100;
      assert.equal(tower.move(game, 'right').perfectCombat, swords === count);
      assert.equal(save.sword, 0);
      assert.equal(save.hp, 98 - (count - swords) * damagePerMissingSword);
      tower.move(game, 'left');
    }
  }
  tower.move(game, 'right');
  map[1][3] = TILE.PEAK;
  tower.updateSight(game);
  assert.equal(tower.movementTool(game, 3, 1), null);
  save.trapKit = 1;
  assert.deepEqual(tower.movementTool(game, 3, 1), { key: 'trapKit', count: 1 });
  map[1][3] = TILE.WALL;
  tower.updateSight(game);
  assert.equal(tower.movementTool(game, 3, 1), null);
  save.mattock = 1;
  assert.deepEqual(tower.movementTool(game, 3, 1), { key: 'mattock', count: 1 });
});

test('public shop raises repeat prices and charges the price shown', () => {
  const save = { ...tower.newSave(7), floor: 4, coin: 200 };
  assert.equal(tower.price(save, 'mattock'), 10);
  save.purchases.mattock = 10;
  assert.equal(tower.price(save, 'mattock'), 167);
  assert.equal(tower.buy(save, 'mattock'), true);
  assert.equal(save.coin, 33);
});

test('the shop sells pending gacha coins from 1F and adds 1,000 coins to the price on each floor', () => {
  const save = { ...tower.newSave(19), floor: 0, coin: 2500 };
  const day = '2026-12-22';
  assert.equal(tower.buy(save, 'gachaCoin', day), false);
  save.floor = 1;
  assert.equal(tower.price(save, 'gachaCoin'), 1000);
  assert.equal(tower.buy(save, 'gachaCoin', day), true);
  assert.equal(tower.buy(save, 'gachaCoin', day), true);
  assert.equal(tower.buy(save, 'gachaCoin', day), false);
  assert.equal(save.coin, 500);
  assert.deepEqual(save.gachaPurchaseDays, [day, day]);
  assert.equal(tower.validSave(structuredClone(save)), true);
  save.floor = 4;
  save.coin = 4000;
  assert.equal(tower.price(save, 'gachaCoin'), 4000);
  assert.equal(tower.buy(save, 'gachaCoin', '2026-12-23'), true);
  for (let floor = 1; floor <= 20; floor++) {
    assert.equal(tower.price({ ...save, floor }, 'gachaCoin'), floor * 1000);
  }
});

test('trap kits are no longer sold, and saved inventory automatically disarms the first trap entered', () => {
  const save = { ...tower.newSave(19), floor: 4, coin: 60, trapKit: 1, trapKitShopFloor: 4 };
  save.purchases.trapKit = 1;
  assert.equal(tower.validSave(save), true);
  assert.equal(tower.buy(save, 'trapKit'), false);
  assert.equal(tower.buy(save, 'lantern'), false);
  assert.equal(save.coin, 60);
  const game = tower.enterFloor(save);
  game.map[1][2] = TILE.PEAK;
  game.map[1][3] = TILE.PEAK;
  assert.equal(tower.move(game, 'up').disarmed, undefined);
  assert.equal(save.trapKit, 1);
  const disarmed = tower.move(game, 'right');
  assert.equal(disarmed.disarmed, true);
  assert.equal(disarmed.trap, false);
  assert.equal(game.x, 2);
  assert.equal(save.trapKit, 0);
  assert.equal(game.map[1][2], TILE.FLOOR);
  tower.move(game, 'left');
  assert.equal(tower.move(game, 'right').trap, false);
  assert.equal(save.hp, 97);
  assert.equal(tower.move(game, 'right').trap, true);
  assert.equal(save.hp, 76);
  assert.equal(game.map[1][3], TILE.PEAK);
});

test('public layouts connect the key and exit, with a way around traps on trial floors', () => {
  for (let n = 1; n <= 64; n++) {
    const seed = Math.imul(n, 0x9e3779b1) >>> 0;
    for (let floor = 1; floor <= 20; floor++) {
      const { map } = tower.enterFloor({ ...tower.newSave(seed), floor });
      const width = map[0].length;
      if (floor === 5) assert.deepEqual([width, map.length], [13, 15]);
      if (floor === 11) assert.deepEqual([width, map.length], [11, 11]);
      const reachable = avoidDanger => {
        const visited = new Set([width + 1]);
        for (const id of visited) {
          for (const [dx, dy] of Object.values(tower.directions)) {
            const x = id % width + dx;
            const y = Math.floor(id / width) + dy;
            const tile = map[y]?.[x];
            const next = y * width + x;
            if (tile === undefined || tile === TILE.WALL) continue;
            if (avoidDanger && tile === TILE.PEAK) continue;
            visited.add(next);
          }
        }
        return visited;
      };
      const tiles = map.flat();
      const visited = reachable(false);
      const key = tiles.indexOf(TILE.KEY2);
      const door = tiles.indexOf(TILE.DOOR);
      assert(visited.has(key) && visited.has(door), `key and exit: ${seed} / ${floor}F`);
      for (const [id, tile] of tiles.entries()) if (tile === tower.LANTERN) assert(visited.has(id), `lantern: ${seed} / ${floor}F`);
      if (floor === 4) assert(tiles.includes(tower.TRAP_KIT), `kit: ${seed}`);
      if ([4, 8, 12, 18, 20].includes(floor)) {
        const safe = reachable(true);
        assert(safe.has(key) && safe.has(door), `safe route: ${seed} / ${floor}F`);
      }
    }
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
