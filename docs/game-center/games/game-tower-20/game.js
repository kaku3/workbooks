import { gameAudio } from '../../common/audio.js';
import { bindPush } from '../../common/input.js';
import { load, save } from '../../common/storage.js';
import {
  buy, canBuy, coinBundles, directions, enterFloor, GACHA_FIRST_FLOOR, GACHA_LIST_PRICE, heal, items, LANTERN, LAMP_STEPS, move, movementTool, newSave,
  open, price, TILE, TRAP_KIT, updateSight, validSave,
} from './tower-rules.js';
import { coinStackIcon, combatAnimation, drawMazeShop, itemIcon, mazePoint, mazeScene } from './scene.js';

const find = id => document.getElementById(id);
const coins = find('coins');
coins.prepend(itemIcon(TILE.COIN));
const lampFuel = find('lamp-fuel');
const lampSteps = find('lamp-steps');
const playerStatus = find('player-status');
lampFuel.prepend(itemIcon(LANTERN));
const checkpointKey = 'maze:checkpoint';
const bestKey = 'maze:best';
const pendingRewardKey = 'maze:pending-gacha-reward';
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const walletURL = new URL(sourceLayout ? '../../../../27_town/src/scripts/gacha-state.js' : '../../../town/scripts/gacha-state.js', import.meta.url);
const loadWallet = () => import(walletURL.href);
const audio = gameAudio(find('sound'), { iconOnly: true });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flash = find('flash');
const doorFade = find('door-fade');
const health = find('hp');
const healthChange = find('hp-change');
const effects = find('effects');
const stockEffects = find('stock-effects');
const pendingStock = new Map();
const mapReveals = new Map();
const log = find('message');
const hintBubble = find('maze-hint');
const shopNote = find('shop-note');
const stepDuration = 145;
const approachDuration = stepDuration * .7;
const spikeDuration = 265;
const chestZoomDuration = 440;
const chainStepLimit = 3;
const rewardDisplayDuration = 1250;
const eatDuration = 400;
const pickupHold = 850;
const chestHold = 950;
const healthNumberHold = 1050;
const stockFlightDuration = 290;
const healthNumberDuration = healthNumberHold + stockFlightDuration;
const healthSettleDuration = 360;
const doorDuration = 1100;
const itemTiles = {
  mattock: TILE.MATTOCK, portion: TILE.PLUS_PORTION, key1: TILE.KEY1,
  sword: TILE.SWORD, key2: TILE.KEY2,
  trapKit: TRAP_KIT, gachaCoin: TILE.COIN,
};
const shopHelp = {
  mattock: '外周以外の壁に向かって進むと、1個使って壁を壊します。',
  portion: 'XキーかHEALで1個使い、HPを回復します。',
  key1: '宝箱のマスに立ってZキーかOPENで使います。',
  sword: '敵にぶつかると自動で使い、受けるダメージを減らします。',
  trapKit: 'トゲのマスに入ると自動で1個使い、ダメージを受けずに解除します。',
  gachaCoin: '1日1冒険、所持コインの範囲で何枚でも購入できます。購入分は冒険終了時に受け取れます。',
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
  [TRAP_KIT, items.trapKit.label, shopHelp.trapKit],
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
  [TILE.ENEMY2, '骸骨騎士', '青い鎧と盾をまとい、ゆらゆらと浮かびます。剣3本で戦闘ダメージを防げます。'],
  [TILE.ENEMY3, 'オーガ', '大きな棍棒を持った巨体の敵です。剣4本で戦闘ダメージを防げます。深い階ほど強くなります。'],
  [TILE.ENEMY4, 'ドラゴン', '角と翼を持つ、塔の最深部の敵です。剣5本で戦闘ダメージを防げ、倒すと3,000コインを得ます。'],
]);
const helpDialog = find('maze-help');
const playHelp = find('play-help');
for (const button of document.querySelectorAll('[aria-controls="maze-help"]')) {
  button.onclick = () => helpDialog.showModal();
}

