import { load, save } from '../../common/storage.js';
import { createRanking } from '../../common/ranking.js';
import { advance, aimPoint, aimPower, beginCharge, chargePower, clamp, collection, comboCount, createRun, displayedScore, HEIGHT, herdFor, levelForScore, levelProgress, ORIGIN, PATROL_LEFT, ROUND_TIME, selectWeapon, sheepScale, shoot, weaponUnlocked, weapons, WIDTH } from './rules.js';
import { createCollectionIcon, createScene } from './scene.js';
import { paintEffects } from './effects.js';
import { sheepAudio } from './audio.js';

const byId = id => document.getElementById(id);
const recordKey = 'sheep-in-the-desert';
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const townURL = new URL(sourceLayout ? '../../../../27_town/src/' : '../../../town/', import.meta.url);
const ranking = createRanking(townURL, recordKey);
const stored = load(recordKey, {}) ?? {};
const positive = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const offsetSetting = (value, maximum) => Number.isFinite(value) ? clamp(value, 0, maximum) : null;
const record = {
  total: positive(stored.total),
  weapon: stored.weapon, touch: offsetSetting(stored.touch, 96), mouse: offsetSetting(stored.mouse, 80), reduced: stored.reduced === true,
};

const range = byId('range');
const arena = byId('arena');
const sight = byId('sight');
const aimGuide = byId('aim-guide');
const meter = byId('power-meter');
const fill = byId('charge');
const mark = byId('aim-mark');
const context = byId('effects').getContext('2d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(pointer: coarse)');
const compactAim = matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 950px)');
const hud = document.querySelector('.hud');
const scoreStat = byId('score-stat');
const scoreNumber = byId('score');
const timeNumber = byId('time');
const comboBadge = byId('combo');
const comboNumber = byId('combo-count');
const levelMeter = byId('level-meter');
const levelBar = byId('level-progress');
const levelPoints = byId('level-points');
const audio = sheepAudio(byId('sound'));
const ammoButtons = new Map();
const weaponKeys = ['horn', 'neck', 'trunk'];
const preview = [
  { x: PATROL_LEFT + 35, y: 184, dir: -1, gait: .3 }, { x: PATROL_LEFT + 75, y: 230, dir: 1, gait: 1.7 },
  { x: 570, y: 287, dir: -1, gait: 2.9 },
].map((target, lane) => ({ ...target, scale: sheepScale(lane) }));

let mode = 'menu';
let paused = false;
let run;
let countdown = 0;
let frameTime = performance.now();
let ambient = 0;
let recoil = 0;
let aim = { x: WIDTH / 2, y: HEIGHT / 2 };
let pointer = null;
let showAim = false;
let spaceDown = false;
let sceneView;
let arenaWidth = 0;
let scoreDock = { x: 100, y: 38, bottom: 84 };
let shownScore = 0;
let shownTime = -1;
let scorePulse;
let progressScore = -1;

for (const [index, type] of weaponKeys.entries()) {
  const data = weapons[type];
  const key = String(index + 1);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.weapon = type;
  button.style.setProperty('--ammo-color', data.color);
  button.setAttribute('aria-keyshortcuts', key);
  const shortcut = document.createElement('kbd');
  shortcut.setAttribute('aria-hidden', 'true');
  shortcut.textContent = key;
  const icon = document.createElement('i');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = data.icon;
  const name = document.createElement('span');
  name.textContent = data.label;
  const count = document.createElement('b');
  button.append(shortcut, icon, name, count);
  button.addEventListener('click', () => equip(type));
  byId('ammo').append(button);
  ammoButtons.set(type, { button, count });
}

function equip(type) {
  if (paused || !run || run.weapon === type || !selectWeapon(run, type)) return false;
  record.weapon = type;
  save(recordKey, record);
  audio.play('select');
  updateHud();
  return true;
}

