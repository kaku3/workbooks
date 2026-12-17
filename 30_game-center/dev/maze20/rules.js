import Random from '../../src/common/random.js';
import {
  buy as buyOriginal, directions, enterFloor as originalFloor, items as originalItems, move as moveOriginal,
  newSave as originalSave, open as openOriginal, price as originalPrice, TILE, validSave as validOriginalSave,
} from '../../src/games/game-maze-20/rules.js';

export { directions, heal, TILE } from '../../src/games/game-maze-20/rules.js';

export const LANTERN = 60;
export const OPEN_CHEST1 = 61;
export const OPEN_CHEST2 = 62;
export const LAMP_STEPS = 16;
export const items = { ...originalItems, lantern: { label: 'ランタン', price: () => 20 } };

export function newSave(seed) {
  const save = originalSave(seed);
  save.lantern = 0;
  save.purchases.lantern = 0;
  return save;
}

export function validSave(save) {
  return validOriginalSave(save) && [save.lantern, save.purchases.lantern]
    .every(value => Number.isSafeInteger(value) && value >= 0);
}

export function price(save, item) {
  return item === 'lantern' ? items.lantern.price() : originalPrice(save, item);
}

export function buy(save, item) {
  if (item !== 'lantern') return buyOriginal(save, item);
  const cost = price(save, item);
  if (save.coin < cost) return false;
  save.coin -= cost;
  save.lantern++;
  save.purchases.lantern++;
  return true;
}

export function enterFloor(save) {
  const game = originalFloor(save);
  if (save.floor === 0) game.map[1][2] = LANTERN;
  else {
    const random = new Random(save.seed ^ Math.imul(save.floor, 0x9e3779b9));
    for (const row of game.map) {
      for (let x = 1; x < row.length - 1; x++) {
        if (row[x] === TILE.FLOOR && random.nextInt(1, 36) === 1) row[x] = LANTERN;
      }
    }
    game.map[1][1] = TILE.FLOOR;
  }
  return { ...game, fuel: 0, visible: new Set(), lit: new Set(), seen: new Map() };
}

export function move(game, direction, random) {
  const { x, y } = game;
  const [dx, dy] = directions[direction];
  const target = game.map[y + dy]?.[x + dx];
  const result = moveOriginal(game, direction, random);
  if (game.x === x && game.y === y) return result;
  const messages = [];
  if (result.message) messages.push(result.message);
  if (game.map[game.y][game.x] === LANTERN) {
    game.map[game.y][game.x] = TILE.FLOOR;
    game.save.lantern++;
    messages.push('ランタンを 1こ ひろった。');
    result.sound = 'item';
  }
  if (game.fuel > 0 && --game.fuel === 0) messages.push('ランタンの火が消えた。');
  return { ...result, message: messages.join(' '), step: { x, y },
    trap: target === TILE.PEAK, brokeWall: target === TILE.WALL };
}

export function lightLamp(game) {
  if (game.fuel) return { message: 'ランタンは 点灯中。' };
  if (!game.save.lantern) return { message: 'ランタンを もっていないよ。' };
  game.save.lantern--;
  game.fuel = LAMP_STEPS;
  return { message: `ランタンをつけた。あと ${LAMP_STEPS} 歩。`, sound: 'item', light: true };
}

export function open(game, random) {
  const row = game.map[game.y];
  const tile = row[game.x];
  if (tile === OPEN_CHEST1 || tile === OPEN_CHEST2) return { message: 'たからばこは もう開いている。' };
  const result = openOriginal(game, random);
  if (row[game.x] === TILE.FLOOR) {
    if (tile === TILE.CHEST1) row[game.x] = OPEN_CHEST1;
    if (tile === TILE.CHEST2) row[game.x] = OPEN_CHEST2;
  }
  return result;
}

export const sightRadius = game => game.fuel ? 4 : 2.5;
export const tileKey = (x, y) => `${x},${y}`;

export function canBreakWall(game, x, y) {
  const row = game.map[y];
  return game.save.mattock > 0 && y > 0 && y < game.map.length - 1 &&
    x > 0 && x < row.length - 1 && row[x] === TILE.WALL;
}

// Walk from tile center to tile center, checking each intervening cell.
function canSee(map, x, y, toX, toY) {
  const dx = Math.abs(toX - x);
  const dy = Math.abs(toY - y);
  const stepX = Math.sign(toX - x);
  const stepY = Math.sign(toY - y);
  let crossedX = 0;
  let crossedY = 0;
  while (x !== toX || y !== toY) {
    const vertical = (2 * crossedX + 1) * dy;
    const horizontal = (2 * crossedY + 1) * dx;
    if (vertical === horizontal && map[y][x + stepX] === TILE.WALL && map[y + stepY][x] === TILE.WALL) return false;
    if (vertical <= horizontal) { x += stepX; crossedX++; }
    if (horizontal <= vertical) { y += stepY; crossedY++; }
    if (x === toX && y === toY) return true;
    if (map[y][x] === TILE.WALL) return false;
  }
  return true;
}

export function updateSight(game) {
  const radius = sightRadius(game);
  const reach = Math.ceil(radius);
  game.visible.clear();
  game.lit.clear();
  for (let y = Math.max(0, game.y - reach); y < game.map.length && y <= game.y + reach; y++) {
    for (let x = Math.max(0, game.x - reach); x < game.map[y].length && x <= game.x + reach; x++) {
      const dx = Math.abs(x - game.x);
      const dy = Math.abs(y - game.y);
      if (Math.hypot(Math.max(0, dx - .5), Math.max(0, dy - .5)) >= radius) continue;
      if (!canSee(game.map, game.x, game.y, x, y)) continue;
      const key = tileKey(x, y);
      game.lit.add(key);
      game.seen.set(key, game.map[y][x] === TILE.WALL);
      if (Math.hypot(dx, dy) <= radius) game.visible.add(key);
    }
  }
}
