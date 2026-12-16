import { gameAudio } from '../../common/audio.js';
import { drawPixels } from '../../common/stage.js';
import { load, save } from '../../common/storage.js';
import { cardIcon } from './card-art.js';
import { cards, CARD_WIDTH, CARD_HEIGHT } from './cards.js';
import { characterFrame, FRAME_WIDTH, FRAME_HEIGHT } from './character-art.js';
import { characterPalette, characters } from './characters.js';
import { HEIGHT, WIDTH, newJump, releaseCharge, stageNames, startCharge, stepJump, unlocked, unlockProgress } from './rules.js';
import { jumpFramePosition, jumpPreview, jumpScene } from './scene.js';

const root = document.querySelector('#game');
root.innerHTML = `
  <section class="panel stack" id="setup">
    <div class="jump-stage-select" id="stage" role="tablist" aria-label="ステージ選択"></div>
    <div class="jump-stage-preview" id="stage-preview" role="tabpanel">
      <canvas aria-hidden="true"></canvas>
      <div class="jump-stage-records" lang="en">
        <p id="best"></p>
        <p id="stage-best"></p>
      </div>
      <p class="jump-stage-help">スペースキーか「JUMP」を押して、はなすとジャンプ。長く押すほど高くとべます。</p>
    </div>
    <div class="actions arcade-play-actions">
      <button type="button" id="items" lang="en" aria-haspopup="dialog">ITEM BOOK</button>
      <button type="button" class="primary" id="start" lang="en">START</button>
    </div>
    <p role="status" id="launch-status"></p>
    <h2 id="character-title" lang="en">CHARACTER SELECT</h2>
    <div class="jump-character-select" id="character" role="group" aria-labelledby="character-title"></div>
    <p class="jump-character-name" id="character-name" lang="en"></p>
    <div class="jump-unlock-toast" id="unlock-toast" hidden>
      <div role="status" aria-atomic="true">
        <strong lang="en">LOCKED</strong>
        <p id="unlock-condition"></p>
        <progress id="unlock-progress" max="1" aria-label="キャラ解放の進み具合"></progress>
        <p id="unlock-count"></p>
      </div>
      <a class="button primary" id="unlock-go" lang="en" href="../math/">Go</a>
    </div>
  </section>
  <section class="panel stack jump-play" id="play" tabindex="-1" hidden>
    <p class="arcade-hud" id="score" lang="en"></p>
    <div class="cabinet jump-screen">
      <div class="jump-display">
        <div id="screen"></div>
        <div class="jump-card-field" id="card-field" aria-hidden="true"></div>
        <div class="jump-card-log" id="card-log" role="log" aria-label="カード取得ログ"></div>
        <div class="jump-praise" id="praise" lang="en" role="status" aria-atomic="true">
          <strong id="praise-rank"></strong>
          <span id="praise-combo" hidden></span>
        </div>
        <div class="jump-result-overlay" id="result" hidden>
          <section class="arcade-result-display" lang="en" aria-labelledby="result-title">
            <h2 id="result-title" tabindex="-1" aria-describedby="summary result-best result-stage-best">GAME OVER</h2>
            <p id="summary"></p>
            <p id="result-best"></p>
            <p id="result-stage-best"></p>
          </section>
        </div>
      </div>
    </div>
    <div class="actions arcade-play-actions jump-play-actions">
      <div class="actions">
        <button type="button" id="quit" lang="en">QUIT</button>
        <button type="button" class="primary" id="again" lang="en" hidden>RETRY</button>
      </div>
      <button type="button" class="jump-arcade-button" id="jump" lang="en">JUMP</button>
    </div>
    <details class="arcade-help" id="card-inventory" hidden><summary lang="en">CARDS</summary><ul id="card-list"></ul><p id="card-remaining"></p></details>
  </section>
  <dialog class="panel stack jump-unlock" id="items-dialog" aria-labelledby="items-title">
    <h2 id="items-title" lang="en">ITEM BOOK <span id="items-count"></span></h2>
    <p id="items-empty">プレイ中にカードを取ると、ここに記録されます。</p>
    <div class="jump-item-list" id="item-list" role="group" aria-label="取得済みカード"></div>
    <p class="jump-item-effect" id="item-effect" role="status" hidden></p>
    <form method="dialog"><button type="submit" lang="en">CLOSE</button></form>
  </dialog>`;