document.addEventListener('keydown', event => {
  if (!/^[1-3]$/.test(event.key) || event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
  if (equip(weaponKeys[Number(event.key) - 1])) event.preventDefault();
});

function updateText(element, text) {
  if (element.textContent !== String(text)) element.textContent = text;
}

function updateHud() {
  const active = run && mode !== 'menu';
  const seconds = ROUND_TIME - (active ? run.elapsed : 0);
  const tenths = Math.ceil(seconds * 10);
  if (tenths !== shownTime) {
    updateText(timeNumber, (tenths / 10).toFixed(1));
    const scale = tenths < 100 ? 1 + .27 * (tenths / 100) : 1;
    timeNumber.style.setProperty('--time-scale', scale);
    shownTime = tenths;
  }
  const points = active ? displayedScore(run) : 0;
  if (points !== shownScore) {
    updateText(scoreNumber, points.toLocaleString('ja-JP'));
    if (points > shownScore && !run.reduced) {
      scorePulse?.cancel();
      scorePulse = scoreNumber.animate([
        { transform: 'scale(1.24)' },
        { transform: 'scale(1)' },
      ], { duration: 275, easing: 'ease-out' });
    }
    shownScore = points;
  }
  updateText(byId('level'), active ? run.level : levelForScore(record.total));
  const levelScore = active ? run.total + run.score : record.total;
  if (levelScore !== progressScore) {
    const { value, max, remaining, goal } = levelProgress(levelScore);
    levelMeter.hidden = remaining === null;
    if (!levelMeter.hidden) {
      levelBar.max = max;
      levelBar.value = value;
      levelBar.setAttribute('aria-valuetext', `次のレベルまで ${remaining} 点`);
      updateText(levelPoints, `${levelScore}/${goal}`);
    }
    progressScore = levelScore;
  }
  const combo = active && mode === 'play' ? comboCount(run) : 0;
  if (comboBadge.hidden !== (combo === 0)) comboBadge.hidden = combo === 0;
  if (combo) updateText(comboNumber, combo);
  hud.toggleAttribute('data-urgent', Boolean(active && seconds <= 5));
  for (const [type, { button, count }] of ammoButtons) {
    const unlocked = weaponUnlocked(record.total, type);
    const disabled = !unlocked || paused;
    const selected = String(Boolean(active && run.weapon === type));
    if (button.disabled !== disabled) button.disabled = disabled;
    if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected);
    updateText(count, unlocked ? '' : '−');
    const title = unlocked ? '' : '対応する動物を解放すると使えます';
    if (button.title !== title) button.title = title;
  }
}

function updateMeter(power, charging, aiming) {
  if (meter.hidden === aiming) meter.hidden = !aiming;
  const percent = Math.round(power * 100);
  if (fill.getAttribute('aria-valuenow') !== String(percent)) {
    fill.style.setProperty('--power', `${percent}%`);
    fill.setAttribute('aria-valuenow', percent);
    updateText(byId('charge-state'), `${percent}%`);
  }
  if (mark.hidden === aiming) mark.hidden = !aiming;
  if (aiming) {
    mark.style.setProperty('--aim-mark', `${100 * aimPower(aim)}%`);
    meter.style.setProperty('--meter-x', `${aim.x / WIDTH * 100}%`);
    meter.style.setProperty('--meter-y', `${aim.y / HEIGHT * 100}%`);
    meter.toggleAttribute('data-left', (1 - aim.x / WIDTH) * arenaWidth < 65);
  }
  sight.toggleAttribute('data-charging', charging);
}

function updateMenu() {
  updateText(byId('collection-total'), `累計 ${record.total.toLocaleString('ja-JP')} 点`);
  byId('collection-list').replaceChildren(...collection.map(entry => {
    const item = document.createElement('li');
    const title = document.createElement('span');
    const status = document.createElement('strong');
    const unlocked = entry.threshold <= record.total;
    item.toggleAttribute('data-locked', !unlocked);
    title.textContent = unlocked ? entry.label : '未解放';
    status.textContent = unlocked ? '解放済み' : `${entry.threshold.toLocaleString('ja-JP')} 点`;
    const icon = unlocked ? createCollectionIcon(entry.id) : document.createElement('span');
    if (!unlocked) {
      icon.className = 'collection-unknown';
      icon.textContent = '?';
      icon.setAttribute('aria-hidden', 'true');
    }
    item.append(icon, title, status);
    return item;
  }));
}

function offsets() {
  return { touch: record.touch ?? Math.round(clamp(arena.clientHeight * .14, 48, 80)), mouse: record.mouse ?? 24 };
}

function updateOffsets() {
  const field = arena.getBoundingClientRect();
  const stat = scoreStat.getBoundingClientRect();
  const points = scoreNumber.getBoundingClientRect();
  const combo = comboBadge.getBoundingClientRect();
  arenaWidth = field.width;
  if (field.width && field.height) {
    scoreDock = {
      x: (points.left + points.width / 2 - field.left) * WIDTH / field.width,
      y: (points.top + points.height / 2 - field.top) * HEIGHT / field.height,
      bottom: (Math.max(stat.bottom, comboBadge.hidden ? stat.bottom : combo.bottom) - field.top) * HEIGHT / field.height,
    };
  }
  const { touch, mouse } = offsets();
  range.style.setProperty('--aim-strip', `${compact.matches ? Math.max(touch, mouse) : mouse}px`);
  byId('touch-offset').value = touch;
  byId('mouse-offset').value = mouse;
  updateText(byId('touch-value'), `${touch} px`);
  updateText(byId('mouse-value'), `${mouse} px`);
}

