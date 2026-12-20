import {
  buy as buyOriginal, directions, enterFloor as originalFloor, isRockWall, items as originalItems, move as moveOriginal,
  newSave as originalSave, open as openOriginal, price as originalPrice, swordsRequired, TILE, validSave as validOriginalSave,
} from './rules.js';
import { balanceFloor, LANTERN, TRAP_KIT } from './balance.js';

export { directions, heal, isRockWall, TILE } from './rules.js';
export { LANTERN, TRAP_KIT } from './balance.js';

export const OPEN_CHEST1 = 61;
export const OPEN_CHEST2 = 62;
export const LAMP_STEPS = 16;
export const POISON_STEPS = 6;
const shopItems = Object.fromEntries(Object.entries(originalItems).map(([key, item]) => {
  if (!item.price) return [key, item];
  const firstPrice = item.price(0);
  return [key, { ...item, price: count => firstPrice + Math.ceil((item.price(count) - firstPrice) * 112 / 100) }];
}));
export const items = { ...shopItems, trapKit: { label: '罠解除具', price: () => 60 }, lantern: { label: 'ランタン' } };
const floorSizes = { 5: [13, 15], 11: [11, 11] };

export function newSave(seed) {
  const save = originalSave(seed);
  save.lantern = 0;
  save.trapKit = 0;
  save.trapKitShopFloor = 0;
  save.purchases.trapKit = 0;
  return save;
}

export function validSave(save) {
  return validOriginalSave(save) && [save.lantern, save.trapKit ?? 0, save.purchases.trapKit ?? 0, save.trapKitShopFloor ?? 0]
    .every(count => Number.isSafeInteger(count) && count >= 0);
}

export function price(save, item) { return originalPrice(save, item, items); }

export function canBuy(save, item) {
  if (item === 'trapKit' && (save.floor < 4 || save.trapKitShopFloor === save.floor)) return false;
  return Object.hasOwn(items, item) && Boolean(items[item].price) && save.coin >= price(save, item);
}

export function buy(save, item) {
  if (!canBuy(save, item) || !buyOriginal(save, item, items)) return false;
  if (item === 'trapKit') save.trapKitShopFloor = save.floor;
  return true;
}

export function enterFloor(save) {
  const game = originalFloor(save, floorSizes[save.floor]);
  const poisonTiles = balanceFloor(game.map, save.floor, save.seed);
  const floor = { ...game, poisonTiles, poisonSteps: 0, fuel: 0, visible: new Set(), lit: new Set(), seen: new Map() };
  useSpareLantern(floor);
  return floor;
}

function useSpareLantern(game) {
  if (!game.save.lantern) return false;
  game.save.lantern--;
  game.fuel += LAMP_STEPS;
  return true;
}

export function move(game, direction, random) {
  const { x, y } = game;
  const [dx, dy] = directions[direction];
  const target = game.map[y + dy]?.[x + dx];
  const swords = game.save.sword;
  const result = moveOriginal(game, direction, random, { stepDamage: 0, autoDisarm: true });
  if (game.x === x && game.y === y) return result;
  const messages = [];
  if (target === TILE.PLUS0_PORTION) messages.push(`肉を たべた。 ${result.message}`);
  else if (target === TILE.RANDOM0_PORTION) messages.push(result.message.replace('ふしぎな くすり。', 'ふしぎな 肉。'));
  else if (result.message) messages.push(result.message);
  const poisonTick = game.poisonSteps > 0 && game.save.hp > 0;
  if (poisonTick) {
    game.save.hp--;
    game.poisonSteps--;
    if (!game.poisonSteps && game.save.hp > 0) messages.push('毒が抜けた。');
  }
  const poisonous = game.poisonTiles.delete(game.y * game.map[0].length + game.x);
  if (poisonous && result.perfectCombat === false && game.save.hp > 0) {
    game.poisonSteps = POISON_STEPS;
    messages.push(`毒を受けた。あと ${POISON_STEPS} 歩。`);
  }
  if (target === TRAP_KIT) {
    game.map[game.y][game.x] = TILE.FLOOR;
    game.save.trapKit = (game.save.trapKit ?? 0) + 1;
    messages.push('罠解除具を ひろった。');
  }
  const ranOut = game.fuel > 0 && --game.fuel === 0;
  let light = false;
  if (game.map[game.y][game.x] === LANTERN) {
    game.map[game.y][game.x] = TILE.FLOOR;
    game.fuel += LAMP_STEPS;
    light = true;
    messages.push(`ランタンを ひろって点灯。あと ${game.fuel} 歩。`);
  } else if (ranOut) {
    light = useSpareLantern(game);
    messages.push(light ? '予備のランタンを 点灯。' : 'ランタンの火が消えた。');
  }
  return { ...result, message: messages.join(' '), sound: result.sound || (light || target === TRAP_KIT ? 'item' : ''), light, poisonTick, step: { x, y },
    coinPickup: target === TILE.COIN, lanternPickup: target === LANTERN,
    trap: target === TILE.PEAK && !result.disarmed, brokeWall: target === TILE.WALL,
    meat: target === TILE.PLUS0_PORTION || target === TILE.RANDOM0_PORTION ? target : undefined,
    combat: target >= TILE.ENEMY0 ? { tile: target, weapon: game.save.sword < swords ? 'sword' : 'bare' } : undefined };
}