const find = selector => root.querySelector(selector);
const stage = find('#stage');
const setup = find('#setup');
const preview = find('#stage-preview');
const renderPreview = jumpPreview(preview.querySelector('canvas'));
const character = find('#character');
const jump = find('#jump');
const screen = find('#screen');
const praise = find('#praise');
const praiseRank = find('#praise-rank');
const praiseCombo = find('#praise-combo');
const cardField = find('#card-field');
const cardLog = find('#card-log');
const inventory = find('#card-inventory');
const cardList = find('#card-list');
const cardRemaining = find('#card-remaining');
const unlockToast = find('#unlock-toast');
const unlockGo = find('#unlock-go');
const itemsDialog = find('#items-dialog');
const itemList = find('#item-list');
const itemEffect = find('#item-effect');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const startButton = find('#start');
const plays = find('#play');
const result = find('#result');
const retry = find('#again');
const audio = gameAudio(document.querySelector('#sound'), { iconOnly: true });
let game;
let render;
let frame = 0;
let previewFrame = 0;
let lastTime = 0;
let busy = false;
let pointer = null;
let displayedPraise = null;
let selectedStage = 0;
let selectedCharacter = 0;
let unlockTimer;
let unlockAnchor;
let unlockOffset;
let displayedRow;
let displayedNotices;
const logEntries = new Map();
let displayedCardVersion = -1;
let cardTiles = [];

new ResizeObserver(([{ contentRect }]) => {
  praise.style.setProperty('--praise-edge', `${contentRect.width / 2 + 4}px`);
  praise.style.setProperty('--praise-min-top', `${contentRect.height + 4}px`);
}).observe(praise);

function selectTile(group, button) {
  group.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
}

function hideUnlock() {
  clearTimeout(unlockTimer);
  const restoreFocus = document.activeElement === unlockGo;
  const anchor = unlockAnchor;
  unlockAnchor = null;
  unlockToast.hidden = true;
  if (restoreFocus) anchor?.focus({ preventScroll: true });
}

function scheduleUnlockDismissal() {
  clearTimeout(unlockTimer);
  if (unlockAnchor && document.activeElement !== unlockGo && !unlockGo.matches(':hover')) {
    unlockTimer = setTimeout(hideUnlock, 4500);
  }
}

function positionUnlock() {
  if (!unlockAnchor) return;
  const anchor = unlockAnchor.getBoundingClientRect();
  const edge = 8;
  const gap = 6;
  const { clientWidth, clientHeight } = document.documentElement;
  if (anchor.bottom <= 0 || anchor.top >= clientHeight) {
    hideUnlock();
    return;
  }
  const { width, height } = unlockToast.getBoundingClientRect();
  const left = anchor.left + unlockOffset - width / 2;
  const above = anchor.top - height - gap;
  const top = above >= edge ? above : Math.min(anchor.bottom + gap, clientHeight - height - edge);
  unlockToast.style.left = `${Math.max(edge, Math.min(left, clientWidth - width - edge))}px`;
  unlockToast.style.top = `${Math.max(edge, top)}px`;
}

function unlockDestination(mode) {
  if (mode === 'maze20') return '../game-maze-20/';
  const [game, count] = mode.split('Sprint-');
  const games = { mode: 'game-plus-10', modeSingle: 'game-plus-single', minus: 'game-minus-20', mul99: 'game-mul-99' };
  const params = new URLSearchParams({ game: games[game] });
  if (count) params.set('count', count);
  return `../math/?${params}`;
}

function showUnlock(entry, event) {
  clearTimeout(unlockTimer);
  const { current, target, unit, lower, ratio } = unlockProgress(entry);
  find('#unlock-condition').textContent = entry.condition;
  find('#unlock-progress').value = ratio;
  let label = `${current} / ${target}${unit}`;
  if (lower) label = `BEST ${current === null ? '—' : `${current}秒`} / 目標 ${target}秒以下`;
  if (entry.mode === 'maze20' && target === 21) label = `到達 ${current}階 / クリア`;
  if (entry.mode === 'maze20') label += '（工事中）';
  find('#unlock-count').textContent = label;
  unlockGo.href = unlockDestination(entry.mode);
  unlockAnchor = event.currentTarget;
  const anchor = unlockAnchor.getBoundingClientRect();
  unlockOffset = event.detail ? event.clientX - anchor.left : anchor.width / 2;
  unlockToast.hidden = false;
  positionUnlock();
  if (event.detail === 0) unlockGo.focus({ preventScroll: true });
  scheduleUnlockDismissal();
}