function clearInput() {
  audio.stopCharge();
  aimGuide.hidden = true;
  const captured = pointer;
  pointer = null;
  if (captured !== null && range.hasPointerCapture(captured)) range.releasePointerCapture(captured);
  spaceDown = false;
  showAim = false;
  if (run) run.chargeStarted = null;
}

function updateMode(next) {
  mode = next;
  audio.play.setMusic(next === 'menu' ? 'title' : next === 'result' ? 'result' : 'play');
  document.body.dataset.mode = next;
  const playing = next === 'play' || next === 'countdown';
  byId('intro').hidden = next !== 'menu';
  byId('console').hidden = !playing;
  byId('power-meter').hidden = true;
  byId('play-footer').hidden = !playing;
  byId('result').hidden = next !== 'result';
  byId('countdown').hidden = next !== 'countdown';
  byId('pause').hidden = !paused;
  updateHud();
}

function start() {
  clearInput();
  paused = false;
  run = createRun({ total: record.total, weapon: record.weapon });
  run.rankingTicket = ranking.start('main');
  run.onSound = audio.play;
  run.sampleTarget = (target, reduced) => sceneView.sampleTarget(target, reduced);
  recoil = 0;
  aim = { x: WIDTH / 2, y: HEIGHT / 2 };
  countdown = 3;
  updateText(byId('countdown'), '3');
  updateMode('countdown');
  range.focus({ preventScroll: true });
}

function endRound() {
  clearInput();
  const previousTotal = record.total;
  record.total = run.total + run.score;
  save(recordKey, record);
  const unlocked = collection.filter(entry => previousTotal < entry.threshold && entry.threshold <= record.total);
  updateText(byId('final-score'), run.score.toLocaleString('ja-JP'));
  updateText(byId('final-perfect'), run.perfectHits);
  updateText(byId('final-max-combo'), run.maxCombo);
  const notice = byId('unlock-details');
  notice.hidden = unlocked.length === 0;
  updateText(notice, unlocked.length ? `解放 ${unlocked.map(entry => entry.unlockLabel ?? entry.label).join('・')}` : '');
  updateMode('result');
  void ranking.finish(run.rankingTicket, 'main', run.score, {}, byId('result').querySelector('.arcade-result-display'));
  byId('retry').focus({ preventScroll: true });
}

function menu() {
  clearInput();
  paused = false;
  run = null;
  updateMenu();
  updateMode('menu');
  byId('start').focus({ preventScroll: true });
}

function pause() {
  if (mode !== 'play' && mode !== 'countdown') return;
  clearInput();
  paused = true;
  audio.play.setMusic(null);
  byId('pause').hidden = false;
  updateHud();
}

function setAim(event) {
  const touch = event.pointerType !== 'mouse';
  const offset = offsets()[touch ? 'touch' : 'mouse'];
  if (touch) range.style.setProperty('--aim-strip', `${Math.max(offset, offsets().mouse)}px`);
  const field = arena.getBoundingClientRect();
  aim = aimPoint(event.clientX, event.clientY, field, offset);
  const sightY = aim.y / HEIGHT * field.height;
  const touchY = clamp(event.clientY - field.top, 0, range.clientHeight);
  aimGuide.hidden = !touch || touchY <= sightY;
  if (!aimGuide.hidden) {
    aimGuide.style.left = `${aim.x / WIDTH * 100}%`;
    aimGuide.style.top = `${sightY}px`;
    aimGuide.style.height = `${touchY - sightY}px`;
  }
  showAim = true;
}

function fire() {
  if (mode !== 'play' || paused) return;
  audio.stopCharge();
  run.reduced = record.reduced || reduceMotion.matches;
  const type = shoot(run, aim, performance.now(), { compactAim: compactAim.matches });
  if (type) {
    recoil = 1;
    audio.play(type);
  }
}

function startCharge() {
  beginCharge(run, performance.now());
  audio.play('charge', 1 / run.chargeTime);
}

