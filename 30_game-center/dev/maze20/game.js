import { gameAudio } from '../../src/common/audio.js';
import { load, save } from '../../src/common/storage.js';
import {
  buy, canBreakWall, directions, enterFloor, heal, items, LANTERN, lightLamp, move, newSave,
  open, price, TILE, updateSight, validSave,
} from './rules.js';
import { itemIcon, mazePoint, mazeScene } from './scene.js';

const find = id => document.getElementById(id);
const checkpointKey = 'maze-dev:checkpoint';
const bestKey = 'maze-dev:best';
const audio = gameAudio(find('sound'), { iconOnly: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flash = find('flash');
const effects = find('effects');
const pendingStock = new Map();
const log = find('message');
const logTimers = new Map();
const itemTiles = {
  mattock: TILE.MATTOCK, portion: TILE.PLUS_PORTION, key1: TILE.KEY1,
  sword: TILE.SWORD, key2: TILE.KEY2, lantern: LANTERN,
};

let phase;
let run;
let game;
let render;
let reaction;
let motion;
let spikeTrap;
let healAura = null;
let frame;
let finishTimer;

function show(next) {
  phase = next;
  document.body.dataset.mazeView = next;
  const inMaze = next === 'play' || next === 'result';
  for (const panel of ['setup', 'shop', 'play']) find(panel).hidden = panel !== (next === 'result' ? 'play' : next);
  find('frame-title').hidden = next !== 'setup';
  find('title-actions').hidden = next !== 'setup';
  find('exit').hidden = next !== 'setup';
  find(inMaze ? 'play-tools' : next === 'shop' ? 'shop-tools' : 'title-tools').append(find('sound'));
  find('start').hidden = next !== 'setup';
  find('result').hidden = find('retry').hidden = next !== 'result';
  find('controls').hidden = next !== 'play';
  find('map-hud').hidden = log.hidden = next !== 'play';
  if (next !== 'play') {
    for (const entry of logTimers.keys()) removeLog(entry);
    clearTimeout(finishTimer);
    finishTimer = null;
    cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    spikeTrap = null;
    healAura = null;
    reaction?.cancel();
    effects.replaceChildren();
    pendingStock.clear();
  }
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
const directionButtons = new Map();
for (const [direction, label] of [['up', '上'], ['right', '右'], ['down', '下'], ['left', '左']]) {
  const button = document.querySelector(`[data-direction="${direction}"]`);
  const hint = itemIcon(TILE.MATTOCK);
  hint.className = 'maze-break-hint';
  hint.hidden = true;
  button.append(hint);
  button.onclick = () => action(game => move(game, direction));
  directionButtons.set(direction, { button, hint, label });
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

function updateStock() {
  const shown = key => Math.max(0, run[key] - (pendingStock.get(key) ?? 0));
  find('coins').textContent = `COIN ${shown('coin')}`;
  for (const [key, { entry, count }] of inventory) {
    count.textContent = shown(key);
    entry.setAttribute('aria-label', `${items[key].label} ${shown(key)}`);
    entry.title = items[key].label;
  }
}

function updatePlay() {
  updateSight(game);
  find('hp-count').textContent = `HP ${run.hp}/${run.hpMax}`;
  find('hp').max = run.hpMax;
  find('hp').value = run.hp;
  updateStock();
  find('lamp-fuel').textContent = game.fuel ? `あと ${game.fuel} 歩` : '消灯中';
  find('lamp-fuel').classList.toggle('is-lit', game.fuel > 0);
  const tile = game.map[game.y][game.x];
  const requiredKey = tile === TILE.DOOR ? 'key2' : tile === TILE.CHEST1 || tile === TILE.CHEST2 ? 'key1' : null;
  const shownKey = requiredKey ?? (run.key2 ? 'key2' : 'key1');
  updateAction('open', shownKey, requiredKey && run[requiredKey], '開ける');
  updateAction('heal', 'portion', run.portion && run.hp < run.hpMax, '回復');
  updateAction('lamp', 'lantern', run.lantern && game.fuel === 0, '点灯');
  for (const [direction, [dx, dy]] of Object.entries(directions)) {
    const x = game.x + dx;
    const y = game.y + dy;
    const { button, hint, label } = directionButtons.get(direction);
    const breakable = canBreakWall(game, x, y);
    hint.hidden = !breakable;
    button.setAttribute('aria-label', breakable ? `${label}の壁をつるはしで壊す` : label);
  }
  if (!frame) drawFrame(performance.now());
}

function playerPosition(now, destination = game) {
  if (!motion) return destination;
  const progress = Math.max(0, Math.min(1, (now - motion.start) / 115));
  const fraction = progress * (2 - progress);
  return {
    x: motion.x + (destination.x - motion.x) * fraction,
    y: motion.y + (destination.y - motion.y) * fraction,
    bob: Math.sin(progress * Math.PI) * 3,
    done: progress === 1,
  };
}

function drawFrame(now) {
  frame = null;
  const position = playerPosition(now);
  let trap;
  if (spikeTrap) {
    const elapsed = now - spikeTrap.start;
    if (elapsed >= 265) spikeTrap = null;
    else if (elapsed >= 0) trap = {
      ...spikeTrap, extension: Math.min(elapsed / 55, 1, (265 - elapsed) / 85),
      blood: (elapsed - 42) / 223,
    };
  }
  const aura = healAura === null ? -1 : (now - healAura) / 540;
  if (aura >= 1) healAura = null;
  render(game, position, position.bob, trap, aura);
  if (position.done) motion = null;
  if (motion || spikeTrap || healAura !== null) frame = requestAnimationFrame(drawFrame);
}

function sceneEffect(node, point, keyframes, options, done) {
  node.classList.add('maze-effect');
  node.style.left = `${point.x * 100}%`;
  node.style.top = `${point.y * 100}%`;
  effects.append(node);
  node.animate(keyframes, options).onfinish = () => {
    if (!node.isConnected) return;
    node.remove();
    done?.();
  };
}

function effectText(text, className) {
  const node = document.createElement('span');
  node.textContent = text;
  node.className = className;
  return node;
}

function collectAnimation(key, amount, point, delay) {
  const slot = key === 'coin' ? find('coins') : inventory.get(key).entry;
  const area = effects.getBoundingClientRect();
  const target = slot.getBoundingClientRect();
  const x = target.left + target.width / 2 - area.left - point.x * area.width;
  const y = target.top + target.height / 2 - area.top - point.y * area.height;
  pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  sceneEffect(itemIcon(key === 'coin' ? TILE.COIN : itemTiles[key]), point, [
    { transform: 'translateY(0) scale(1)', opacity: 1 },
    { transform: 'translateY(-24px) scale(1.18)', opacity: 1, offset: .36 },
    { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 },
  ], { duration: 470, delay, fill: 'backwards', easing: 'ease-out' }, () => {
    const pending = pendingStock.get(key) - amount;
    if (pending) pendingStock.set(key, pending);
    else pendingStock.delete(key);
    updateStock();
  });
}

function playEffects(result, before) {
  if (reducedMotion.matches) return;
  const delay = result.step ? 105 : 0;
  const point = mazePoint(game);
  if (result.trap) spikeTrap = { x: game.x, y: game.y, start: performance.now() + delay };
  if (result.brokeWall) {
    sceneEffect(itemIcon(TILE.MATTOCK), point, [
      { transform: 'translate(-13px,-20px) rotate(-70deg)', opacity: 1 },
      { transform: 'translate(3px,-2px) rotate(38deg)', opacity: 1, offset: .45 },
      { transform: 'translate(10px,7px) rotate(52deg)', opacity: 0 },
    ], { duration: 265 });
    sceneEffect(effectText('▪ ✦ ▪', 'maze-debris'), point, [
      { transform: 'scale(.5)', opacity: 0 }, { transform: 'translateY(-8px) scale(1)', opacity: 1 },
      { transform: 'translateY(9px) scale(1.55)', opacity: 0 },
    ], { delay: 95, duration: 220, fill: 'backwards' });
  }
  const recovered = run.hp - before.hp;
  if (recovered > 0) {
    healAura = performance.now() + delay;
    sceneEffect(effectText(`+${recovered} HP`, 'maze-heal-effect'), point, [
      { transform: 'translateY(1px)', opacity: .2 },
      { transform: 'translateY(-17px)', opacity: 1, offset: .34 },
      { transform: 'translateY(-35px)', opacity: 0 },
    ], { delay, duration: 540, fill: 'backwards' });
  }
  for (const key of ['coin', ...inventory.keys()]) {
    if (run[key] > before[key]) collectAnimation(key, run[key] - before[key], point, delay);
  }
  if (result.light || result.sound === 'hit' || recovered > 0) {
    flash.dataset.effect = result.sound === 'hit' ? 'hit' : recovered > 0 ? 'heal' : 'lamp';
    reaction?.cancel();
    reaction = flash.animate([{ opacity: .6 }, { opacity: 0 }], { delay, duration: 230 });
  }
}

function respond(result, before) {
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
  if (result.step && !reducedMotion.matches) {
    const now = performance.now();
    const from = motion ? playerPosition(now, before) : result.step;
    motion = { x: from.x, y: from.y, start: now };
  }
  playEffects(result, before);
  updatePlay();
  if (run.hp <= 0) {
    if (reducedMotion.matches) finish('GAME OVER');
    else finishTimer = setTimeout(() => finish('GAME OVER'), 390);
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
  if (phase !== 'play' || finishTimer) return;
  const before = { ...run, x: game.x, y: game.y };
  respond(handler(game), before);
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
find('shop-back').onclick = () => {
  saveCheckpoint();
  leave();
};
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
