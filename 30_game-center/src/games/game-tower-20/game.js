import { gameAudio } from '../../common/audio.js';
import { createRanking } from '../../common/ranking.js';
import { bindPush } from '../../common/input.js';
import { load, recordTowerFloor, save } from '../../common/storage.js';
import { explorationTrack, towerMusic } from './music.js';
import {
  buy, canBuy, coinBundles, directions, enterFloor, GACHA_FIRST_FLOOR, GACHA_LIST_PRICE, heal, items, LANTERN, LAMP_STEPS, move, movementTool, newSave,
  open, price, TILE, TRAP_KIT, updateSight, validSave,
} from './tower-rules.js';
import { chestTiming, coinStackIcon, combatAnimation, doorTiming, drawMazeShop, itemIcon, mazePoint, mazeScene, wallFragmentColors } from './scene.js';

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
const firstPlayKey = 'maze:first-play';
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const townURL = new URL(sourceLayout ? '../../../../27_town/src/' : '../../../town/', import.meta.url);
const loadWallet = () => import(new URL('scripts/gacha-state.js', townURL).href);
const ranking = createRanking(townURL, 'tower-20');
const rankingRunKey = 'maze:ranking-run';
let rankingRun;
const audio = gameAudio(find('sound'), { iconOnly: true, music: towerMusic() });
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
const setup = find('setup');
const titleArt = find('title-art');
const board = find('board');
const mazeView = find('maze-view');
const outside = find('maze-outside');
const floorCallout = find('floor-callout');
const openButton = find('open');
const practiceFloorLabel = 'TO THE TOWER';
const stepDuration = 145;
const approachDuration = stepDuration * .7;
const wallImpactDelay = 160;
const wallStepDelay = wallImpactDelay + 100;
const keyLiftDuration = 760;
const spikeDuration = 265;
const chainStepLimit = 3;
const rewardDisplayDuration = 1250;
const chainFlightDuration = 520;
const eatDuration = 650;
const sickDuration = 875;
const medicinePickupDuration = 430;
const medicineUseDuration = 845;
const medicineHealAt = 450;
const pickupHold = 850;
const chestRevealDuration = 650;
const lootDropDuration = 500;
const lootDropInterval = 85;
const healthNumberHold = 1050;
const stepNumberDuration = 440;
const stockFlightDuration = 290;
const healthNumberDuration = healthNumberHold + stockFlightDuration;
const healthSettleDuration = 360;
const deathDuration = 940;
const doorDuration = 1100;
const buttonRippleDuration = 330;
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
  gachaCoin: 'その日の最初の冒険で、所持コインの範囲で何枚でも購入できます。購入分は冒険終了時に受け取れます。',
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
let titleIntro;
let titleZoom;
let gameArrival;
let floorCalloutAnimation;
let keyTarget = null;
let run;
let game;
let render;
let reaction;
let screenShake;
let healthChangeAnimation;
let motion;
let keyLift;
let fight;
let spikeTrap;
let chestOpening;
let eating;
let medicine;
let doorway;
let doorReveal;
let logTimer;
let healAura = null;
let frame;
let lastDrawnAt = -Infinity;
let finishTimer;
let deathStartedAt;
let shopNoteTimer;
let hintTimer;
let wallGuideDirection;
let lanternGuide = false;
const lanternGuideText = '矢印キーか方向ボタンで移動。ランタンを拾おう。';
let coinChain;
let shopBusy = false;
let shopDay;
let shopPlay;
let wallet;
let coinNotice;
let walletState;
const towerRunId = save => save.gachaRunId ?? `legacy-${save.seed}`;
const chainLabel = find('coin-chain');
const perfectLabel = find('perfect-reward');
let perfectTimer;

function show(next) {
  if (phase === 'result' && next !== 'result') coinNotice?.closeCoinNotice();
  if (next !== 'setup') clearTitleIntro();
  phase = next;
  audio.setMusic(next === 'setup' ? 'title' : next === 'shop' ? 'shop' : next === 'play' ? explorationTrack(game.map) : null);
  clearFloorArrival();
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
  lanternGuide = next === 'play' && run.floor === 0;
  if (next !== 'play') {
    keyTarget = null;
    openButton.removeAttribute('data-key-ready');
    openButton.querySelector('.maze-button-ripple')?.remove();
    for (const { button, label } of directionButtons.values()) {
      updateDirectionTool(button);
      button.setAttribute('aria-label', label);
    }
    playerStatus.textContent = '';
    wallGuideDirection = undefined;
    clearHint();
    document.body.removeAttribute('data-low-health');
    if (next !== 'result') healthChangeAnimation?.cancel();
    clearLog();
    clearTimeout(finishTimer);
    finishTimer = null;
    deathStartedAt = null;
    cancelAnimationFrame(frame);
    frame = null;
    motion = null;
    keyLift = null;
    fight = null;
    spikeTrap = null;
    chestOpening = null;
    eating = null;
    medicine = null;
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
    chainLabel.textContent = '';
    for (const animation of chainLabel.getAnimations()) animation.cancel();
    for (const fragment of chainLabel.parentElement.querySelectorAll('.maze-chain-fragment')) fragment.remove();
    clearTimeout(perfectTimer);
    for (const animation of perfectLabel.getAnimations()) animation.cancel();
    perfectLabel.textContent = '';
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
  hintTimer = undefined;
  if (!wallGuideDirection) {
    hintBubble.textContent = lanternGuide ? lanternGuideText : '';
    return;
  }
  const key = document.createElement('span');
  key.className = 'maze-hint-key';
  key.dataset.direction = wallGuideDirection;
  key.setAttribute('role', 'img');
  key.setAttribute('aria-label', `${directionButtons.get(wallGuideDirection).label}方向キー`);
  const arrow = document.createElement('span');
  arrow.className = 'maze-direction';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '▲';
  key.append(arrow);
  hintBubble.replaceChildren('ツルハシは壁に向かって ', key, ' で壁を壊せる。');
  positionHint(playerPosition(performance.now()));
}

function showHint(message) {
  clearTimeout(hintTimer);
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
  // Reaching the first checkpoint already requires breaking a wall on the practice floor.
  const checkpoint = { lantern: 0, trapKit: 0, earnedCoins: saved.coin, wallGuideCompleted: true, ...saved };
  return validSave(checkpoint) ? structuredClone(checkpoint) : null;
}

function saveCheckpoint() {
  save(checkpointKey, structuredClone(run));
  recordBest();
}

function bestRecord() {
  const saved = load(bestKey, 0);
  const floor = typeof saved === 'number' ? saved : saved?.floor;
  const earnedCoins = saved?.earnedCoins ?? saved?.coin;
  return {
    floor: Number.isInteger(floor) && floor >= 0 && floor <= 21 ? floor : 0,
    earnedCoins: Number.isSafeInteger(earnedCoins) && earnedCoins >= 0 ? earnedCoins : 0,
  };
}

function betterRun(candidate, best) {
  return candidate.earnedCoins > best.earnedCoins
    || candidate.earnedCoins === best.earnedCoins && candidate.floor > best.floor;
}

function recordBest() {
  recordTowerFloor(run.floor);
  if (betterRun(run, bestRecord())) save(bestKey, { floor: run.floor, earnedCoins: run.earnedCoins });
}

function clearTitleIntro() {
  if (titleIntro) {
    for (const animation of titleIntro) {
      animation.effect.target.remove();
      animation.cancel();
    }
    titleIntro = null;
  }
  setup.removeAttribute('data-title-intro');
  setup.removeAttribute('data-title-ready');
}

function revealTitle(resume) {
  clearTitleIntro();
  if (reducedMotion.matches) {
    if (!resume.hidden) resume.focus({ preventScroll: true });
    return;
  }

  setup.setAttribute('data-title-intro', '');
  const wordmark = setup.querySelector('.maze-title-wordmark');
  const label = wordmark.textContent;
  const strips = 8;
  const animations = Array.from({ length: strips }, (_, index) => {
    const strip = document.createElement('span');
    const direction = index % 2 ? 1 : -1;
    const top = index / strips * 100;
    const bottom = 100 - (index + 1) / strips * 100;
    strip.className = 'maze-title-strip';
    strip.textContent = label;
    strip.setAttribute('aria-hidden', 'true');
    strip.style.clipPath = `inset(${top}% 0 ${bottom}% 0)`;
    wordmark.append(strip);
    return strip.animate([
      { opacity: 0, transform: `translate(${direction * 60}%, ${direction * 8}px) skewX(${direction * 12}deg)` },
      { opacity: 1, transform: `translate(${direction * 23}%, ${-direction * 5}px) skewX(${direction * 5}deg)`, offset: .41 },
      { opacity: 1, transform: `translate(${-direction * 2}%, ${direction * 2}px)`, offset: .77 },
      { opacity: 1, transform: 'translate(0, 0)' },
    ], { duration: 510, delay: 150 + index * 34, fill: 'both', easing: 'cubic-bezier(.23,.65,.36,1)' });
  });
  titleIntro = animations;
  void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (titleIntro !== animations) return;
    clearTitleIntro();
    setup.setAttribute('data-title-ready', '');
    if (!resume.hidden) resume.focus({ preventScroll: true });
  });
}

