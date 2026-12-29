import { gameAudio } from '../../common/audio.js';
import { createRanking } from '../../common/ranking.js';
import { mathModeDetails } from '../../common/math-games.js';
import { drawOutlinedPixels } from '../../common/stage.js';
import { load, save } from '../../common/storage.js';
import { cardIcon } from './card-art.js';
import { barrierWarning, cardEffect, cards, CARD_WIDTH, CARD_HEIGHT, itemBookCards } from './cards.js';
import { characterFrame } from './character-art.js';
import { characterPalette, characters, describeAbility, mathUnlockLabels } from './characters.js';
import { createComboFeedback } from './combo-art.js';
import { drawFigurine, loadFigurine } from './figurine.js';
import { hazardHints } from './hazards.js';
import { jumpMusic } from './music.js';
import { HEIGHT, WIDTH, characterClearKey, characterKey, clearKey, jumpStageProgress, newJump, releaseCharge, stageGoalHeight, stageKey, stageNames, startCharge, stepJump, unlocked, unlockProgress } from './rules.js';
import { jumpFramePosition, jumpPreview, jumpScene } from './scene.js';

const root = document.querySelector('#game');
root.innerHTML = `
  <section class="panel stack" id="setup">
    <div class="jump-stage-select" id="stage" role="tablist" aria-label="ステージ選択"></div>
    <div class="jump-stage-preview" id="stage-preview" role="tabpanel">
      <div class="jump-stage-scene">
        <canvas aria-hidden="true"></canvas>
        <h1 class="jump-title" lang="en">JUMP MAN</h1>
        <p class="jump-stage-label" id="stage-best" lang="en"></p>
        <p class="jump-stage-label" id="stage-goal" lang="en"></p>
        <div class="jump-stage-lock" id="stage-lock" hidden>
          <p id="stage-unlock-condition"></p>
          <p id="stage-unlock-count"></p>
        </div>
      </div>
      <p class="jump-stage-help">スペースキーか「JUMP」を長く押すほど高くとべます。<br><span id="stage-hazard"></span></p>
    </div>
    <div class="actions arcade-play-actions jump-title-actions">
      <div class="actions" id="title-tools">
        <a class="button" href="../../" lang="en">EXIT</a>
        <button type="button" class="crt-sound" id="sound" aria-label="BGMと効果音"><span aria-hidden="true">♪</span></button>
      </div>
      <div class="actions">
        <button type="button" id="items" lang="en" aria-haspopup="dialog">ITEM BOOK</button>
        <button type="button" class="primary" id="start" lang="en">START</button>
      </div>
    </div>
    <p role="status" id="launch-status"></p>
    <div class="jump-character-heading">
      <h2 id="character-title" lang="en">CHARACTERS</h2>
      <span id="selected-character-name" lang="en"></span>
    </div>
    <div class="jump-character-select" id="character" role="group" aria-labelledby="character-title"></div>
    <div class="jump-character-toast" id="character-toast" hidden>
      <div role="status" aria-atomic="true">
        <strong id="character-toast-title" lang="en"></strong>
        <dl id="character-features" class="jump-character-features" hidden>
          <div><dt>ライフ</dt><dd id="character-life"></dd></div>
          <div><dt>移動速度</dt><dd id="character-move"></dd></div>
          <div><dt>溜め速度</dt><dd id="character-charge"></dd></div>
          <div><dt>スクロール速度</dt><dd id="character-scroll"></dd></div>
        </dl>
        <p class="jump-character-ability" id="character-ability" hidden></p>
        <div id="unlock-details" hidden>
          <p id="unlock-condition"></p>
          <progress id="unlock-progress" max="1" aria-label="キャラ解放の進み具合"></progress>
          <p id="unlock-count"></p>
        </div>
      </div>
      <a class="button primary" id="unlock-go" lang="en" href="../math/" hidden>Go</a>
    </div>
  </section>
  <section class="panel stack jump-play" id="play" tabindex="-1" hidden>
    <div class="cabinet jump-screen">
      <div class="jump-display">
        <div id="screen"></div>
        <div class="jump-card-field" id="card-field" aria-hidden="true"></div>
        <div class="jump-hud" lang="en">
          <span id="score"></span>
          <div class="jump-combo" id="combo" role="status" aria-atomic="true" hidden>
            <span id="combo-count"></span>
            <span id="combo-points"></span>
          </div>
          <span id="fever" hidden></span>
          <span id="left"></span>
          <span id="life-loss" role="status" hidden>LIFE &minus;1</span>
        </div>
        <span class="jump-goal" id="goal" lang="en" hidden>GOAL</span>
        <div class="jump-goal-gauge" id="goal-gauge" role="meter" aria-label="ゴールまでの残り距離" aria-valuemin="0">
          <span class="jump-goal-gauge-label" lang="en" aria-hidden="true">GOAL</span>
          <span class="jump-goal-gauge-track" aria-hidden="true"></span>
          <span class="jump-goal-gauge-label" id="goal-distance" aria-hidden="true"></span>
        </div>
        <div class="jump-card-log" id="card-log" role="log" aria-label="カード取得ログ"></div>
        <div class="jump-praise" id="praise" lang="en" role="status" aria-atomic="true">
          <strong id="praise-rank"></strong>
        </div>
        <canvas class="jump-combo-effects" id="combo-effects" aria-hidden="true" hidden></canvas>
        <span class="jump-ability-notice" id="ability-notice" role="status" hidden></span>
        <div class="jump-result-overlay" id="result" hidden>
          <section class="arcade-result-display" lang="en" aria-labelledby="result-title">
            <h2 id="result-title" tabindex="-1" aria-describedby="summary result-best result-stage-best">GAME OVER</h2>
            <p id="summary"></p>
            <p id="result-best"></p>
            <p id="result-stage-best"></p>
            <p class="jump-clear-coins" id="clear-coins" role="status" lang="ja"></p>
            <button type="button" id="coin-retry" lang="ja" hidden>コインを再確認</button>
          </section>
        </div>
      </div>
    </div>
    <div class="actions arcade-play-actions jump-play-actions">
      <div class="actions">
        <button type="button" id="quit" lang="en">QUIT</button>
        <button type="button" id="pause" lang="en" aria-haspopup="dialog">PAUSE</button>
        <button type="button" class="primary" id="again" lang="en" hidden>RETRY</button>
      </div>
      <button type="button" class="jump-arcade-button" id="jump" lang="en">JUMP</button>
    </div>
  </section>
  <dialog class="panel stack jump-unlock jump-pause" id="pause-dialog" aria-labelledby="pause-title">
    <h2 id="pause-title" lang="en">PAUSE</h2>
    <div class="jump-pause-sound" id="pause-sound">BGM・効果音</div>
    <section class="jump-pause-cards" aria-labelledby="pause-items-title">
      <h3 id="pause-items-title">取得アイテム</h3>
      <p id="pause-items-empty">まだアイテムを取っていません。</p>
      <ul id="card-list"></ul>
      <p id="card-remaining" hidden></p>
    </section>
    <form method="dialog"><button type="submit" class="primary" lang="en" autofocus>RESUME</button></form>
  </dialog>
  <dialog class="panel stack jump-unlock" id="items-dialog" aria-labelledby="items-title">
    <h2 id="items-title" lang="en">ITEM BOOK <span id="items-count"></span></h2>
    <p id="items-empty">プレイ中にカードを取ると、ここに記録されます。</p>
    <p class="muted" id="items-coast-hint" hidden>限定カードは最終面 COAST で見つかります。</p>
    <div class="jump-item-list" id="item-list" role="group" aria-label="取得済みカード"></div>
    <p class="jump-item-effect" id="item-effect" role="status" hidden></p>
    <form method="dialog"><button type="submit" lang="en">CLOSE</button></form>
  </dialog>`;