export function open(game, random) {
  const row = game.map[game.y];
  const tile = row[game.x];
  if (tile === OPEN_CHEST1 || tile === OPEN_CHEST2) return { hint: 'たからばこは もう開いている。' };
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
  return game.save.mattock > 0 && game.map[y]?.[x] === TILE.WALL && !isRockWall(game, x, y);
}

export function movementTool(game, x, y) {
  if (!game.visible.has(tileKey(x, y))) return null;
  if (canBreakWall(game, x, y)) return { key: 'mattock', count: 1 };
  const tile = game.map[y]?.[x];
  if (tile === TILE.PEAK) return { key: 'trapKit', count: 1 };
  const count = swordsRequired(tile);
  return count ? { key: 'sword', count } : null;
}

// Measure the part of the ray inside intervening walls. The destination itself can be a visible wall.
function wallDistance(map, x, y, toX, toY, distance) {
  const dx = Math.abs(toX - x);
  const dy = Math.abs(toY - y);
  const stepX = Math.sign(toX - x);
  const stepY = Math.sign(toY - y);
  let crossedX = 0;
  let crossedY = 0;
  let enteredAt = 0;
  let thickness = 0;
  while (x !== toX || y !== toY) {
    const vertical = (crossedX + .5) / dx;
    const horizontal = (crossedY + .5) / dy;
    const exitAt = Math.min(vertical, horizontal);
    if (map[y][x] === TILE.WALL) thickness += (exitAt - enteredAt) * distance;
    if (vertical === horizontal && map[y][x + stepX] === TILE.WALL && map[y + stepY][x] === TILE.WALL) return Infinity;
    if (vertical <= horizontal) { x += stepX; crossedX++; }
    if (horizontal <= vertical) { y += stepY; crossedY++; }
    enteredAt = exitAt;
  }
  return thickness;
}

export function updateSight(game) {
  const radius = sightRadius(game);
  const reach = Math.ceil(radius);
  const maxWallDistance = game.fuel > 0 ? Math.SQRT2 + 1e-9 : 0;
  game.visible.clear();
  game.lit.clear();
  for (let y = Math.max(0, game.y - reach); y < game.map.length && y <= game.y + reach; y++) {
    for (let x = Math.max(0, game.x - reach); x < game.map[y].length && x <= game.x + reach; x++) {
      const dx = Math.abs(x - game.x);
      const dy = Math.abs(y - game.y);
      const edgeDistance = Math.hypot(Math.max(0, dx - .5), Math.max(0, dy - .5));
      if (edgeDistance >= radius) continue;
      const distance = Math.hypot(dx, dy);
      const thickness = wallDistance(game.map, game.x, game.y, x, y, distance);
      if (thickness > maxWallDistance) continue;
      const wallCost = thickness * .75;
      if (edgeDistance + wallCost >= radius) continue;
      const key = tileKey(x, y);
      game.lit.add(key);
      game.seen.set(key, game.map[y][x] === TILE.WALL);
      if (distance + wallCost <= radius) game.visible.add(key);
    }
  }
}