unlockGo.addEventListener('pointerenter', () => clearTimeout(unlockTimer));
unlockGo.addEventListener('pointerleave', scheduleUnlockDismissal);
unlockGo.addEventListener('focus', () => clearTimeout(unlockTimer));
unlockGo.addEventListener('blur', scheduleUnlockDismissal);
window.addEventListener('scroll', positionUnlock, { passive: true });
window.addEventListener('resize', positionUnlock);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !unlockToast.hidden) hideUnlock();
});

stageNames.forEach((name, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.lang = 'en';
  button.textContent = name;
  button.id = `jump-stage-${index}`;
  button.dataset.stage = index;
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', preview.id);
  button.setAttribute('aria-selected', String(index === selectedStage));
  button.tabIndex = index === selectedStage ? 0 : -1;
  button.addEventListener('click', () => {
    const previous = stage.children[selectedStage];
    previous.setAttribute('aria-selected', 'false');
    previous.tabIndex = -1;
    selectedStage = index;
    button.setAttribute('aria-selected', 'true');
    button.tabIndex = 0;
    refreshSetup();
  });
  stage.append(button);
});
stage.addEventListener('keydown', event => {
  const count = stageNames.length;
  const next = { ArrowLeft: (selectedStage + count - 1) % count,
    ArrowRight: (selectedStage + 1) % count, Home: 0, End: count - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  stage.children[next].click();
  stage.children[next].focus();
});
for (const entry of characters) {
  const available = unlocked(entry);
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.character = entry.id;
  button.lang = 'en';
  if (available) {
    const portrait = document.createElement('canvas');
    portrait.width = FRAME_WIDTH * 4;
    portrait.height = FRAME_HEIGHT * 4;
    portrait.setAttribute('aria-hidden', 'true');
    const context = portrait.getContext('2d');
    if (context) {
      drawPixels((x, y, width, height, color) => {
        context.fillStyle = color;
        context.fillRect(x, y, width, height);
      }, characterFrame(entry.id), 0, 0, 4, characterPalette(entry.id));
    }
    button.append(portrait);
    button.title = entry.name;
    button.setAttribute('aria-label', entry.name);
    button.setAttribute('aria-pressed', String(entry.id === selectedCharacter));
    button.addEventListener('click', () => {
      hideUnlock();
      selectedCharacter = entry.id;
      selectTile(character, button);
      find('#character-name').textContent = entry.name;
      refreshSetup();
    });
  } else {
    button.className = 'jump-locked';
    button.textContent = '?';
    button.setAttribute('aria-label', `キャラ ${entry.id + 1} の入手条件`);
    button.removeAttribute('lang');
    button.addEventListener('click', event => showUnlock(entry, event));
  }
  character.append(button);
}
find('#character-name').textContent = characters[selectedCharacter].name;

const itemKey = card => `jump:item:${card.storageName}`;

function cardSymbol(card) {
  const symbol = document.createElement('span');
  symbol.className = 'jump-card-symbol';
  symbol.setAttribute('aria-hidden', 'true');
  const sign = document.createElement('b');
  sign.textContent = card.kind;
  symbol.append(cardIcon(card.icon), sign);
  return symbol;
}

find('#items').onclick = () => {
  hideUnlock();
  const discovered = cards.filter(card => load(itemKey(card), false) === true);
  find('#items-count').textContent = `${discovered.length}/${cards.length}`;
  find('#items-empty').hidden = discovered.length > 0;
  itemList.hidden = !discovered.length;
  itemEffect.hidden = true;
  itemList.replaceChildren(...discovered.map(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.kind = card.kind;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `${card.kind} ${card.name}`);
    button.append(cardSymbol(card), card.name);
    button.addEventListener('click', () => {
      selectTile(itemList, button);
      itemEffect.dataset.kind = card.kind;
      itemEffect.textContent = `${card.kind} ${card.name}　${card.text}`;
      itemEffect.hidden = false;
    });
    return button;
  }));
  itemsDialog.showModal();
};

const stageKey = stage => `jump:stage:${stage}`;
const characterKey = (stage, id) => `${stageKey(stage)}:character:${id}`;

