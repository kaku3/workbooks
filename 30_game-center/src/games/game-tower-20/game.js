import { gameAudio } from '../../common/audio.js';
import { load, save } from '../../common/storage.js';
import {
  buy, canBreakWall, directions, enterFloor, heal, items, LANTERN, move, newSave,
  open, price, TILE, updateSight, validSave,
} from './tower-rules.js';
import { drawMazeShop, itemIcon, mazePoint, mazeScene } from './scene.js';

const find = id => document.getElementById(id);
const checkpointKey = 'maze:checkpoint';
const bestKey = 'maze:best';
const audio = gameAudio(find('sound'), { iconOnly: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flash = find('flash');
const doorFade = find('door-fade');
const health = find('hp');
const healthLoss = find('hp-loss');
const effects = find('effects');
const stockEffects = find('stock-effects');
const pendingStock = new Map();
const log = find('message');
const practiceMessage = find('practice-message');
const shopNote = find('shop-note');
const logTimers = new Map();
const stepDuration = 145;
const slashDuration = 360;
const eatDuration = 400;
const doorDuration = 1100;
const itemTiles = {
  mattock: TILE.MATTOCK, portion: TILE.PLUS_PORTION, key1: TILE.KEY1,
  sword: TILE.SWORD, key2: TILE.KEY2, lantern: LANTERN,
};
const shopHelp = {
  mattock: '外周以外の壁に向かって進むと、1個使って壁を壊します。',
  portion: 'XキーかHEALで1個使い、HPを回復します。',
  key1: '宝箱のマスに立ってZキーかOPENで使います。',
  sword: '敵にぶつかると自動で使い、受けるダメージを減らします。',
};

let phase;
let run;
let game;
let render;
let reaction;
let screenShake;
let healthLossAnimation;
let motion;
let facing = 1;
let slashes = [];
let spikeTrap;
let eating;
let doorway;
let doorReveal;
let healAura = null;
let frame;
let finishTimer;
let shopNoteTimer;
let practiceTimer;

function show(next) {
  phase = next;
  doorReveal?.cancel();
  clearTimeout(shopNoteTimer);
  shopNote.textContent = '';
  document.body.dataset.mazeView = next;
  const inMaze = next === 'play' || next === 'result';
  for (const panel of ['setup', 'shop', 'play']) find(panel).hidden = panel !== (next === 'result' ? 'play' : next);
  find(inMaze ? 'play-tools' : next === 'shop' ? 'shop-tools' : 'title-tools').append(find('sound'));
  find('maze-status').hidden = next === 'setup';
  find('start').hidden = next !== 'setup';
  find('result').hidden = find('retry').hidden = next !== 'result';
  find('controls').hidden = next !== 'play';
  log.hidden = next !== 'play' || run.floor === 0;
  if (next !== 'play') {
    clearPracticeMessage();
    document.body.removeAttribute('data-low-health');
    if (next !== 'result') healthLossAnimation?.cancel();
    for (const entry of logTimers.keys()) removeLog(entry);
    clearTimeout(finishTimer);
    finishTimer = null;
    cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    facing = 1;
    slashes = [];
    spikeTrap = null;
    eating = null;
    doorway = null;
    find('controls').inert = false;
    find('quit').disabled = false;
    healAura = null;
    reaction?.cancel();
    screenShake?.cancel();
    effects.replaceChildren();
    stockEffects.replaceChildren();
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

function clearPracticeMessage() {
  clearTimeout(practiceTimer);
  practiceMessage.textContent = '';
}

function showPracticeMessage(message) {
  clearPracticeMessage();
  practiceMessage.textContent = message;
  practiceTimer = setTimeout(clearPracticeMessage, 4500);
}

function checkpoint() {
  const saved = load(checkpointKey, null);
  if (!saved || typeof saved !== 'object') return null;
  const checkpoint = { lantern: 0, ...saved };
  return validSave(checkpoint) ? structuredClone(checkpoint) : null;
}

function saveCheckpoint() {
  save(checkpointKey, structuredClone(run));
  recordBest();
}

function bestRecord() {
  const saved = load(bestKey, 0);
  const floor = typeof saved === 'number' ? saved : saved?.floor;
  const coin = saved?.coin;
  return {
    floor: Number.isInteger(floor) && floor >= 0 && floor <= 21 ? floor : 0,
    coin: Number.isSafeInteger(coin) && coin >= 0 ? coin : 0,
  };
}

function betterRun(candidate, best) {
  return candidate.floor > best.floor || candidate.floor === best.floor && candidate.coin > best.coin;
}

function recordBest() {
  if (betterRun(run, bestRecord())) save(bestKey, { floor: run.floor, coin: run.coin });
}

function title() {
  game = null;
  show('setup');
  const saved = checkpoint();
  const record = bestRecord();
  const best = saved && betterRun(saved, record) ? saved : record;
  const floor = best.floor === 21 ? 'CLEAR' : best.floor ? `${best.floor}F` : '—';
  find('best').textContent = `HI ${floor}  COIN ${best.coin}`;
  const resume = find('resume');
  resume.hidden = !saved;
  if (saved) {
    const destination = `CONTINUE · ${saved.floor}F SHOP`;
    resume.title = destination;
    resume.setAttribute('aria-label', destination);
  }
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
  const help = document.createElement('button');
  help.type = 'button';
  help.className = 'maze-good-help';
  help.textContent = '?';
  help.setAttribute('aria-label', `${item.label}の説明`);
  help.onclick = () => showShopToast(`${item.label}　${shopHelp[key]}`);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.item = key;
  button.lang = 'en';
  button.textContent = 'BUY';
  product.append(itemIcon(itemTiles[key]), description, help, button);
  find('goods').append(product);
  goods.set(key, { button, details });
  button.addEventListener('click', () => {
    if (phase !== 'shop' || !buy(run, key)) return;
    audio('item');
    saveCheckpoint();
    updateShop();
    showShopToast(`${item.label}を 1こ 買った。`);
  });
}

function showShopToast(message) {
  clearTimeout(shopNoteTimer);
  shopNote.textContent = message;
  shopNoteTimer = setTimeout(() => { shopNote.textContent = ''; }, 4500);
}

function updateShop() {
  find('shop-title').textContent = `${run.floor}F SHOP`;
  updateHealth();
  updateStock();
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
}

function enter() {
  try {
    render ??= mazeScene(find('board'));
    game = enterFloor(run);
    show('play');
    find('launch-status').textContent = '';
    find('floor').textContent = run.floor ? `${run.floor}F` : 'PRACTICE';
    updatePlay();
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

function updateHealth(previous = run.hp) {
  find('hp-count').textContent = `HP ${run.hp}/${run.hpMax}`;
  health.max = run.hpMax;
  health.value = run.hp;
  const remaining = run.hp / run.hpMax;
  document.body.toggleAttribute('data-low-health', phase === 'play' && remaining <= .25);
  if (reducedMotion.matches || run.hp > previous) {
    healthLossAnimation?.cancel();
    return;
  }
  if (run.hp === previous) return;

  let trailing = previous / run.hpMax;
  if (healthLossAnimation?.playState === 'running') {
    const track = healthLoss.parentElement.getBoundingClientRect();
    if (track.width) {
      const right = healthLoss.getBoundingClientRect().right;
      trailing = Math.max(trailing, Math.min(1, (right - track.left) / track.width));
    }
    healthLossAnimation.cancel();
  }
  healthLoss.style.left = `${remaining * 100}%`;
  healthLoss.style.width = `${(trailing - remaining) * 100}%`;
  healthLossAnimation = healthLoss.animate([
    { transform: 'scaleX(1)' },
    { transform: 'scaleX(1)', offset: .18, easing: 'ease-out' },
    { transform: 'scaleX(0)' },
  ], { duration: 680 });
}

function updatePlay(previousHp) {
  updateSight(game);
  updateHealth(previousHp);
  updateStock();
  find('lamp-fuel').textContent = game.fuel ? `ランタン あと ${game.fuel} 歩` : 'ランタン 消灯中';
  find('lamp-fuel').classList.toggle('is-lit', game.fuel > 0);
  const tile = game.map[game.y][game.x];
  const requiredKey = tile === TILE.DOOR ? 'key2' : tile === TILE.CHEST1 || tile === TILE.CHEST2 ? 'key1' : null;
  const shownKey = requiredKey ?? (run.key2 ? 'key2' : 'key1');
  updateAction('open', shownKey, requiredKey && run[requiredKey], '開ける');
  updateAction('heal', 'portion', run.portion && run.hp < run.hpMax, '回復');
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
  const progress = Math.max(0, Math.min(1, (now - motion.start) / stepDuration));
  const fraction = progress * (2 - progress);
  return {
    x: motion.x + (destination.x - motion.x) * fraction,
    y: motion.y + (destination.y - motion.y) * fraction,
    bob: Math.sin(progress * Math.PI) * 1.5,
    stride: Math.sin(progress * 2 * Math.PI),
    done: progress === 1,
  };
}

function drawFrame(now) {
  frame = null;
  const position = playerPosition(now);
  let trap;
  let bounce = 0;
  if (spikeTrap) {
    const elapsed = now - spikeTrap.start;
    if (elapsed >= 265) spikeTrap = null;
    else if (elapsed >= 0) {
      trap = { ...spikeTrap, extension: Math.min(elapsed / 55, 1, (265 - elapsed) / 85),
        blood: (elapsed - 42) / 223 };
      bounce = 7 * Math.sin(Math.PI * Math.min(1, elapsed / 205));
    }
  }
  let meal;
  if (eating) {
    const progress = (now - eating.start) / eatDuration;
    if (progress >= 1) eating = null;
    else if (progress >= 0) meal = { tile: eating.tile, progress };
  }
  const aura = healAura === null ? -1 : (now - healAura) / 540;
  if (aura >= 1) healAura = null;
  slashes = slashes.filter(slash => now - slash.start < slashDuration);
  const exitProgress = doorway ? Math.min(1, Math.max(0, (now - doorway.start) / doorDuration)) : null;
  render(game, position, {
    trap, aura, bounce, meal, exitProgress,
    slashes: slashes.map(slash => ({ ...slash, progress: (now - slash.start) / slashDuration })),
  });
  if (exitProgress !== null) {
    doorFade.style.opacity = Math.max(0, (exitProgress - .76) / .24);
    if (exitProgress === 1) {
      finishDoorway();
      return;
    }
  }
  if (position.done) motion = null;
  if (motion || spikeTrap || eating || doorway || healAura !== null || slashes.length) frame = requestAnimationFrame(drawFrame);
}

function sceneEffect(node, point, keyframes, options, done, layer = effects) {
  node.classList.add('maze-effect');
  node.style.left = `${point.x * 100}%`;
  node.style.top = `${point.y * 100}%`;
  layer.append(node);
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
  const overlay = stockEffects.getBoundingClientRect();
  const target = slot.getBoundingClientRect();
  const startX = area.left + point.x * area.width;
  const startY = area.top + point.y * area.height;
  const start = { x: (startX - overlay.left) / overlay.width, y: (startY - overlay.top) / overlay.height };
  const x = target.left + target.width / 2 - startX;
  const y = target.top + target.height / 2 - startY;
  pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  sceneEffect(itemIcon(key === 'coin' ? TILE.COIN : itemTiles[key]), start, [
    { transform: 'translateY(0) scale(1)', opacity: 1 },
    { transform: 'translateY(-24px) scale(1.18)', opacity: 1, offset: .36 },
    { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 },
  ], { duration: 470, delay, fill: 'backwards', easing: 'ease-out' }, () => {
    const pending = pendingStock.get(key) - amount;
    if (pending) pendingStock.set(key, pending);
    else pendingStock.delete(key);
    updateStock();
  }, stockEffects);
}

function playEffects(result, before) {
  if (reducedMotion.matches) return;
  const delay = result.step ? stepDuration - 10 : 0;
  const now = performance.now();
  const point = mazePoint(game);
  if (result.trap) {
    spikeTrap = { x: game.x, y: game.y, start: now + delay };
    screenShake?.cancel();
    screenShake = find('board').closest('.maze-screen').animate([
      { transform: 'translate(0, 0)' },
      { transform: 'translate(-4px, 2px)' },
      { transform: 'translate(4px, -2px)' },
      { transform: 'translate(-2px, 1px)' },
      { transform: 'translate(2px, 0)' },
      { transform: 'translate(0, 0)' },
    ], { delay, duration: 210 });
  }
  if (result.meat !== undefined) eating = { tile: result.meat, start: now + delay };
  if (result.slashedEnemy !== undefined) {
    slashes.push({ x: game.x, y: game.y, tile: result.slashedEnemy, facing, start: now + stepDuration * .7 });
  }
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
    healAura = now + delay;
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

function finishDoorway() {
  const animated = Boolean(doorway);
  doorFade.style.removeProperty('opacity');
  if (run.floor >= 21) finish('CLEAR!');
  else shop();
  if (animated) doorReveal = doorFade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230 });
}

function goThroughDoor() {
  clearPracticeMessage();
  if (run.floor < 21) saveCheckpoint();
  if (reducedMotion.matches) {
    finishDoorway();
    return;
  }
  const now = performance.now();
  doorway = { start: motion ? Math.max(now, motion.start + stepDuration) : now };
  find('controls').inert = true;
  find('quit').disabled = true;
  updatePlay();
}

function respond(result, before) {
  if (result.sound) audio(result.sound);
  if (result.advance) {
    goThroughDoor();
    return;
  }
  if (result.message) {
    if (run.floor === 0) showPracticeMessage(result.message);
    else appendLog(result.message);
  }
  if (result.step && game.x !== result.step.x) facing = Math.sign(game.x - result.step.x);
  if (result.step && !reducedMotion.matches) {
    const now = performance.now();
    const from = motion ? playerPosition(now, before) : result.step;
    motion = { x: from.x, y: from.y, start: now };
  }
  playEffects(result, before);
  updatePlay(before.hp);
  if (run.hp <= 0) {
    if (reducedMotion.matches) finish('GAME OVER');
    else finishTimer = setTimeout(() => finish('GAME OVER'), 390);
  }
}

function finish(message) {
  recordBest();
  save(checkpointKey, null);
  find('result-title').textContent = message;
  find('summary').textContent = `FLOOR ${Math.min(20, run.floor)}`;
  find('result-coins').textContent = `COIN ${run.coin}`;
  show('result');
}

function start() {
  run = newSave();
  save(checkpointKey, null);
  enter();
}

function action(handler) {
  if (phase !== 'play' || finishTimer || doorway) return;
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
find('quit').onclick = title;
find('shop-back').onclick = () => {
  saveCheckpoint();
  title();
};
find('open').onclick = () => action(open);
find('heal').onclick = () => action(useMedicine);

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
  if (key === 'z' || key === 'x') {
    event.preventDefault();
    action(key === 'z' ? open : useMedicine);
  }
});
drawMazeShop(find('shop-art'));
title();