let phase;
let run;
let game;
let render;
let reaction;
let screenShake;
let healthChangeAnimation;
let motion;
let fight;
let spikeTrap;
let chestOpening;
let eating;
let doorway;
let doorReveal;
let logTimer;
let healAura = null;
let frame;
let lastDrawnAt = -Infinity;
let finishTimer;
let shopNoteTimer;
let hintTimer;
let coinChain;
let shopBusy = false;
let shopDay;
let wallet;
let walletState;
const towerRunId = save => save.gachaRunId ?? `legacy-${save.seed}`;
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
    playerStatus.textContent = '';
    clearHint();
    document.body.removeAttribute('data-low-health');
    if (next !== 'result') healthChangeAnimation?.cancel();
    clearLog();
    clearTimeout(finishTimer);
    finishTimer = null;
    cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    fight = null;
    spikeTrap = null;
    chestOpening = null;
    eating = null;
    doorway = null;
    find('controls').inert = false;
    find('quit').disabled = false;
    playHelp.disabled = false;
    healAura = null;
    reaction?.cancel();
    screenShake?.cancel();
    effects.replaceChildren();
    stockEffects.replaceChildren();
    pendingStock.clear();
    mapReveals.clear();
    if (next === 'result') updateStock();
    coinChain = null;
    for (const [label, timer] of rewardTimers) {
      clearTimeout(timer);
      label.textContent = '';
    }
    rewardTimers.clear();
  }
}

function clearLog() {
  clearTimeout(logTimer);
  log.replaceChildren();
}

function showLog(message) {
  clearTimeout(logTimer);
  const entry = document.createElement('p');
  entry.textContent = message;
  log.replaceChildren(entry);
  logTimer = setTimeout(clearLog, 4500);
}

function clearHint() {
  clearTimeout(hintTimer);
  hintBubble.textContent = '';
}

function showHint(message) {
  clearHint();
  hintBubble.textContent = message;
  positionHint(playerPosition(performance.now()));
  hintTimer = setTimeout(clearHint, 4500);
}

function positionHint(position, reactionView) {
  if (!hintBubble.textContent) return;
  const { y } = mazePoint(game, 5, { ...reactionView, camera: position, tile: position });
  const edge = y < .5 ? 'bottom' : 'top';
  if (hintBubble.dataset.edge !== edge) hintBubble.dataset.edge = edge;
}

function checkpoint() {
  const saved = load(checkpointKey, null);
  if (!saved || typeof saved !== 'object') return null;
  const checkpoint = { lantern: 0, trapKit: 0, ...saved };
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
  bindPush(button, () => action(game => move(game, direction)));
  directionButtons.set(direction, { button, label });
}
for (const key of ['mattock', 'sword', 'portion', 'trapKit', 'key1', 'key2']) {
  const entry = document.createElement('li');
  const count = document.createElement('span');
  entry.append(itemIcon(itemTiles[key]), count);
  find('inventory').append(entry);
  inventory.set(key, { entry, count });
}