const find = selector => root.querySelector(selector);
const stage = find('#stage');
const setup = find('#setup');
const preview = find('#stage-preview');
const renderPreview = jumpPreview(preview.querySelector('canvas'), () => {
  if (!setup.hidden) drawPreview(performance.now());
});
const character = find('#character');
const jump = find('#jump');
const screen = find('#screen');
const cabinet = screen.closest('.jump-screen');
const scoreLabel = find('#score');
const leftLabel = find('#left');
const lifeLoss = find('#life-loss');
const fever = find('#fever');
const goal = find('#goal');
const goalGauge = find('#goal-gauge');
const goalDistance = find('#goal-distance');
const distanceFormat = new Intl.NumberFormat('ja-JP');
const praise = find('#praise');
const praiseRank = find('#praise-rank');
const comboFeedback = createComboFeedback(find('#combo-effects'), find('#combo'),
  find('#combo-count'), find('#combo-points'), praiseRank);
const abilityNotice = find('#ability-notice');
const cardField = find('#card-field');
const cardLog = find('#card-log');
const cardList = find('#card-list');
const cardRemaining = find('#card-remaining');
const characterToast = find('#character-toast');
const characterFeatures = find('#character-features');
const characterAbility = find('#character-ability');
const unlockDetails = find('#unlock-details');
const unlockGo = find('#unlock-go');
const itemsDialog = find('#items-dialog');
const itemList = find('#item-list');
const itemEffect = find('#item-effect');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const startButton = find('#start');
const plays = find('#play');
const pauseButton = find('#pause');
const pauseDialog = find('#pause-dialog');
const result = find('#result');
const retry = find('#again');
const quit = find('#quit');
const coinStatus = find('#clear-coins');
const coinRetry = find('#coin-retry');
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const townURL = new URL(sourceLayout ? '../../../../27_town/src/' : '../../../town/', import.meta.url);
const coinWallet = new URL('scripts/gacha-state.js', townURL);
const ranking = createRanking(townURL, 'jump-man');
let rankingRun;
const sound = document.querySelector('#sound');
const titleTools = sound.parentElement;
const music = jumpMusic();
const audio = gameAudio(sound, { iconOnly: true, music });
let game;
let coinNotice;
let render;
let frame = 0;
let previewFrame = 0;
let previewPose;
let lastTime = 0;
let busy = false;
let pointer = null;
let displayedPraise = null;
const selectionKey = 'jump:selection';
const previousSelection = load(selectionKey, {});
const savedStage = previousSelection.stage;
const savedCharacter = previousSelection.character;
const stageParam = new URLSearchParams(location.search).get('stage');
const linkedStage = stageNames.findIndex((_, index) => String(index) === stageParam);
const savedStageIndex = Number.isInteger(savedStage) && stageNames[savedStage] ? savedStage : 0;
let requestedStage = linkedStage >= 0 ? linkedStage : savedStageIndex;
let selectedStage = 0;
let stageProgress;
let selectedCharacter = Number.isInteger(savedCharacter) && characters[savedCharacter] &&
  unlocked(characters[savedCharacter]) ? savedCharacter : 0;