range.addEventListener('pointerdown', event => {
  if (mode !== 'play' || paused || event.button !== 0 || pointer !== null || spaceDown || event.target.closest('button')) return;
  pointer = event.pointerId;
  range.focus({ preventScroll: true });
  range.setPointerCapture(pointer);
  setAim(event);
  startCharge();
  event.preventDefault();
});
range.addEventListener('pointermove', event => {
  if (mode !== 'play' || paused) return;
  if (pointer === event.pointerId || (pointer === null && event.pointerType === 'mouse')) setAim(event);
});
range.addEventListener('pointerup', event => {
  if (pointer !== event.pointerId) return;
  const bounds = range.getBoundingClientRect();
  if (event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
    setAim(event);
    fire();
  } else {
    run.chargeStarted = null;
    audio.stopCharge();
  }
  pointer = null;
  aimGuide.hidden = true;
});
range.addEventListener('pointerleave', event => { if (pointer === null && event.pointerType === 'mouse') showAim = false; });
for (const type of ['pointercancel', 'lostpointercapture']) range.addEventListener(type, event => {
  if (event.pointerId === pointer) clearInput();
});
range.addEventListener('keydown', event => {
  if (mode !== 'play' || paused || event.target !== range) return;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (direction) {
    event.preventDefault();
    aimGuide.hidden = true;
    const step = event.shiftKey ? 19 : 9;
    aim.x = clamp(aim.x + direction[0] * step, 0, WIDTH);
    aim.y = clamp(aim.y + direction[1] * step, 0, HEIGHT);
    showAim = true;
  } else if (event.code === 'Space') {
    event.preventDefault();
    if (pointer !== null || spaceDown) return;
    spaceDown = true;
    showAim = true;
    startCharge();
  }
});
range.addEventListener('keyup', event => {
  if (event.code !== 'Space' || event.target !== range || !spaceDown) return;
  event.preventDefault();
  spaceDown = false;
  fire();
});
range.addEventListener('blur', () => {
  if (!spaceDown) return;
  spaceDown = false;
  run.chargeStarted = null;
  audio.stopCharge();
});

byId('start').addEventListener('click', () => start());
byId('retry').addEventListener('click', () => start());
byId('home').addEventListener('click', menu);
byId('quit').addEventListener('click', menu);
byId('resume').addEventListener('click', () => {
  paused = false;
  audio.play.setMusic('play');
  byId('pause').hidden = true;
  updateHud();
  range.focus({ preventScroll: true });
});
byId('collection-open').addEventListener('click', () => byId('collection').showModal());
byId('settings-open').addEventListener('click', () => {
  pause();
  updateOffsets();
  byId('settings').showModal();
});
byId('less-motion').checked = record.reduced;
byId('less-motion').addEventListener('change', event => {
  record.reduced = event.target.checked;
  save(recordKey, record);
});
for (const name of ['touch', 'mouse']) byId(`${name}-offset`).addEventListener('input', event => {
  record[name] = Number(event.target.value);
  updateOffsets();
  save(recordKey, record);
});
byId('reset-aim').addEventListener('click', () => {
  record.touch = record.mouse = null;
  updateOffsets();
  save(recordKey, record);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('blur', clearInput);
const layoutObserver = new ResizeObserver(updateOffsets);
layoutObserver.observe(arena);
layoutObserver.observe(scoreStat);
layoutObserver.observe(comboBadge);
compact.addEventListener('change', updateOffsets);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, (now - frameTime) / 1000);
  frameTime = now;
  const reduced = record.reduced || reduceMotion.matches;
  if (run) run.reduced = reduced;
  if (!paused) {
    ambient += Math.min(dt, .25);
    recoil = Math.max(0, recoil - dt * 4);
    if (mode === 'countdown') {
      countdown -= dt;
      if (countdown <= 0) updateMode('play');
      else updateText(byId('countdown'), Math.ceil(countdown));
    } else if (mode === 'play') {
      let remaining = dt;
      while (remaining > 0 && !run.done) {
        const step = Math.min(remaining, 1 / 90);
        advance(run, step);
        remaining -= step;
      }
      if (run.done) endRound();
    } else if (mode === 'result') {
      advance(run, dt);
    }
  }
  const charging = mode === 'play' && !paused && run.chargeStarted !== null;
  const power = charging ? chargePower(run, now) : 0;
  const aiming = showAim && mode === 'play' && !paused;
  const roster = !run && herdFor(record.total);
  const targets = run?.targets ?? preview.map((target, index) => ({
    ...target, ...roster[index % roster.length], x: target.x + Math.sin(ambient * .6 + index) * (reduced ? 0 : 12), gait: target.gait + ambient * 3.4,
  }));
  sceneView.draw({
    targets, total: record.total, time: ambient, reduced,
    operator: { ...ORIGIN, charge: power, recoil },
  });
  paintEffects(context, run, reduced, charging ? { aim, power } : null, scoreDock);
  updateMeter(power, charging, aiming);
  sight.hidden = !aiming;
  if (!sight.hidden) {
    sight.style.left = `${aim.x / WIDTH * 100}%`;
    sight.style.top = `${aim.y / HEIGHT * 100}%`;
  }
  if (mode === 'play' || mode === 'result') updateHud();
}

updateMenu();
updateMode('menu');
updateOffsets();
sceneView = await createScene(byId('scene'));
requestAnimationFrame(frame);
