import { load, save } from '../../common/storage.js';
import { advancedUnlockLevel, advanceVisuals, advanceRun, approachingSides, branchLevel, buyAmmo, buyUpgrade, buyWeapon, canCollectUpgrade, canPunch, canReload, collectWaveLoot, completeStage, createRun, grenadeLanding, initialCredits, labLiftStage, labStart, labWalk,
  exitDistance, finishRoute, grapplerAt, hasWeapon, headings, isDock, isLab, isShip, priceOf, radarPosition, requestReload, routeDistance,
  shotAmmo, stageOffset, stageStarts, stages, startNextStage, switchWeapon, turnView, upgradeBranches, upgradeValue, upgrades, weapons } from './rules.js';
import { createScene } from './scene.js';
import { zombieAudio } from './audio.js';

const find = id => document.getElementById(id);
const field = find('field');
const helpDialog = find('game-help');
find('open-help').onclick = () => helpDialog.showModal();
const controls = [...document.querySelectorAll('[data-control]')];
const turnButtons = [...document.querySelectorAll('[data-turn]')];
const shootButton = find('shoot');
const grenadeButton = find('grenade-control');
const weaponSwitch = find('weapon-switch');
const weaponPicker = find('weapon-picker');
const lootWeapons = find('loot-weapons');
const temporaryUpgrades = find('temporary-upgrades');
const temporaryUpgradeEntries = temporaryUpgrades.querySelector('dd');
const currentAmmo = find('current-ammo');
const weaponGauge = find('weapon-gauge');
const weaponGaugeLabel = find('weapon-gauge-label');
const reloadButton = find('reload');
const magazineIcon = reloadButton.querySelector('use');
const reloadPrompt = find('reload-prompt');
const enemyCount = find('enemies-left');
const lifeCounter = find('life');
const hpDamage = find('hp-damage');
const healthFill = find('health-fill');
const leaveShopButton = find('leave-shop');
const coinStatus = find('coin-status');
const coinRetry = find('coin-retry');
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const previewLayout = new URL('../', import.meta.url).pathname.endsWith('/work/');
const townURL = new URL(sourceLayout ? '../../../../27_town/src/' : previewLayout ? '../../town/' : '../../../town/', import.meta.url);
const coinWallet = new URL('scripts/gacha-state.js', townURL);
const pendingCoinKey = stage => `zombie:pending-clear-coins:${stage}`;
const storyLine = find('story-line');
const interludes = [
  ['SUPERMARKET', '原因不明の疫病で街にゾンビがあふれていた。\n俺はマーケットで物資を補給して最後の脱出船を目指すことにした。'],
  ['NIGHT DOCK', 'ゾンビに制圧されたマーケットをなんとか抜け出した時には夜になっていた。船はまだ出ていないようだ。'],
  ['SINKING SHIP', '冷静に考えれば分かったのだろうが、誰がこの状況で冷静になれるだろうか。船は既にゾンビに占拠されていた。\n\nそれにしても喉がかわく。'],
  ['LAST EXIT', '手足が変色している…この状況で自分だけがゾンビにならないというのも虫のいい話だとは思ったんだ。\n\n街の外にでられなかったのは幸いだ。最後の仕事は研究所の破壊としよう。'],
];
const interludeDuration = 5.5;
const labBriefs = [
  '無線「街の感染は研究所から。兵器がまだ中にある」',
  '港で見たマークだ。この通路は研究所につながっている。',
  '構内放送「搬出準備完了。搬出口を開放します」',
  'この先が隔離区画だ。搬出される前に止める。',
];
const soulLayer = find('enemy-souls');
const lootLayer = find('loot-flights');
const lootGainLayer = find('loot-gains');
const lootLog = find('loot-log');
const lootTransferDuration = .48;
const soulFlightDuration = .46;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function pulseCounter(counter, color, scale, duration) {
  return counter.animate([
    { transform: `scale(${reducedMotion.matches ? 1 : scale})`, color, offset: 0 },
    { transform: `scale(${reducedMotion.matches ? 1 : scale})`, color, offset: .2 },
    { transform: 'scale(1)', color: 'var(--paper)' },
  ], { duration, easing: 'ease-out' });
}

let scene;
try {
  scene = createScene(find('scene'), find('reticle'), reducedMotion);
} catch {
  find('brief-title').textContent = '3D画面を開けませんでした';
  find('brief-text').textContent = 'WebGL に対応したブラウザーで開いてください。';
  find('loadout').hidden = true;
  for (const button of controls) button.disabled = true;
  reloadButton.disabled = true;
}

if (scene) mount();