let toastTimer;
let toastAnchor;
let toastOffset;
let displayedRow;
let displayedNotices;
const logEntries = new Map();
const characterTiles = [];
let rewardedClears = new Set();
let cardTiles = [];

new ResizeObserver(([{ contentRect }]) => {
  praise.style.setProperty('--praise-edge', `${contentRect.width / 2 + 4}px`);
  praise.style.setProperty('--praise-min-top', `${contentRect.height + 4}px`);
}).observe(praise);

function selectTile(group, button) {
  group.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
}

function saveSelection() {
  requestedStage = selectedStage;
  save(selectionKey, { stage: selectedStage, character: selectedCharacter });
}

function hideCharacterToast() {
  clearTimeout(toastTimer);
  const restoreFocus = document.activeElement === unlockGo;
  const anchor = toastAnchor;
  toastAnchor = null;
  characterToast.hidden = true;
  if (restoreFocus) anchor?.focus({ preventScroll: true });
}

function scheduleToastDismissal() {
  clearTimeout(toastTimer);
  if (toastAnchor && document.activeElement !== unlockGo && !unlockGo.matches(':hover')) {
    toastTimer = setTimeout(hideCharacterToast, 4500);
  }
}

function positionCharacterToast() {
  if (!toastAnchor) return;
  const anchor = toastAnchor.getBoundingClientRect();
  const edge = 8;
  const gap = 6;
  const { clientWidth, clientHeight } = document.documentElement;
  if (anchor.bottom <= 0 || anchor.top >= clientHeight) {
    hideCharacterToast();
    return;
  }
  const { width, height } = characterToast.getBoundingClientRect();
  const left = anchor.left + toastOffset - width / 2;
  const above = anchor.top - height - gap;
  const top = above >= edge ? above : Math.min(anchor.bottom + gap, clientHeight - height - edge);
  characterToast.style.left = `${Math.max(edge, Math.min(left, clientWidth - width - edge))}px`;
  characterToast.style.top = `${Math.max(edge, top)}px`;
}

function showCharacterToast(title, event, ability, locked = false) {
  const replacingFocusedLink = document.activeElement === unlockGo;
  find('#character-toast-title').textContent = title;
  characterFeatures.hidden = locked;
  characterAbility.hidden = !ability;
  characterAbility.textContent = describeAbility(ability);
  unlockDetails.hidden = unlockGo.hidden = !locked;
  toastAnchor = event.currentTarget;
  const anchor = toastAnchor.getBoundingClientRect();
  toastOffset = event.detail ? event.clientX - anchor.left : anchor.width / 2;
  characterToast.hidden = false;
  positionCharacterToast();
  if (locked && event.detail === 0) unlockGo.focus({ preventScroll: true });
  if (!locked && replacingFocusedLink) toastAnchor?.focus({ preventScroll: true });
  scheduleToastDismissal();
}

