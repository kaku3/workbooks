import { gameAudio } from '../../common/audio.js';
import { load, save } from '../../common/storage.js';
import {
  buy, canBreakWall, directions, enterFloor, heal, items, LANTERN, move, newSave,
  open, price, TILE, updateSight, validSave,
} from './tower-rules.js';
import { drawMazeShop, itemIcon, mazePoint, mazeScene } from './scene.js';

const find = id => document.getElementById(id);
const lampFuel = find('lamp-fuel');
const lampSteps = find('lamp-steps');
lampFuel.prepend(itemIcon(LANTERN));
const checkpointKey = 'maze:checkpoint';
const bestKey = 'maze:best';
const audio = gameAudio(find('sound'), { iconOnly: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flash = find('flash');
const doorFade = find('door-fade');
const health = find('hp');
const healthChange = find('hp-change');
const effects = find('effects');
const stockEffects = find('stock-effects');
const pendingStock = new Map();
const chestReveals = new Map();
const log = find('message');
const hintBubble = find('maze-hint');
const shopNote = find('shop-note');
const logTimers = new Map();
const stepDuration = 145;
const fightDuration = 360;
const chainStepLimit = 3;
const rewardDisplayDuration = 1250;
const eatDuration = 400;
const healthNumberDuration = 600;
const healthSettleDuration = 360;
const doorDuration = 1100;
const itemTiles = {
  mattock: TILE.MATTOCK, portion: TILE.PLUS_PORTION, key1: TILE.KEY1,
  sword: TILE.SWORD, key2: TILE.KEY2,
};
const shopHelp = {
  mattock: '外周以外の壁に向かって進むと、1個使って壁を壊します。',
  portion: 'XキーかHEALで1個使い、HPを回復します。',
  key1: '宝箱のマスに立ってZキーかOPENで使います。',
  sword: '敵にぶつかると自動で使い、受けるダメージを減らします。',
};

function fillHelp(id, entries) {
  find(id).replaceChildren(...entries.map(([tile, name, description]) => {
    const item = document.createElement('li');
    const copy = document.createElement('div');
    const heading = document.createElement('strong');
    const text = document.createElement('span');
    heading.textContent = name;
    text.textContent = description;
    copy.append(heading, text);
    item.append(itemIcon(tile), copy);
    return item;
  }));
}

fillHelp('help-items', [
  [LANTERN, 'ランタン', '拾うと点灯し、16歩ぶん視界が広がります。'],
  [TILE.COIN, 'コイン', '拾ったコインはショップで道具を買うのに使います。'],
  [TILE.MATTOCK, items.mattock.label, shopHelp.mattock],
  [TILE.SWORD, items.sword.label, shopHelp.sword],
  [TILE.PLUS_PORTION, items.portion.label, shopHelp.portion],
  [TILE.KEY1, items.key1.label, shopHelp.key1],
  [TILE.KEY2, items.key2.label, '扉のマスに立ってZキーかOPENで使うと、次の階に進めます。'],
  [TILE.PLUS0_PORTION, '肉', '拾った場で食べてHPが回復します。'],
  [TILE.RANDOM0_PORTION, 'ふしぎな肉', '拾った場で食べます。HPが回復することも、減ることもあります。'],
]);
fillHelp('help-objects', [
  [TILE.CHEST1, '道具の宝箱', '銀のかぎで開けると、つるはし・くすり・けんが入っていることがあります。'],
  [TILE.CHEST2, '金色の宝箱', '銀のかぎで開けると、主にコインが手に入ります。'],
  [TILE.DOOR, '次の階への扉', '金のかぎを使い、ZキーかOPENで開けます。'],
  [TILE.PEAK, 'トゲの床', '穴のある床を踏むとトゲが飛び出し、HPが減ります。'],
]);
fillHelp('help-enemies', [
  [TILE.ENEMY0, 'スライム', '小さく跳ねる、いちばん弱い敵です。剣1本で戦闘ダメージを防げます。'],
  [TILE.ENEMY1, 'ゴブリン', '尖った耳と小さな武器が目印です。剣2本で戦闘ダメージを防げます。'],
  [TILE.ENEMY2, '骸骨騎士', '青い鎧と盾をまとい、ゆらゆらと浮かびます。剣2本で戦闘ダメージを防げます。'],
  [TILE.ENEMY3, 'オーガ', '大きな棍棒を持った巨体の敵です。剣3本が必要で、深い階ほど強くなります。'],
  [TILE.ENEMY4, 'ドラゴン', '角と翼を持つ、塔の最深部の敵です。剣3本で戦闘ダメージを防げ、倒すと3,000コインを得ます。'],
]);
find('help-open').onclick = () => find('maze-help').showModal();

let phase;
let run;
let game;
let render;
let reaction;
let screenShake;
let healthChangeAnimation;
let motion;
let facing = 1;
let fights = [];
let spikeTrap;
let eating;
let doorway;
let doorReveal;
let healAura = null;
let frame;
let lastDrawnAt = -Infinity;
let finishTimer;
let shopNoteTimer;
let hintTimer;
let coinChain;
const rewardTimers = new Map();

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
  log.hidden = next !== 'play';
  if (next !== 'play') {
    clearHint();
    document.body.removeAttribute('data-low-health');
    if (next !== 'result') healthChangeAnimation?.cancel();
    for (const entry of logTimers.keys()) removeLog(entry);
    clearTimeout(finishTimer);
    finishTimer = null;
    cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    facing = 1;
    fights = [];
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
    chestReveals.clear();
    if (next === 'result') updateStock();
    coinChain = null;
    for (const [label, timer] of rewardTimers) {
      clearTimeout(timer);
      label.textContent = '';
    }
    rewardTimers.clear();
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

function clearHint() {
  clearTimeout(hintTimer);
  hintBubble.textContent = '';
}

function showHint(message) {
  clearHint();
  hintBubble.textContent = message;
  hintTimer = setTimeout(clearHint, 4500);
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
  resume.classList.toggle('primary', Boolean(saved));
  find('start').classList.toggle('primary', !saved);
  if (saved) {
    const destination = `CONTINUE · ${saved.floor}F SHOP`;
    resume.title = destination;
    resume.setAttribute('aria-label', destination);
    resume.focus({ preventScroll: true });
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
  if (key === 'lantern') continue;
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
    if (!run.floor) showHint('矢印キーか十字パッドで移動。まずはランタンを拾おう。');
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

function updateHealth(previous = run.hp, delay = 0) {
  find('hp-count').textContent = `HP ${run.hp}/${run.hpMax}`;
  health.max = run.hpMax;
  health.value = run.hp;
  const remaining = run.hp / run.hpMax;
  document.body.toggleAttribute('data-low-health', phase === 'play' && remaining <= .25);
  if (run.hp === previous) return;

  const prior = previous / run.hpMax;
  healthChange.dataset.change = run.hp > previous ? 'gain' : 'loss';
  healthChange.style.left = `${Math.min(prior, remaining) * 100}%`;
  healthChange.style.width = `${Math.abs(remaining - prior) * 100}%`;
  healthChangeAnimation?.cancel();
  const hold = delay + healthNumberDuration;
  const duration = hold + healthSettleDuration;
  const reduce = reducedMotion.matches;
  healthChangeAnimation = healthChange.animate([
    { transform: 'scaleX(1)', opacity: 1 },
    { transform: 'scaleX(1)', opacity: 1, offset: hold / duration, easing: 'ease-out' },
    { transform: reduce ? 'scaleX(1)' : 'scaleX(0)', opacity: reduce ? 0 : 1 },
  ], { duration });
}

function updatePlay(previousHp, delay) {
  updateSight(game);
  updateHealth(previousHp, delay);
  updateStock();
  lampFuel.hidden = game.fuel === 0;
  lampSteps.textContent = game.fuel ? `${game.fuel}歩` : '';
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
  if (!frame) drawFrame(performance.now(), true);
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

function drawFrame(now, force = false) {
  frame = null;
  const hasEffects = motion || spikeTrap || eating || doorway || healAura !== null || fights.length;
  if (!force && !hasEffects && !reducedMotion.matches && now - lastDrawnAt < 50) {
    frame = requestAnimationFrame(drawFrame);
    return;
  }
  lastDrawnAt = now;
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
  fights = fights.filter(fight => now - fight.start < fightDuration);
  const exitProgress = doorway ? Math.min(1, Math.max(0, (now - doorway.start) / doorDuration)) : null;
  const animatedEnemies = render(game, position, {
    trap, aura, bounce, meal, exitProgress, enemyTime: reducedMotion.matches ? null : now,
    fights: fights.map(fight => ({ ...fight, progress: (now - fight.start) / fightDuration })),
  });
  for (const [reveal, tile] of chestReveals) positionChestReveal(reveal, tile, position);
  if (exitProgress !== null) {
    doorFade.style.opacity = Math.max(0, (exitProgress - .76) / .24);
    if (exitProgress === 1) {
      finishDoorway();
      return;
    }
  }
  if (position.done) motion = null;
  if (motion || spikeTrap || eating || doorway || healAura !== null || fights.length || animatedEnemies) {
    frame = requestAnimationFrame(drawFrame);
  }
}

reducedMotion.addEventListener('change', () => {
  if (phase !== 'play') return;
  if (reducedMotion.matches) {
    for (const reveal of chestReveals.keys()) reveal.remove();
    chestReveals.clear();
    for (const pickup of stockEffects.querySelectorAll('.maze-stock-pickup')) pickup.remove();
    pendingStock.clear();
    updateStock();
  }
  cancelAnimationFrame(frame);
  drawFrame(performance.now(), true);
});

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

function hudFlight(point, slot, endFraction = .5) {
  const area = effects.getBoundingClientRect();
  const startX = area.left + point.x * area.width;
  const startY = area.top + point.y * area.height;
  return stockFlight(startX, startY, slot, endFraction);
}

function stockFlight(startX, startY, slot, endFraction = .5) {
  const overlay = stockEffects.getBoundingClientRect();
  const target = slot.getBoundingClientRect();
  const start = { x: (startX - overlay.left) / overlay.width, y: (startY - overlay.top) / overlay.height };
  return { start, x: target.left + target.width * endFraction - startX, y: target.top + target.height / 2 - startY };
}

function receivePickup(key, amount) {
  const pending = pendingStock.get(key) - amount;
  if (pending) pendingStock.set(key, pending);
  else pendingStock.delete(key);
  updateStock();
}

function collectAnimation(key, amount, point, delay) {
  const slot = key === 'coin' ? find('coins') : inventory.get(key).entry;
  const { start, x, y } = hudFlight(point, slot);
  pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  const icon = itemIcon(key === 'coin' ? TILE.COIN : itemTiles[key]);
  icon.classList.add('maze-stock-pickup');
  sceneEffect(icon, start, [
    { transform: 'translateY(0) scale(1)', opacity: 1 },
    { transform: 'translateY(-24px) scale(1.18)', opacity: 1, offset: .36 },
    { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 },
  ], { duration: 470, delay, fill: 'backwards', easing: 'ease-out' }, () => receivePickup(key, amount), stockEffects);
}

function positionChestReveal(reveal, tile, camera) {
  const point = mazePoint(game, 17, { camera, tile });
  reveal.style.setProperty('--chest-x', `${point.x * 100}%`);
  reveal.style.setProperty('--chest-y', `${point.y * 100}%`);
}

function revealChestLoot(key, amount, now) {
  const coin = key === 'coin';
  const slot = coin ? find('coins') : inventory.get(key).entry;
  const count = coin ? Math.min(6, Math.ceil(amount / 50)) : amount;
  const reveal = document.createElement('div');
  reveal.className = 'maze-chest-reveal';
  reveal.style.setProperty('--chest-count', count);
  reveal.append(effectText(coin ? `+${amount} COIN` : `×${amount}`, 'maze-chest-total'));
  const row = document.createElement('div');
  row.className = 'maze-chest-row';
  reveal.append(row);

  const rewards = [];
  for (let index = 0; index < count; index++) {
    const quantity = Math.floor(amount / count) + Number(index < amount % count);
    const token = document.createElement('span');
    token.className = 'maze-chest-token';
    token.append(itemIcon(coin ? TILE.COIN : itemTiles[key]));
    if (coin) {
      token.classList.add('maze-chest-pile');
      token.append(effectText(`×${quantity}`, 'maze-chest-quantity'));
    }
    row.append(token);
    rewards.push({ token, quantity });
  }

  const tile = { x: game.x, y: game.y };
  pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  chestReveals.set(reveal, tile);
  positionChestReveal(reveal, tile, playerPosition(now));
  effects.append(reveal);
  const appearance = reveal.animate([
    { transform: 'translateY(14px) scale(.75)', opacity: 0 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: .28 },
    { transform: 'translateY(0) scale(1)', opacity: 1 },
  ], { duration: 570, fill: 'forwards' });
  appearance.onfinish = () => {
    if (!reveal.isConnected) return;
    const flights = rewards.map(({ token, quantity }) => {
      const bounds = token.getBoundingClientRect();
      return { token, quantity, ...stockFlight(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, slot) };
    });
    chestReveals.delete(reveal);
    reveal.remove();
    flights.forEach(({ token, quantity, start, x, y }, index) => {
      token.classList.add('maze-stock-pickup');
      sceneEffect(token, start, [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${x * .28}px, ${y * .35}px) scale(.95)`, opacity: 1, offset: .48 },
        { transform: `translate(${x}px, ${y}px) scale(.25)`, opacity: .15 },
      ], { duration: 330, delay: index * 45, fill: 'backwards', easing: 'ease-in' }, () => receivePickup(key, quantity), stockEffects);
    });
  };
}

function healthNumber(change, delay) {
  const node = effectText(`${change > 0 ? '+' : '\u2212'}${Math.abs(change)}`, 'maze-hp-number');
  node.dataset.change = change > 0 ? 'gain' : 'loss';
  const { start, x, y } = hudFlight(mazePoint(game, 27), health, run.hp / run.hpMax);
  const keyframes = reducedMotion.matches ? [
    { opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 },
  ] : [
    { transform: 'translateY(1px) scale(.9)', opacity: 0 },
    { transform: 'translateY(-3px) scale(1.1)', opacity: 1, offset: .13 },
    { transform: 'translateY(-8px) scale(1)', opacity: 1, offset: .45, easing: 'cubic-bezier(.45, .1, .85, .65)' },
    { transform: `translate(${x}px, ${y}px) scale(.2)`, opacity: 0 },
  ];
  sceneEffect(node, start, keyframes, { duration: healthNumberDuration, delay, fill: 'backwards' }, null, stockEffects);
}

function playEffects(result, before, delay) {
  if (reducedMotion.matches) return;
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
  if (result.combat) {
    fights.push({ ...result.combat, x: game.x, y: game.y, facing, start: now + stepDuration * .7 });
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
  if (recovered > 0) healAura = now + delay;
  if (result.chestLoot) {
    const { key, amount } = result.chestLoot;
    revealChestLoot(key, amount, now);
  } else {
    for (const key of ['coin', ...inventory.keys()]) {
      if (run[key] > before[key]) collectAnimation(key, run[key] - before[key], point, delay);
    }
  }
  const hit = result.sound === 'hit' && !result.perfectCombat;
  if (result.light || hit || recovered > 0) {
    flash.dataset.effect = hit ? 'hit' : recovered > 0 ? 'heal' : 'lamp';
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
  clearHint();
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

function showReward(id, text, delay = 0) {
  const label = find(id);
  clearTimeout(rewardTimers.get(label));
  const display = () => {
    label.textContent = text;
    rewardTimers.set(label, setTimeout(() => {
      label.textContent = '';
      rewardTimers.delete(label);
    }, rewardDisplayDuration));
  };
  if (delay > 0) rewardTimers.set(label, setTimeout(display, delay));
  else display();
}

function updateRewards(result, coins) {
  if (result.step && coinChain && ++coinChain.steps > chainStepLimit) coinChain = null;
  if (result.coinPickup) {
    coinChain ??= { count: 0, coins: 0, steps: 0 };
    coinChain.count++;
    coinChain.coins += coins;
    coinChain.steps = 0;
    const chain = coinChain.count > 1 ? `CHAIN ×${coinChain.count}　` : '';
    showReward('coin-chain', `${chain}COIN +${coinChain.coins}`);
  }
  if (result.perfectCombat) {
    const delay = reducedMotion.matches ? 0 : stepDuration * .7 + fightDuration;
    showReward('perfect-reward', `PERFECT　COIN +${coins}`, delay);
  }
}

function respond(result, before) {
  updateRewards(result, run.coin - before.coin);
  if (result.sound) {
    const pitch = result.coinPickup ? 2 ** (Math.min(coinChain.count - 1, 6) / 12) : 1;
    audio(result.sound, pitch);
  }
  if (result.advance) {
    goThroughDoor();
    return;
  }
  if (result.message) appendLog(result.message);
  if (result.hint) showHint(result.hint);
  if (result.step && game.x !== result.step.x) facing = Math.sign(game.x - result.step.x);
  if (result.step && !reducedMotion.matches) {
    const now = performance.now();
    const from = motion ? playerPosition(now, before) : result.step;
    motion = { x: from.x, y: from.y, start: now };
  }
  const delay = result.step && !reducedMotion.matches ? stepDuration - 10 : 0;
  const healthDelta = run.hp - before.hp;
  if (healthDelta) healthNumber(healthDelta, delay);
  playEffects(result, before, delay);
  updatePlay(before.hp, delay);
  if (run.hp <= 0) {
    finishTimer = setTimeout(() => finish('GAME OVER'), delay + healthNumberDuration + healthSettleDuration);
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
  return run.hp > hp ? { message, sound: 'correct' } : { hint: message };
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