function best(key) {
  const value = load(key, 0);
  return Number.isFinite(value) ? value : 0;
}

function updateBest(key, points) {
  const record = best(key);
  if (points > record) save(key, points);
  return Math.max(record, points);
}

function animatePreview(time) {
  previewFrame = 0;
  if (!setup.hidden) drawPreview(time);
}

function drawPreview(time) {
  renderPreview(selectedStage, selectedCharacter, reducedMotion.matches ? 0 : time);
  if (!reducedMotion.matches && !previewFrame) previewFrame = requestAnimationFrame(animatePreview);
}

function refreshSetup() {
  preview.setAttribute('aria-labelledby', stage.children[selectedStage].id);
  find('#best').textContent = `BEST ${best(characterKey(selectedStage, selectedCharacter))} PTS`;
  find('#stage-best').textContent = `STAGE ${best(stageKey(selectedStage))} PTS`;
  drawPreview(performance.now());
}

function score() {
  const value = `SCORE ${game.score} · LEFT ${game.lives}`;
  if (find('#score').textContent !== value) find('#score').textContent = value;
  jump.toggleAttribute('data-held', game.phase === 'charge');
  const result = game.praise;
  if (result !== displayedPraise) {
    displayedPraise = result;
    praiseRank.textContent = result ? `${result.rank}!` : '';
    praiseCombo.hidden = !result?.bonus;
    praiseCombo.textContent = result?.bonus ? `COMBO ${result.combo} · +${result.bonus} PTS` : '';
    if (result) praise.dataset.rank = result.rank;
    else delete praise.dataset.rank;
  }
  if (!result) return;

  const reduced = reducedMotion.matches;
  const progress = reduced ? 0 : result.progress;
  const rise = 36 * (1 - (1 - progress) ** 2);
  const { x, headY, dx, dy } = jumpFramePosition(game, reduced);
  praise.style.setProperty('--praise-x', `${(x + dx) / WIDTH * 100}%`);
  praise.style.setProperty('--praise-y', `${(headY + dy - 6 - rise) / HEIGHT * 100}%`);
  praise.style.opacity = String(Math.min(1, (1 - progress) / .55));
}

function showCards() {
  const row = game.cardRow;
  if (row !== displayedRow) {
    displayedRow = row;
    cardField.replaceChildren();
    cardTiles = [];
    if (row) {
      for (const { card, x } of row.options) {
        const tile = document.createElement('div');
        tile.className = 'jump-card';
        tile.dataset.kind = card.kind;
        tile.style.left = `${x / WIDTH * 100}%`;
        tile.style.width = `${CARD_WIDTH / WIDTH * 100}%`;
        tile.style.height = `${CARD_HEIGHT / HEIGHT * 100}%`;
        tile.append(cardSymbol(card));
        cardField.append(tile);
        cardTiles.push(tile);
      }
    }
  }
  if (row) {
    row.options.forEach((entry, index) => {
      cardTiles[index].hidden = entry.taken;
      cardTiles[index].style.top = `${(entry.y + game.scroll) / HEIGHT * 100}%`;
    });
  }
  if (game.cardNotices !== displayedNotices) {
    displayedNotices = game.cardNotices;
    for (const [notice, item] of logEntries) {
      if (displayedNotices.includes(notice)) continue;
      item.remove();
      logEntries.delete(notice);
    }
    for (const notice of displayedNotices) {
      if (logEntries.has(notice)) continue;
      const { card } = notice;
      const key = itemKey(card);
      if (load(key, false) !== true) save(key, true);
      const item = document.createElement('div');
      item.dataset.kind = card.kind;
      item.textContent = `${card.kind} ${card.name}　${card.text}`;
      cardLog.append(item);
      logEntries.set(notice, item);
      audio(card.kind === '−' ? 'wrong' : 'item');
    }
  }
  if (game.cardVersion !== displayedCardVersion) {
    displayedCardVersion = game.cardVersion;
    inventory.hidden = !game.collected.size;
    const details = [...game.collected].map(([card, amount]) => {
      const item = document.createElement('li');
      item.textContent = `${card.kind} ${card.name} ×${amount}　${card.text}`;
      return item;
    });
    cardList.replaceChildren(...details);
  }
  const remaining = Object.entries({wind:'追い風',soft:'ソール',heel:'かかと',highWall:'ハイウォール',
    shield:'シールド',recovery:'復帰',net:'ネット',safe:'安全な着地',keep:'コンボキープ',wet:'ぬれた靴'})
    .filter(([key]) => game.cardEffects[key] > 0).map(([key, label]) => `${label} ${game.cardEffects[key]}回`);
  if (game.cardEffects.breath > 0) remaining.push(`深呼吸 ${Math.ceil(game.cardEffects.breath)}秒`);
  if (game.cardEffects.hurry) remaining.push('あせり 次の列まで');
  if (game.cardEffects.clean) remaining.push('ノーミス手当 次の列まで');
  const text = remaining.join(' · ');
  if (cardRemaining.textContent !== text) cardRemaining.textContent = text;
}