function title() {
  game = null;
  show('setup');
  const saved = checkpoint();
  const record = bestRecord();
  const best = saved && betterRun(saved, record) ? saved : record;
  const floor = best.floor === 21 ? 'CLEAR' : best.floor ? `${best.floor}F` : '—';
  find('best').textContent = `HI ${floor}  SCORE ${best.earnedCoins}`;
  const resume = find('resume');
  resume.hidden = !saved;
  resume.classList.toggle('primary', Boolean(saved));
  find('start').classList.toggle('primary', !saved);
  if (saved) {
    const destination = `CONTINUE · ${saved.floor}F SHOP`;
    resume.title = destination;
    resume.setAttribute('aria-label', destination);
  }
  revealTitle(resume);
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

for (const key of ['mattock', 'sword', 'portion', 'key1', 'gachaCoin']) {
  const item = items[key];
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
  soldLabel.textContent = '今日の初回プレイ限定';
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

function canShopForGacha(day) {
  if (!wallet || !shopPlay || wallet.localDay(shopPlay.date) !== day) return false;
  const grants = walletState?.grants?.[day];
  const runId = towerRunId(run);
  const purchase = grants?.towerPurchase;
  return wallet.towerFirstRun(grants) === runId && (!purchase || purchase.runId === runId && !purchase.claimed);
}

function updateShop() {
  find('shop-title').textContent = `${run.floor}F SHOP`;
  updateHealth();
  updateStock();
  find('enter').disabled = find('shop-back').disabled = shopBusy;
  shopDay = wallet?.localDay();
  const canShop = canShopForGacha(shopDay);
  for (const [key, { product, button, owned, priceTag, amount, soldLabel, discount }] of goods) {
    const gacha = key === 'gachaCoin';
    product.hidden = gacha && run.floor < GACHA_FIRST_FLOOR;
    if (product.hidden) continue;
    const cost = price(run, key);
    if (gacha) {
      discount.hidden = cost >= GACHA_LIST_PRICE;
      discount.textContent = `${100 - cost * 100 / GACHA_LIST_PRICE}% OFF`;
    }
    soldLabel.hidden = !gacha || shopBusy || !wallet || canShop;
    owned.textContent = gacha ? `受取待ち ${run.gachaPurchaseDays?.length ?? 0}枚` : `所持 ${run[key]}`;
    amount.textContent = cost;
    priceTag.setAttribute('aria-label', `価格 ${cost} コイン`);
    button.disabled = shopBusy || !canBuy(run, key) || gacha && !canShop;
    button.setAttribute('aria-label', `${items[key].label}を ${cost} コインで買う`);
  }
}

function shop() {
  game = null;
  show('shop');
  if (run.floor >= GACHA_FIRST_FLOOR) void refreshShopWallet();
  else updateShop();
}

function purchasedOn(day) {
  return run.gachaPurchaseDays?.filter(purchaseDay => purchaseDay === day).length ?? 0;
}

function recoverGachaPurchases() {
  const runId = towerRunId(run);
  let purchased = false;
  for (const [day, { towerPurchase }] of Object.entries(walletState?.grants ?? {})) {
    if (towerPurchase?.runId !== runId || towerPurchase.claimed) continue;
    const floors = wallet.towerPurchaseFloors(towerPurchase);
    for (let index = purchasedOn(day); floors[index] === run.floor; index++) {
      if (!buy(run, 'gachaCoin', day)) break;
      purchased = true;
    }
  }
  if (purchased) saveCheckpoint();
}

async function refreshShopWallet() {
  shopBusy = true;
  updateShop();
  try {
    wallet ??= await loadWallet();
    if (!(await shopPlay.promise) && wallet.localDay(shopPlay.date) === wallet.localDay()) {
      shopPlay.promise = registerShopPlay(shopPlay);
      await shopPlay.promise;
    }
    await wallet.refreshCloudWallet();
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
  const date = new Date();
  const day = wallet?.localDay(date);
  if (!canShopForGacha(day) || !canBuy(run, 'gachaCoin')) return;
  shopBusy = true;
  updateShop();
  try {
    const runId = towerRunId(run);
    const index = purchasedOn(day);
    const { state } = await wallet.reserveTowerCoin({ runId, floor: run.floor, index }, date);
    walletState = state;
    recoverGachaPurchases();
    if (purchasedOn(day) > index) {
      audio('item');
      showShopToast('ガチャコインを1枚購入しました。冒険終了時に受け取れます。');
    } else if (!canShopForGacha(wallet.localDay())) {
      showShopToast('ガチャコインはその日の最初のプレイで購入できます。');
    } else {
      showShopToast('ガチャコインを購入できませんでした。もう一度お試しください。');
    }
  } catch {
    showShopToast('ガチャコインを購入できませんでした。もう一度お試しください。');
  } finally {
    shopBusy = false;
    updateShop();
  }
}

function clearFloorArrival() {
  gameArrival?.cancel();
  gameArrival = null;
  floorCalloutAnimation?.cancel();
  floorCalloutAnimation = null;
  floorCallout.hidden = true;
  for (const animation of floorCallout.firstElementChild.getAnimations()) animation.cancel();
  for (const band of floorCallout.querySelectorAll('.maze-floor-raster')) band.remove();
}

function animateFloorRaster(label, delay, duration) {
  label.animate([{ opacity: 0 }, { opacity: 0 }], { delay, duration });
  const bandCount = 8;
  for (let row = 0; row < bandCount; row++) {
    const band = label.cloneNode(true);
    band.className = 'maze-floor-raster';
    band.style.setProperty('--raster-row', `${row * 3}px`);
    floorCallout.append(band);
    const phase = row / bandCount;
    const frames = Array.from({ length: 25 }, (_, frame) => {
      const progress = frame / 24;
      const amplitude = 28 * progress ** 1.45;
      const x = Math.round(amplitude * Math.sin(2 * Math.PI * (phase - progress)));
      return { transform: `translateX(${x}px)`, opacity: 1, easing: 'steps(1, end)' };
    });
    band.animate(frames, { delay, duration });
  }
}

function showFloorArrival() {
  const reduce = reducedMotion.matches;
  const practice = run.floor === 0;
  if (!reduce) {
    gameArrival = board.animate([
      { opacity: 0, transform: practice ? 'translateX(3.5%)' : 'translateY(3.5%)' },
      { opacity: 1, transform: 'translate(0, 0)' },
    ], { delay: 140, duration: 430, easing: 'cubic-bezier(.19,.76,.32,1)', fill: 'backwards' });
  }
  const label = floorCallout.firstElementChild;
  if (practice) {
    label.textContent = practiceFloorLabel;
  } else {
    const number = document.createElement('b');
    number.textContent = run.floor;
    label.replaceChildren('FLOOR ', number);
  }
  floorCallout.hidden = false;
  const delay = reduce ? 0 : 205;
  const holdUntil = 1014;
  const fadeDuration = reduce ? 286 : 620;
  const duration = holdUntil + fadeDuration;
  const fadeAt = holdUntil / duration;
  if (!reduce) animateFloorRaster(label, delay + holdUntil, fadeDuration);
  const animation = floorCallout.animate(reduce ? [
    { opacity: 1, offset: 0 },
    { opacity: 1, offset: fadeAt, easing: 'ease-in-out' },
    { opacity: 0 },
  ] : [
    { opacity: 0, transform: 'translateY(3px)', easing: 'ease-out' },
    { opacity: 1, transform: 'translateY(0)', offset: 91 / duration },
    { opacity: 1, transform: 'translateY(0)', offset: fadeAt, easing: 'ease-in' },
    { opacity: 0, transform: 'translateY(0)' },
  ], { delay, duration, fill: 'both' });
  floorCalloutAnimation = animation;
  animation.onfinish = () => {
    if (floorCalloutAnimation !== animation) return;
    clearFloorArrival();
  };
}

function enter() {
  try {
    render ??= mazeScene(board, find('maze-landscape'), outside);
    game = enterFloor(run);
    show('play');
    find('launch-status').textContent = '';
    find('floor').textContent = run.floor ? `${run.floor}F` : practiceFloorLabel;
    if (lanternGuide) clearHint();
    updatePlay();
    const lessons = [];
    if (!run.enemyGuideShown && game.map.some(row => row.some(tile => tile >= TILE.ENEMY0 && tile <= TILE.ENEMY4))) {
      lessons.push('敵と戦う時はけんを自動でつかう');
      run.enemyGuideShown = true;
    }
    if (run.floor === 4) lessons.push('罠解除具を持っていれば、トゲのマスに入ると自動で解除する。');
    if (run.floor === 10) lessons.push('赤い床では、移動するたびにHPが2減る。');
    if (lessons.length) showHint(lessons.join(' '));
    showFloorArrival();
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

function showButtonRipple(button, delay = 0) {
  if (reducedMotion.matches) return;
  const ripple = document.createElement('span');
  ripple.className = 'maze-button-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  button.append(ripple);
  ripple.animate([
    { transform: 'scale(1.72)', opacity: .7, easing: 'cubic-bezier(.4,0,.65,1)' },
    { transform: 'scale(1.04)', opacity: 1, offset: .67, easing: 'ease-out' },
    { transform: 'scale(1)', opacity: 0 },
  ], { delay, duration: buttonRippleDuration }).onfinish = () => ripple.remove();
}

function updateDirectionTool(button, key) {
  const previous = button.dataset.tool;
  if (previous === key) return;
  button.querySelector('.maze-direction-tool')?.remove();
  button.querySelector('.maze-button-ripple')?.remove();
  const arrow = button.firstElementChild;
  for (const animation of arrow.getAnimations()) animation.cancel();
  if (!key) {
    delete button.dataset.tool;
    return;
  }

  button.dataset.tool = key;
  const icon = itemIcon(itemTiles[key]);
  icon.className = 'maze-direction-tool';
  button.append(icon);
  if (reducedMotion.matches) return;

  showButtonRipple(button);
  if (!previous) {
    arrow.animate([
      { opacity: 1 },
      { opacity: 1, offset: .29 },
      { opacity: 0, offset: .55 },
      { opacity: 0 },
    ], { duration: buttonRippleDuration });
  }
  const initialOpacity = previous ? .45 : 0;
  icon.animate([
    { opacity: initialOpacity, transform: 'scale(.8)' },
    { opacity: initialOpacity, transform: 'scale(.8)', offset: .29 },
    { opacity: 1, transform: 'scale(1.1)', offset: .67 },
    { opacity: 1, transform: 'scale(1)' },
  ], { duration: buttonRippleDuration });
}

function updatePlay(previousHp, delay) {
  updateSight(game);
  updateHealth(previousHp, delay);
  updateStock();
  lampFuel.hidden = game.fuel === 0;
  lampSteps.textContent = game.fuel || '';
  const warning = run.hp / run.hpMax <= .25 ? '瀕死' : '';
  if (playerStatus.textContent !== warning) playerStatus.textContent = warning;
  const tile = game.map[game.y][game.x];
  const requiredKey = tile === TILE.DOOR ? 'key2' : tile === TILE.CHEST1 || tile === TILE.CHEST2 ? 'key1' : null;
  const shownKey = requiredKey ?? (run.key2 ? 'key2' : 'key1');
  const canOpen = Boolean(requiredKey && run[requiredKey]);
  updateAction('open', shownKey, canOpen, '開ける');
  const target = canOpen ? `${game.x},${game.y}:${requiredKey}` : null;
  if (target !== keyTarget) {
    keyTarget = target;
    openButton.toggleAttribute('data-key-ready', canOpen);
    openButton.querySelector('.maze-button-ripple')?.remove();
    if (target) showButtonRipple(openButton, delay);
  }
  updateAction('heal', 'portion', run.portion && run.hp < run.hpMax, '回復');
  let wallDirection;
  for (const [direction, [dx, dy]] of Object.entries(directions)) {
    const x = game.x + dx;
    const y = game.y + dy;
    const { button, label } = directionButtons.get(direction);
    const tool = movementTool(game, x, y);
    updateDirectionTool(button, tool?.key);
    if (!tool) {
      button.setAttribute('aria-label', label);
      continue;
    }
    const { key, count } = tool;
    if (key === 'mattock' && run.hp > 0 && !run.wallGuideCompleted) wallDirection ??= direction;
    const owned = run[key] ?? 0;
    const unit = key === 'sword' ? '本' : '個';
    button.setAttribute('aria-label', `${label}、${items[key].label}${count}${unit}、所持${owned}${unit}`);
  }
  if (wallDirection !== wallGuideDirection) {
    wallGuideDirection = wallDirection;
    if (wallDirection || hintTimer === undefined) clearHint();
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
  const hasEffects = motion || keyLift || spikeTrap || chestOpening || eating || medicine || doorway
    || deathStartedAt != null || healAura !== null || fight;
  if (!force && !hasEffects && !reducedMotion.matches && now - lastDrawnAt < 50) {
    frame = requestAnimationFrame(drawFrame);
    return;
  }
  lastDrawnAt = now;
  let position = playerPosition(now);
  const wall = motion?.wall;
  const intactWall = wall && now < wall.impactAt ? wall : null;
  const wallSwing = wall && now < motion.start ? {
    dx: wall.dx,
    dy: wall.dy,
    progress: Math.min(1, (now - wall.impactAt + wallImpactDelay) / wallImpactDelay),
    recoil: Math.max(0, (now - wall.impactAt) / (wallStepDelay - wallImpactDelay)),
  } : null;
  let raisedKey;
  if (keyLift) {
    const elapsed = now - keyLift.start;
    if (elapsed >= keyLiftDuration) keyLift = null;
    else if (elapsed >= 0) {
      if (!keyLift.sounded) {
        keyLift.sounded = true;
        audio('goldKey');
      }
      raisedKey = elapsed / keyLiftDuration;
    }
  }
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
    const elapsed = Math.max(0, now - chestOpening.start);
    if (elapsed >= chestTiming.end) chestOpening = null;
    else {
      if (elapsed >= chestTiming.lid && !chestOpening.sounded) {
        chestOpening.sounded = true;
        audio(chestOpening.sound);
      }
      chest = { ...chestOpening, elapsed };
    }
  }
  let meal;
  if (eating) {
    const progress = (now - eating.start) / (eating.sick ? sickDuration : eatDuration);
    if (progress >= 1) eating = null;
    else if (progress >= 0) meal = { ...eating, progress };
  }
  let bottle;
  if (medicine) {
    const duration = medicine.drinking ? medicineUseDuration : medicinePickupDuration;
    const progress = (now - medicine.start) / duration;
    if (progress >= 1) medicine = null;
    else if (progress >= 0) bottle = { ...medicine, progress };
  }
  const aura = healAura === null ? -1 : (now - healAura) / 540;
  if (aura >= 1) healAura = null;
  if (fight && now >= fight.start + fight.duration) fight = null;
  const combat = fight && { ...fight, elapsed: now - fight.start };
  if (combat) {
    if (combat.from) {
      const progress = Math.max(0, Math.min(1, combat.elapsed / 125));
      const travel = progress * progress * (3 - 2 * progress);
      position = { x: combat.from.x + (game.x - combat.from.x) * travel,
        y: combat.from.y + (game.y - combat.from.y) * travel };
    }
    while (fight.nextStrike < fight.strikes.length && combat.elapsed >= fight.strikes[fight.nextStrike]) {
      const strike = fight.nextStrike++;
      if (combat.elapsed - fight.strikes[strike] < 84) {
        const finisher = fight.special && strike === fight.strikes.length - 1;
        audio('slash', finisher ? .72 : 1 + .08 * (strike % 3));
      }
    }
  }
  const exitProgress = doorway ? Math.min(1, Math.max(0, (now - doorway.start) / doorDuration)) : null;
  const deathProgress = deathStartedAt == null || now < deathStartedAt ? null
    : reducedMotion.matches ? 1 : Math.min(1, (now - deathStartedAt) / deathDuration);
  const animatedEnemies = render(game, position, {
    trap, chest, aura, bounce, meal, bottle, exitProgress, deathProgress, combat, intactWall, wallSwing, raisedKey,
    enemyTime: reducedMotion.matches ? null : now,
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
  if (motion || keyLift || spikeTrap || chestOpening || eating || medicine || doorway || healAura !== null
    || fight || animatedEnemies || (deathStartedAt != null && deathProgress !== 1)) {
    frame = requestAnimationFrame(drawFrame);
  }
}

outside.addEventListener('load', () => {
  if (phase === 'play' && !frame) drawFrame(performance.now(), true);
});

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    if (titleIntro) {
      clearTitleIntro();
      if (!find('resume').hidden) find('resume').focus({ preventScroll: true });
    }
    titleZoom?.finish();
    clearFloorArrival();
  }
  if (phase !== 'play') return;
  if (reducedMotion.matches) {
    fight = null;
    if (motion?.wall) motion = null;
    keyLift = null;
    spikeTrap = null;
    chestOpening = null;
    eating = null;
    medicine = null;
    screenShake?.cancel();
    for (const reveal of mapReveals.keys()) {
      if (reveal.matches('.maze-chest-reveal, .maze-stock-pickup, .maze-wall-break, .maze-step-damage')) {
        reveal.remove();
        mapReveals.delete(reveal);
      }
    }
    for (const digit of effects.querySelectorAll('.maze-damage-digit')) {
      for (const animation of digit.getAnimations()) animation.finish();
    }
    for (const orb of effects.querySelectorAll('.maze-chain-orb')) {
      for (const animation of orb.getAnimations()) {
        const arrive = animation.onfinish;
        animation.cancel();
        arrive();
      }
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

function positionReveal(reveal, { tile, lift, fallDistance }, camera, reactionView) {
  const point = mazePoint(game, lift, { ...reactionView, camera, tile });
  if (fallDistance !== undefined && log.childElementCount) {
    const board = effects.getBoundingClientRect();
    const panel = log.getBoundingClientRect();
    const x = board.left + point.x * board.width;
    const y = board.top + point.y * board.height;
    const clearance = reveal.offsetWidth / 2 + 7;
    if (y + reveal.offsetHeight + fallDistance > panel.top && y < panel.bottom
      && x + clearance > panel.left && x - clearance < panel.right) {
      const freeX = panel.right + clearance;
      if (freeX <= board.right - clearance) point.x = (freeX - board.left) / board.width;
    }
  }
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

function flyToStock(node, bounds, slot, done, endFraction) {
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
    flyToStock(pickup, bounds, slot, () => receivePickup(key, amount));
  }, pickup);
}

const lootLandingSpots = [[-13, 8], [12, 13], [-22, 16], [22, 8], [-6, 19], [5, 6], [-24, 2], [23, 20]];

function dropCombatLoot(key, amount, delay, now) {
  const coin = key === 'coin';
  const slot = coin ? find('coins') : inventory.get(key).entry;
  const tile = coin ? TILE.COIN : itemTiles[key];
  let quantities = coin ? coinBundles(amount).flatMap(({ value, count }) => Array(count).fill(value)) : Array(amount).fill(1);
  if (coin && quantities.length === 1 && amount > 1) quantities = [Math.floor(amount / 2), Math.ceil(amount / 2)];
  const anchor = { tile: { x: game.x, y: game.y }, lift: -3 };
  pendingStock.set(key, (pendingStock.get(key) ?? 0) + amount);

  for (const [index, quantity] of quantities.entries()) {
    const [x, y] = lootLandingSpots[index % lootLandingSpots.length];
    const settled = `translate(${x}px, ${y}px)`;
    const drop = document.createElement('span');
    drop.className = 'maze-combat-drop maze-stock-pickup';
    drop.append(itemIcon(tile), effectText(`+${quantity}`, 'maze-combat-drop-value'));
    positionReveal(drop, anchor, playerPosition(now));
    mapReveals.set(drop, anchor);
    effects.append(drop);
    const animation = drop.animate([
      { transform: 'translate(0, -8px) scale(.65)', opacity: 0 },
      { transform: `translate(${x * .55}px, ${y - 34}px) scale(1.12)`, opacity: 1, offset: .24, easing: 'ease-in' },
      { transform: settled, opacity: 1, offset: .51 },
      { transform: `translate(${x}px, ${y - 4}px)`, opacity: 1, offset: .61, easing: 'ease-in' },
      { transform: settled, opacity: 1, offset: .71 },
      { transform: settled, opacity: 1 },
    ], { duration: lootDropDuration, delay: delay + index * lootDropInterval, fill: 'both' });
    animation.onfinish = () => {
      if (!drop.isConnected) return;
      const bounds = drop.getBoundingClientRect();
      mapReveals.delete(drop);
      animation.cancel();
      flyToStock(drop, bounds, slot, () => receivePickup(key, quantity));
    };
  }
  return delay + (quantities.length - 1) * lootDropInterval + lootDropDuration + stockFlightDuration;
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
  ], { duration: reduce ? 950 : chestRevealDuration, delay: reduce ? 0 : chestTiming.end - 45, fill: 'both' });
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
    if (!reducedMotion.matches) flyToStock(node, bounds, health, null, run.hp / run.hpMax);
  });
}

function stepDamageNumber(amount, delay, now) {
  const label = `−${amount}`;
  const reduce = reducedMotion.matches;
  const node = effectText(reduce ? label : '', 'maze-step-damage');
  const anchor = { tile: { x: game.x, y: game.y }, lift: -24, fallDistance: reduce ? 0 : 34 };
  effects.append(node);

  if (!reduce) {
    const pieces = [
      ['polygon(0 0, 100% 0, 100% 33%, 62% 39%, 27% 29%, 0 37%)', -3, 18, -17],
      ['polygon(0 37%, 27% 29%, 62% 39%, 100% 33%, 100% 67%, 71% 62%, 38% 72%, 0 63%)', 2, 25, 12],
      ['polygon(0 63%, 38% 72%, 71% 62%, 100% 67%, 100% 100%, 0 100%)', -1, 31, -12],
    ];
    for (const [clipPath, x, y, angle] of pieces) {
      const fragment = effectText(label, 'maze-step-fragment');
      fragment.style.clipPath = clipPath;
      node.append(fragment);
      fragment.animate([
        { transform: 'translate(0, 0) rotate(0)' },
        { transform: 'translate(0, 0) rotate(0)', offset: .32, easing: 'cubic-bezier(.45,0,.82,.55)' },
        { transform: `translate(${x}px, ${y}px) rotate(${angle}deg)` },
      ], { duration: stepNumberDuration, delay, fill: 'both' });
    }
  }

  positionReveal(node, anchor, playerPosition(now));
  mapReveals.set(node, anchor);
  node.animate([
    { opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .38 }, { opacity: 0 },
  ], { duration: stepNumberDuration, delay, fill: 'both' }).onfinish = () => {
    mapReveals.delete(node);
    node.remove();
  };
}

function shakeScreen(delay, duration, strength = 1) {
  screenShake?.cancel();
  const offsets = [[0, 0], [-4, 2], [4, -2], [-2, 1], [2, 0], [0, 0]];
  screenShake = mazeView.animate(
    offsets.map(([x, y]) => ({ transform: `translate(${x * strength}px, ${y * strength}px)` })),
    { delay, duration },
  );
}

function wallBreakEffects(dx, dy, impact) {
  const reduce = reducedMotion.matches;
  const layer = document.createElement('span');
  layer.className = 'maze-wall-break';
  const { top, edge, seam } = wallFragmentColors(run.floor);
  layer.style.setProperty('--wall-top', top);
  layer.style.setProperty('--wall-edge', edge);
  layer.style.setProperty('--wall-seam', seam);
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

  if (!reduce) {
    shakeScreen(impact, 160, .65);
    setTimeout(() => {
      if (layer.isConnected) audio('wall');
    }, impact);
    const swing = Math.atan2(dy, dx) * 180 / Math.PI;
    sceneEffect(effectText('', 'maze-wall-dust'), origin, [
      { transform: `rotate(${swing}deg) scale(.5)`, opacity: 0 },
      { transform: `translate(${dx * 13}px,${dy * 13}px) rotate(${swing}deg) scale(1)`, opacity: .62, offset: .18 },
      { transform: `translate(${dx * 31}px,${dy * 31}px) rotate(${swing}deg) scale(1.6)`, opacity: 0 },
    ], { delay: impact, duration: 360, fill: 'backwards' }, cleanup, layer);
  }

  // Spread the pieces across the direction of impact, with an arc above the floor.
  const chunks = [
    [48, -9, 12, -145, 10], [41, 17, 16, 115, 8], [32, -20, 11, -95, 9], [35, 3, 18, 175, 11],
    [24, 23, 10, 150, 7], [54, 12, 8, -180, 8], [51, -26, 9, 170, 7], [21, -4, 13, -190, 9],
  ];
  const chips = Array.from({ length: 16 }, (_, i) => [
    18 + (i * 19) % 47, (i * 17) % 63 - 31, 5 + (i * 7) % 13, (i % 2 ? -1 : 1) * (100 + (i * 31) % 170), 3 + i % 4,
  ]);
  for (const [distance, spread, height, spin, size] of [...chunks, ...chips]) {
    const shard = document.createElement('span');
    shard.className = 'maze-wall-fragment';
    shard.style.width = `${size}px`;
    shard.style.height = `${Math.max(3, size - 2)}px`;
    const x = dx * distance - dy * spread;
    const y = dy * distance + dx * spread;
    const arcX = dy ? Math.sign(spread) * height : 0;
    const arcY = dx ? -height : 0;
    const scatter = `translate(${x * .48}px,${y * .48}px) rotate(${spin * .35}deg)`;
    const settled = `translate(${x}px,${y + 5}px) rotate(${spin}deg)`;
    sceneEffect(shard, origin, reduce ? [
      { transform: scatter, opacity: 1 }, { transform: scatter, opacity: .9, offset: .7 }, { transform: scatter, opacity: 0 },
    ] : [
      { transform: `translate(${x * .1}px,${y * .1}px) rotate(0)`, opacity: 0 },
      { transform: `translate(${x * .23 + arcX * .5}px,${y * .23 + arcY * .5}px) rotate(${spin * .18}deg)`, opacity: 1, offset: .1 },
      { transform: `translate(${x * .66 + arcX}px,${y * .66 + arcY}px) rotate(${spin * .6}deg)`, opacity: 1, offset: .38 },
      { transform: settled, opacity: .88, offset: .72 },
      { transform: settled, opacity: 0 },
    ], { delay: impact, duration: reduce ? 470 : 395 + size * 16, fill: 'backwards' }, cleanup, layer);
  }
}

function playEffects(result, before, delay, combat, now, healthDelta) {
  const healthChanged = healthDelta !== 0;
  const swordsUsed = result.combat?.swordsUsed ?? 0;
  const medicinePickedUp = result.step && run.portion > before.portion && !reducedMotion.matches;
  let lootEnd = 0;
  if (result.lanternPickup) {
    const notice = pickupNotice(LANTERN, `+${LAMP_STEPS}歩`, healthChanged);
    showHeadEffect(notice, 27, pickupHold, delay);
  }
  if (result.chestLoot) {
    const { key, amount } = result.chestLoot;
    revealChestLoot(key, amount, now);
  } else {
    const dropDelay = combat?.strikes.at(-1) ?? approachDuration + 45;
    const lootDelay = dropDelay + (swordsUsed === 1 ? 110 : 0);
    if (combat && swordsUsed) {
      const spent = pickupNotice(TILE.SWORD, `−${swordsUsed}`, healthChanged);
      spent.classList.add('maze-sword-spent');
      showHeadEffect(spent, 27, 580, dropDelay);
    }
    for (const key of ['coin', ...inventory.keys()]) {
      if (key === 'key2' && result.goldKeyPickup && !reducedMotion.matches) continue;
      const amount = run[key] - before[key];
      if (amount <= 0) continue;
      if (combat) lootEnd = Math.max(lootEnd, dropCombatLoot(key, amount, lootDelay, now));
      else collectAnimation(key, amount, delay + (key === 'portion' && medicinePickedUp ? 280 : 0), healthChanged, swordsUsed);
    }
  }
  if (result.brokeWall) {
    keyLift = null;
    wallBreakEffects(game.x - before.x, game.y - before.y, reducedMotion.matches ? 0 : wallImpactDelay);
  }
  if (reducedMotion.matches) return lootEnd;
  if (result.medicineUsed || medicinePickedUp) {
    medicine = {
      drinking: Boolean(result.medicineUsed),
      start: result.medicineUsed ? now : now + delay,
      facing: Math.sign(game.x - before.x) || 1,
    };
  } else if (result.step || result.openedChest) {
    medicine = null;
  }
  if (result.goldKeyPickup) keyLift = { start: now + delay };
  if (result.openedChest) {
    keyLift = null;
    const key = result.chestLoot?.key;
    chestOpening = {
      x: game.x, y: game.y, start: now,
      closedTile: result.goldChest ? TILE.CHEST2 : TILE.CHEST1,
      sound: result.goldChest ? 'register' : 'chest',
      lootTile: key === 'coin' ? TILE.COIN : itemTiles[key],
    };
  }
  if (result.trap) {
    spikeTrap = { x: game.x, y: game.y, start: now + delay };
    shakeScreen(delay, 210);
  }
  if (result.meat !== undefined) {
    eating = { tile: result.meat, start: now + delay, sick: healthDelta < 0, facing: Math.sign(game.x - before.x) || 1 };
  } else if (result.medicineUsed || result.trap || result.openedChest || result.goldKeyPickup || result.combat || result.brokeWall) {
    eating = null;
  }
  if (combat) {
    keyLift = null;
    fight = { ...combat, x: game.x, y: game.y, dx: game.x - before.x, dy: game.y - before.y,
      start: now + (combat.swordsUsed ? 0 : approachDuration), nextStrike: 0 };
  }
  const recovered = run.hp - before.hp;
  if (recovered > 0) healAura = now + delay;
  const hit = result.sound === 'hit' && !result.perfectCombat;
  if (result.light || hit || recovered > 0) {
    flash.dataset.effect = hit ? 'hit' : recovered > 0 ? 'heal' : 'lamp';
    reaction?.cancel();
    reaction = flash.animate([{ opacity: .6 }, { opacity: 0 }], { delay, duration: 230 });
  }
  return lootEnd;
}

function finishDoorway() {
  const animated = Boolean(doorway);
  doorFade.style.removeProperty('opacity');
  if (run.floor >= 21) finish('CLEAR!');
  else shop();
  if (animated) doorReveal = doorFade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230 });
}

function playDoorSounds(openDelay, landings, isCurrent) {
  if (openDelay === 0) audio('door');
  else {
    setTimeout(() => { if (isCurrent()) audio('door'); }, openDelay);
  }
  for (const [index, landing] of landings.entries()) {
    setTimeout(() => { if (isCurrent()) audio('step', index % 2 ? 1.04 : .94); }, landing);
  }
}

function goThroughDoor() {
  lanternGuide = false;
  wallGuideDirection = undefined;
  clearHint();
  keyLift = null;
  eating = null;
  medicine = null;
  if (run.floor < 21) saveCheckpoint();
  audio('floorClear');
  if (reducedMotion.matches) {
    const currentRun = run;
    finishDoorway();
    const destination = phase;
    playDoorSounds(doorTiming.openAt * doorDuration, doorTiming.landings.map(time => time * doorDuration),
      () => run === currentRun && phase === destination);
    return;
  }
  const now = performance.now();
  doorway = { start: motion ? Math.max(now, motion.start + stepDuration) : now };
  const transition = doorway;
  const wait = transition.start - now;
  playDoorSounds(wait + doorTiming.openAt * doorDuration, doorTiming.landings.map(time => wait + time * doorDuration),
    () => doorway === transition && phase === 'play');
  find('controls').inert = true;
  find('quit').disabled = true;
  playHelp.disabled = true;
  updatePlay();
}

function showPerfectReward(delay) {
  clearTimeout(perfectTimer);
  const display = () => {
    for (const animation of perfectLabel.getAnimations()) animation.cancel();
    perfectLabel.textContent = 'FATALITY!';
    if (!reducedMotion.matches) {
      perfectLabel.animate([
        { opacity: 0, transform: 'translateY(-8px) scale(1.95)', filter: 'blur(10px)' },
        { opacity: .9, transform: 'translateY(1px) scale(1.11)', filter: 'blur(2px)', offset: .62 },
        { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
      ], { duration: 340, easing: 'cubic-bezier(.15,.62,.28,1)' });
    }
    perfectTimer = setTimeout(() => {
      if (reducedMotion.matches) {
        perfectLabel.textContent = '';
        return;
      }
      const exit = perfectLabel.animate([
        { transform: 'scale(1, 1)', opacity: 1 },
        { transform: 'scale(1.65, .28)', opacity: .9, offset: .58 },
        { transform: 'scale(2.35, .02)', opacity: 0 },
      ], { duration: 340, easing: 'cubic-bezier(.32,0,.7,1)', fill: 'forwards' });
      exit.onfinish = () => {
        perfectLabel.textContent = '';
        exit.cancel();
      };
    }, rewardDisplayDuration);
  };
  if (delay > 0) perfectTimer = setTimeout(display, delay);
  else display();
}

function breakCoinChain() {
  for (const light of effects.querySelectorAll('.maze-chain-orb, .maze-chain-glint')) light.remove();
  if (chainLabel.textContent && !reducedMotion.matches) {
    const { opacity, scale } = getComputedStyle(chainLabel);
    const pieces = [
      { clip: 'inset(0 68% 0 0)', drift: -10, drop: 28, angle: -20 },
      { clip: 'inset(0 32% 0 32%)', drift: 1, drop: 37, angle: 15 },
      { clip: 'inset(0 0 0 68%)', drift: 11, drop: 31, angle: 25 },
    ];
    for (const [index, { clip, drift, drop, angle }] of pieces.entries()) {
      const fragment = chainLabel.cloneNode(true);
      fragment.removeAttribute('id');
      fragment.className = 'maze-chain-fragment';
      fragment.querySelector('canvas')?.replaceWith(itemIcon(TILE.COIN));
      fragment.setAttribute('aria-hidden', 'true');
      fragment.style.clipPath = clip;
      fragment.style.scale = scale;
      chainLabel.parentElement.append(fragment);
      fragment.animate([
        { transform: 'translate(0, 0) rotate(0)', opacity },
        { transform: `translate(${drift}px, ${drop}px) rotate(${angle}deg)`, opacity: 0 },
      ], { duration: 290, delay: index * 40, easing: 'ease-in', fill: 'both' }).onfinish =
        () => fragment.remove();
    }
  }
  for (const animation of chainLabel.getAnimations()) animation.cancel();
  chainLabel.textContent = '';
}

function flyCoinToChain(chain, delay, now) {
  const first = chain.count === 1;
  const title = first ? 'COIN CHAIN' : `COIN CHAIN x${chain.count}`;
  const amount = chain.coins;
  const arrive = () => {
    if (coinChain !== chain) return;
    const heading = chainLabel.firstElementChild ?? chainLabel.appendChild(effectText('', 'maze-chain-title'));
    heading.textContent = title;
    if (!first) {
      const total = heading.nextElementSibling ?? chainLabel.appendChild(effectText('', 'maze-chain-total'));
      total.replaceChildren(itemIcon(TILE.COIN), String(amount));
    }
    chainLabel.style.setProperty('--chain-steps', chain.steps);
    if (first && !reducedMotion.matches) {
      chainLabel.animate([
        { transform: 'scale(1.22)' },
        { transform: 'scale(1)' },
      ], { duration: 230, easing: 'ease-out' });
    }
  };
  if (reducedMotion.matches) {
    arrive();
    return;
  }

  // The coin starts on its tile and follows a quadratic arc into the HUD.
  const start = mazePoint(game, 0, { camera: playerPosition(now + delay) });
  const board = effects.getBoundingClientRect();
  const target = (chainLabel.firstElementChild ?? chainLabel).getBoundingClientRect();
  const end = {
    x: (target.left + target.width / 2 - board.left) / board.width,
    y: (target.top + target.height / 2 - board.top) / board.height,
  };
  const control = {
    x: Math.min(.95, (start.x + end.x) / 2 + .12),
    y: Math.max(.04, (start.y + end.y) / 2 - .24),
  };
  const keyframes = Array.from({ length: 13 }, (_, index) => {
    const t = index / 12;
    const u = 1 - t;
    return {
      left: `${100 * (u * u * start.x + 2 * u * t * control.x + t * t * end.x)}%`,
      top: `${100 * (u * u * start.y + 2 * u * t * control.y + t * t * end.y)}%`,
      opacity: index === 0 ? 0 : 1,
      transform: `scale(${.65 + .45 * Math.sin(Math.PI * t)})`,
    };
  });
  sceneEffect(effectText('', 'maze-chain-orb'), start, keyframes, {
    delay, duration: chainFlightDuration, easing: 'cubic-bezier(.22,.5,.3,1)', fill: 'backwards',
  }, () => {
    arrive();
    if (coinChain !== chain || reducedMotion.matches) return;
    sceneEffect(effectText('', 'maze-chain-glint'), end, [
      { transform: 'scale(.65, .65)', opacity: .95 },
      { transform: 'scale(5.5, .32)', opacity: .65, offset: .45 },
      { transform: 'scale(9, .08)', opacity: 0 },
    ], { duration: 290, easing: 'ease-out' });
  });
}

function updateRewards(result, coins, combat, delay, now) {
  if (result.step && coinChain) {
    if (++coinChain.steps > chainStepLimit) {
      coinChain = null;
      breakCoinChain();
    } else {
      chainLabel.style.setProperty('--chain-steps', coinChain.steps);
    }
  }
  if (result.coinPickup) {
    coinChain ??= { count: 0, coins: 0, steps: 0 };
    coinChain.count++;
    coinChain.coins += coins;
    coinChain.steps = 0;
    flyCoinToChain(coinChain, delay, now);
  }
  if (result.perfectCombat) {
    showPerfectReward(combat?.duration ?? 0);
  }
}

function respond(result, before) {
  const now = performance.now();
  const combat = result.combat && !reducedMotion.matches
    ? { ...result.combat, ...combatAnimation(result.combat.swordsUsed) } : null;
  if (result.advance) {
    goThroughDoor();
    return;
  }
  if (result.brokeWall) run.wallGuideCompleted = true;
  if (result.step && !reducedMotion.matches) {
    const from = motion ? playerPosition(now, before) : result.step;
    if (combat?.swordsUsed) {
      combat.from = { x: from.x, y: from.y };
      motion = null;
    } else {
      motion = { x: from.x, y: from.y, start: now };
      if (result.brokeWall) {
        motion.start += wallStepDelay;
        motion.wall = {
          x: game.x, y: game.y,
          dx: game.x - before.x, dy: game.y - before.y,
          impactAt: now + wallImpactDelay,
        };
      }
    }
  }
  const delay = reducedMotion.matches ? 0
    : result.medicineUsed ? medicineHealAt
    : result.step ? stepDuration - 10 + (result.brokeWall ? wallStepDelay : 0) : 0;
  updateRewards(result, run.coin - before.coin, combat, delay, now);
  const impact = result.trap ? 'spike' : result.brokeWall ? 'wall'
    : result.goldKeyPickup ? 'goldKey' : result.combat?.swordsUsed ? 'slash' : null;
  if (impact) {
    if (reducedMotion.matches) audio(impact);
  } else if (result.openedChest) {
    if (reducedMotion.matches) audio(result.goldChest ? 'register' : 'chest');
  } else if (result.sound) {
    const pitch = result.coinPickup ? 2 ** (Math.min(coinChain.count - 1, 6) / 12) : 1;
    audio(result.sound, pitch);
  }
  if (result.message) showLog(result.message);
  if (result.lanternPickup && lanternGuide) {
    lanternGuide = false;
    if (hintBubble.textContent === lanternGuideText) clearHint();
  }
  if (result.hint) showHint(result.hint);
  if (result.plainStep && !result.sound) {
    const floor = game;
    const pitch = (game.x + game.y) % 2 ? .94 : 1.04;
    if (delay) {
      setTimeout(() => {
        if (phase === 'play' && game === floor) audio('step', pitch);
      }, delay);
    } else audio('step', pitch);
  }
  const stepNumberDelay = combat?.strikes[0] ?? delay;
  const walkDamage = result.walkDamage ?? 0;
  const healthDelta = run.hp - before.hp + walkDamage;
  if (walkDamage) stepDamageNumber(walkDamage, stepNumberDelay, now);
  if (healthDelta) healthNumber(healthDelta, delay);
  const lootEnd = playEffects(result, before, delay, combat, now, healthDelta);
  if (run.hp <= 0) {
    playHelp.disabled = true;
    find('controls').inert = true;
    find('quit').disabled = true;
    const effectsEnd = healthDelta ? delay + healthNumberDuration : stepNumberDelay + stepNumberDuration;
    const reactionEnd = Math.max(stepNumberDelay, combat?.duration ?? 0, result.trap ? spikeDuration : 0);
    const riseDelay = reactionEnd + 90;
    deathStartedAt = reducedMotion.matches ? null : now + riseDelay;
    const resultDelay = Math.max(
      effectsEnd + healthSettleDuration, reactionEnd, lootEnd, deathStartedAt == null ? 0 : riseDelay + deathDuration,
    );
    finishTimer = setTimeout(() => {
      if (deathStartedAt != null) {
        cancelAnimationFrame(frame);
        drawFrame(Math.max(performance.now(), deathStartedAt + deathDuration), true);
      }
      finish('GAME OVER');
    }, resultDelay);
  }
  updatePlay(before.hp, delay);
}

function finish(message) {
  recordBest();
  const ended = { runId: towerRunId(run), purchaseDays: run.gachaPurchaseDays ?? [], cleared: run.floor >= 21,
    at: Date.now(), floor: run.floor, coin: run.coin, earnedCoins: run.earnedCoins };
  const cachedRun = load(rankingRunKey, null);
  const ticket = rankingRun ?? (cachedRun?.localId === ended.runId ? cachedRun.ticket : null);
  void ranking.finish(ticket, 'main', ended.earnedCoins, { floor: ended.floor }, find('result'));
  if (ended.cleared || ended.purchaseDays.length) save(pendingRewardKey, ended);
  save(checkpointKey, null);
  showResult(ended, message);
}

function showResult(ended, message = ended.cleared ? 'CLEAR!' : 'GAME OVER') {
  find('result').dataset.outcome = ended.cleared ? 'clear' : 'game-over';
  find('result-title').textContent = message;
  find('summary').textContent = `FLOOR ${Math.min(20, ended.floor)}`;
  find('result-coins').textContent = `SCORE ${ended.earnedCoins ?? ended.coin}`;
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
    save(pendingRewardKey, null);
    if (reward) await showGachaReward(reward, status);
    else status.textContent = 'ガチャコインは受取済みです。';
    find('retry').disabled = find('quit').disabled = false;
  } catch {
    status.textContent = 'ガチャコインを保存できませんでした。';
    retry.onclick = () => void awardGachaCoins(ended);
    retry.hidden = false;
  }
}

async function showGachaReward(reward, status) {
  try {
    wallet.configureCoinNotice({ workbookId: reward.workbookId, townURL });
    coinNotice ??= await import(new URL('scripts/rewards/coin-notice.js', townURL).href);
    if (!document.hidden) {
      status.textContent = '';
      coinNotice.showCoinNotice(reward);
      return;
    }
  } catch {
    // The coin has already been saved even if the toast cannot load.
  }
  status.textContent = `ガチャコイン ＋${reward.amount}枚（所持 ${reward.balanceAfter}枚）`;
}

async function registerShopPlay({ runId, date }) {
  try {
    const gacha = await loadWallet();
    const day = gacha.localDay(date);
    let first = load(firstPlayKey, null);
    if (first?.day !== day) {
      first = { day, runId };
      save(firstPlayKey, first);
    }
    await gacha.registerTowerPlay(first.runId, date);
    const pending = load(firstPlayKey, null);
    if (pending?.day === day && pending.runId === first.runId) save(firstPlayKey, null);
    return true;
  } catch {
    return false;
  }
}

function beginShopPlay() {
  shopPlay = { runId: towerRunId(run), date: new Date() };
  shopPlay.promise = registerShopPlay(shopPlay);
}

function start() {
  run = newSave();
  run.gachaRunId = globalThis.crypto?.randomUUID?.() ?? `${run.seed}-${Math.random()}`;
  beginShopPlay();
  const localId = towerRunId(run);
  rankingRun = ranking.start('main').then(ticket => {
    if (ticket && run && towerRunId(run) === localId) save(rankingRunKey, { localId, ticket });
    return ticket;
  });
  save(checkpointKey, null);
  enter();
}

async function launchFromTitle(launch) {
  if (phase !== 'setup' || titleIntro || titleZoom) return;
  if (reducedMotion.matches) {
    launch();
    return;
  }
  setup.inert = true;
  setup.setAttribute('data-entering', '');
  const duration = 1440;
  const landings = [.28, .57, .86];
  const animation = titleArt.animate([
    { transform: 'scale(1)', translate: '0 0', opacity: 1, easing: 'ease-in-out' },
    { translate: '0 -4px', offset: .14, easing: 'ease-in-out' },
    { translate: '0 1px', offset: landings[0], easing: 'ease-in-out' },
    { translate: '0 -4.5px', offset: .43, easing: 'ease-in-out' },
    { translate: '0 1.5px', offset: landings[1], easing: 'ease-in-out' },
    { translate: '0 -5px', offset: .71, easing: 'ease-in-out' },
    { transform: 'scale(1.2)', translate: '0 1px', opacity: 1, offset: landings[2], easing: 'ease-out' },
    { transform: 'scale(1.23)', translate: '0 0', opacity: .38 },
  ], { duration, fill: 'forwards' });
  const footfalls = landings.map((time, index) => setTimeout(() => audio('step', index % 2 ? 1.04 : .94), time * duration));
  titleZoom = animation;
  try {
    await animation.finished;
    if (phase === 'setup') launch();
  } finally {
    footfalls.forEach(clearTimeout);
    animation.cancel();
    titleZoom = null;
    setup.inert = false;
    setup.removeAttribute('data-entering');
  }
}

function action(handler) {
  if (phase !== 'play' || finishTimer || doorway || fight && performance.now() < fight.start + fight.duration) return;
  if (chestOpening && performance.now() < chestOpening.start + chestTiming.end) return;
  if (motion?.wall && performance.now() < motion.start + stepDuration) return;
  if (keyLift && performance.now() < keyLift.start + 205) return;
  const before = { ...run, x: game.x, y: game.y };
  respond(handler(game), before);
}

function useMedicine() {
  const hp = run.hp;
  const message = heal(run);
  return run.hp > hp ? { message, sound: 'correct', medicineUsed: true } : { hint: message };
}

const restartDialog = find('restart-confirm');
find('start').onclick = () => {
  if (titleIntro || titleZoom) return;
  if (!checkpoint()) {
    void launchFromTitle(start);
    return;
  }
  restartDialog.returnValue = '';
  restartDialog.showModal();
};
restartDialog.addEventListener('close', () => {
  if (restartDialog.returnValue === 'restart') void launchFromTitle(start);
});
find('resume').onclick = () => {
  void launchFromTitle(() => {
    run = checkpoint();
    if (run) {
      beginShopPlay();
      shop();
    }
  });
};
find('enter').onclick = () => {
  if (phase !== 'shop' || shopBusy) return;
  enter();
  const floor = game;
  if (phase === 'play') playDoorSounds(0, [220, 390, 560], () => phase === 'play' && game === floor);
};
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
recordTowerFloor();
const pendingReward = load(pendingRewardKey, null);
if (pendingReward) {
  const saved = checkpoint();
  if (saved && towerRunId(saved) === pendingReward.runId) save(checkpointKey, null);
  run = { ...newSave(), floor: pendingReward.floor, coin: pendingReward.coin,
    earnedCoins: pendingReward.earnedCoins ?? pendingReward.coin };
  showResult(pendingReward);
} else title();