function showCharacterFeatures(entry, event) {
  find('#character-life').textContent = entry.life;
  find('#character-move').textContent = `${Math.round(entry.spx * 100)}%`;
  find('#character-charge').textContent = `${Math.round(entry.jp * 100)}%`;
  find('#character-scroll').textContent = `${Math.round(entry.spy * 100)}%`;
  showCharacterToast(entry.name, event, entry.ability);
}

function showUnlock(entry, event) {
  const progress = unlockProgress(entry);
  const { current, target, unit, ratio } = progress;
  find('#unlock-progress').value = ratio;
  if (entry.mode === 'maze20') {
    const label = target === 21 ? `到達 ${current}階 / クリア` : `${current} / ${target}${unit}`;
    find('#unlock-condition').textContent = entry.condition;
    find('#unlock-count').textContent = label;
    unlockGo.href = '../game-tower-20/';
  } else {
    const { id, title, count } = mathModeDetails(entry.mode);
    const labels = mathUnlockLabels(progress);
    const params = new URLSearchParams({ game: id });
    if (count) params.set('count', count);
    find('#unlock-condition').textContent = `${title}${count ? ` ${count}問モード` : ''} · ${labels.requirement}`;
    find('#unlock-count').textContent = labels.progress;
    unlockGo.href = `../math/?${params}`;
  }
  showCharacterToast('LOCKED', event, entry.ability, true);
}

unlockGo.addEventListener('pointerenter', () => clearTimeout(toastTimer));
unlockGo.addEventListener('pointerleave', scheduleToastDismissal);
unlockGo.addEventListener('focus', () => clearTimeout(toastTimer));
unlockGo.addEventListener('blur', scheduleToastDismissal);
window.addEventListener('scroll', positionCharacterToast, { passive: true });
window.addEventListener('resize', positionCharacterToast);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !characterToast.hidden) hideCharacterToast();
});

stageNames.forEach((name, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.lang = 'en';
  button.textContent = name;
  const clear = document.createElement('span');
  clear.className = 'jump-clear-badge jump-stage-clear';
  clear.lang = 'ja';
  clear.setAttribute('role', 'img');
  clear.setAttribute('aria-label', 'クリア済み');
  clear.textContent = '✓';
  clear.hidden = true;
  button.append(clear);
  button.id = `jump-stage-${index}`;
  button.dataset.stage = index;
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', preview.id);
  button.addEventListener('click', () => {
    if (index > stageProgress.lastVisible && index !== linkedStage) return;
    hideCharacterToast();
    selectedStage = index;
    saveSelection();
    refreshSetup();
  });
  stage.append(button);
});
stage.addEventListener('keydown', event => {
  const tabs = Array.from(stage.children).filter(button => !button.hidden);
  const current = tabs.indexOf(stage.children[selectedStage]);
  const count = tabs.length;
  const next = { ArrowLeft: (current + count - 1) % count,
    ArrowRight: (current + 1) % count, Home: 0, End: count - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  tabs[next].click();
  tabs[next].focus();
});
for (const entry of characters) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.character = entry.id;
  const portrait = document.createElement('canvas');
  portrait.width = portrait.height = 112;
  portrait.setAttribute('aria-hidden', 'true');
  const context = portrait.getContext('2d');
  if (context) {
    context.scale(2, 2);
    const figure = loadFigurine(entry.id);
    const paintPortrait = () => {
      context.clearRect(0, 0, 56, 56);
      if (figure.naturalWidth) {
        drawFigurine(context, figure, { character: entry.id, x: 28, feet: 52, direction: 1,
          phase: 'walk', reduced: true, height: 51 });
      } else {
        drawOutlinedPixels((x, y, width, height, color) => {
          context.fillStyle = color;
          context.fillRect(x, y, width, height);
        }, characterFrame(entry.id), 6, 9, 4, characterPalette(entry.id));
      }
    };
    if (!figure.complete) figure.addEventListener('load', paintPortrait, { once: true });
    paintPortrait();
  }
  button.append(portrait);
  button.addEventListener('click', event => {
    if (toastAnchor === button) {
      hideCharacterToast();
      return;
    }
    if (!unlocked(entry)) {
      showUnlock(entry, event);
      return;
    }
    selectedCharacter = entry.id;
    saveSelection();
    refreshSetup();
    showCharacterFeatures(entry, event);
  });
  const badge = document.createElement('span');
  badge.className = 'jump-clear-badge jump-character-clear';
  badge.textContent = '✓';
  badge.setAttribute('aria-hidden', 'true');
  button.append(badge);
  characterTiles.push({ button, badge, entry });
  character.append(button);
}