async function start() {
  if (busy || game) return;
  hideUnlock();
  busy = true;
  pointer = null;
  startButton.disabled = true;
  retry.disabled = true;
  find('#launch-status').textContent = 'ゲームを よみこんでいます。';
  try {
    game = newJump(selectedStage, selectedCharacter);
    displayedCardVersion = -1;
    inventory.open = false;
    render ??= await jumpScene(screen, () => game);
    setup.hidden = result.hidden = retry.hidden = true;
    jump.hidden = false;
    cardLog.hidden = false;
    praise.hidden = false;
    cancelAnimationFrame(previewFrame);
    previewFrame = 0;
    plays.hidden = false;
    score();
    showCards();
    render();
    lastTime = 0;
    frame = requestAnimationFrame(tick);
    delete plays.dataset.spaceInput;
    plays.focus({ preventScroll: true });
  } catch {
    game = null;
    showSetup();
    find('#launch-status').textContent = 'ゲーム画面を 表示できませんでした。';
  } finally {
    busy = false;
    startButton.disabled = false;
    retry.disabled = false;
    if (!game) startButton.focus();
    if (game) find('#launch-status').textContent = '';
  }
}

function tick(now) {
  if (!game) return;
  const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .045) : 0;
  lastTime = now;
  const effect = stepJump(game, elapsed);
  if (effect) audio(effect);
  score();
  showCards();
  render();
  if (game.phase === 'over') showResult();
  else frame = requestAnimationFrame(tick);
}

function finishRun() {
  cancelAnimationFrame(frame);
  const points = game.score;
  const record = updateBest(characterKey(game.stage, game.character.id), points);
  const stageRecord = updateBest(stageKey(game.stage), points);
  game = null;
  pointer = null;
  return { points, record, stageRecord };
}

function showResult() {
  const { points, record, stageRecord } = finishRun();
  jump.hidden = inventory.hidden = cardLog.hidden = praise.hidden = true;
  find('#summary').textContent = `${points} PTS`;
  find('#result-best').textContent = `BEST ${record} PTS`;
  find('#result-stage-best').textContent = `STAGE ${stageRecord} PTS`;
  result.hidden = retry.hidden = false;
  find('#result-title').focus({ preventScroll: true });
}

function showSetup() {
  plays.hidden = true;
  setup.hidden = false;
  refreshSetup();
}

function press() {
  if (game && !busy) startCharge(game);
}

function release() {
  if (game && releaseCharge(game)) audio('jump');
}

for (const target of [jump, screen.closest('.jump-screen')]) {
  target.addEventListener('pointerdown', event => {
    if (!game || event.button !== 0 || pointer !== null) return;
    event.preventDefault();
    pointer = event.pointerId;
    target.setPointerCapture(pointer);
    press();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    target.addEventListener(type, event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      release();
    });
  }
}
jump.addEventListener('click', event => {
  if (event.detail === 0) {
    press();
    release();
  }
});
document.addEventListener('keydown', event => {
  if (event.code === 'Tab') delete plays.dataset.spaceInput;
  if (!game || event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  plays.dataset.spaceInput = '';
  if (!event.repeat) press();
});
document.addEventListener('keyup', event => {
  if (!game || event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  release();
});
window.addEventListener('blur', release);
startButton.onclick = start;
retry.onclick = start;
find('#quit').onclick = () => {
  if (busy) return;
  if (game) finishRun();
  showSetup();
  startButton.focus();
};
reducedMotion.addEventListener('change', () => {
  if (!setup.hidden) drawPreview(performance.now());
});
refreshSetup();
