import { load, save } from '../../game-center/common/storage.js?v=3100642cd21f';
import { advanceVisuals, advanceRun, approachingSides, buyAmmo, buyUpgrade, buyWeapon, canBuyUpgrade, canPunch, canReload, collectWaveLoot, completeStage, createRun, grenadeLanding, initialCredits,
  exitDistance, finishRoute, grapplerAt, hasWeapon, headings, isDock, isShip, priceOf, radarPosition, requestReload, routeDistance,
  sectionSpacing, stages, startNextStage, switchWeapon, turnView, upgradeBranches, upgradeValue, upgrades, weapons } from './rules.js?v=3100642cd21f';
import { createScene } from './scene.js?v=3100642cd21f';

const find = id => document.getElementById(id);
const field = find('field');
const helpDialog = find('game-help');
find('open-help').onclick = () => helpDialog.showModal();
const controls = [...document.querySelectorAll('[data-control]')];
const weaponButtons = controls.filter(button => button.hasAttribute('data-weapon'));
const reloadButton = find('reload');
const reloadPrompt = find('reload-prompt');
const enemyCount = find('enemies-left');
const lifeCounter = find('life');
const healthFill = find('health-fill');
const leaveShopButton = find('leave-shop');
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
  let motion = null;
  let closeup = 0;
  let reloadCloseup = 0;
  let lootProgress = 0;
  let lootFlights = [];
  let displayedLoot = null;
  const seenSouls = new WeakSet();
  let soulFlights = [];
  let soulArrived = false;
  let enemyCountAnimation;
  let displayedHealth = 100;
  let healthAnimation;
  let shopTime = 0;
  const progressKey = 'zombie:upgrade-progress';
  const saved = load(progressKey, null);
  const savedCredits = saved?.credits ?? load('zombie:last-earned-credits', initialCredits);
  const startingCredits = Number.isSafeInteger(savedCredits) && savedCredits >= 0 ? savedCredits : initialCredits;
  let run = createRun(startingCredits, saved?.levels, saved?.weapons);
  const preparedAmmo = {};
  for (const [key, weapon] of Object.entries(weapons)) {
    const amount = saved?.preparedAmmo?.[key];
    if (weapon.ammoPack && run.ownedWeapons.has(key) && Number.isSafeInteger(amount) && amount > 0) {
      preparedAmmo[key] = amount;
      run.reserves[key] += amount;
    }
  }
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
    ['credits', 'credits'], ['shotgun', 'ammo'], ['beam', 'power'], ['grenade', 'grenade'],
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
      if (!run.ownedWeapons.has(key)) {
        if (buyWeapon(run, key)) completePurchase();
        return;
      }
      showBranch(key);
      if (run.phase === 'shop') shopTime = Math.max(shopTime, 12);
      if (!wideShop.matches) upgradeBack.focus();
    };
    root.append(button);
    branchButtons.set(key, { button, level, price });
    if (weapon.ammoPack) {
      const ammo = createProductCard(weapon.ammoPack.name, 'ammo', weapon.ammoPack.price, () => {
        if (!buyAmmo(run, key)) return;
        if (run.phase === 'prep') preparedAmmo[key] = (preparedAmmo[key] ?? 0) + weapon.ammoPack.amount;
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
    const weapon = weaponButtons.find(button => button.dataset.weapon === key)?.querySelector('.weapon-icon');
    if (weapon) return weapon.cloneNode(true);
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
    saveProgress();
    if (run.phase === 'shop') shopTime = Math.max(shopTime, 5);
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
    find('console').dataset.active = String(active);
    find('combat-footer').hidden = !active;
    find('scene-turns').hidden = !active;
    find('time-state').hidden = !active;
    for (const button of controls) button.disabled = !active;
    reloadButton.disabled = !active;
    find('view-left').disabled = find('view-right').disabled = !active;
    dirty = true;
  }

  function start(event) {
    event.preventDefault();
    if (run.phase === 'checkpoint' && startNextStage(run)) {
      enterStage();
      return;
    }
    run = createRun(run.credits, run.purchasedLevels, [...run.ownedWeapons]);
    enemyCountAnimation?.cancel();
    displayedHealth = run.life;
    healthAnimation?.cancel();
    displayedLoot = null;
    lootGainLayer.replaceChildren();
    for (const { slot } of lootSlots.values()) {
      slot.replaceChildren();
      slot.removeAttribute('data-active');
    }
    openPreparation();
    leaveShopButton.focus({ preventScroll: true });
  }

  function saveProgress() {
    save(progressKey, { credits: run.credits, levels: { ...run.purchasedLevels },
      weapons: [...run.ownedWeapons], preparedAmmo: { ...preparedAmmo } });
  }

  function openPreparation() {
    run.phase = 'prep';
    showRun(false);
    find('stage-number').textContent = '01';
    find('stage-label').textContent = stages[0];
    find('loadout').hidden = true;
    find('shop').hidden = false;
    find('brief-title').textContent = 'UPGRADES';
    find('brief-text').hidden = true;
    find('shop-action').textContent = 'START';
    find('shop-countdown').textContent = '';
    updateShop();
    showBranch(null);
  }

  function enterStage(seamless = false) {
    clearInputs();
    entry = seamless || reducedMotion.matches ? 1 : 0;
    motion = null;
    closeup = 0;
    reloadCloseup = 0;
    lootProgress = 0;
    lootFlights = [];
    lootLayer.replaceChildren();
    soulFlights = [];
    soulArrived = false;
    soulLayer.replaceChildren();
    shopTime = 0;
    find('stage-number').textContent = String(run.stage + 1).padStart(2, '0');
    find('stage-label').textContent = stages[run.stage];
    find('scene').setAttribute('aria-label', isShip(run.stage) ? '浸水する避難船' : isDock(run.stage) ? '夜の港' : 'スーパーマーケットの売り場');
    find('shop').hidden = true;
    showRun(true);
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
    for (const [key, { button, level, price }] of branchButtons) {
      const keys = upgradeBranches[key].keys;
      const total = keys.reduce((sum, stat) => sum + run.purchasedLevels[stat], 0);
      const owned = run.ownedWeapons.has(key);
      button.disabled = !owned && run.credits < weapons[key].price;
      if (owned) {
        button.setAttribute('aria-controls', 'upgrade-detail');
        button.setAttribute('aria-expanded', String(selectedBranch === key));
        button.removeAttribute('aria-label');
      } else {
        button.removeAttribute('aria-controls');
        button.removeAttribute('aria-expanded');
        button.setAttribute('aria-label', `${weapons[key].name}を${weapons[key].price} CRで購入`);
      }
      level.hidden = !owned;
      level.textContent = `LV.${total}`;
      price.hidden = owned;
      price.textContent = owned ? '' : `BUY ${weapons[key].price} CR`;
    }
    for (const [key, ammo] of ammoProducts) {
      const { ammoPack } = weapons[key];
      ammo.note.textContent = `+${ammoPack.amount} · STOCK ${Math.ceil(run.reserves[key])}`;
      ammo.button.disabled = run.credits < ammoPack.price || !run.ownedWeapons.has(key);
    }
  }

  function finish() {
    if (run.phase === 'shop' && !Object.keys(upgrades).some(key => {
      const cost = priceOf(run, key);
      return canBuyUpgrade(run, key) && cost !== null && cost <= run.credits;
    }) && !Object.entries(weapons).some(([key, weapon]) => {
      const price = run.ownedWeapons.has(key) ? weapon.ammoPack?.price : weapon.price;
      return price <= run.credits;
    })) {
      leaveShop();
      return;
    }
    clearInputs();
    showRun(false);
    find('brief-text').hidden = false;
    find('loadout').hidden = run.phase === 'shop';
    find('shop').hidden = run.phase !== 'shop';
    if (run.phase === 'shop') {
      shopTime = 6;
      find('brief-title').textContent = 'UPGRADES';
      find('brief-text').textContent = '次のステージへ進む前に装備を強化できます。';
      find('shop-action').textContent = 'NEXT';
      find('shop-countdown').textContent = '6s →';
      updateShop();
      showBranch(null);
      leaveShopButton.focus({ preventScroll: true });
      return;
    }
    const results = `CR +${run.earnedCredits} · BALANCE ${run.credits}`;
    if (run.phase === 'checkpoint') {
      const dockCleared = isDock(run.stage);
      find('brief-title').textContent = dockCleared ? 'NIGHT DOCK CLEAR' : 'SUPERMARKET CLEAR';
      find('brief-text').textContent = dockCleared
        ? `${results}　最終便が暗礁に乗り上げた。救命艇へ急げ。`
        : `${results}　搬入口から脱出。港の最終便に向かう。`;
      find('start').firstChild.textContent = dockCleared ? 'SINKING SHIP ' : 'NIGHT DOCK ';
      find('start').focus({ preventScroll: true });
      return;
    }
    saveProgress();
    const cleared = run.phase === 'clear';
    find('brief-title').textContent = cleared ? 'SINKING SHIP CLEAR' : 'GAME OVER';
    find('brief-text').textContent = cleared ? `${results}　救命艇で脱出。対岸の貨物ヤードへ向かう。` : '';
    find('brief-text').hidden = !cleared;
    find('start').firstChild.textContent = 'RETRY ';
    find('start').focus({ preventScroll: true });
  }

  function leaveShop() {
    if (run.phase === 'prep') {
      run.phase = 'play';
      for (const key of Object.keys(preparedAmmo)) delete preparedAmmo[key];
      saveProgress();
      enterStage();
      return;
    }
    if (run.phase !== 'shop') return;
    run.phase = 'exit';
    shopTime = 0;
    find('shop').hidden = true;
    showRun(true);
  }

  function advanceAfterCombat() {
    if (run.phase === 'shop') finish();
    else if (run.phase === 'next-section' && startNextStage(run)) enterStage();
  }

  function updateRadar(threats) {
    const counts = [0, 0, 0, 0];
    run.enemies.forEach((enemy, index) => {
      const { side, x, depth } = radarPosition(run, enemy);
      counts[side]++;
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
      dot.style.left = `${50 + 32 * relativeX / range}%`;
      dot.style.top = `${50 + 32 * relativeY / range}%`;
      dot.dataset.warning = String(Boolean(enemy.breached || enemy.attack || threats.has(side)));
    });
    for (const dot of dots.slice(run.enemies.length)) dot.hidden = true;
    radarCounts.forEach((number, side) => {
      if (number.textContent !== String(counts[side])) number.textContent = String(counts[side]);
      number.dataset.warning = String(threats.has(side));
    });
    const label = ['前', '右', '後ろ', '左'].map((direction, i) => `${direction}${counts[i]}体`).join('、');
    if (radar.getAttribute('aria-label') !== label) radar.setAttribute('aria-label', label);
  }

  function updateHud(running) {
    const indicator = find('time-state');
    indicator.textContent = run.phase === 'exit' ? 'EVACUATING' : run.phase === 'route' || run.phase === 'traverse' ? 'MOVING' : motion ? 'TURNING'
      : entry < 1 ? 'ENTERING' : running ? 'TIME RUN' : 'TIME STOP';
    indicator.dataset.running = String(running);
    field.dataset.turning = String(motion?.kind === 'turn' && !reducedMotion.matches);
    find('console').dataset.reloading = String(run.reload > 0);
    field.dataset.stopped = String(playing && entry === 1 && !running && !motion && run.phase !== 'exit');
    find('view-heading').textContent = headings[run.view];
    const health = Math.max(0, Math.ceil(run.life));
    lifeCounter.textContent = String(health);
    if (health < displayedHealth && healthAnimation?.playState !== 'running') {
      healthAnimation = pulseCounter(lifeCounter, '#ff625e', 1.75, 430);
    }
    displayedHealth = health;
    const healthPercent = Math.max(0, Math.min(100, 100 * run.life / upgradeValue('health', run.levels.health)));
    healthFill.style.inlineSize = `${healthPercent}%`;
    healthFill.dataset.level = healthPercent <= 25 ? 'critical' : healthPercent <= 50 ? 'warning' : 'normal';
    const breach = playing && run.phase === 'play' && canPunch(run);
    const grabbed = playing && grapplerAt(run, true);
    for (const button of weaponButtons) {
      const weapon = button.dataset.weapon;
      const selected = weapon === run.weapon;
      const punch = breach && selected;
      button.hidden = !hasWeapon(run, weapon);
      button.disabled = !playing || run.phase !== 'play' || entry !== 1 || Boolean(motion) || button.hidden
        || (breach ? !selected : run.reload > 0);
      button.dataset.punch = String(punch);
      button.setAttribute('aria-pressed', String(selected));
      const reserve = run.reserves[weapon];
      const loaded = run.arsenal[weapon]?.ammo ?? 0;
      const count = weapon === 'grenade' ? String(reserve)
        : `${Math.ceil(loaded)}/${reserve === Infinity ? '∞' : Math.ceil(reserve)}`;
      const counter = button.querySelector('.ammo-count');
      if (counter.textContent !== count) counter.textContent = count;
      const action = weapon === 'grenade' ? 'グレネードを投げる' : `${weapons[weapon].name}で発砲`;
      button.setAttribute('aria-label', punch ? 'パンチ' : `${action} ${count}`);
    }
    const threats = playing ? approachingSides(run) : new Set();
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
    const reserve = run.reserves[run.weapon];
    const reloadAvailable = playing && !motion && canReload(run);
    const reloadNeeded = reloadAvailable && ammo <= 0;
    reloadButton.disabled = !reloadAvailable;
    reloadButton.toggleAttribute('data-reload-needed', reloadNeeded);
    reloadPrompt.hidden = !reloadNeeded;
    find('view-left').disabled = find('view-right').disabled = !playing || run.phase !== 'play'
      || entry !== 1 || Boolean(motion) || Boolean(grabbed) || run.reload > 0;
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
    if (run.collected && run.collected !== displayedLoot) {
      displayedLoot = run.collected;
      showLootGains(run.collected.gains);
    }
  }

  function requestTurn(direction) {
    if (!playing || motion || entry < 1 || run.phase !== 'play' || run.reload > 0 || grapplerAt(run, true)) return;
    cancelGrenade();
    if (reducedMotion.matches) turnView(run, direction);
    else motion = { kind: 'turn', direction, elapsed: 0, view: run.view };
    dirty = true;
  }

  function reload() {
    if (playing && !motion && entry === 1 && requestReload(run)) cancelGrenade();
  }

  function changeWeapon() {
    if (playing && !motion && entry === 1 && switchWeapon(run)) cancelGrenade();
  }

  function cancelGrenade() {
    grenadeHold = grenadeQueued = null;
    dirty = true;
  }

  function grenadeAvailable() {
    return playing && entry === 1 && !motion && run.phase === 'play' && run.weapon === 'grenade'
      && hasWeapon(run, 'grenade') && !run.reload && !run.melee && !canPunch(run);
  }

  function beginAttack(source) {
    if (grenadeAvailable()) {
      if (source === null) grenadeQueued ??= grenadeLanding(run, 0);
      else if (!grenadeHold && !grenadeQueued) grenadeHold = { source, started: performance.now() };
    } else if (run.weapon !== 'grenade' || canPunch(run)) {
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

  function queueWeaponAttack(button, source) {
    if (button.disabled) return false;
    const weapon = button.dataset.weapon;
    if (run.weapon !== weapon) {
      if (!switchWeapon(run, weapon)) return false;
      cancelGrenade();
    }
    beginAttack(source);
    return true;
  }

  function beginLootFlights() {
    const layer = lootLayer.getBoundingClientRect();
    const sceneBounds = field.getBoundingClientRect();
    const center = rect => ({ x: rect.left + rect.width / 2 - layer.left, y: rect.top + rect.height / 2 - layer.top });
    const credits = center(find('credits').getBoundingClientRect());
    const summary = { x: sceneBounds.right - layer.left - 24, y: sceneBounds.bottom - layer.top - 18 };
    const handgun = weaponButtons[0];
    const handgunBounds = handgun.getBoundingClientRect();
    const counter = center(handgun.querySelector('.ammo-count').getBoundingClientRect());
    const gap = Number.parseFloat(getComputedStyle(handgun.parentElement).columnGap);
    const armed = weaponButtons.filter(button => button.dataset.weapon !== 'grenade' && hasWeapon(run, button.dataset.weapon));
    const destinations = new Map(armed.map((button, index) => [
      button.dataset.weapon, { x: counter.x - index * (handgunBounds.width + gap), y: counter.y },
    ]));
    if (hasWeapon(run, 'grenade')
      || (run.ownedWeapons.has('grenade') && run.pickups.some(pickup => pickup.supply === 'grenade'))) {
      const reload = reloadButton.getBoundingClientRect();
      destinations.set('grenade', { x: counter.x - handgunBounds.width - gap, y: counter.y + reload.top - handgunBounds.top });
    }

    for (const pickup of run.pickups) {
      const position = scene.effectOrigin(run, pickup);
      const from = { x: sceneBounds.left - layer.left + position.x, y: sceneBounds.top - layer.top + position.y };
      const targets = new Map([[credits, '#ffd068']]);
      targets.set(destinations.get(pickup.supply) ?? summary, weapons[pickup.supply].color);
      if (pickup.upgrade) targets.set(summary, upgrades[pickup.upgrade].color);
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
    const counters = new Map(weaponButtons.filter(button => !button.hidden).map(button => [
      button.dataset.weapon, button.querySelector('.ammo-count'),
    ]));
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
    if (run.phase === 'exit' && !motion) {
      clearInputs();
      motion = { kind: 'exit', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view };
    }
    if (run.phase === 'traverse' && !motion) {
      clearInputs();
      motion = { kind: 'traverse', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view };
    }
    if (run.phase === 'route' && !motion) {
      clearInputs();
      if (reducedMotion.matches) {
        finishRoute(run);
        return;
      }
      motion = { kind: 'route', elapsed: 0, view: run.view > 2 ? run.view - 4 : run.view, travel: 0 };
    }
    if (!motion) return;
    const duration = motion.kind === 'exit' ? isShip(run.stage) ? 5.3 : 3.25 : motion.kind === 'traverse' ? 1.9
      : motion.kind === 'route' ? run.stage === 0 && !run.enemies.length ? .8 : 1.4 : .28;
    motion.elapsed += dt;
    const progress = reducedMotion.matches ? 1 : Math.min(1, motion.elapsed / duration);
    const smooth = progress * progress * (3 - 2 * progress);
    if (motion.kind === 'exit') {
      const walk = isShip(run.stage)
        ? Math.min(1, Math.max(0, (progress - .12) / .56)) * .78 + Math.max(0, (progress - .68) / .32) * .22
        : Math.max(0, (progress - .22) / .78);
      motion.frame = { view: motion.view * (1 - Math.min(1, progress * 5)),
        travel: run.travel + exitDistance(run.stage) * walk, exit: progress };
      if (progress === 1) {
        run.phase = run.stage + 1 < stages.length ? 'checkpoint' : 'clear';
        finish();
        motion = null;
      }
    } else if (motion.kind === 'traverse') {
      motion.frame = { view: motion.view * (1 - Math.min(1, progress * 4)),
        travel: run.travel + (sectionSpacing - run.travel) * smooth, traverse: progress };
      if (progress === 1 && startNextStage(run)) enterStage(true);
    } else if (progress === 1) {
      if (motion.kind === 'route') finishRoute(run);
      else turnView(run, motion.direction);
      motion = null;
      dirty = true;
    } else if (motion.kind === 'route') {
      motion.frame = { view: motion.view * (1 - Math.min(1, smooth * 2.5)), travel: routeDistance(run.stage) * smooth,
        arrival: progress };
    } else {
      motion.frame = { view: motion.view + motion.direction * smooth };
    }
  }

  function advanceWaiting(dt) {
    if (run.collected) {
      run.collected.remaining = Math.max(0, run.collected.remaining - dt);
      if (run.collected.remaining === 0) {
        run.collected = null;
        dirty = true;
      }
    }
    if (run.phase === 'collect') {
      if (run.pickups.length && !motion) {
        if (!reducedMotion.matches && lootFlights.length === 0) beginLootFlights();
        lootProgress = reducedMotion.matches ? 1 : Math.min(1, lootProgress + dt / lootTransferDuration);
        dirty = true;
        if (lootProgress === 1) {
          if (collectWaveLoot(run)) saveProgress();
          lootLayer.replaceChildren();
          lootFlights = [];
        } else drawLootFlights();
      }
      if (completeStage(run)) {
        dirty = true;
        advanceAfterCombat();
      }
    } else lootProgress = 0;

    if (run.phase === 'shop' && !helpDialog.open) {
      shopTime = Math.max(0, shopTime - dt);
      const countdown = find('shop-countdown');
      const text = `${Math.ceil(shopTime)}s →`;
      if (countdown.textContent !== text) countdown.textContent = text;
      if (shopTime === 0) leaveShop();
    }
  }

  function update(now) {
    const dt = previousTime ? Math.min((now - previousTime) / 1000, .04) : 0;
    previousTime = now;
    const visualEffects = run.fallen.length > 0 || run.bursts.length > 0 || run.impacts.length > 0
      || run.enemies.some(enemy => enemy.blastFlight);
    if (visualEffects) advanceVisuals(run, dt);
    advanceSouls(dt);
    advanceWaiting(dt);
    const pressed = [...heldButtons.values()].map(button => button.dataset.control);
    const left = heldKeys.has('ArrowLeft') || pressed.includes('left');
    const right = heldKeys.has('ArrowRight') || pressed.includes('right');
    const entering = playing && entry < 1;
    if (entering) entry = reducedMotion.matches ? 1 : Math.min(1, entry + dt / (run.stage === 0 ? .32 : 1.35));
    const transitioning = playing && (motion !== null || run.phase === 'route' || run.phase === 'traverse' || run.phase === 'exit');
    if (transitioning) advanceMotion(dt);
    if ((grenadeHold || grenadeQueued) && !grenadeAvailable()) cancelGrenade();
    const readyToThrow = grenadeQueued && run.arsenal.grenade.cooldown <= dt ? grenadeQueued : null;
    const holdingWeapon = [...heldButtons.values()].some(button => button.dataset.weapon === run.weapon);
    const attacking = attackQueued || heldKeys.has('KeyV') || holdingWeapon || readyToThrow;
    const fight = attacking && canPunch(run);
    const fire = Boolean(attacking && !fight && (run.weapon !== 'grenade' || readyToThrow));
    const direction = transitioning ? 0 : Number(right) - Number(left);
    const actionClock = left || right || fight || Boolean(grenadeHold || grenadeQueued) || run.melee > 0;
    const grabbed = playing && run.phase === 'play' && Boolean(grapplerAt(run));
    const running = playing && !entering
      && (run.reload > 0 || run.phase === 'play' && (fire || !transitioning && (actionClock || grabbed)));
    if (running && dt > 0) {
      const weapon = run.weapon;
      advanceRun(run, dt, {
        active: true, direction,
        fight: !transitioning && fight, fire: !transitioning && fire, grenadeLanding: readyToThrow,
      });
      if (weapon === 'grenade' && run.weapon === 'sidearm') heldKeys.delete('KeyV');
      attackQueued = false;
      if (readyToThrow) grenadeQueued = null;
      advanceAfterCombat();
    }
    const grappler = playing && !transitioning ? grapplerAt(run, true) : null;
    const previousCloseup = closeup;
    const closeupTarget = grappler ? 1 : 0;
    closeup = reducedMotion.matches ? closeupTarget
      : closeup + Math.sign(closeupTarget - closeup) * Math.min(Math.abs(closeupTarget - closeup), dt / .24);
    const previousReloadCloseup = reloadCloseup;
    const reloadTarget = playing && !transitioning && run.reload > 0 ? 1 : 0;
    reloadCloseup = reducedMotion.matches ? reloadTarget
      : reloadCloseup + Math.sign(reloadTarget - reloadCloseup) * Math.min(Math.abs(reloadTarget - reloadCloseup), dt / .13);
    if (dirty || entering || transitioning || running || visualEffects || running !== wasRunning
      || closeup !== previousCloseup || reloadCloseup !== previousReloadCloseup) {
      const moveDirection = playing && run.moving && !entering ? direction : 0;
      const grenadeAim = grenadeHold ? grenadeLanding(run, (now - grenadeHold.started) / 1000) : grenadeQueued;
      scene.render(run, playing && entry === 1 && !transitioning, entry, motion?.frame,
        moveDirection, fire || Boolean(grenadeAim) || run.melee > 0, grappler, closeup, reloadCloseup, grenadeAim);
      if (playing) launchSouls();
      updateHud(running && playing);
      dirty = false;
    }
    if (playing && run.phase === 'over' && !soulFlights.length) finish();
    wasRunning = running;
    requestAnimationFrame(update);
  }

  const keys = ['ArrowLeft', 'ArrowRight', 'KeyV'];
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
    if (!keys.includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyV' && event.repeat) return;
    heldKeys.add(event.code);
    if (event.code === 'KeyV') beginAttack('KeyV');
    dirty = true;
  });
  document.addEventListener('keyup', event => {
    if (!heldKeys.delete(event.code)) return;
    event.preventDefault();
    if (event.code === 'KeyV') releaseGrenade('KeyV', true);
    dirty = true;
  });

  for (const button of controls) {
    button.addEventListener('pointerdown', event => {
      if (!playing || event.button !== 0) return;
      if (button.dataset.weapon && !queueWeaponAttack(button, event.pointerId)) return;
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
    if (event.pointerType !== 'touch' || swipe || !playing || motion || entry !== 1 || run.phase !== 'play'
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
  find('view-left').onclick = () => requestTurn(-1);
  find('view-right').onclick = () => requestTurn(1);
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
  for (const button of weaponButtons) {
    button.onclick = event => {
      if (event.detail === 0) queueWeaponAttack(button, null);
    };
  }
  leaveShopButton.onclick = leaveShop;
  openPreparation();
  requestAnimationFrame(update);
}
