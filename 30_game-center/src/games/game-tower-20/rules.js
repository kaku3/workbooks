import { Maze, MAP_OBJECT as tile } from './layout.js';

export const TILE = tile;
export const directions = {
  up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0],
};

export const items = {
  mattock: { label: 'つるはし', price: n => 10 + n + Math.floor(n / 3) * 10 + Math.floor(n / 10) * 100 },
  portion: { label: 'くすり', price: n => 15 + n + Math.floor(n / 5) * 50 + Math.floor(n / 10) * 300 + Math.floor(n / 20) * 500 },
  key1: { label: '銀のかぎ', price: n => 10 + Math.floor(n / 4) * 20 + Math.floor(n / 20) * 50 },
  sword: { label: 'けん', price: n => 50 + Math.floor(n / 3) * 10 + Math.floor(n / 10) * 60 },
  key2: { label: '金のかぎ' },
};

const pickups = {
  [tile.MATTOCK]: 'mattock', [tile.PLUS_PORTION]: 'portion',
  [tile.KEY1]: 'key1', [tile.SWORD]: 'sword', [tile.KEY2]: 'key2',
};

export function newSave(seed = Date.now()) {
  return {
    seed, floor: 0, hpMax: 100, hp: 100,
    coin: 0, earnedCoins: 0, mattock: 0, sword: 0, portion: 0, key1: 0, key2: 0,
    purchases: { mattock: 0, portion: 0, key1: 0, sword: 0 },
  };
}

export function validSave(value) {
  if (!value || !value.purchases) return false;
  const keys = ['seed', 'floor', 'coin', 'hp', 'hpMax', ...Object.keys(items)];
  return keys.every(key => Number.isSafeInteger(value[key]) && value[key] >= 0)
    && (value.earnedCoins === undefined || Number.isSafeInteger(value.earnedCoins) && value.earnedCoins >= 0)
    && value.floor > 0 && value.floor <= 20 && value.hp > 0 && value.hp <= value.hpMax
    && Object.keys(newSave().purchases).every(key => Number.isSafeInteger(value.purchases[key]) && value.purchases[key] >= 0);
}

export function enterFloor(save, size) {
  return { save, map: new Maze(save.seed).generateFloor(save.floor, size), x: 1, y: 1 };
}

export function price(save, item, catalog = items) {
  return catalog[item].price(save.purchases[item] ?? 0);
}

export function buy(save, item, catalog = items) {
  const cost = price(save, item, catalog);
  if (save.coin < cost) return false;
  save.earnedCoins ??= save.coin;
  save.coin -= cost;
  save[item] = (save[item] ?? 0) + 1;
  save.purchases[item] = (save.purchases[item] ?? 0) + 1;
  return true;
}

function changeHP(save, amount) {
  const before = save.hp;
  save.hp = Math.max(0, Math.min(save.hpMax, before + amount));
  return save.hp - before;
}

function pickup(save, item, amount) {
  save[item] += amount;
  return `${items[item].label}を ${amount}こ ひろった。`;
}

export function swordsRequired(target) {
  return target >= tile.ENEMY0 && target <= tile.ENEMY4 ? target - tile.ENEMY0 + 1 : 0;
}

export const walkingDamage = floor => floor >= 10 ? 2 : 1;

function earnCoins(save, amount) {
  save.earnedCoins = (save.earnedCoins ?? save.coin) + amount;
  save.coin += amount;
}

function combat(save, target) {
  const floor = save.floor;
  const enemy = target - tile.ENEMY0;
  const required = swordsRequired(target);
  const reward = [300 + floor * 10, 500 + floor * 20, 200 + floor * 100, 1000 + floor * 50, 3000][enemy];
  const damagePerSword = enemy === 4 ? 10 + Math.max(0, floor - 18) * 4
    : enemy === 3 ? 10 + Math.max(0, floor - 15) * 2 : 10;
  const used = Math.min(save.sword, required);
  save.sword -= used;
  const damage = -changeHP(save, -(required - used) * damagePerSword);
  earnCoins(save, reward);
  return { perfect: used === required, message: `てきを たおした。けん ${used}こ、ダメージ ${damage}、コイン +${reward}。` };
}

export function isRockWall({ map, save }, x, y) {
  const row = map[y];
  return row?.[x] === tile.WALL && (x === 0 || y === 0 || x === row.length - 1 || y === map.length - 1
    // The lower edge of the practice corridor is bedrock. The key room wall stays breakable.
    || (save.floor === 0 && y === 2 && x < 13));
}