function mount() {
  const soundButton = find('sound');
  soundButton.hidden = false;
  const sound = zombieAudio(soundButton);
  const heldKeys = new Set();
  const heldButtons = new Map();
  let swipe = null;
  let attackQueued = false;
  let grenadeHold = null;
  let grenadeQueued = null;
  let playing = false;
  let dirty = true;
  let wasRunning = false;
  let previousTime = 0;
  let entry = 1;
  let interludeElapsed = null;
  let storyRemaining = 0;
  let motion = null;
  let closeup = 0;
  let reloadCloseup = 0;
  let lastHitAt = -Infinity;
  let lastGrappler;
  let lootProgress = 0;
  let lootFlights = [];
  let displayedLoot = null;
  const seenSouls = new WeakSet();
  let soulFlights = [];
  let soulArrived = false;
  let enemyCountAnimation;
  let observedHealth;
  let hpBarDelay = 0;
  let damageNoticeTime = 0;
  let damageAmount = 0;
  let claimingCoins = false;
  const progressKey = 'zombie:upgrade-progress';
  const saved = load(progressKey, null);
  const savedCredits = saved?.credits ?? load('zombie:last-earned-credits', initialCredits);
  const startingCredits = Number.isSafeInteger(savedCredits) && savedCredits >= 0 ? savedCredits : initialCredits;
  const checkpoint = saved?.checkpoint;
  const savedStage = stageStarts.includes(checkpoint?.stage) ? checkpoint.stage : null;
  let run = createRun(startingCredits, saved?.levels, saved?.weapons, savedStage ?? 0);
  if (savedStage !== null) {
    for (const [key, upgrade] of Object.entries(upgrades)) {
      const level = checkpoint.levels?.[key];
      if (Number.isInteger(level)) run.levels[key] = Math.min(upgrade.max, Math.max(run.purchasedLevels[key], level));
    }
  }
  for (const [key, weapon] of Object.entries(weapons)) {
    if (!run.ownedWeapons.has(key)) continue;
    if (savedStage !== null) {
      const ammo = checkpoint.ammo?.[key];
      const reserve = checkpoint.reserves?.[key];
      if (Number.isFinite(ammo) && ammo >= 0) run.arsenal[key].ammo = Math.min(ammo, weapon.capacity);
      if (weapon.ammoPack && Number.isSafeInteger(reserve) && reserve >= 0) run.reserves[key] = reserve;
    } else if (weapon.ammoPack) {
      const amount = saved?.preparedAmmo?.[key];
      if (Number.isSafeInteger(amount) && amount > 0) run.reserves[key] += amount;
    }
  }
  if (savedStage !== null && checkpoint.weapon !== 'grenade' && Object.hasOwn(weapons, checkpoint.weapon)
    && hasWeapon(run, checkpoint.weapon)) run.weapon = checkpoint.weapon;
  const radar = find('radar');
  const radarCounts = [...radar.querySelectorAll('[data-side]')];
  const radarBlips = find('radar-blips');
  const dots = [];
  const upgradeRows = new Map();
  const branchButtons = new Map();
  const ammoProducts = new Map();
  const lootSlots = new Map();
  const lootIcons = [
    ['upgrade:move', 'move'], ['upgrade:speed', 'speed'], ['upgrade:sidearm', 'sidearm'],
    ['upgrade:shotgun', 'shotgun'], ['upgrade:beam', 'beam'], ['upgrade:grenade', 'grenade'],
    ['credits', 'credits'], ['shotgun', 'ammo'], ['beam', 'energy'], ['grenade', 'grenade'], ['flame', 'flame'],
  ];
  for (const [id, icon] of lootIcons) {
    const slot = document.createElement('li');
    slot.dataset.lootType = id;
    lootLog.append(slot);
    lootSlots.set(id, { slot, icon });
  }
  let selectedBranch = null;
  const root = find('upgrade-root');
  const detail = find('upgrade-detail');
  const upgradeBack = find('upgrade-back');
  const wideShop = matchMedia('(min-width: 760px)');
  for (const [key, branch] of Object.entries(upgradeBranches)) {
    if (branch.keys.length === 1) {
      root.append(createUpgradeCard(key));
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'upgrade-card upgrade-weapon';
    button.dataset.branch = key;
    button.style.setProperty('--upgrade-color', branch.color);
    const title = document.createElement('strong');
    title.lang = 'en';
    title.textContent = branch.name;
    const level = document.createElement('small');
    level.className = 'upgrade-level';
    const price = document.createElement('small');
    button.append(upgradeIcon(branch.icon), title, level, price);
    const weapon = weapons[key];
    button.onclick = () => {
      showBranch(key);
      if (!wideShop.matches) upgradeBack.focus();
    };
    root.append(button);
    const purchase = weapon.price ? createProductCard(weapon.name, branch.icon, weapon.price, () => {
      if (!buyWeapon(run, key)) return;
      completePurchase();
      showBranch(key);
      (wideShop.matches ? button : upgradeBack).focus({ preventScroll: true });
    }) : null;
    if (purchase) {
      purchase.row.style.setProperty('--upgrade-color', branch.color);
      purchase.note.hidden = true;
      root.append(purchase.row);
    }
    branchButtons.set(key, { button, level, price, purchase });
    if (weapon.ammoPack) {
      const ammo = createProductCard(weapon.ammoPack.name, 'ammo', weapon.ammoPack.price, () => {
        if (!buyAmmo(run, key)) return;
        completePurchase();
      });
      ammo.row.dataset.ammoPack = key;
      ammoProducts.set(key, ammo);
    }
  }
  for (const key of Object.keys(upgrades)) {
    if (!upgradeRows.has(key)) createUpgradeCard(key);
  }
  upgradeBack.onclick = () => {
    const previous = selectedBranch;
    showBranch(null);
    branchButtons.get(previous)?.button.focus();
  };

  function upgradeIcon(key) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.classList.add('upgrade-stat-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', `#upgrade-${key}`);
    svg.append(use);
    return svg;
  }

  function createUpgradeCard(key) {
    const upgrade = upgrades[key];
    const row = document.createElement('div');
    row.className = 'upgrade-card';
    if (upgrade.color) row.style.setProperty('--upgrade-color', upgrade.color);
    const title = document.createElement('strong');
    const level = document.createElement('small');
    level.className = 'upgrade-level';
    const value = document.createElement('small');
    value.className = 'upgrade-value';
    const progress = document.createElement('progress');
    progress.max = upgrade.max;
    progress.setAttribute('aria-label', `${upgrade.description}の購入レベル`);
    const button = document.createElement('button');
    title.lang = 'en';
    title.textContent = upgrade.name;
    button.type = 'button';
    button.dataset.upgrade = key;
    button.onclick = () => {
      if (!buyUpgrade(run, key)) return;
      completePurchase();
    };
    row.append(upgradeIcon(upgrade.icon), title, level, progress, value, button);
    upgradeRows.set(key, { row, level, value, progress, button });
    return row;
  }

  function createProductCard(name, icon, price, purchase) {
    const row = document.createElement('div');
    row.className = 'upgrade-card';
    const title = document.createElement('strong');
    title.lang = 'en';
    title.textContent = name;
    const note = document.createElement('small');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${price} CR`;
    button.setAttribute('aria-label', `${name}を${price} CRで購入`);
    button.onclick = purchase;
    row.append(upgradeIcon(icon), title, note, button);
    return { row, note, button };
  }

  function completePurchase() {
    savePreparation();
    updateShop();
  }

  function showBranch(key) {
    selectedBranch = key;
    root.toggleAttribute('data-branch-open', Boolean(key));
    for (const [branch, { button }] of branchButtons) {
      if (run.ownedWeapons.has(branch)) button.setAttribute('aria-expanded', String(branch === key));
    }
    detail.hidden = !key;
    upgradeBack.hidden = !key;
    find('upgrade-heading').textContent = key ? upgradeBranches[key].name : '';
    if (key) {
      detail.style.setProperty('--upgrade-color', upgradeBranches[key].color);
      const ammo = ammoProducts.get(key);
      const cards = upgradeBranches[key].keys.map(stat => upgradeRows.get(stat).row);
      detail.style.setProperty('--upgrade-columns', cards.length);
      if (ammo) cards.push(ammo.row);
      detail.replaceChildren(...cards);
    }
    find('upgrade-list').scrollTop = 0;
  }

  function clearInputs() {
    closeWeaponPicker();
    cancelGrenade();
    for (const [id, button] of heldButtons) {
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
      delete button.dataset.held;
    }
    heldKeys.clear();
    heldButtons.clear();
    const swipeId = swipe?.id;
    swipe = null;
    if (swipeId !== undefined && field.hasPointerCapture(swipeId)) field.releasePointerCapture(swipeId);
    attackQueued = false;
    dirty = true;
  }

  function showRun(active) {
    playing = active;
    field.classList.toggle('playing', active);
    find('overlay').hidden = active;
    find('hud').hidden = !active;
    if (active) {
      updateTemporaryUpgrades();
      observedHealth = Math.max(0, Math.ceil(run.life));
      setHealthDisplay(observedHealth);
    } else lootWeapons.hidden = true;
    hpBarDelay = 0;
    damageNoticeTime = 0;
    hpDamage.hidden = true;
    find('console').dataset.active = String(active);
    find('combat-footer').hidden = !active;
    find('scene-turns').hidden = !active;
    find('time-state').hidden = !active;
    if (!active) storyLine.hidden = true;
    for (const button of controls) button.disabled = !active;
    reloadButton.disabled = !active;
    for (const button of turnButtons) button.disabled = !active;
    dirty = true;
  }

  function start(event) {
    event.preventDefault();
    if (interludeElapsed !== null) {
      openPreparation();
      leaveShopButton.focus({ preventScroll: true });
      return;
    }
    run = createRun(run.credits, run.purchasedLevels, [...run.ownedWeapons]);
    enemyCountAnimation?.cancel();
    displayedLoot = null;
    lootGainLayer.replaceChildren();
    for (const { slot } of lootSlots.values()) {
      slot.replaceChildren();
      slot.removeAttribute('data-active');
    }
    showInterlude(true);
  }

  function saveProgress(state, checkpoint = null) {
    save(progressKey, {
      credits: state.credits, levels: { ...state.purchasedLevels }, weapons: [...state.ownedWeapons], checkpoint,
    });
  }

  function savePreparation(state = run) {
    saveProgress(state, {
      stage: state.stage, weapon: state.weapon, levels: { ...state.levels },
      ammo: Object.fromEntries(Object.entries(state.arsenal).map(([key, stock]) => [key, stock.ammo])),
      reserves: Object.fromEntries([...state.ownedWeapons].filter(key => weapons[key].ammoPack)
        .map(key => [key, state.reserves[key]])),
    });
  }

  function openPreparation() {
    clearInputs();
    interludeElapsed = null;
    delete field.dataset.interlude;
    entry = 0;
    motion = null;
    run.phase = 'prep';
    sound.setMusic('upgrade');
    showRun(false);
    updateStageHeading();
    find('loadout').hidden = true;
    find('shop').hidden = false;
    find('brief-title').textContent = 'UPGRADE';
    find('brief-text').hidden = true;
    updateShop();
    showBranch(null);
    savePreparation();
  }

  function showInterlude(focus = false) {
    clearInputs();
    motion = null;
    interludeElapsed = 0;
    entry = 1;
    sound.setMusic('title');
    showRun(false);
    field.dataset.interlude = 'true';
    updateStageHeading();
    const chapter = stageStarts.indexOf(run.stage);
    const [title, text] = interludes[chapter];
    find('stage-number').textContent = String(chapter + 1).padStart(2, '0');
    find('brief-title').textContent = title;
    find('brief-text').textContent = text;
    find('brief-text').hidden = false;
    find('loadout').hidden = false;
    find('shop').hidden = true;
    find('start').firstChild.textContent = 'START ';
    if (focus) find('start').focus({ preventScroll: true });
  }

  function updateStageHeading() {
    find('stage-number').textContent = isLab(run.stage) ? '04' : String(run.stage + 1).padStart(2, '0');
    find('stage-label').textContent = stages[run.stage];
    find('scene').setAttribute('aria-label', isLab(run.stage) ? '貨物ヤードから研究所へのルート' : isShip(run.stage) ? '浸水する避難船' : isDock(run.stage) ? '夜の港' : 'スーパーマーケットの売り場');
  }

  function enterStage(seamless = false) {
    clearInputs();
    entry = seamless || reducedMotion.matches ? 1 : 0;
    motion = null;
    closeup = 0;
    reloadCloseup = 0;
    lastGrappler = null;
    const chapter = stageStarts.findLastIndex(start => start <= run.stage);
    sound.setMusic(`stage-${chapter + 1}`);
    lootProgress = 0;
    lootFlights = [];
    lootLayer.replaceChildren();
    soulFlights = [];
    soulArrived = false;
    soulLayer.replaceChildren();
    updateStageHeading();
    find('shop').hidden = true;
    showRun(true);
    if (isLab(run.stage)) {
      storyLine.textContent = labBriefs[run.stage - labStart];
      storyLine.hidden = false;
      storyRemaining = 4.5;
    }
    previousTime = 0;
  }

  function updateShop() {
    find('shop-credit').textContent = String(run.credits);
    for (const [key, { level, value, progress, button }] of upgradeRows) {
      const { max, prefix = '', suffix = '', precision = 0, description } = upgrades[key];
      const cost = priceOf(run, key);
      const purchased = run.purchasedLevels[key];
      const rank = run.levels[key];
      const format = rank => `${prefix}${upgradeValue(key, rank).toFixed(precision)}${suffix}`;
      const bonus = rank > purchased ? `+${rank - purchased}` : '';
      const next = cost !== null && rank < max ? ` → ${format(rank + 1)}` : '';
      level.textContent = `LV.${purchased}${bonus}`;
      value.textContent = `${format(rank)}${next}`;
      progress.value = purchased;
      button.textContent = cost === null ? 'MAX' : `${cost} CR`;
      button.setAttribute('aria-label', cost === null ? `${description}は最大` : `${description}を${cost} CRで購入`);
      button.disabled = cost === null || cost > run.credits;
    }
    for (const [key, { button, level, price, purchase }] of branchButtons) {
      const total = branchLevel(run.purchasedLevels, key);
      const owned = run.ownedWeapons.has(key);
      const required = weapons[key].requires;
      const requiredTotal = required ? branchLevel(run.purchasedLevels, required) : 0;
      if (purchase) {
        button.hidden = !owned;
        purchase.row.hidden = owned;
        purchase.button.disabled = run.credits < weapons[key].price;
        if (owned) {
          button.dataset.branch = key;
          delete purchase.row.dataset.branch;
        } else {
          purchase.row.dataset.branch = key;
          delete button.dataset.branch;
        }
      }
      button.disabled = !owned;
      if (owned) {
        button.setAttribute('aria-controls', 'upgrade-detail');
        button.setAttribute('aria-expanded', String(selectedBranch === key));
        button.removeAttribute('aria-label');
      } else {
        button.removeAttribute('aria-controls');
        button.removeAttribute('aria-expanded');
        button.setAttribute('aria-label', required ? `${weapons[key].name}は${weapons[required].name}の購入合計Lv.${advancedUnlockLevel}で解放。現在Lv.${requiredTotal}`
          : `${weapons[key].name}を${weapons[key].price} CRで購入`);
      }
      level.hidden = !owned;
      level.textContent = `LV.${total}`;
      price.hidden = owned;
      price.textContent = owned ? '' : required ? `${weapons[required].name} TOTAL LV.${requiredTotal}/${advancedUnlockLevel}` : `BUY ${weapons[key].price} CR`;
    }
    for (const [key, ammo] of ammoProducts) {
      const { ammoPack } = weapons[key];
      ammo.note.textContent = `+${ammoPack.amount} · STOCK ${Math.ceil(run.reserves[key])}`;
      ammo.button.disabled = run.credits < ammoPack.price || !run.ownedWeapons.has(key);
    }
  }

  function finish() {
    if (run.phase === 'checkpoint' || run.phase === 'clear') {
      const chapter = stageStarts.findLastIndex(start => start <= run.stage);
      save(pendingCoinKey(chapter), true);
      void claimClearCoins();
    }
    clearInputs();
    showRun(false);
    find('brief-text').hidden = false;
    find('loadout').hidden = false;
    find('shop').hidden = true;
    if (run.phase === 'checkpoint' && startNextStage(run)) {
      savePreparation();
      showInterlude(true);
      return;
    }
    saveProgress(run);
    const cleared = run.phase === 'clear';
    sound.setMusic(cleared ? 'clear' : null);
    find('brief-title').textContent = cleared ? 'ZOMBIE CITY CLEAR' : 'GAME OVER';
    find('brief-text').textContent = cleared ? '主人公は隔離区画に残った。夜明けの岸に無線が響く。「搬出は停止。街の外への拡散は確認されていません」' : '';
    find('brief-text').hidden = !cleared;
    find('start').firstChild.textContent = 'RETRY ';
    find('start').focus({ preventScroll: true });
  }

  async function claimClearCoins() {
    if (claimingCoins || !stageStarts.some((_, stage) => load(pendingCoinKey(stage), false))) return;
    claimingCoins = true;
    coinRetry.hidden = true;
    coinStatus.hidden = false;
    coinStatus.textContent = 'ガチャコインを確認中…';
    try {
      const wallet = await import(coinWallet.href);
      wallet.configureCoinNotice({ workbookId: 'zombie-city', townURL });
      for (const stage of stageStarts.keys()) {
        if (!load(pendingCoinKey(stage), false)) continue;
        await wallet.rewardZombieClear(stage);
        save(pendingCoinKey(stage), false);
      }
      coinStatus.hidden = true;
    } catch {
      coinStatus.textContent = 'ガチャコインを保存できませんでした。';
      coinRetry.hidden = false;
    } finally {
      claimingCoins = false;
    }
  }

  function leaveShop() {
    if (run.phase !== 'prep') return;
    savePreparation();
    run.phase = 'play';
    enterStage();
  }

  function advanceAfterCombat() {
    if (run.phase === 'next-section' && startNextStage(run)) enterStage();
  }

  function updateRadar(threats) {
    const counts = [0, 0, 0, 0];
    const contacts = [...run.enemies, ...run.sniperShots];
    contacts.forEach((enemy, index) => {
      const { side, x, depth } = radarPosition(run, enemy);
      const bullet = index >= run.enemies.length;
      if (!bullet) counts[side]++;
      const angle = side * Math.PI / 2;
      const relativeX = x * Math.cos(angle) + depth * Math.sin(angle);
      const relativeY = x * Math.sin(angle) - depth * Math.cos(angle);
      const range = Math.max(12, Math.hypot(relativeX, relativeY));
      if (!dots[index]) {
        dots[index] = document.createElement('i');
        dots[index].className = 'radar-dot';
        radarBlips.append(dots[index]);
      }
      const dot = dots[index];
      dot.hidden = false;
      dot.classList.toggle('radar-shot', bullet);
      dot.style.left = `${50 + 32 * relativeX / range}%`;
      dot.style.top = `${50 + 32 * relativeY / range}%`;
      dot.dataset.warning = String(Boolean(enemy.breached || enemy.attack || threats.has(side)));
    });
    for (const dot of dots.slice(contacts.length)) dot.hidden = true;
    radarCounts.forEach((number, side) => {
      if (number.textContent !== String(counts[side])) number.textContent = String(counts[side]);
      number.dataset.warning = String(threats.has(side));
    });
    const label = ['前', '右', '後ろ', '左'].map((direction, i) => `${direction}${counts[i]}体`).join('、');
    if (radar.getAttribute('aria-label') !== label) radar.setAttribute('aria-label', label);
  }

  function updateHud(running) {
    const indicator = find('time-state');
    if (playing) indicator.hidden = run.phase === 'over';
    indicator.textContent = motion?.frame?.lift ? 'ELEVATOR' : run.phase === 'exit' ? isLab(run.stage) ? 'CONTAINING' : 'EVACUATING' : run.phase === 'route' || run.phase === 'traverse' ? 'MOVING' : motion ? 'TURNING'
      : entry < 1 ? 'ENTERING' : running ? 'TIME RUN' : 'TIME STOP';
    indicator.dataset.running = String(running);
    field.dataset.turning = String(motion?.kind === 'turn' && !reducedMotion.matches);
    find('console').dataset.reloading = String(run.reload > 0);
    field.dataset.stopped = String(playing && entry === 1 && !running && !motion && run.phase !== 'exit');
    find('view-heading').textContent = headings[run.view];
    const breach = playing && run.phase === 'play' && canPunch(run);
    const grabbed = playing && grapplerAt(run, true);
    const combatReady = playing && run.phase === 'play' && entry === 1 && !motion && !run.reload;
    const count = ammoCount(run.weapon);
    currentAmmo.textContent = count;
    shootButton.dataset.punch = String(breach);
    shootButton.style.setProperty('--key-ring', breach ? '#ff9b7c' : weapons[run.weapon].color);
    shootButton.querySelector('.weapon-icon use').setAttribute('href', `#upgrade-${run.weapon}`);
    magazineIcon.setAttribute('href', `#magazine-${run.weapon}`);
    reloadButton.style.setProperty('--key-ring', weapons[run.weapon].color);
    shootButton.setAttribute('aria-label', breach ? 'パンチ' : `${weapons[run.weapon].name}で発砲 ${count}`);
    shootButton.disabled = !combatReady || !weaponPicker.hidden || Boolean(grenadeHold || grenadeQueued)
      || (!breach && shotAmmo(run) <= 0);
    grenadeButton.hidden = !hasWeapon(run, 'grenade');
    grenadeButton.disabled = !combatReady || !weaponPicker.hidden || breach;
    grenadeButton.querySelector('.ammo-count').textContent = String(run.reserves.grenade);
    weaponSwitch.hidden = selectableWeapons().length < 2;
    weaponSwitch.disabled = weaponSwitch.hidden || !combatReady || breach;
    const threats = playing && run.phase !== 'over' ? approachingSides(run) : new Set();
    if (playing) updateRadar(threats);
    field.dataset.threatRight = String(threats.has(1));
    field.dataset.threatRear = String(threats.has(2));
    field.dataset.threatLeft = String(threats.has(3));
    const remaining = String(run.enemies.length + soulFlights.length);
    if (enemyCount.textContent !== remaining) enemyCount.textContent = remaining;
    if (soulArrived) {
      enemyCountAnimation?.cancel();
      enemyCountAnimation = pulseCounter(enemyCount, 'var(--amber)', 1.7, 380);
      soulArrived = false;
    }
    find('credits').textContent = String(run.credits);
    const { ammo } = run.arsenal[run.weapon];
    const showWeaponGauge = playing && run.phase === 'play' && (run.weapon === 'flame' || run.weapon === 'beam');
    weaponGauge.hidden = !showWeaponGauge;
    if (showWeaponGauge) {
      const { capacity, color } = weapons[run.weapon];
      const percent = 100 * ammo / capacity;
      weaponGaugeLabel.textContent = run.weapon === 'flame' ? 'FUEL' : 'ENERGY';
      weaponGauge.style.setProperty('--gauge-color', color);
      weaponGauge.style.setProperty('--gauge-fill', `${percent}%`);
      weaponGauge.setAttribute('aria-valuenow', String(Math.round(percent)));
    }
    const reserve = run.reserves[run.weapon];
    const reloadAvailable = playing && !motion && canReload(run);
    const reloadNeeded = reloadAvailable && ammo <= 0;
    reloadButton.disabled = !reloadAvailable;
    reloadButton.toggleAttribute('data-reload-needed', reloadNeeded);
    reloadPrompt.hidden = !reloadNeeded;
    const turnDisabled = !playing || run.phase !== 'play'
      || entry !== 1 || Boolean(motion) || Boolean(grabbed) || run.reload > 0;
    for (const button of turnButtons) button.disabled = turnDisabled;
    let defense = '';
    if (grabbed && breach) defense = 'GRABBED · PUNCH';
    else if (breach) defense = 'BREACH · PUNCH';
    else if (run.phase === 'exit') defense = 'EXIT OPEN';
    find('defense').textContent = defense;
    let status = '';
    if (run.reload > 0) status = `RELOADING ${Math.ceil(run.reload * 10) / 10}s`;
    else if (reserve === 0 && ammo <= 0) status = 'EMPTY';
    else if (run.weapon === 'beam' && run.overheated) status = 'COOLING';
    else if (run.weapon === 'beam' && run.heat > 0) status = `HEAT ${Math.round(run.heat * 100)}%`;
    const combo = run.combo > 1 ? `×${run.combo}` : '';
    find('combat-status').textContent = [status, combo].filter(Boolean).join(' · ');
    if (run.collected !== displayedLoot) {
      displayedLoot = run.collected;
      if (displayedLoot) {
        showLootGains(displayedLoot.gains);
        showLootWeapons(displayedLoot.gains);
      } else lootWeapons.hidden = true;
    }
  }

  function setHealthDisplay(health, draining = false) {
    lifeCounter.textContent = String(health);
    const percent = 100 * health / upgradeValue('health', run.levels.health);
    healthFill.toggleAttribute('data-draining', draining);
    healthFill.style.inlineSize = `${percent}%`;
    healthFill.dataset.level = percent <= 25 ? 'critical' : percent <= 50 ? 'warning' : 'normal';
  }

  function updateHealthDisplay(dt) {
    if (hpBarDelay > 0) {
      hpBarDelay = Math.max(0, hpBarDelay - dt);
      if (hpBarDelay === 0) setHealthDisplay(observedHealth, true);
    }
    if (damageNoticeTime > 0) {
      damageNoticeTime = Math.max(0, damageNoticeTime - dt);
      if (damageNoticeTime === 0) hpDamage.hidden = true;
    }
    const health = Math.max(0, Math.ceil(run.life));
    if (health < observedHealth) {
      const loss = observedHealth - health;
      damageAmount = hpBarDelay > 0 ? damageAmount + loss : loss;
      if (hpBarDelay === 0) hpBarDelay = .25;
      damageNoticeTime = .75;
      hpDamage.textContent = `−${damageAmount}`;
      hpDamage.hidden = false;
    }
    observedHealth = health;
  }

  function updateTemporaryUpgrades() {
    const badges = [];
    for (const key of ['move', 'speed', ...Object.keys(weapons)]) {
      const bonus = run.levels[key] - run.purchasedLevels[key];
      if (bonus < 1) continue;
      const weapon = weapons[key];
      const { description, icon } = upgrades[key];
      const badge = document.createElement('span');
      const label = `${weapon ? `${weapon.name} ` : ''}${description} +${bonus}`;
      badge.title = label;
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', label);
      badge.className = 'boost-badge';
      badge.append(upgradeIcon(icon));
      if (weapon) {
        const weaponIcon = upgradeIcon(key);
        weaponIcon.classList.add('boost-weapon');
        badge.append(weaponIcon);
      }
      const value = document.createElement('strong');
      value.className = 'boost-value';
      value.textContent = `+${bonus}`;
      badge.append(value);
      badges.push(badge);
    }
    temporaryUpgradeEntries.replaceChildren(...badges);
    temporaryUpgrades.hidden = badges.length === 0;
  }

  function requestTurn(direction) {
    if (!playing || !weaponPicker.hidden || motion || entry < 1 || run.phase !== 'play' || run.reload > 0 || grapplerAt(run, true)) return;
    cancelGrenade();
    if (reducedMotion.matches) turnView(run, direction);
    else motion = { kind: 'turn', direction, elapsed: 0, view: run.view };
    dirty = true;
  }

  function reload() {
    if (playing && weaponPicker.hidden && !motion && entry === 1 && requestReload(run)) {
      cancelGrenade();
      sound.effect('reload');
    }
  }

  function ammoCount(key) {
    const reserve = run.reserves[key];
    return `${Math.ceil(run.arsenal[key].ammo)}/${reserve === Infinity ? '∞' : Math.ceil(reserve / weapons[key].capacity)}`;
  }

  function closeWeaponPicker() {
    weaponPicker.hidden = true;
    weaponSwitch.setAttribute('aria-expanded', 'false');
    dirty = true;
  }

  function selectableWeapons() {
    return Object.keys(weapons).filter(key => key !== 'grenade' && hasWeapon(run, key));
  }

  function fillWeaponCard(card, key) {
    const name = document.createElement('strong');
    name.textContent = weapons[key].name;
    const ammo = document.createElement('span');
    ammo.textContent = key === 'grenade' ? String(Math.ceil(run.reserves[key])) : ammoCount(key);
    card.classList.add('weapon-card');
    card.dataset.equipped = String(key === run.weapon);
    card.append(upgradeIcon(key), name, ammo);
  }

  function showLootWeapons(gains) {
    const ammoGains = new Map(gains.filter(({ id }) => Object.hasOwn(weapons, id)).map(({ id, amount }) => [id, amount]));
    const available = selectableWeapons();
    if (ammoGains.has('grenade')) available.push('grenade');
    const cards = available.map(key => {
      const card = document.createElement('div');
      fillWeaponCard(card, key);
      const amount = ammoGains.get(key);
      if (amount > 0) {
        const gain = document.createElement('strong');
        gain.className = 'loot-weapon-gain';
        gain.textContent = `+${amount}`;
        card.style.setProperty('--weapon-loot-color', weapons[key].color);
        card.append(gain);
      }
      return card;
    });
    lootWeapons.replaceChildren(...cards);
    lootWeapons.hidden = false;
  }

  function changeWeapon() {
    if (!weaponPicker.hidden) {
      closeWeaponPicker();
      return;
    }
    if (!playing || motion || entry !== 1 || run.phase !== 'play' || run.reload || canPunch(run)) return;
    const available = selectableWeapons();
    if (available.length < 2) return;
    clearInputs();
    const choices = available.map(key => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.equipWeapon = key;
      button.setAttribute('aria-pressed', String(key === run.weapon));
      fillWeaponCard(button, key);
      button.onclick = () => {
        closeWeaponPicker();
        if (key === run.weapon) return;
        motion = { kind: 'switch', elapsed: 0, weapon: key };
      };
      return button;
    });
    weaponPicker.replaceChildren(...choices);
    weaponPicker.hidden = false;
    weaponSwitch.setAttribute('aria-expanded', 'true');
  }

  function cancelGrenade() {
    grenadeHold = grenadeQueued = null;
    dirty = true;
  }

  function grenadeAvailable() {
    return playing && entry === 1 && !motion && run.phase === 'play' && weaponPicker.hidden
      && hasWeapon(run, 'grenade') && !run.reload && !run.melee && !canPunch(run);
  }

  function beginAttack(source, grenade = false) {
    if (grenade) {
      if (!grenadeAvailable()) return;
      if (source === null) grenadeQueued ??= grenadeLanding(run, 0);
      else if (!grenadeHold && !grenadeQueued) grenadeHold = { source, started: performance.now() };
    } else if (!shootButton.disabled) {
      attackQueued = true;
    }
    dirty = true;
  }

  function releaseGrenade(source, throwGrenade) {
    if (grenadeHold?.source !== source) return;
    if (throwGrenade && grenadeAvailable()) {
      grenadeQueued = grenadeLanding(run, (performance.now() - grenadeHold.started) / 1000);
    }
    grenadeHold = null;
    dirty = true;
  }

  function beginLootFlights() {
    const layer = lootLayer.getBoundingClientRect();
    const sceneBounds = field.getBoundingClientRect();
    const center = rect => ({ x: rect.left + rect.width / 2 - layer.left, y: rect.top + rect.height / 2 - layer.top });
    const credits = center(find('credits').getBoundingClientRect());
    const summary = { x: sceneBounds.right - layer.left - 24, y: sceneBounds.bottom - layer.top - 18 };
    const destinations = new Map([[run.weapon, center(currentAmmo.getBoundingClientRect())]]);
    if (!grenadeButton.hidden) destinations.set('grenade', center(grenadeButton.getBoundingClientRect()));

    for (const pickup of run.pickups) {
      const position = scene.effectOrigin(run, pickup);
      const from = { x: sceneBounds.left - layer.left + position.x, y: sceneBounds.top - layer.top + position.y };
      const targets = new Map([[credits, '#ffd068']]);
      if (run.ownedWeapons.has(pickup.supply)) {
        targets.set(destinations.get(pickup.supply) ?? summary, weapons[pickup.supply].color);
      }
      if (canCollectUpgrade(run, pickup.upgrade)) targets.set(summary, upgrades[pickup.upgrade].color);
      for (const [to, color] of targets) {
        const mark = document.createElement('i');
        mark.style.color = color;
        if (to === credits && pickup.credits >= 20) mark.style.scale = '1.5';
        lootLayer.append(mark);
        lootFlights.push({ mark, from, to });
      }
    }
  }

  function drawLootFlights() {
    const blend = lootProgress ** 2;
    for (const { mark, from, to } of lootFlights) {
      const x = from.x + (to.x - from.x) * blend;
      const y = from.y + (to.y - from.y) * blend - Math.sin(lootProgress * Math.PI) * 26;
      mark.style.translate = `${x}px ${y}px`;
    }
  }

  function launchSouls() {
    for (const enemy of run.fallen) {
      if (seenSouls.has(enemy)) continue;
      seenSouls.add(enemy);
      if (reducedMotion.matches) {
        soulArrived = true;
        continue;
      }
      const bounds = soulLayer.getBoundingClientRect();
      const screen = field.getBoundingClientRect();
      const point = scene.effectOrigin(run, enemy, true);
      const x = screen.left - bounds.left + point.x;
      const y = screen.top - bounds.top + point.y;
      const mark = document.createElement('i');
      mark.style.translate = `${x}px ${y}px`;
      soulLayer.append(mark);
      soulFlights.push({ mark, x, y, elapsed: 0 });
    }
  }

  function advanceSouls(dt) {
    if (!soulFlights.length) return;
    const bounds = soulLayer.getBoundingClientRect();
    const counter = enemyCount.getBoundingClientRect();
    const toX = counter.left - bounds.left + counter.width * .25;
    const toY = counter.top - bounds.top + counter.height / 2;
    soulFlights = soulFlights.filter(flight => {
      flight.elapsed += dt;
      const progress = Math.min(1, flight.elapsed / soulFlightDuration);
      if (progress === 1 || reducedMotion.matches) {
        flight.mark.remove();
        soulArrived = dirty = true;
        return false;
      }
      const ease = progress * progress;
      const x = flight.x + (toX - flight.x) * ease;
      const y = flight.y + (toY - flight.y) * ease - Math.sin(progress * Math.PI) * 30;
      flight.mark.style.translate = `${x}px ${y}px`;
      flight.mark.style.scale = String(1 - progress * .55);
      return true;
    });
  }

  function showLootGains(gains) {
    const creditCounter = find('credits');
    const counters = new Map([[run.weapon, currentAmmo]]);
    if (!grenadeButton.hidden) counters.set('grenade', grenadeButton.querySelector('.ammo-count'));
    const layer = lootGainLayer.getBoundingClientRect();
    for (const { id, label, amount } of gains) {
      if (!amount) continue;
      const color = id === 'credits' ? 'var(--amber)' : weapons[id]?.color ?? upgrades[id.split(':')[1]]?.color;
      const display = lootSlots.get(id);
      if (display) {
        const { slot, icon } = display;
        const entry = document.createElement('span');
        entry.className = 'loot-log-entry';
        entry.setAttribute('aria-label', `${label} +${amount}`);
        entry.title = `${label} +${amount}`;
        entry.append(upgradeIcon(icon), `+${amount}`);
        if (color) entry.style.color = color;
        entry.addEventListener('animationend', () => {
          if (slot.firstElementChild !== entry) return;
          slot.replaceChildren();
          slot.removeAttribute('data-active');
        }, { once: true });
        slot.setAttribute('data-active', '');
        slot.replaceChildren(entry);
      }

      const anchor = id === 'credits' ? creditCounter : counters.get(id);
      if (!anchor) continue;
      const rect = anchor.getBoundingClientRect();
      const badge = document.createElement('span');
      badge.className = 'loot-gain';
      badge.textContent = `+${amount}`;
      badge.style.left = `${rect.left + rect.width / 2 - layer.left}px`;
      badge.style.top = `${(anchor === creditCounter ? rect.bottom + 23 : rect.top - 2) - layer.top}px`;
      if (color) badge.style.color = color;
      badge.addEventListener('animationend', () => badge.remove(), { once: true });
      lootGainLayer.append(badge);
    }
  }

  function advanceMotion(dt) {
    if (motion?.kind === 'defeat') {
      motion.elapsed += dt;
      const duration = reducedMotion.matches ? 1.25 : 2.65;
      motion.frame = { defeat: Math.min(1, motion.elapsed / duration) };
      if (motion.elapsed >= duration) finish();
      return;
    }
    if (run.phase === 'exit' && !motion) {
      clearInputs();
      if (isLab(run.stage)) {
        storyLine.textContent = '俺はここに残る。搬出はさせない。';
        storyLine.hidden = false;
        storyRemaining = 3;
      }
      motion = { kind: 'exit', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view };
    }
    if (run.phase === 'traverse' && !motion) {
      clearInputs();
      motion = { kind: 'traverse', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view };
      if (isLab(run.stage)) motion.lab = labWalk(run.stage, true);
    }
    if (run.phase === 'route' && !motion) {
      clearInputs();
      if (reducedMotion.matches) {
        finishRoute(run);
        return;
      }
      motion = { kind: 'route', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view, travel: 0 };
      if (isLab(run.stage)) motion.lab = labWalk(run.stage, false);
    }
    if (!motion) return;
    if (motion.kind === 'switch') {
      motion.elapsed += dt;
      const progress = reducedMotion.matches ? 1 : Math.min(1, motion.elapsed / .38);
      motion.frame = { swap: Math.sin(progress * Math.PI) };
      if (progress >= .5 && run.weapon !== motion.weapon) switchWeapon(run, motion.weapon);
      if (progress === 1) {
        motion = null;
        weaponSwitch.focus({ preventScroll: true });
        dirty = true;
      }
      return;
    }
    const lift = motion.kind === 'traverse' && run.stage === labLiftStage;
    const duration = lift ? 7.8 : motion.lab?.duration ?? (motion.kind === 'exit' ? isLab(run.stage) ? 7 : isShip(run.stage) ? 5.3 : 3.25
      : motion.kind === 'traverse' ? 1.9 : motion.kind === 'route' ? run.stage === 0 && !run.enemies.length ? .8 : 1.4 : .28);
    motion.elapsed += dt;
    const progress = reducedMotion.matches ? 1 : Math.min(1, motion.elapsed / duration);
    const smooth = progress * progress * (3 - 2 * progress);
    if (motion.kind === 'exit') {
      const walk = isShip(run.stage)
        ? Math.min(1, Math.max(0, (progress - .12) / .56)) * .78 + Math.max(0, (progress - .68) / .32) * .22
        : isLab(run.stage) ? Math.min(1, progress / .43) : Math.max(0, (progress - .22) / .78);
      motion.frame = { view: motion.view * (1 - Math.min(1, progress * 5)),
        travel: run.travel + exitDistance(run.stage) * walk, exit: progress };
      if (progress === 1) {
        run.phase = run.stage + 1 < stages.length ? 'checkpoint' : 'clear';
        finish();
        motion = null;
      }
    } else if (motion.kind === 'traverse') {
      const distance = stageOffset(run.stage + 1) - stageOffset(run.stage);
      motion.frame = { view: motion.view * (1 - Math.min(1, progress * 4)),
        travel: run.travel + (distance - run.travel) * smooth, traverse: progress,
        labWalk: motion.lab && { progress, lift }, lift: lift && progress >= .39 && progress < .8 };
      if (progress === 1 && startNextStage(run)) enterStage(true);
    } else if (progress === 1) {
      if (motion.kind === 'route') finishRoute(run);
      else turnView(run, motion.direction);
      motion = null;
      dirty = true;
    } else if (motion.kind === 'route') {
      motion.frame = { view: motion.view * (1 - Math.min(1, smooth * 2.5)), travel: routeDistance(run.stage) * smooth,
        arrival: progress, labWalk: motion.lab && { progress } };
    } else {
      motion.frame = { view: motion.view + motion.direction * smooth };
    }
  }

  function advanceWaiting(dt) {
    if (run.phase === 'collect') {
      if (run.pickups.length && !motion) {
        if (!reducedMotion.matches && lootFlights.length === 0) beginLootFlights();
        lootProgress = reducedMotion.matches ? 1 : Math.min(1, lootProgress + dt / lootTransferDuration);
        dirty = true;
        if (lootProgress === 1) {
          if (collectWaveLoot(run)) {
            sound.effect('pickup');
            updateTemporaryUpgrades();
          }
          lootLayer.replaceChildren();
          lootFlights = [];
        } else drawLootFlights();
      }
      if (completeStage(run)) {
        dirty = true;
        advanceAfterCombat();
      }
    } else lootProgress = 0;

  }

  function update(now) {
    const dt = previousTime ? Math.min((now - previousTime) / 1000, .04) : 0;
    previousTime = now;
    const animatingInterlude = interludeElapsed !== null && interludeElapsed < interludeDuration && !reducedMotion.matches;
    if (animatingInterlude) interludeElapsed = Math.min(interludeDuration, interludeElapsed + dt);
    if (!storyLine.hidden) {
      storyRemaining -= dt;
      if (storyRemaining <= 0) storyLine.hidden = true;
    }
    const showingLoot = Boolean(run.collected);
    const visualEffects = run.playerHit || run.grappleShake > 0 || run.fallen.length > 0 || run.bursts.length > 0 || run.impacts.length > 0
      || run.enemies.some(enemy => enemy.blastFlight || enemy.burnRemaining > 0 || enemy.dizzyRemaining > 0);
    if (visualEffects || showingLoot) advanceVisuals(run, dt);
    if (showingLoot && !run.collected) dirty = true;
    advanceSouls(dt);
    advanceWaiting(dt);
    const pressed = [...heldButtons.values()].map(button => button.dataset.control);
    const left = heldKeys.has('ArrowLeft') || pressed.includes('left');
    const right = heldKeys.has('ArrowRight') || pressed.includes('right');
    const entering = playing && entry < 1;
    if (entering) entry = reducedMotion.matches ? 1 : Math.min(1, entry + dt / (run.stage === 0 ? .32 : 1.35));
    const transitioning = playing && (motion !== null || run.phase === 'route' || run.phase === 'traverse' || run.phase === 'exit');
    if (transitioning) {
      const previous = motion?.frame;
      const elapsed = motion?.elapsed ?? 0;
      advanceMotion(dt);
      if (motion?.frame?.travel !== undefined && motion.frame.travel !== previous?.travel && !motion.frame.lift
        && Math.floor(motion.elapsed / .36) > Math.floor(elapsed / .36)) sound.effect('step');
    }
    if ((grenadeHold || grenadeQueued) && !grenadeAvailable()) cancelGrenade();
    const readyToThrow = grenadeQueued && run.arsenal.grenade.cooldown <= dt ? grenadeQueued : null;
    const holdingWeapon = [...heldButtons.values()].includes(shootButton);
    const attacking = weaponPicker.hidden && (attackQueued || heldKeys.has('KeyV') || holdingWeapon);
    const fight = attacking && canPunch(run);
    const fire = Boolean(attacking && !fight && shotAmmo(run) > 0 && !grenadeHold && !grenadeQueued);
    const finishingShot = attacking && run.shots.length > 0;
    const direction = transitioning ? 0 : Number(right) - Number(left);
    const actionClock = left || right || fight || finishingShot || Boolean(grenadeHold || grenadeQueued) || run.melee > 0 || run.missiles.length > 0;
    const grabbed = playing && run.phase === 'play' && Boolean(grapplerAt(run));
    const running = playing && !entering && run.phase !== 'over' && weaponPicker.hidden && motion?.kind !== 'switch'
      && (run.reload > 0 || run.phase === 'play' && (fire || !transitioning && (actionClock || grabbed)));
    let weaponLoop = null;
    if (running && dt > 0) {
      const weapon = run.weapon;
      const { ammo } = run.arsenal[weapon];
      const { grenade } = run.reserves;
      const { stride, moving, melee, playerHit } = run;
      const fallenCount = run.fallen.length;
      advanceRun(run, dt, {
        active: true, direction,
        fight: !transitioning && fight, fire: !transitioning && fire, grenadeLanding: readyToThrow,
        attackPressed: attackQueued,
        visibleIds: (run.weapon === 'launcher' || run.weapon === 'beam') && fire ? scene.visibleTargets(run) : null,
      });
      if (run.reserves.grenade < grenade) {
        sound.effect('grenade');
        sound.effect('explosion');
      }
      if (run.phase === 'play') {
        if (run.beam) weaponLoop = 'beam';
        if (run.flame) weaponLoop = 'flame';
      }
      if (['sidearm', 'shotgun', 'launcher'].includes(weapon) && run.arsenal[weapon].ammo < ammo) sound.effect(weapon);
      if (run.melee > melee) sound.effect('punch', 1.2);
      if (run.playerHit && run.playerHit !== playerHit) sound.effect('playerHit');
      if (run.moving && (!moving || Math.floor(run.stride / Math.PI) > Math.floor(stride / Math.PI))) sound.effect('step');
      if (run.fallen.length > fallenCount) {
        sound.effect('defeat');
        lastHitAt = now;
      } else if (now - lastHitAt > 115 && run.impacts.some(impact => impact.age === 0)) {
        sound.effect('hit');
        lastHitAt = now;
      }
      if (weapon === 'grenade' && run.weapon === 'sidearm') heldKeys.delete('KeyV');
      attackQueued = false;
      if (readyToThrow) grenadeQueued = null;
      advanceAfterCombat();
    }
    if (playing) updateHealthDisplay(dt);
    if (playing && run.phase === 'over' && motion?.kind !== 'defeat') {
      clearInputs();
      motion = { kind: 'defeat', elapsed: 0, frame: { defeat: 0 } };
    }
    sound.weaponLoop(weaponLoop);
    const defeated = playing && motion?.kind === 'defeat';
    const grappler = playing && !transitioning && !defeated ? grapplerAt(run, true) : null;
    if (grappler && grappler.id !== lastGrappler) sound.effect('grapple', .78);
    lastGrappler = grappler?.id;
    const previousCloseup = closeup;
    const closeupTarget = grappler ? 1 : 0;
    closeup = reducedMotion.matches ? closeupTarget
      : closeup + Math.sign(closeupTarget - closeup) * Math.min(Math.abs(closeupTarget - closeup), dt / .24);
    const previousReloadCloseup = reloadCloseup;
    const reloadTarget = playing && !transitioning && run.reload > 0 ? 1 : 0;
    reloadCloseup = reducedMotion.matches ? reloadTarget
      : reloadCloseup + Math.sign(reloadTarget - reloadCloseup) * Math.min(Math.abs(reloadTarget - reloadCloseup), dt / .13);
    const flameVisuals = scene.updateEffects(run, dt, playing && running && !transitioning && fire && dt > 0);
    if (dirty || animatingInterlude || entering || transitioning || defeated || running || visualEffects || flameVisuals || running !== wasRunning
      || closeup !== previousCloseup || reloadCloseup !== previousReloadCloseup) {
      const moveDirection = playing && run.moving && !entering ? direction : 0;
      const grenadeAim = grenadeHold ? grenadeLanding(run, (now - grenadeHold.started) / 1000) : grenadeQueued;
      if (!fire) run.flame = null;
      const frame = interludeElapsed === null ? motion?.frame : { interlude: reducedMotion.matches ? 1 : interludeElapsed / interludeDuration };
      scene.render(run, playing && entry === 1 && !transitioning && !defeated, entry, frame,
        moveDirection, fire || Boolean(grenadeAim) || run.melee > 0, grappler, closeup, reloadCloseup, grenadeAim, dt);
      if (playing) launchSouls();
      updateHud(running && playing);
      dirty = transitioning && !motion && run.phase === 'play';
    }
    wasRunning = running;
    requestAnimationFrame(update);
  }

  const keys = ['ArrowLeft', 'ArrowRight', 'KeyV', 'KeyG'];
  document.addEventListener('keydown', event => {
    if (!playing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'KeyZ' || event.code === 'KeyX') {
      event.preventDefault();
      if (!event.repeat) requestTurn(event.code === 'KeyZ' ? -1 : 1);
      return;
    }
    if (event.code === 'KeyC') {
      event.preventDefault();
      if (!event.repeat) reload();
      return;
    }
    if (event.code === 'KeyB') {
      event.preventDefault();
      if (!event.repeat) changeWeapon();
      return;
    }
    if (!weaponPicker.hidden) {
      if (event.code === 'Escape') closeWeaponPicker();
      return;
    }
    if (!keys.includes(event.code)) return;
    event.preventDefault();
    if ((event.code === 'KeyV' || event.code === 'KeyG') && event.repeat) return;
    if (event.code === 'KeyV' && shootButton.disabled) return;
    heldKeys.add(event.code);
    if (event.code === 'KeyV') beginAttack('KeyV');
    if (event.code === 'KeyG') beginAttack('KeyG', true);
    dirty = true;
  });
  document.addEventListener('keyup', event => {
    if (!heldKeys.delete(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyG') releaseGrenade('KeyG', true);
    dirty = true;
  });

  for (const button of controls) {
    button.addEventListener('pointerdown', event => {
      if (!playing || !weaponPicker.hidden || button.disabled || event.button !== 0) return;
      if (button === shootButton || button === grenadeButton) beginAttack(event.pointerId, button === grenadeButton);
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      heldButtons.set(event.pointerId, button);
      button.dataset.held = 'true';
      dirty = true;
    });
    const release = event => {
      if (!heldButtons.delete(event.pointerId)) return;
      releaseGrenade(event.pointerId, event.type === 'pointerup');
      if (![...heldButtons.values()].includes(button)) delete button.dataset.held;
      dirty = true;
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  field.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || swipe || !playing || !weaponPicker.hidden || motion || entry !== 1 || run.phase !== 'play'
      || event.target.closest('button')) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, turned: false };
    field.setPointerCapture(event.pointerId);
  });

  function turnFromSwipe(event) {
    if (swipe?.id !== event.pointerId || swipe.turned) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.abs(dx) < 32 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    swipe.turned = true;
    requestTurn(Math.sign(dx));
  }

  field.addEventListener('pointermove', turnFromSwipe);
  field.addEventListener('pointerup', event => {
    turnFromSwipe(event);
    if (swipe?.id === event.pointerId) swipe = null;
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    field.addEventListener(type, event => {
      if (swipe?.id === event.pointerId) swipe = null;
    });
  }

  const cabinet = field.closest('.cabinet');
  const touchInstructions = document.querySelector('.touch-instructions');
  for (const type of ['selectstart', 'contextmenu']) {
    cabinet.addEventListener(type, event => {
      if (playing) event.preventDefault();
    });
    touchInstructions.addEventListener(type, event => event.preventDefault());
  }

  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });
  reducedMotion.addEventListener('change', () => { dirty = true; });
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width && height) {
      scene.resize(Math.round(width), Math.round(height));
      dirty = true;
    }
  }).observe(field);

  find('loadout').addEventListener('submit', start);
  for (const button of turnButtons) button.onclick = () => requestTurn(Number(button.dataset.turn));
  reloadButton.onpointerdown = event => {
    if (event.button === 0) reload();
  };
  reloadButton.onkeydown = event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) reload();
  };
  reloadButton.onclick = event => {
    if (event.detail === 0) reload();
  };
  weaponSwitch.onclick = changeWeapon;
  shootButton.onclick = event => { if (event.detail === 0) beginAttack(null); };
  grenadeButton.onclick = event => { if (event.detail === 0) beginAttack(null, true); };
  leaveShopButton.onclick = leaveShop;
  coinRetry.onclick = () => void claimClearCoins();
  window.addEventListener('online', claimClearCoins);
  showInterlude();
  void claimClearCoins();
  requestAnimationFrame(update);
}