for (const [key, item] of Object.entries(items)) {
  if (!item.price) continue;
  const product = document.createElement('li');
  product.className = 'maze-good';
  const description = document.createElement('div');
  const name = document.createElement('strong');
  const discount = document.createElement('small');
  discount.className = 'maze-good-discount';
  discount.hidden = true;
  discount.lang = 'en';
  const soldLabel = document.createElement('small');
  soldLabel.className = 'maze-good-sold';
  soldLabel.textContent = '本日購入済み';
  soldLabel.hidden = true;
  const details = document.createElement('small');
  details.className = 'maze-good-details';
  const owned = document.createElement('span');
  const priceTag = document.createElement('span');
  priceTag.className = 'maze-good-price';
  priceTag.setAttribute('role', 'group');
  const amount = document.createElement('span');
  priceTag.append(itemIcon(TILE.COIN), amount);
  details.append(owned, priceTag);
  name.textContent = item.label;
  description.append(name, discount, soldLabel, details);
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
  goods.set(key, { product, button, owned, priceTag, amount, soldLabel, discount });
  button.addEventListener('click', () => {
    if (phase !== 'shop' || shopBusy) return;
    if (key === 'gachaCoin') {
      void buyGachaCoin();
      return;
    }
    if (!buy(run, key)) return;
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
  find('enter').disabled = find('shop-back').disabled = shopBusy;
  shopDay = wallet?.localDay();
  const reservation = walletState?.grants?.[shopDay]?.towerPurchase;
  const soldToday = Boolean(reservation && (reservation.claimed || reservation.runId !== towerRunId(run)));
  for (const [key, { product, button, owned, priceTag, amount, soldLabel, discount }] of goods) {
    const gacha = key === 'gachaCoin';
    product.hidden = gacha && run.floor < GACHA_FIRST_FLOOR;
    if (product.hidden) continue;
    const cost = price(run, key);
    if (gacha) {
      discount.hidden = cost >= GACHA_LIST_PRICE;
      discount.textContent = `${100 - cost * 100 / GACHA_LIST_PRICE}% OFF`;
    }
    soldLabel.hidden = !gacha || !soldToday;
    owned.textContent = gacha ? `受取待ち ${run.gachaPurchaseDays?.length ?? 0}枚` : `所持 ${run[key]}`;
    amount.textContent = cost;
    priceTag.setAttribute('aria-label', `価格 ${cost} コイン`);
    button.disabled = shopBusy || !canBuy(run, key) || gacha && (!wallet || soldToday);
    button.setAttribute('aria-label', `${items[key].label}を ${cost} コインで買う`);
  }
}

function shop() {
  game = null;
  show('shop');
  if (run.floor >= GACHA_FIRST_FLOOR) void refreshShopWallet();
  else updateShop();
}

function recoverGachaPurchases() {
  const runId = towerRunId(run);
  let purchased = false;
  for (const [day, { towerPurchase }] of Object.entries(walletState?.grants ?? {})) {
    if (towerPurchase?.runId === runId && !towerPurchase.claimed && towerPurchase.floor === run.floor
      && !run.gachaPurchaseDays?.includes(day)) {
      if (buy(run, 'gachaCoin', day)) purchased = true;
    }
  }
  if (purchased) saveCheckpoint();
}

async function refreshShopWallet() {
  shopBusy = true;
  updateShop();
  try {
    wallet ??= await loadWallet();
    walletState = wallet.readGacha(localStorage);
    recoverGachaPurchases();
  } catch {
    wallet = undefined;
    walletState = null;
    showShopToast('ガチャコインの購入状況を確認できませんでした。');
  } finally {
    shopBusy = false;
    updateShop();
  }
}

async function buyGachaCoin() {
  if (!wallet || !canBuy(run, 'gachaCoin')) return;
  shopBusy = true;
  updateShop();
  try {
    const date = new Date();
    const day = wallet.localDay(date);
    const runId = towerRunId(run);
    const { state } = await wallet.reserveTowerCoin({ runId, floor: run.floor }, date);
    walletState = state;
    const reservation = state.grants[day].towerPurchase;
    if (reservation?.runId === runId && !reservation.claimed && buy(run, 'gachaCoin', day)) {
      saveCheckpoint();
      audio('item');
      showShopToast('ガチャコインを1枚購入しました。冒険終了時に受け取れます。');
    } else {
      showShopToast('ガチャコインは本日購入済みです。');
    }
  } catch {
    showShopToast('ガチャコインを購入できませんでした。もう一度お試しください。');
  } finally {
    shopBusy = false;
    updateShop();
  }
}

function enter() {
  try {
    render ??= mazeScene(find('board'));
    game = enterFloor(run);
    show('play');
    find('launch-status').textContent = '';
    find('floor').textContent = run.floor ? `${run.floor}F` : 'PRACTICE';
    if (!run.floor) showHint('矢印キーか方向ボタンで移動。まずはランタンを拾おう。');
    if (run.floor === 4) showHint('罠解除具を持っていれば、トゲのマスに入ると自動で解除する。');
    if (run.floor === 10) showHint('赤い床では、移動するたびにHPが2減る。');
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
  const coin = shown('coin');
  find('coin-count').textContent = coin;
  coins.setAttribute('aria-label', `所持コイン ${coin}枚`);
  for (const [key, { entry, count }] of inventory) {
    count.textContent = shown(key);
    entry.setAttribute('aria-label', `${items[key].label} ${shown(key)}`);
    entry.title = items[key].label;
  }
}

function updateHealth(previous = run.hp, delay = 0) {
  find('hp-count').textContent = `${run.hp}/${run.hpMax}`;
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
  const warning = run.hp / run.hpMax <= .25 ? '瀕死' : '';
  if (playerStatus.textContent !== warning) playerStatus.textContent = warning;
  const tile = game.map[game.y][game.x];
  const requiredKey = tile === TILE.DOOR ? 'key2' : tile === TILE.CHEST1 || tile === TILE.CHEST2 ? 'key1' : null;
  const shownKey = requiredKey ?? (run.key2 ? 'key2' : 'key1');
  updateAction('open', shownKey, requiredKey && run[requiredKey], '開ける');
  updateAction('heal', 'portion', run.portion && run.hp < run.hpMax, '回復');
  for (const [direction, [dx, dy]] of Object.entries(directions)) {
    const x = game.x + dx;
    const y = game.y + dy;
    const { button, label } = directionButtons.get(direction);
    const tool = movementTool(game, x, y);
    if (!tool) {
      button.setAttribute('aria-label', label);
      continue;
    }
    const { key, count } = tool;
    const owned = run[key] ?? 0;
    const unit = key === 'sword' ? '本' : '個';
    button.setAttribute('aria-label', `${label}、${items[key].label}${count}${unit}、所持${owned}${unit}`);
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
  const hasEffects = motion || spikeTrap || chestOpening || eating || doorway || healAura !== null || fight;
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
    if (elapsed >= spikeDuration) spikeTrap = null;
    else if (elapsed >= 0) {
      if (!spikeTrap.sounded) {
        spikeTrap.sounded = true;
        if (elapsed < 100) audio('spike');
      }
      trap = { ...spikeTrap, extension: Math.min(elapsed / 55, 1, (spikeDuration - elapsed) / 85),
        blood: (elapsed - 42) / (spikeDuration - 42), progress: elapsed / spikeDuration };
      bounce = 7 * Math.sin(Math.PI * Math.min(1, elapsed / 205));
    }
  }
  let chest;
  if (chestOpening) {
    const progress = (now - chestOpening.start) / chestZoomDuration;
    if (progress >= 1) chestOpening = null;
    else chest = { ...chestOpening, progress: Math.max(0, progress) };
  }
  let meal;
  if (eating) {
    const progress = (now - eating.start) / eatDuration;
    if (progress >= 1) eating = null;
    else if (progress >= 0) meal = { tile: eating.tile, progress };
  }
  const aura = healAura === null ? -1 : (now - healAura) / 540;
  if (aura >= 1) healAura = null;
  if (fight && now >= fight.start + fight.duration) fight = null;
  const combat = fight && { ...fight, elapsed: now - fight.start };
  if (combat) {
    while (fight.nextStrike < fight.strikes.length && combat.elapsed >= fight.strikes[fight.nextStrike]) {
      const strike = fight.nextStrike++;
      if (combat.elapsed - fight.strikes[strike] < 84) {
        const finisher = fight.special && strike === fight.strikes.length - 1;
        audio('slash', finisher ? .72 : 1 + .08 * (strike % 3));
      }
    }
  }
  const exitProgress = doorway ? Math.min(1, Math.max(0, (now - doorway.start) / doorDuration)) : null;
  const animatedEnemies = render(game, position, {
    trap, chest, aura, bounce, meal, exitProgress, combat, enemyTime: reducedMotion.matches ? null : now,
  });
  const reactionView = exitProgress === null ? { combat, trap, chest } : undefined;
  positionHint(position, reactionView);
  for (const [reveal, anchor] of mapReveals) positionReveal(reveal, anchor, position, reactionView);
  if (exitProgress !== null) {
    doorFade.style.opacity = Math.max(0, (exitProgress - .76) / .24);
    if (exitProgress === 1) {
      finishDoorway();
      return;
    }
  }
  if (position.done) motion = null;
  if (motion || spikeTrap || chestOpening || eating || doorway || healAura !== null || fight || animatedEnemies) {
    frame = requestAnimationFrame(drawFrame);
  }
}

reducedMotion.addEventListener('change', () => {
  if (phase !== 'play') return;
  if (reducedMotion.matches) {
    fight = null;
    spikeTrap = null;
    chestOpening = null;
    screenShake?.cancel();
    for (const reveal of mapReveals.keys()) {
      if (reveal.matches('.maze-chest-reveal, .maze-stock-pickup, .maze-wall-break')) {
        reveal.remove();
        mapReveals.delete(reveal);
      }
    }
    for (const digit of effects.querySelectorAll('.maze-damage-digit')) {
      for (const animation of digit.getAnimations()) animation.finish();
    }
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

function positionReveal(reveal, { tile, lift }, camera, reactionView) {
  const point = mazePoint(game, lift, { ...reactionView, camera, tile });
  reveal.style.setProperty('--reveal-x', `${point.x * 100}%`);
  reveal.style.setProperty('--reveal-y', `${point.y * 100}%`);
}

function showHeadEffect(node, lift, duration, delay, done, flightNode = node) {
  const now = performance.now();
  const anchor = { tile: { x: game.x, y: game.y }, lift };
  positionReveal(node, anchor, playerPosition(now));
  mapReveals.set(node, anchor);
  effects.append(node);
  const reduce = reducedMotion.matches;
  const animation = node.animate(reduce ? [
    { opacity: 1 }, { opacity: 1, offset: .88 }, { opacity: 0 },
  ] : [
    { transform: 'translateY(10px) scale(.78)', opacity: 0 },
    { transform: 'translateY(0) scale(1.12)', opacity: 1, offset: .12 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: .22 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: .88 },
    { transform: 'translateY(0) scale(1)', opacity: done ? 1 : 0 },
  ], { duration, delay, fill: 'both' });
  animation.onfinish = () => {
    if (!node.isConnected) return;
    const bounds = done && flightNode.getBoundingClientRect();
    mapReveals.delete(node);
    animation.cancel();
    node.remove();
    done?.(bounds);
  };
}

function flyFromHead(node, bounds, slot, done, endFraction) {
  const { start, x, y } = stockFlight(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, slot, endFraction);
  node.classList.remove('maze-head-effect');
  sceneEffect(node, start, [
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${x}px, ${y}px) scale(.24)`, opacity: 0 },
  ], { duration: stockFlightDuration, easing: 'ease-in' }, done, stockEffects);
}

function pickupNotice(tile, text, alongsideHealth) {
  const node = document.createElement('div');
  node.className = 'maze-head-effect maze-pickup maze-stock-pickup';
  if (alongsideHealth) node.classList.add('maze-pickup-with-health');
  node.append(itemIcon(tile), effectText(text, 'maze-pickup-amount'));
  return node;
}

function collectAnimation(key, amount, delay, alongsideHealth, swordsUsed) {
  const coin = key === 'coin';
  const slot = coin ? find('coins') : inventory.get(key).entry;
  const pickup = pickupNotice(coin ? TILE.COIN : itemTiles[key], `+${amount}`, alongsideHealth);
  let notice = pickup;
  if (coin && swordsUsed > 0) {
    const spent = pickupNotice(TILE.SWORD, `−${swordsUsed}`);
    spent.className = 'maze-pickup maze-sword-spent';
    notice = document.createElement('div');
    notice.className = `${pickup.className} maze-pickup-pair`;
    pickup.classList.remove('maze-head-effect', 'maze-pickup-with-health');
    notice.append(spent, pickup);
  }
  const reduce = reducedMotion.matches;
  if (!reduce) pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  showHeadEffect(notice, 27, pickupHold, delay, reduce ? null : bounds => {
    flyFromHead(pickup, bounds, slot, () => receivePickup(key, amount));
  }, pickup);
}

function revealChestLoot(key, amount, now) {
  const coin = key === 'coin';
  const slot = coin ? find('coins') : inventory.get(key).entry;
  const bundles = coin ? coinBundles(amount) : Array.from({ length: amount }, () => ({ value: 1, count: 1 }));
  const reveal = document.createElement('div');
  reveal.className = 'maze-chest-reveal';
  reveal.style.setProperty('--chest-count', bundles.length);
  reveal.append(effectText(coin ? `+${amount} COIN` : `×${amount}`, 'maze-chest-total'));
  const row = document.createElement('div');
  row.className = 'maze-chest-row';
  reveal.append(row);

  const rewards = [];
  for (const { value, count } of bundles) {
    const quantity = value * count;
    const token = document.createElement('span');
    token.className = 'maze-chest-token';
    if (coin) {
      token.append(coinStackIcon(count), effectText(String(quantity), 'maze-chest-quantity'));
    } else {
      token.append(itemIcon(itemTiles[key]));
    }
    row.append(token);
    rewards.push({ token, quantity });
  }

  const anchor = { tile: { x: game.x, y: game.y }, lift: 17 };
  const reduce = reducedMotion.matches;
  if (!reduce) pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);
  mapReveals.set(reveal, anchor);
  positionReveal(reveal, anchor, playerPosition(now));
  effects.append(reveal);
  const appearance = reveal.animate(reduce ? [
    { opacity: 1 }, { opacity: 1, offset: .88 }, { opacity: 0 },
  ] : [
    { transform: 'translateY(14px) scale(.75)', opacity: 0 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: .18 },
    { transform: 'translateY(0) scale(1)', opacity: 1 },
  ], { duration: chestHold, fill: 'forwards' });
  appearance.onfinish = () => {
    if (!reveal.isConnected) return;
    mapReveals.delete(reveal);
    if (reduce) {
      reveal.remove();
      return;
    }
    const flights = rewards.map(({ token, quantity }) => {
      const bounds = token.getBoundingClientRect();
      token.style.setProperty('--chest-token-size', `${bounds.width}px`);
      return { token, quantity, ...stockFlight(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, slot) };
    });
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
  const gain = change > 0;
  const number = String(Math.abs(change));
  const reduce = reducedMotion.matches;
  const node = effectText(gain ? `+${number}` : '−', 'maze-head-effect maze-hp-number');
  node.dataset.change = gain ? 'gain' : 'loss';
  for (const [index, digit] of (gain ? [] : [...number]).entries()) {
    const glyph = effectText(digit, 'maze-damage-digit');
    node.append(glyph);
    if (reduce) continue;
    const angle = index % 2 ? 9 : -9;
    glyph.animate([
      { transform: `translateY(-13px) rotate(${angle}deg) scale(1.55)`, opacity: 0 },
      { transform: `translateY(2px) rotate(${angle / 2}deg) scale(1.2)`, opacity: 1, offset: .34 },
      { transform: 'translateY(0) rotate(0) scale(1)', opacity: 1 },
    ], { duration: 165, delay: delay + 60 + index * 75, fill: 'both', easing: 'ease-out' });
  }
  showHeadEffect(node, 36, healthNumberHold, delay, reduce ? null : bounds => {
    if (!reducedMotion.matches) flyFromHead(node, bounds, health, null, run.hp / run.hpMax);
  });
}

function shakeScreen(delay, duration, strength = 1) {
  screenShake?.cancel();
  const offsets = [[0, 0], [-4, 2], [4, -2], [-2, 1], [2, 0], [0, 0]];
  screenShake = find('board').closest('.maze-screen').animate(
    offsets.map(([x, y]) => ({ transform: `translate(${x * strength}px, ${y * strength}px)` })),
    { delay, duration },
  );
}

function wallBreakEffects(dx, dy, delay) {
  const impact = Math.round(delay * .66);
  const layer = document.createElement('span');
  layer.className = 'maze-wall-break';
  layer.setAttribute('aria-hidden', 'true');
  const anchor = { tile: { x: game.x, y: game.y }, lift: 0 };
  positionReveal(layer, anchor, playerPosition(performance.now()));
  mapReveals.set(layer, anchor);
  effects.append(layer);
  const origin = { x: 0, y: 0 };
  const cleanup = () => {
    if (layer.childElementCount) return;
    mapReveals.delete(layer);
    layer.remove();
  };

  shakeScreen(impact, 160, .65);
  setTimeout(() => {
    if (layer.isConnected) audio('wall');
  }, impact);
  sceneEffect(itemIcon(TILE.MATTOCK), origin, [
    { transform: 'translate(-13px,-20px) rotate(-70deg)', opacity: 1 },
    { transform: 'translate(3px,-2px) rotate(38deg)', opacity: 1, offset: .34 },
    { transform: 'translate(10px,7px) rotate(52deg)', opacity: 0 },
  ], { duration: 265 }, cleanup, layer);

  // Spread the pieces across the direction of impact, with an arc above the floor.
  const pieces = [
    [42, -6, 11, -145, 6], [34, 13, 14, 115, 5], [27, -14, 9, -95, 4],
    [31, 3, 17, 175, 7], [21, 17, 8, 150, 4], [47, 9, 6, -180, 3],
  ];
  for (const [distance, spread, height, spin, size] of pieces) {
    const shard = document.createElement('span');
    shard.className = 'maze-wall-fragment';
    shard.style.width = shard.style.height = `${size}px`;
    const x = dx * distance - dy * spread;
    const y = dy * distance + dx * spread;
    const arcX = dy ? Math.sign(spread) * height : 0;
    const arcY = dx ? -height : 0;
    sceneEffect(shard, origin, [
      { transform: `translate(${-dy * spread * .2}px,${dx * spread * .2}px) scale(.7)`, opacity: 0 },
      { transform: `translate(${x * .2 + arcX * .6}px,${y * .2 + arcY * .6}px) rotate(${spin * .2}deg)`, opacity: 1, offset: .13 },
      { transform: `translate(${x * .65 + arcX}px,${y * .65 + arcY}px) rotate(${spin * .6}deg)`, opacity: .9, offset: .5 },
      { transform: `translate(${x}px,${y + 5}px) rotate(${spin}deg) scale(.7)`, opacity: 0 },
    ], { delay: impact, duration: 285 + size * 7, fill: 'backwards' }, cleanup, layer);
  }
}

function playEffects(result, before, delay, combat) {
  const now = performance.now();
  const healthChanged = run.hp !== before.hp;
  const swordsUsed = result.combat?.swordsUsed ?? 0;
  if (result.lanternPickup) {
    const notice = pickupNotice(LANTERN, `+${LAMP_STEPS}歩`, healthChanged);
    showHeadEffect(notice, 27, pickupHold, delay);
  }
  if (result.chestLoot) {
    const { key, amount } = result.chestLoot;
    revealChestLoot(key, amount, now);
  } else {
    for (const key of ['coin', ...inventory.keys()]) {
      if (run[key] > before[key]) collectAnimation(key, run[key] - before[key], delay, healthChanged, swordsUsed);
    }
  }
  if (reducedMotion.matches) return;
  if (result.openedChest) chestOpening = { x: game.x, y: game.y, start: now };
  if (result.trap) {
    spikeTrap = { x: game.x, y: game.y, start: now + delay };
    shakeScreen(delay, 210);
  }
  if (result.meat !== undefined) eating = { tile: result.meat, start: now + delay };
  if (combat) {
    fight = { ...combat, x: game.x, y: game.y, dx: game.x - before.x, dy: game.y - before.y,
      start: now + approachDuration, nextStrike: 0 };
  }
  if (result.brokeWall) wallBreakEffects(game.x - before.x, game.y - before.y, delay);
  const recovered = run.hp - before.hp;
  if (recovered > 0) healAura = now + delay;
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
  playHelp.disabled = true;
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

function updateRewards(result, coins, combat) {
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
    const delay = combat ? approachDuration + combat.duration : 0;
    showReward('perfect-reward', `PERFECT　COIN +${coins}`, delay);
  }
}

function respond(result, before) {
  const combat = result.combat && !reducedMotion.matches
    ? { ...result.combat, ...combatAnimation(result.combat.swordsUsed) } : null;
  updateRewards(result, run.coin - before.coin, combat);
  const impact = result.trap ? 'spike' : result.brokeWall ? 'wall' : result.combat?.swordsUsed ? 'slash' : null;
  if (impact) {
    if (reducedMotion.matches) audio(impact);
  } else if (result.sound) {
    const pitch = result.coinPickup ? 2 ** (Math.min(coinChain.count - 1, 6) / 12) : 1;
    audio(result.sound, pitch);
  }
  if (result.advance) {
    goThroughDoor();
    return;
  }
  if (result.message) showLog(result.message);
  if (result.hint) showHint(result.hint);
  if (result.step && !reducedMotion.matches) {
    const now = performance.now();
    const from = motion ? playerPosition(now, before) : result.step;
    motion = { x: from.x, y: from.y, start: now };
  }
  const delay = result.step && !reducedMotion.matches ? stepDuration - 10 : 0;
  const healthDelta = run.hp - before.hp;
  if (healthDelta) healthNumber(healthDelta, delay);
  playEffects(result, before, delay, combat);
  updatePlay(before.hp, delay);
  if (run.hp <= 0) {
    playHelp.disabled = true;
    finishTimer = setTimeout(() => finish('GAME OVER'), delay + healthNumberDuration + healthSettleDuration);
  }
}

function finish(message) {
  recordBest();
  const ended = { runId: towerRunId(run), purchaseDays: run.gachaPurchaseDays ?? [], cleared: run.floor >= 21,
    at: Date.now(), floor: run.floor, coin: run.coin };
  if (ended.cleared || ended.purchaseDays.length) save(pendingRewardKey, ended);
  save(checkpointKey, null);
  showResult(ended, message);
}

function showResult(ended, message = ended.cleared ? 'CLEAR!' : 'GAME OVER') {
  find('result-title').textContent = message;
  find('summary').textContent = `FLOOR ${Math.min(20, ended.floor)}`;
  find('result-coins').textContent = `COIN ${ended.coin}`;
  find('result-gacha').textContent = '';
  find('gacha-retry').hidden = true;
  show('result');
  if (ended.cleared || ended.purchaseDays.length) void awardGachaCoins(ended);
}

async function awardGachaCoins(ended) {
  const status = find('result-gacha');
  const retry = find('gacha-retry');
  retry.hidden = true;
  find('retry').disabled = find('quit').disabled = true;
  status.textContent = 'ガチャコインを確認中…';
  try {
    wallet ??= await loadWallet();
    const { reward } = await wallet.rewardTowerRun(ended, new Date(ended.at));
    status.textContent = reward
      ? `ガチャコイン ＋${reward.amount}枚（所持 ${reward.balanceAfter}枚）`
      : 'ガチャコインは受取済みです。';
    save(pendingRewardKey, null);
    find('retry').disabled = find('quit').disabled = false;
  } catch {
    status.textContent = 'ガチャコインを保存できませんでした。';
    retry.onclick = () => void awardGachaCoins(ended);
    retry.hidden = false;
  }
}

function start() {
  run = newSave();
  run.gachaRunId = globalThis.crypto?.randomUUID?.() ?? `${run.seed}-${Math.random()}`;
  save(checkpointKey, null);
  enter();
}

function action(handler) {
  if (phase !== 'play' || finishTimer || doorway || fight && performance.now() < fight.start + fight.duration) return;
  const before = { ...run, x: game.x, y: game.y };
  respond(handler(game), before);
}

function useMedicine() {
  const hp = run.hp;
  const message = heal(run);
  return run.hp > hp ? { message, sound: 'correct' } : { hint: message };
}

const restartDialog = find('restart-confirm');
find('start').onclick = () => {
  if (!checkpoint()) {
    start();
    return;
  }
  restartDialog.returnValue = '';
  restartDialog.showModal();
};
restartDialog.addEventListener('close', () => {
  if (restartDialog.returnValue === 'restart') start();
});
find('resume').onclick = () => {
  run = checkpoint();
  if (run) shop();
};
find('enter').onclick = enter;
find('retry').onclick = start;
find('quit').onclick = () => {
  if (!finishTimer) title();
};
find('shop-back').onclick = () => {
  saveCheckpoint();
  title();
};
window.addEventListener('storage', event => {
  if (phase === 'shop' && run.floor >= GACHA_FIRST_FLOOR && !shopBusy && event.key === wallet?.GACHA_KEY) {
    void refreshShopWallet();
  }
});
setInterval(() => {
  if (phase === 'shop' && !shopBusy && wallet && wallet.localDay() !== shopDay) updateShop();
}, 30000);
bindPush(find('open'), () => action(open));
bindPush(find('heal'), () => action(useMedicine));

const arrowKeys = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
document.addEventListener('keydown', event => {
  if (phase !== 'play' || helpDialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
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
const pendingReward = load(pendingRewardKey, null);
if (pendingReward) {
  const saved = checkpoint();
  if (saved && towerRunId(saved) === pendingReward.runId) save(checkpointKey, null);
  run = { ...newSave(), floor: pendingReward.floor, coin: pendingReward.coin };
  showResult(pendingReward);
} else title();