export function move(game, direction, random = Math.random, {
  stepDamage = walkingDamage(game.save.floor), autoDisarm = false,
} = {}) {
  const [dx, dy] = directions[direction];
  const x = game.x + dx;
  const y = game.y + dy;
  const { map, save } = game;
  const target = map[y]?.[x];
  const inside = y > 0 && x > 0 && y < map.length - 1 && x < map[y].length - 1;
  let message = '';
  let hint = '';
  let sound = '';
  let battle;
  let disarmed = false;
  if (!inside || isRockWall(game, x, y)) return { hint: 'ここは とおれない。' };
  if (target === tile.WALL) {
    if (!save.mattock) return { hint: 'かべには つるはしが いるよ。' };
    save.mattock--;
    map[y][x] = tile.FLOOR;
    message = 'つるはしで かべを こわした。';
  }

  const walkDamage = -changeHP(save, -stepDamage);
  let consumed = true;
  if (target === tile.COIN) {
    const reward = Math.max(10, save.floor * 10);
    earnCoins(save, reward);
    message = `コイン +${reward}`;
    sound = 'item';
  } else if (target === tile.PLUS0_PORTION) {
    const healed = changeHP(save, Math.floor(random() * save.hpMax / 5) + 5);
    message = `たいりょく +${healed}`;
    sound = 'item';
  } else if (target === tile.RANDOM0_PORTION) {
    const before = save.hp;
    const amount = random() < .6 ? Math.floor(random() * save.hpMax / 4 + 2)
      : -Math.floor(random() * save.hpMax / 5 + 2);
    changeHP(save, amount);
    save.hp = Math.max(1, save.hp);
    const diff = save.hp - before;
    message = `ふしぎな くすり。たいりょく ${diff >= 0 ? '+' : ''}${diff}。`;
    sound = diff < 0 ? 'hit' : 'item';
  } else if (pickups[target]) {
    message = pickup(save, pickups[target], 1);
    sound = 'item';
  } else if (target === tile.PEAK) {
    if (autoDisarm && save.trapKit > 0) {
      save.trapKit--;
      disarmed = true;
      message = '罠解除具を使って トゲを解除した。';
      sound = 'correct';
    } else {
      const damage = -changeHP(save, -Math.min(20 + Math.floor(save.floor / 5) * 5, 40));
      message = `トゲで ダメージ ${damage}。`;
      sound = 'hit';
      consumed = false;
    }
  } else if (target >= tile.ENEMY0) {
    battle = combat(save, target);
    message = battle.message;
    sound = 'hit';
  } else {
    consumed = false;
    if (target === tile.DOOR) hint = '金のかぎで とびらを あけよう。';
    if (target === tile.CHEST1 || target === tile.CHEST2) hint = '銀のかぎで たからばこを あけよう。';
  }
  if (consumed) map[y][x] = tile.FLOOR;
  game.x = x;
  game.y = y;
  return { message, hint, sound, walkDamage, ...(battle && { perfectCombat: battle.perfect }), ...(disarmed && { disarmed }) };
}

export function heal(save, random = Math.random) {
  if (!save.portion) return 'くすりを もっていないよ。';
  if (save.hp === save.hpMax) return 'たいりょくは まんたん。';
  save.portion--;
  const amount = changeHP(save, Math.floor(random() * save.hpMax / 4 + save.hpMax / 4));
  return `くすりを つかった。たいりょく +${amount}。`;
}

export function open(game, random = Math.random) {
  const { map, x, y, save } = game;
  const target = map[y][x];
  if (target === tile.DOOR) {
    if (!save.key2) return { hint: '金のかぎが いるよ。' };
    save.key2--;
    save.floor++;
    return { advance: true, sound: 'item' };
  }
  if (target !== tile.CHEST1 && target !== tile.CHEST2) return { hint: 'とびらか たからばこの マスで つかえるよ。' };
  if (!save.key1) return { hint: '銀のかぎが いるよ。' };
  save.key1--;
  map[y][x] = tile.FLOOR;
  const roll = random();
  let chestLoot;
  if (target === tile.CHEST1) {
    if (roll < .4) chestLoot = { key: 'mattock', amount: 2 + Math.floor(random() * 3) };
    else if (roll < .7) chestLoot = { key: 'portion', amount: 2 + Math.floor(random() * 2) };
    else if (roll < .95) chestLoot = { key: 'sword', amount: 3 + Math.floor(random() * 3) };
    else return { message: 'たからばこは からっぽだった。', sound: 'item' };
  } else if (roll < .8) {
    const amount = Math.floor((Math.floor(save.floor / 10) * 800 + Math.floor(save.floor / 5) * 100 + 50) * (.8 + random()));
    chestLoot = { key: 'coin', amount };
  } else {
    const amount = 2 + Math.floor(random() * 2);
    chestLoot = { key: random() < .3 ? 'key1' : 'sword', amount };
  }
  const { key, amount } = chestLoot;
  if (key === 'coin') {
    earnCoins(save, amount);
    return { message: `コイン +${amount}`, sound: 'item', chestLoot };
  }
  return { message: pickup(save, key, amount), sound: 'item', chestLoot };
}