const itemKey = card => `jump:item:${card.storageName}`;
const coastStage = stageNames.length - 1;
const coastStartedKey = 'jump:coast:started';

function coastReached() {
  return load(coastStartedKey, false) === true ||
    Number.isFinite(load(stageKey(coastStage), null)) || load(clearKey(coastStage), false) === true;
}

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
  hideCharacterToast();
  const reachedCoast = coastReached();
  const discovered = itemBookCards(reachedCoast).filter(card => load(itemKey(card), false) === true);
  find('#items-count').textContent = `${discovered.length}/${cards.length}`;
  find('#items-empty').hidden = discovered.length > 0;
  find('#items-coast-hint').hidden = reachedCoast;
  itemList.hidden = !discovered.length;
  itemEffect.hidden = true;
  itemList.replaceChildren(...discovered.map(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.kind = card.kind;
    button.dataset.card = card.icon;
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
  previewPose = renderPreview(selectedStage, selectedCharacter, time, reducedMotion.matches);
  if (!reducedMotion.matches && !previewFrame) previewFrame = requestAnimationFrame(animatePreview);
}

function refreshSetup() {
  if (!unlocked(characters[selectedCharacter])) selectedCharacter = 0;
  stageProgress = jumpStageProgress(rewardedClears);
  const { stages, lastUnlocked, lastVisible } = stageProgress;
  selectedStage = requestedStage === linkedStage ? linkedStage : Math.min(requestedStage, lastVisible);
  for (const [index, button] of Array.from(stage.children).entries()) {
    const selected = index === selectedStage;
    const locked = index > lastUnlocked;
    button.hidden = index > lastVisible && index !== linkedStage;
    button.tabIndex = selected ? 0 : -1;
    button.setAttribute('aria-selected', String(selected));
    button.toggleAttribute('data-locked', locked);
    button.querySelector('.jump-stage-clear').hidden = !stages[index].cleared;
    if (locked) button.setAttribute('aria-describedby', 'stage-unlock-condition stage-unlock-count');
    else button.removeAttribute('aria-describedby');
  }
  const locked = selectedStage > lastUnlocked;
  const nextStage = lastUnlocked + 1;
  if (nextStage <= lastVisible) {
    const required = stages[nextStage].required;
    const cleared = stages[lastUnlocked];
    const count = Math.max(Number(cleared.cleared), cleared.clearedCharacters.size);
    const nextUnlock = `${stageNames[lastUnlocked]} を ${required}キャラでクリア`;
    find('#stage-unlock-condition').textContent = selectedStage > nextStage
      ? `${stageNames[selectedStage]} まで順に解放。次は ${nextUnlock}` : nextUnlock;
    find('#stage-unlock-count').textContent = `${count} / ${required} キャラ`;
  }
  find('#stage-lock').hidden = !locked;
  startButton.disabled = locked;
  preview.setAttribute('aria-labelledby', stage.children[selectedStage].id);
  find('#stage-best').textContent = `HI ${best(stageKey(selectedStage))}`;
  find('#stage-hazard').textContent = hazardHints[selectedStage];
  find('#stage-goal').textContent = `GOAL ${stageGoalHeight(selectedStage)} PX`;
  find('#selected-character-name').textContent = characters[selectedCharacter].name;
  refreshCharacterTiles(stages[selectedStage].clearedCharacters);
  drawPreview(performance.now());
}

function refreshCharacterTiles(clearedCharacters) {
  for (const { button, badge, entry } of characterTiles) {
    const available = unlocked(entry);
    const label = available ? entry.name : `キャラ ${entry.id + 1} の入手条件`;
    const cleared = clearedCharacters.has(entry.id);
    button.classList.toggle('jump-locked', !available);
    if (available) {
      button.lang = 'en';
      button.setAttribute('aria-pressed', String(entry.id === selectedCharacter));
    } else {
      button.removeAttribute('lang');
      button.removeAttribute('aria-pressed');
    }
    badge.hidden = !cleared;
    button.setAttribute('aria-label', cleared ? `${label}、${stageNames[selectedStage]} クリア済み` : label);
  }
}

function refreshReturnedSetup() {
  if (document.hidden || setup.hidden || busy) return;
  hideCharacterToast();
  refreshSetup();
}

async function loadRewardedClears() {
  try {
    const { readGacha } = await import(coinWallet.href);
    rewardedClears = new Set(readGacha(localStorage)?.jumpClears);
    if (!busy && !setup.hidden) refreshSetup();
  } catch {
    // Locally recorded clears remain available even if the shared wallet cannot be read.
  }
}

function score(seconds = 0) {
  const barrierSeconds = cardEffect(game, 'barrier');
  const barrierTime = Math.ceil(barrierSeconds);
  for (const [label, text] of [[scoreLabel, `SCORE ${game.score}`], [leftLabel, `LEFT ${game.lives}`],
    [fever, `FEVER ${barrierTime}s`]]) {
    if (label.textContent !== text) label.textContent = text;
  }
  lifeLoss.hidden = game.phase !== 'defeat';
  fever.hidden = !barrierTime;
  fever.toggleAttribute('data-fever-ending', barrierWarning(barrierSeconds, reducedMotion.matches));
  cabinet.toggleAttribute('data-fever', barrierTime > 0);
  const goalY = game.scroll - game.goalHeight;
  goal.hidden = goalY < 36 || goalY > HEIGHT;
  goal.style.top = `${goalY / HEIGHT * 100}%`;
  const remaining = Math.ceil(Math.max(0, Math.min(game.goalHeight, game.goalHeight + game.y)));
  if (goalGauge.getAttribute('aria-valuemax') !== String(game.goalHeight) ||
    goalGauge.getAttribute('aria-valuenow') !== String(remaining)) {
    const distance = `${distanceFormat.format(remaining)} px`;
    goalGauge.setAttribute('aria-valuemax', game.goalHeight);
    goalGauge.setAttribute('aria-valuenow', remaining);
    goalGauge.setAttribute('aria-valuetext', distance);
    goalGauge.style.setProperty('--goal-progress', `${(1 - remaining / game.goalHeight) * 100}%`);
    goalDistance.textContent = distance;
  }
  jump.toggleAttribute('data-held', game.phase === 'charge');
  const activation = game.abilityEffect;
  const abilityY = activation ? activation.y + game.scroll : 0;
  abilityNotice.hidden = !activation || abilityY < 0 || abilityY > HEIGHT;
  if (!abilityNotice.hidden) {
    const name = activation.ability.name;
    if (abilityNotice.textContent !== name) abilityNotice.textContent = name;
    abilityNotice.style.left = `clamp(2.7rem, ${activation.x / WIDTH * 100}%, calc(100% - 2.7rem))`;
    abilityNotice.style.top = `${Math.max(8, (abilityY - 15) / HEIGHT * 100)}%`;
    abilityNotice.style.opacity = String(Math.min(1, (1 - activation.progress) / .4));
  }

  const result = game.praise;
  const gain = result !== displayedPraise && result?.bonus > 0 ? result : null;
  if (result !== displayedPraise) {
    displayedPraise = result;
    praiseRank.textContent = result ? `${result.rank}!` : '';
    if (result) praise.dataset.rank = result.rank;
    else delete praise.dataset.rank;
  }
  const reduced = reducedMotion.matches;
  if (result) {
    const progress = reduced ? 0 : result.progress;
    const rise = 36 * (1 - (1 - progress) ** 2);
    const { x, headY, dx, dy } = jumpFramePosition(game, reduced);
    praise.style.setProperty('--praise-x', `${(x + dx) / WIDTH * 100}%`);
    praise.style.setProperty('--praise-y', `${(headY + dy - 6 - rise) / HEIGHT * 100}%`);
    praise.style.opacity = String(Math.min(1, (1 - progress) / .55));
  }
  comboFeedback.update(game, gain, seconds, reduced);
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
        tile.dataset.card = card.icon;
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
}

function showPauseItems() {
  find('#pause-items-empty').hidden = game.collected.size > 0;
  cardList.hidden = !game.collected.size;
  cardList.replaceChildren(...[...game.collected].map(([card, amount]) => {
    const item = document.createElement('li');
    item.dataset.kind = card.kind;
    item.append(cardSymbol(card), `${card.name} ×${amount}　${card.text}`);
    return item;
  }));
  const remaining = Object.entries({wind:'追い風',soft:'ソール',heel:'かかと',highWall:'ハイウォール',
    shield:'シールド',recovery:'復帰',net:'ネット',safe:'安全な着地',keep:'コンボキープ',wet:'ぬれた靴'})
    .filter(([key]) => game.cardEffects[key] > 0).map(([key, label]) => `${label} ${game.cardEffects[key]}回`);
  if (game.cardEffects.breath > 0) remaining.push(`深呼吸 ${Math.ceil(game.cardEffects.breath)}秒`);
  if (game.cardEffects.barrier > 0) remaining.push(`床バリアー ${Math.ceil(game.cardEffects.barrier)}秒`);
  if (game.cardEffects.hurry) remaining.push('あせり 次の列まで');
  if (game.cardEffects.clean) remaining.push('ノーミス手当 次の列まで');
  cardRemaining.hidden = !remaining.length;
  cardRemaining.textContent = remaining.join(' · ');
}

async function transitionScreen(direction, update) {
  if (reducedMotion.matches || !document.startViewTransition) {
    update();
    return;
  }
  document.body.dataset.jumpTransition = direction;
  try {
    await document.startViewTransition(update).finished;
  } finally {
    delete document.body.dataset.jumpTransition;
  }
}

async function start() {
  if (busy || game || selectedStage > stageProgress.lastUnlocked) return;
  requestedStage = selectedStage;
  hideCharacterToast();
  const fromTitle = !setup.hidden;
  busy = true;
  setup.inert = true;
  pointer = null;
  startButton.disabled = true;
  retry.disabled = true;
  find('#launch-status').textContent = 'ゲームを よみこんでいます。';
  try {
    game = newJump(selectedStage, selectedCharacter);
    rankingRun = ranking.start(String(selectedStage));
    render ??= await jumpScene(screen, () => game);
    cancelAnimationFrame(previewFrame);
    previewFrame = 0;
    if (fromTitle && previewPose) {
      Object.assign(game, previewPose, { landingWalkDistance: previewPose.walkDistance });
    }
    const showPlay = () => {
      coinNotice?.closeCoinNotice();
      setup.hidden = result.hidden = retry.hidden = true;
      plays.hidden = pauseButton.hidden = jump.hidden = cardLog.hidden = praise.hidden = false;
      find('#pause-sound').append(sound);
      window.scrollTo(0, 0);
      score();
      showCards();
      render();
      if (game.stage === coastStage && !coastReached()) save(coastStartedKey, true);
    };
    if (fromTitle) await transitionScreen('start', showPlay);
    else showPlay();
    updateRunMusic();
    lastTime = 0;
    frame = requestAnimationFrame(tick);
    plays.focus({ preventScroll: true });
  } catch {
    game = null;
    showSetup();
    find('#launch-status').textContent = 'ゲーム画面を 表示できませんでした。';
  } finally {
    setup.inert = false;
    busy = false;
    startButton.disabled = false;
    retry.disabled = false;
    if (!game) startButton.focus();
    if (game) find('#launch-status').textContent = '';
  }
}

function updateRunMusic() {
  audio.setMusic(cardEffect(game, 'barrier') > 0 ? 'FEVER' : stageNames[game.stage]);
}

function tick(now) {
  if (!canPlay()) return;
  const elapsed = lastTime ? Math.min((now - lastTime) / 1000, .045) : 0;
  lastTime = now;
  const previousAbility = game.abilityEffect;
  const effect = stepJump(game, elapsed);
  if (effect && game.phase !== 'over') audio(effect === 'clear' ? 'correct' : effect);
  if (game.abilityEffect && previousAbility !== game.abilityEffect) audio('item');
  score(elapsed);
  showCards();
  render();
  if (game.phase === 'over' || game.phase === 'clear') showResult();
  else {
    updateRunMusic();
    frame = requestAnimationFrame(tick);
  }
}

function finishRun() {
  cancelAnimationFrame(frame);
  audio.setMusic(null);
  music.reset();
  comboFeedback.reset();
  const points = game.score;
  const record = updateBest(characterKey(game.stage, game.character.id), points);
  const stageRecord = updateBest(stageKey(game.stage), points);
  game = null;
  pointer = null;
  return { points, record, stageRecord };
}

function showResult() {
  const mode = String(game.stage);
  const characterId = game.character.id;
  const cleared = game.phase === 'clear';
  let clear;
  if (cleared) {
    save(clearKey(game.stage), true);
    save(characterClearKey(game.stage, game.character.id), true);
    stage.children[game.stage].querySelector('.jump-stage-clear').hidden = false;
    clear = { stage: game.stage, character: game.character.id, date: new Date() };
  }
  const { points, record, stageRecord } = finishRun();
  void ranking.finish(rankingRun, mode, points, { characterId }, result);
  if (!cleared) audio('gameOver');
  jump.hidden = pauseButton.hidden = cardLog.hidden = praise.hidden = abilityNotice.hidden = true;
  find('#summary').textContent = `${points} PTS`;
  find('#result-best').textContent = `BEST ${record} PTS`;
  find('#result-stage-best').textContent = `STAGE ${stageRecord} PTS`;
  find('#result-title').textContent = cleared ? 'STAGE CLEAR' : 'GAME OVER';
  coinStatus.textContent = '';
  coinRetry.hidden = true;
  result.hidden = retry.hidden = false;
  find('#result-title').focus({ preventScroll: true });
  if (clear) void awardClearCoins(clear);
}

async function awardClearCoins(clear) {
  quit.disabled = retry.disabled = true;
  coinRetry.hidden = true;
  coinStatus.textContent = 'ガチャコインを確認中…';
  try {
    const wallet = await import(coinWallet.href);
    const { reward } = await wallet.rewardJumpClear(clear, clear.date);
    if (reward) await showClearCoinNotice(wallet, reward);
    else coinStatus.textContent = 'この面の報酬は獲得済みです。';
  } catch {
    coinStatus.textContent = 'ガチャコインを保存できませんでした。';
    coinRetry.onclick = () => void awardClearCoins(clear);
    coinRetry.hidden = false;
  } finally {
    quit.disabled = retry.disabled = false;
  }
}

async function showClearCoinNotice(wallet, reward) {
  try {
    wallet.configureCoinNotice({ workbookId: reward.workbookId, townURL });
    coinNotice ??= await import(new URL('scripts/rewards/coin-notice.js', townURL).href);
    if (!document.hidden) {
      coinNotice.showCoinNotice(reward);
      coinStatus.textContent = '';
      return;
    }
  } catch {
    // The clear reward is already saved even if the toast cannot load.
  }
  coinStatus.textContent = `ガチャコイン +${reward.amount}枚　所持 ${reward.balanceAfter}枚`;
}

function showSetup() {
  coinNotice?.closeCoinNotice();
  titleTools.append(sound);
  plays.hidden = true;
  setup.hidden = false;
  audio.setMusic('TITLE');
  window.scrollTo(0, 0);
  refreshSetup();
}

function canPlay() {
  return game && !busy && !pauseDialog.open;
}

function pause() {
  if (!canPlay()) return;
  cancelAnimationFrame(frame);
  pointer = null;
  if (game.phase === 'charge') {
    game.phase = 'walk';
    game.charge = 0;
    score();
    render();
  }
  showPauseItems();
  pauseDialog.showModal();
  audio.setMusic(null);
}

pauseButton.onclick = pause;
pauseDialog.addEventListener('close', () => {
  if (!canPlay()) return;
  updateRunMusic();
  lastTime = 0;
  frame = requestAnimationFrame(tick);
  plays.focus({ preventScroll: true });
});

function press() {
  if (canPlay()) startCharge(game);
}

function release() {
  if (canPlay() && releaseCharge(game)) audio('jump');
}

for (const target of [jump, cabinet]) {
  target.addEventListener('pointerdown', event => {
    if (!canPlay() || event.button !== 0 || pointer !== null) return;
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
  if (!canPlay()) return;
  if (event.key === 'Escape' && !event.repeat) {
    event.preventDefault();
    pause();
    return;
  }
  if (event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  if (!event.repeat) press();
});
document.addEventListener('keyup', event => {
  if (!canPlay() || event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  release();
});
window.addEventListener('blur', release);
startButton.onclick = start;
retry.onclick = start;
quit.onclick = async () => {
  if (busy) return;
  busy = true;
  setup.inert = true;
  if (game) finishRun();
  try {
    await transitionScreen('return', showSetup);
  } finally {
    busy = false;
    setup.inert = false;
    startButton.focus({ preventScroll: true });
  }
};
reducedMotion.addEventListener('change', () => {
  if (!setup.hidden) drawPreview(performance.now());
});
window.addEventListener('pageshow', event => { if (event.persisted) refreshReturnedSetup(); });
document.addEventListener('visibilitychange', refreshReturnedSetup);
refreshSetup();
audio.setMusic('TITLE');
stage.children[selectedStage].scrollIntoView({ block: 'nearest', inline: 'nearest' });
void loadRewardedClears();
