import { gameAudio } from '../../src/common/audio.js';
import { load, save } from '../../src/common/storage.js';
import {
  buy, canBreakWall, directions, enterFloor, heal, items, LANTERN, lightLamp, move, newSave,
  open, price, TILE, tileKey, updateSight, validSave,
} from './rules.js';
import { itemIcon, mazeScene } from './scene.js';

const find = id => document.getElementById(id);
const checkpointKey = 'maze-dev:checkpoint';
const bestKey = 'maze-dev:best';
const audio = gameAudio(find('sound'), { iconOnly: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flash = find('flash');
const log = find('message');
const logTimers = new Map();
const itemTiles = {
  mattock: TILE.MATTOCK, portion: TILE.PLUS_PORTION, key1: TILE.KEY1,
  sword: TILE.SWORD, key2: TILE.KEY2, lantern: LANTERN,
};
const tileNames = {
  [TILE.FLOOR]: '通路', [TILE.WALL]: '壁', [TILE.COIN]: 'コイン', [TILE.PEAK]: 'トゲ',
  [TILE.KEY1]: '銀のかぎ', [TILE.KEY2]: '金のかぎ', [TILE.PLUS0_PORTION]: '回復',
  [TILE.RANDOM0_PORTION]: 'ふしぎな くすり', [TILE.PLUS_PORTION]: 'くすり', [TILE.MATTOCK]: 'つるはし',
  [TILE.SWORD]: 'けん', [TILE.CHEST1]: '宝箱', [TILE.CHEST2]: '金の宝箱', [TILE.DOOR]: '扉', [LANTERN]: 'ランタン',
};

let phase;
let run;
let game;
let render;
let reaction;

function show(next) {
  phase = next;
  for (const panel of ['setup', 'shop', 'play']) find(panel).hidden = panel !== (next === 'result' ? 'play' : next);
  find('result').hidden = find('retry').hidden = next !== 'result';
  find('controls').hidden = next !== 'play';
  find('map-hud').hidden = log.hidden = next !== 'play';
  if (next !== 'play') for (const entry of logTimers.keys()) removeLog(entry);
}

function removeLog(entry) {
  clearTimeout(logTimers.get(entry));
  logTimers.delete(entry);
  entry.remove();
}

function appendLog(message) {
  if (log.childElementCount === 3) removeLog(log.firstElementChild);
  const entry = document.createElement('p');
  entry.textContent = message;
  log.append(entry);
  logTimers.set(entry, setTimeout(() => removeLog(entry), 4500));
}

function checkpoint() {
  const saved = load(checkpointKey, null);
  return validSave(saved) ? structuredClone(saved) : null;
}

function saveCheckpoint() {
  save(checkpointKey, structuredClone(run));
}

function bestFloor() {
  const value = load(bestKey, 0);
  return Number.isInteger(value) && value >= 0 && value <= 21 ? value : 0;
}

function title() {
  game = null;
  show('setup');
  const saved = checkpoint();
  const best = bestFloor();
  find('best').textContent = best === 21 ? 'BEST CLEAR!' : best ? `BEST ${best}F` : 'BEST —';
  find('resume').hidden = !saved;
  if (saved) find('resume').textContent = `CONTINUE · ${saved.floor}F SHOP`;
}

const inventory = new Map();
const goods = new Map();
const nearbyTiles = new Map();
const directionButtons = new Map();
for (const [direction, arrow, label] of [['up', '↑', '上'], ['right', '→', '右'], ['down', '↓', '下'], ['left', '←', '左']]) {
  const entry = document.createElement('li');
  const marker = document.createElement('span');
  const name = document.createElement('span');
  marker.textContent = arrow;
  marker.setAttribute('aria-hidden', 'true');
  entry.append(marker, name);
  find('nearby').append(entry);
  nearbyTiles.set(direction, { entry, name, label });

  const button = document.querySelector(`[data-direction="${direction}"]`);
  const hint = itemIcon(TILE.MATTOCK);
  hint.className = 'maze-break-hint';
  hint.hidden = true;
  button.append(hint);
  button.onclick = () => action(game => move(game, direction));
  directionButtons.set(direction, { button, hint });
}
for (const [key, item] of Object.entries(items)) {
  const entry = document.createElement('li');
  const count = document.createElement('span');
  entry.append(itemIcon(itemTiles[key]), count);
  find('inventory').append(entry);
  inventory.set(key, { entry, count });

  if (!item.price) continue;
  const product = document.createElement('li');
  product.className = 'maze-good';
  const description = document.createElement('div');
  const name = document.createElement('strong');
  const details = document.createElement('small');
  name.textContent = item.label;
  description.append(name, details);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.item = key;
  button.lang = 'en';
  button.textContent = 'BUY';
  product.append(itemIcon(itemTiles[key]), description, button);
  find('goods').append(product);
  goods.set(key, { button, details });
  button.addEventListener('click', () => {
    if (phase !== 'shop' || !buy(run, key)) return;
    audio('item');
    saveCheckpoint();
    updateShop();
    find('shop-note').textContent = `${item.label}を 1こ 買った。`;
    if (button.disabled) find('enter').focus();
  });
}

function updateShop() {
  find('shop-title').textContent = `${run.floor}F SHOP`;
  find('wallet').textContent = `COIN ${run.coin} · HP ${run.hp} / ${run.hpMax}`;
  for (const [key, { button, details }] of goods) {
    const cost = price(run, key);
    details.textContent = `${cost} COIN · 所持 ${run[key]}`;
    button.disabled = run.coin < cost;
    button.setAttribute('aria-label', `${items[key].label}を ${cost} コインで買う`);
  }
}

function shop() {
  game = null;
  show('shop');
  updateShop();
  find('shop-note').textContent = '';
  find('shop-title').focus({ preventScroll: true });
}

function enter() {
  try {
    render ??= mazeScene(find('board'));
    game = enterFloor(run);
    show('play');
    find('launch-status').textContent = '';
    find('floor').textContent = run.floor ? `${run.floor}F` : 'PRACTICE';
    find('tutorial').hidden = run.floor !== 0;
    find('tutorial').textContent = run.floor ? '' : '右へ進んでランタンを拾い、LAMPを押そう。';
    updatePlay();
    find('floor').focus({ preventScroll: true });
  } catch {
    title();
    find('launch-status').textContent = 'ゲーム画面を表示できませんでした。';
  }
}

function updateAction(id, key, enabled, label) {
  const button = find(id);
  if (button.dataset.tool !== key) {
    button.querySelector('.maze-action-icon').replaceChildren(itemIcon(itemTiles[key]));
    button.dataset.tool = key;
  }
  find(`${id}-stock`).textContent = `×${run[key]}`;
  button.setAttribute('aria-label', `${label}、${items[key].label} ${run[key]}こ`);
  button.disabled = !enabled;
}

function updatePlay() {
  updateSight(game);
  find('hp-count').textContent = `HP ${run.hp}/${run.hpMax}`;
  find('hp').max = run.hpMax;
  find('hp').value = run.hp;
  find('coins').textContent = `COIN ${run.coin}`;
  find('lamp-fuel').textContent = game.fuel ? `あと ${game.fuel} 歩` : '消灯中';
  find('lamp-fuel').classList.toggle('is-lit', game.fuel > 0);
  for (const [key, { entry, count }] of inventory) {
    count.textContent = run[key];
    entry.setAttribute('aria-label', `${items[key].label} ${run[key]}`);
    entry.title = items[key].label;
  }
  const tile = game.map[game.y][game.x];
  const requiredKey = tile === TILE.DOOR ? 'key2' : tile === TILE.CHEST1 || tile === TILE.CHEST2 ? 'key1' : null;
  const shownKey = requiredKey ?? (run.key2 ? 'key2' : 'key1');
  updateAction('open', shownKey, requiredKey && run[requiredKey], '開ける');
  updateAction('heal', 'portion', run.portion && run.hp < run.hpMax, '回復');
  updateAction('lamp', 'lantern', run.lantern && game.fuel === 0, '点灯');
  for (const [direction, [dx, dy]] of Object.entries(directions)) {
    const x = game.x + dx;
    const y = game.y + dy;
    const type = game.visible.has(tileKey(x, y)) ? game.map[y][x] : undefined;
    const nearby = nearbyTiles.get(direction);
    const name = type >= TILE.ENEMY0 ? '敵' : tileNames[type];
    nearby.name.textContent = name ?? '—';
    nearby.entry.setAttribute('aria-label', `${nearby.label} ${name ?? '見えない'}`);
    nearby.entry.classList.toggle('is-danger', type === TILE.PEAK || type >= TILE.ENEMY0);
    const { button, hint } = directionButtons.get(direction);
    const breakable = canBreakWall(game, x, y);
    hint.hidden = !breakable;
    button.setAttribute('aria-label', breakable ? `${nearby.label}の壁をつるはしで壊す` : nearby.label);
  }
  render(game);
}

function respond(result) {
  if (result.sound) audio(result.sound);
  if (result.advance) {
    if (run.floor >= 21) finish('CLEAR!');
    else {
      saveCheckpoint();
      shop();
    }
    return;
  }
  if (result.message) appendLog(result.message);
  updatePlay();
  if (run.hp <= 0) {
    finish('GAME OVER');
    return;
  }
  if (!reducedMotion.matches && (result.light || result.sound === 'item' || result.sound === 'hit')) {
    flash.dataset.effect = result.light ? 'lamp' : result.sound;
    reaction?.cancel();
    reaction = flash.animate([{ opacity: .35 }, { opacity: 0 }], { duration: 220 });
  }
}

function finish(message) {
  save(bestKey, Math.max(run.floor, bestFloor()));
  save(checkpointKey, null);
  find('result-title').textContent = message;
  find('summary').textContent = `FLOOR ${Math.min(20, run.floor)}`;
  find('result-coins').textContent = `COIN ${run.coin}`;
  show('result');
  find('result-title').focus({ preventScroll: true });
}

function start() {
  run = newSave();
  save(checkpointKey, null);
  enter();
}

function leave() {
  title();
  find('start').focus();
}

function action(handler) {
  if (phase === 'play') respond(handler(game));
}

function useMedicine() {
  const hp = run.hp;
  const message = heal(run);
  return { message, sound: run.hp > hp ? 'correct' : undefined };
}

find('start').onclick = () => {
  if (!checkpoint() || window.confirm('途中の記録を消して、最初から始めますか？')) start();
};
find('resume').onclick = () => {
  run = checkpoint();
  if (run) shop();
};
find('enter').onclick = enter;
find('retry').onclick = start;
find('quit').onclick = leave;
find('shop-back').onclick = leave;
find('open').onclick = () => action(open);
find('heal').onclick = () => action(useMedicine);
find('lamp').onclick = () => action(lightLamp);

const arrowKeys = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
document.addEventListener('keydown', event => {
  if (phase !== 'play' || event.altKey || event.metaKey || event.ctrlKey) return;
  const direction = arrowKeys[event.key];
  if (direction) {
    event.preventDefault();
    action(game => move(game, direction));
    return;
  }
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 'enter' && (!event.target.closest('button, a') || event.target.matches('[data-direction]'))) {
    event.preventDefault();
    action(open);
  } else if (key === 'h' || key === 'l') {
    event.preventDefault();
    action(key === 'h' ? useMedicine : lightLamp);
  }
});
title();
