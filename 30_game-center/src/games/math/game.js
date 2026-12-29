import { gameAudio } from '../../common/audio.js';
import { createRanking } from '../../common/ranking.js';
import { bindPush } from '../../common/input.js';
import { mathGames } from '../../common/math-games.js';
import { load, mathRecord, recordMath, save } from '../../common/storage.js';
import { characters, unlockProgress } from '../game-jump-man/characters.js';
import { createMathWireframe, drawModelThumbnail } from './wireframe.js';
import { buildSteps, modelForMode } from './models.js';
import { mathMusic } from './music.js';

function integer(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function product(min, max) {
  return ({ random }) => {
    const left = integer(min, max, random);
    const right = integer(min, max, random);
    return { text: `${left} × ${right} = □`, answer: left * right };
  };
}

const games = {
  'game-plus-10': {
    ...mathGames['game-plus-10'], symbol: '+', minTime: 1200,
    question({ previous = 0, random }) {
      const first = (previous * 3 + integer(0, 99, random)) % 9 + 1;
      return { text: `${first} + □ = 10`, answer: 10 - first, first };
    },
  },
  'game-plus-single': {
    ...mathGames['game-plus-single'], symbol: '+', input: 'sum', minTime: 2000, timeStep: 200,
    question({ correct, random }) {
      const max = Math.min(45, Math.floor(correct / 3) * 3 + Math.floor(correct / 10) * 12 + 6);
      const min = Math.min(20, Math.floor(correct / 5) + 3);
      const answer = integer(min, max, random);
      return { text: `□ = ${answer}`, answer };
    },
  },
  'game-minus-20': {
    ...mathGames['game-minus-20'], symbol: '−', minTime: 2000,
    question({ correct, count, random }) {
      const level = Math.floor(correct / (count === 10 ? 2 : 4));
      const left = Math.max(3, Math.floor(integer(3, 6, random) + random() * level * 7) % 17);
      const right = integer(Math.max(1, left - 9), left - 1, random);
      return { text: `${left} − ${right} = □`, answer: left - right };
    },
  },
  'game-mul-99': {
    ...mathGames['game-mul-99'], symbol: '×', minTime: 1200,
    question({ random }) {
      const left = integer(1, 9, random);
      const answer = integer(1, 9, random);
      return { text: `${left} × □ = ${left * answer}`, answer };
    },
  },
  'game-mul-1x': {
    ...mathGames['game-mul-1x'], symbol: '×',
    input: 'number', initialTime: 20000, minTime: 3200, question: product(10, 19),
  },
  'game-mul-9x': {
    ...mathGames['game-mul-9x'], symbol: '×',
    input: 'number', initialTime: 30000, minTime: 6200, question: product(91, 99),
  },
};

const mixGame = { ...mathGames.mix, symbol: '✦' };

function createQuestionQueue(selectedGame, count, random = Math.random) {
  const choices = Object.values(games);
  const progress = new Map();
  let round = [];
  let previousGame;

  return () => {
    let game = selectedGame;
    if (game === mixGame) {
      if (!round.length) round = [...choices];
      // Keep the last game of a round from immediately appearing again.
      const candidates = round.filter(choice => choice !== previousGame);
      game = candidates[integer(0, candidates.length - 1, random)];
      round.splice(round.indexOf(game), 1);
    }
    const { correct = 0, previous } = progress.get(game) ?? {};
    const question = game.question({ correct, count, previous, random });
    progress.set(game, { correct: correct + 1, previous: question.first });
    previousGame = game;
    return { ...question, game, duration: answerTime(game, correct) };
  };
}

function answerTime(game, correct) {
  return Math.max(game.minTime, (game.initialTime ?? 10000) - Math.floor(correct / 5) * (game.timeStep ?? 3000));
}

function modeKey(game, count) {
  if (game.input === 'sum') return game.mode;
  return count ? `${game.mode}Sprint-${count}` : `${game.mode}Endress`;
}

const formatTime = millis => (millis / 1000).toFixed(2) + 's';
const formatScore = (value, timed) => value === null ? '—' : timed ? formatTime(value) : `${value} PTS`;
const formatCoinGoal = target => target
  ? `${target.count ? '≤' : '≥'} ${formatScore(target.value, target.count)}` : '—';

function formatStarProgress(label, current, target) {
  const unit = label === 'TIME' ? 's' : '';
  const value = number => number == null ? '—' : `${number.toLocaleString('ja-JP')}${unit}`;
  return `${label} ${value(current)} / ${value(target)}`;
}

function setStars(element, goals) {
  const unlocked = goals.filter(goal => goal.reached).length;
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', `${goals.length}条件中${unlocked}件達成`);
  element.classList.toggle('math-star-pending', goals.length === 1 && unlocked === 0);
  element.textContent = goals.map(goal => goal.reached || goals.length === 1 ? '★' : '☆').join('');
}

function showStarGoals(list, goals) {
  list.replaceChildren(...goals.map(({ label, status, ratio, reached }, index) => {
    const item = document.createElement('li');
    const star = document.createElement('span');
    const details = document.createElement('div');
    const description = document.createElement('span');
    const progress = document.createElement('progress');
    const number = index + 1;
    star.className = 'math-stars';
    if (!reached) star.classList.add('math-star-pending');
    star.textContent = `★${number}`;
    star.setAttribute('role', 'img');
    star.setAttribute('aria-label', `星${number} ${reached ? '達成' : '未達成'}`);
    description.className = 'math-star-status';
    description.lang = 'en';
    description.textContent = status;
    progress.max = 1;
    progress.value = ratio;
    progress.setAttribute('aria-label', `${label}の進捗`);
    progress.setAttribute('aria-valuetext', status);
    details.append(label, description, progress);
    item.append(star, details);
    return item;
  }));
}

const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const townScripts = new URL(sourceLayout ? '../../../../27_town/src/scripts/' : '../../../town/scripts/', import.meta.url);
const townURL = new URL('../', townScripts);
const ranking = createRanking(townURL, 'math');
let walletModule;

function loadCoinWallet() {
  walletModule ??= import(new URL('gacha-state.js', townScripts).href).catch(() => {
    walletModule = null;
    return null;
  });
  return walletModule;
}

function coinClaimedToday(wallet, mode) {
  if (!wallet) return false;
  try {
    return wallet.readGacha(localStorage)?.grants[wallet.localDay()]?.mathModes?.includes(mode) === true;
  } catch {
    return false;
  }
}

const readyDuration = 1800;
const wrongAnswerPenalty = 1000;
const wrongAnswerDuration = 420;
const maxStreakPitchStep = 8;
const inputHints = {
  choice: '数字パッドで、□に入る数字を選択。',
  sum: 'たして答えになる数字を選択。',
  number: '数を入力して「OK」を押す。',
};

function mountMathGame() {
  const selection = document.querySelector('#math-selection');
  const modes = selection.querySelector('#modes');
  const modeInputs = [...modes.querySelectorAll('input')];
  const endlessMode = modeInputs.find(input => input.value === '0');
  let preferredMode = modes.querySelector('input:checked');
  const modeLabel = count => modeInputs.find(input => Number(input.value) === count).labels[0].querySelector('[lang="en"]').textContent;
  const startButton = selection.querySelector('#start');
  const root = document.querySelector('#game');
  root.innerHTML = `
    <section class="panel stack math-round" id="round" aria-labelledby="round-title" hidden>
      <header class="round-header">
        <h2 id="round-title" class="math-game-name"></h2>
        <p id="round-mode" lang="en"></p>
      </header>
      <div class="math-play" id="play" hidden>
        <div class="math-stats">
          <dl class="math-readouts" lang="en">
            <div><dt>CORRECT</dt><dd id="progress-text"></dd></div>
            <div id="score-stat" hidden><dt>PTS</dt><dd id="score"></dd></div>
            <div><dt id="time-label">TIME</dt><dd id="time"></dd></div>
          </dl>
          <progress id="progress"></progress>
        </div>
        <div class="question-display math-screen">
          <canvas class="math-wireframe" id="play-wireframe" aria-hidden="true"></canvas>
          <p class="math-build-count" id="play-build-count" role="status" hidden></p>
          <div class="ready-display" id="ready" hidden>
            <p id="ready-title" lang="en" tabindex="-1">READY</p>
          </div>
          <div class="math-problem-stage">
            <div id="problem" hidden>
              <p class="question-kind math-game-name muted" id="question-kind" hidden></p>
              <p class="equation" id="question" tabindex="-1" aria-describedby="question-kind input-hint"><span></span><span class="math-answer" data-empty aria-live="polite">□</span><span></span></p>
              <p id="input-hint" class="math-input-hint"></p>
            </div>
          </div>
        </div>
        <p class="feedback math-feedback" id="feedback" role="status" aria-atomic="true">
          <span class="math-feedback-icon" aria-hidden="true"></span><span id="feedback-text"></span><span class="math-feedback-penalty" id="feedback-penalty"></span>
        </p>
        <div class="keypad math-keypad" id="pad" role="group" aria-label="数字の入力ボタン"></div>
        <div class="math-round-actions">
          <button type="button" id="stop" lang="en" hidden>QUIT</button>
        </div>
      </div>
      <div class="stack" id="result" hidden>
        <div class="math-screen math-result-screen">
          <div class="math-result-summary" lang="en">
            <h2 id="result-title" class="math-feedback" tabindex="-1">
              <span class="math-feedback-icon" aria-hidden="true"></span><span id="result-outcome"></span>
            </h2>
            <p id="result-metric"></p>
            <p id="result-build-count" lang="ja" hidden></p>
            <p id="result-stars" class="math-stars" lang="ja"></p>
            <figure id="history-chart" class="math-history" lang="ja" hidden>
              <figcaption id="history-delta" lang="en"></figcaption>
              <div class="math-history-scale" aria-hidden="true">
                <span id="history-max"></span>
                <span id="history-min"></span>
              </div>
              <canvas id="history-line" width="360" height="104" role="img"></canvas>
            </figure>
          </div>
          <figure class="math-result-model">
            <div class="math-result-model-preview">
              <canvas class="math-wireframe math-wireframe-result" id="result-wireframe" aria-hidden="true"></canvas>
            </div>
            <figcaption id="result-model-name" hidden></figcaption>
          </figure>
        </div>
        <ol id="result-star-goals" class="math-star-goals" aria-label="結果の★条件"></ol>
        <dl class="math-record" lang="en">
          <div><dt>PLAY</dt><dd id="result-plays"></dd></div>
          <div><dt>HI</dt><dd id="best"></dd></div>
          <div><dt>GACHA <span id="result-coin-claimed" class="math-coin-claimed" role="img" aria-label="本日獲得済み" lang="ja" hidden>✓</span></dt><dd id="result-coin-goal"></dd></div>
        </dl>
        <p id="coin-status" class="math-coin-status" role="status"></p>
        <button type="button" id="coin-retry" lang="ja" hidden>コインを再確認</button>
        <div class="actions math-menu-actions math-result-actions" id="result-actions">
          <button type="button" id="back" lang="en">BACK</button>
          <button type="button" class="primary" id="again" lang="en">RETRY</button>
        </div>
      </div>
    </section>
    <dialog id="star-award" class="panel math-star-award" lang="en" aria-labelledby="star-award-title" aria-describedby="star-award-goal">
      <div class="math-star-award-message" role="status" aria-live="polite" aria-atomic="true">
        <p id="star-award-icon" aria-hidden="true">★</p>
        <h2 id="star-award-title">YOU GOT A STAR</h2>
        <p id="star-award-goal"></p>
      </div>
      <button id="star-award-next" type="button"><span>Touch to Next</span></button>
    </dialog>`;

  const find = selector => root.querySelector(selector);
  const round = find('#round');
  const ready = find('#ready');
  const questionScreen = find('.question-display');
  const problem = find('#problem');
  const questionText = find('#question');
  const [questionBefore, answerBox, questionAfter] = questionText.children;
  const questionKind = find('#question-kind');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const playWireframe = createMathWireframe(find('#play-wireframe'), reducedMotion);
  const resultWireframe = createMathWireframe(find('#result-wireframe'), reducedMotion, { centered: true });
  const playBuildCount = find('#play-build-count');
  const resultBuildCount = find('#result-build-count');
  const catalogButton = document.querySelector('#catalog-open');
  const catalog = document.querySelector('#catalog-dialog');
  const catalogList = catalog.querySelector('#catalog-list');
  const catalogDetail = catalog.querySelector('#catalog-detail');
  const catalogTitle = catalog.querySelector('#catalog-title');
  const catalogHeading = catalog.querySelector('#catalog-heading');
  const catalogMode = catalog.querySelector('#catalog-mode');
  const catalogClose = catalog.querySelector('#catalog-close');
  const catalogGo = catalog.querySelector('#catalog-go');
  const catalogWireframe = createMathWireframe(catalog.querySelector('#catalog-wireframe'), reducedMotion, {
    centered: true, interactive: true,
  });
  const catalogEntries = new Map();
  const unlockedModels = new Set();
  const progress = find('#progress');
  const progressText = find('#progress-text');
  const scoreStat = find('#score-stat');
  const scoreText = find('#score');
  const timeLabel = find('#time-label');
  const timeText = find('#time');
  const feedback = find('#feedback');
  const feedbackText = find('#feedback-text');
  const feedbackPenalty = find('#feedback-penalty');
  const resultTitle = find('#result-title');
  const starAward = find('#star-award');
  const starAwardNext = find('#star-award-next');
  starAward.addEventListener('cancel', event => event.preventDefault());
  const resultModelName = find('#result-model-name');
  const resultActions = find('#result-actions');
  const coinStatus = find('#coin-status');
  const coinRetry = find('#coin-retry');
  const pad = find('#pad');
  const sound = document.querySelector('#sound');
  const soundHome = sound.parentElement;
  const roundActions = find('.math-round-actions');
  const stopButton = find('#stop');
  const audio = gameAudio(sound, { iconOnly: true, music: mathMusic() });
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'clear', 0, 'submit'];
  const labels = { clear: 'CLEAR', submit: 'OK' };
  const numberButtons = [];
  let submitButton;
  let game;
  let pending;
  let state;
  let count;
  let frame = 0;
  let readyTimer;
  let answerHitTimer;
  let answerHit;
  let reactionAnimation;
  let screenShake;
  let coinResult;
  let coinNotice;
  let wireRound;
  let catalogKey;
  let catalogScroll = 0;
  let thumbnailsDrawn = false;

  for (const [id, type] of Object.entries(choices)) {
    const group = document.createElement('section');
    const heading = document.createElement('h3');
    const row = document.createElement('div');
    heading.className = 'math-game-name';
    heading.textContent = type.title;
    row.className = 'math-catalog-row';
    group.append(heading, row);
    for (const limit of type.input === 'sum' ? [0] : [10, 30, 0]) {
      const key = modeKey(type, limit);
      const label = modeLabel(limit);
      const model = modelForMode(type, limit);
      const card = document.createElement('button');
      const thumbnail = document.createElement('canvas');
      const mode = document.createElement('small');
      const name = document.createElement('strong');
      card.type = 'button';
      card.className = 'math-catalog-card';
      card.dataset.mode = key;
      card.setAttribute('aria-label', `${type.title} ${label} LOCKED`);
      thumbnail.width = 144;
      thumbnail.height = 94;
      thumbnail.setAttribute('aria-hidden', 'true');
      mode.lang = 'en';
      mode.textContent = label;
      name.lang = 'en';
      name.textContent = 'LOCKED';
      card.append(thumbnail, mode, name);
      card.onclick = () => {
        catalogKey = key;
        catalogScroll = catalog.scrollTop;
        catalogList.hidden = true;
        catalogDetail.hidden = false;
        showCatalogEntry(key);
        catalog.scrollTop = 0;
        catalogTitle.focus();
      };
      row.append(card);
      catalogEntries.set(key, { id, limit, model, card, thumbnail, name, label, title: type.title });
      if (load(`math:catalog:${key}`, false) === true) unlockModel(key, false);
      else if (limit && mathRecord(key).count > 0) unlockModel(key);
    }
    catalogList.append(group);
  }
  if (load('math:catalog:dog', false) === true) unlockModel(modeKey(games['game-plus-10'], 10));

  function unlockModel(key, persist = true) {
    if (unlockedModels.has(key)) return;
    unlockedModels.add(key);
    const { card, thumbnail, name, label, model, title } = catalogEntries.get(key);
    card.dataset.owned = '';
    card.setAttribute('aria-label', `${title} ${label} ${model.name} 取得済み`);
    name.lang = 'ja';
    name.textContent = model.name;
    if (thumbnailsDrawn) drawModelThumbnail(thumbnail, model, true);
    if (persist) save(`math:catalog:${key}`, true);
  }

  function showCatalogEntry(key) {
    const { model, title, label } = catalogEntries.get(key);
    const unlocked = unlockedModels.has(key);
    catalogHeading.lang = 'ja';
    catalogHeading.textContent = title;
    catalogMode.textContent = label;
    catalogMode.hidden = false;
    catalogClose.setAttribute('aria-label', '詳細を閉じる');
    const name = catalog.querySelector('#catalog-name');
    name.lang = unlocked ? 'ja' : 'en';
    name.textContent = unlocked ? model.name : 'LOCKED';
    const description = catalog.querySelector('#catalog-description');
    description.textContent = unlocked ? model.description : '';
    description.hidden = !unlocked;
    catalog.querySelector('#catalog-hint').hidden = unlocked;
    catalogGo.hidden = unlocked;
    catalog.querySelector('.math-catalog-preview').hidden = !unlocked;
    catalog.querySelector('#catalog-controls').hidden = !unlocked;
    if (unlocked) {
      catalogWireframe.setModel(model);
      catalogWireframe.show(buildSteps);
    }
  }

  function showCatalogList() {
    catalogHeading.lang = 'en';
    catalogHeading.textContent = 'COLLECTION';
    catalogMode.hidden = true;
    catalogClose.setAttribute('aria-label', '図鑑を閉じる');
    catalogDetail.hidden = true;
    catalogList.hidden = false;
  }

  function closeCatalogView() {
    if (catalogDetail.hidden) {
      catalog.close();
      return;
    }
    const { card } = catalogEntries.get(catalogKey);
    catalogKey = undefined;
    showCatalogList();
    card.focus({ preventScroll: true });
    catalog.scrollTop = catalogScroll;
  }

  catalogClose.onclick = closeCatalogView;
  catalog.addEventListener('cancel', event => {
    event.preventDefault();
    closeCatalogView();
  });
  catalogGo.onclick = () => {
    const entry = catalogEntries.get(catalogKey);
    if (!entry || unlockedModels.has(catalogKey)) return;
    const { id, limit } = entry;
    catalog.close();
    const params = new URLSearchParams({ game: id, count: limit });
    const href = `${location.pathname}?${params}`;
    if (href !== location.pathname + location.search + location.hash) history.pushState(null, '', href);
    syncSelection();
    prepareRound(limit);
  };
  catalogButton.onclick = () => {
    catalogKey = undefined;
    showCatalogList();
    if (!thumbnailsDrawn) {
      for (const [key, { thumbnail, model }] of catalogEntries) {
        drawModelThumbnail(thumbnail, model, unlockedModels.has(key));
      }
      thumbnailsDrawn = true;
    }
    catalog.showModal();
    catalog.scrollTop = 0;
    catalogTitle.focus();
  };
  catalog.addEventListener('close', () => {
    catalogKey = undefined;
    if (!selection.hidden) catalogButton.focus();
  });

  function restoreEndlessModels(wallet) {
    for (const [key, { limit }] of catalogEntries) {
      if (limit || unlockedModels.has(key)) continue;
      const goal = wallet?.mathCoinTarget(key)?.value;
      if (goal && mathRecord(key).best >= goal) {
        unlockModel(key);
        if (catalog.open && catalogKey === key) showCatalogEntry(key);
      }
    }
  }

  for (const digit of digits) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = labels[digit] ?? digit;
    button.dataset.digit = digit;
    if (labels[digit]) button.lang = 'en';
    if (labels[digit] || digit === 0) numberButtons.push(button);
    if (digit === 'submit') submitButton = button;
    bindPush(button, () => input(digit));
    pad.append(button);
  }

  function show(view) {
    const choosing = view === 'setup';
    const waiting = view === 'ready';
    const playing = waiting || view === 'play';
    audio.setMusic(choosing ? 'title' : playing ? game.mode : null);
    document.body.classList.toggle('math-playing', playing);
    const soundContainer = playing ? roundActions : soundHome;
    if (sound.parentElement !== soundContainer) {
      if (playing) roundActions.append(sound);
      else soundHome.prepend(sound);
    }
    selection.hidden = !choosing;
    round.hidden = choosing;
    round.classList.toggle('round-ready', waiting);
    ready.hidden = !waiting;
    problem.hidden = view !== 'play';
    problem.parentElement.hidden = problem.hidden;
    find('#play').hidden = !playing;
    find('#result').hidden = view !== 'result';
    stopButton.hidden = !playing;
  }

  function selectedCount() {
    return Number(modes.querySelector('input:checked').value);
  }

  function starGoals(mode, limit, record, goalPoints, modelUnlocked = unlockedModels.has(mode)) {
    const best = record.best ?? 0;
    const reached = modelUnlocked || (limit ? record.count > 0 : Boolean(goalPoints && best >= goalPoints));
    const clear = {
      label: 'CLEAR',
      status: limit
        ? formatStarProgress('PLAY', Math.max(record.count, Number(reached)), 1)
        : formatStarProgress('POINT', best, goalPoints),
      ratio: reached ? 1 : !limit && goalPoints ? Math.min(1, best / goalPoints) : 0,
      reached,
    };
    const charactersForMode = characters.filter(character => character.mode === mode);
    return [clear, ...charactersForMode.map(character => {
      const { current, target, ratio, reached, lower } = unlockProgress(character, record);
      const metric = character.field === 'count' ? 'PLAY' : lower ? 'TIME' : 'POINT';
      return {
        label: `JUMP MAN No.${character.id + 1}`,
        status: formatStarProgress(metric, current, target),
        ratio,
        reached,
      };
    })];
  }

  function showRecords() {
    const limit = selectedCount();
    const mode = modeKey(game, limit);
    const record = mathRecord(mode);
    selection.querySelector('#setup-best').textContent = formatScore(record.best, limit);
    selection.querySelector('#setup-plays').textContent = record.plays.toLocaleString('ja-JP');
    const goal = selection.querySelector('#setup-coin-goal');
    const claimed = selection.querySelector('#setup-coin-claimed');
    goal.textContent = '—';
    claimed.hidden = true;
    showModeStars();
    void loadCoinWallet().then(wallet => {
      restoreEndlessModels(wallet);
      showModeStars(wallet);
      if (mode === modeKey(game, selectedCount())) {
        goal.textContent = formatCoinGoal(wallet?.mathCoinTarget(mode));
        claimed.hidden = !coinClaimedToday(wallet, mode);
      }
    });
  }

  function showModeStars(wallet) {
    const chosen = selectedCount();
    for (const input of modeInputs) {
      if (input.disabled) continue;
      const limit = Number(input.value);
      const mode = modeKey(game, limit);
      const goals = starGoals(mode, limit, mathRecord(mode), wallet?.mathCoinTarget(mode)?.value);
      setStars(input.labels[0].querySelector('.math-stars'), goals);
      if (limit === chosen) showStarGoals(selection.querySelector('#setup-star-goals'), goals);
    }
  }

  function selectGame(selectedGame) {
    if (game === selectedGame) return;
    const returning = Boolean(game) && selection.hidden;
    game = selectedGame;
    const sumOnly = game.input === 'sum';
    for (const input of modeInputs) {
      input.disabled = sumOnly && input !== endlessMode;
      input.labels[0].hidden = input.disabled;
    }
    returnToSelection(returning);
  }

  function prepareRound(limit) {
    coinNotice?.closeCoinNotice();
    coinResult = null;
    count = limit;
    const key = modeKey(game, limit);
    const model = modelForMode(game, limit);
    const newWireRound = {
      value: 0,
      goal: limit,
      key,
      startingRecord: mathRecord(key),
      startingModelUnlocked: unlockedModels.has(key),
    };
    wireRound = newWireRound;
    playWireframe.setModel(model);
    resultWireframe.setModel(model);
    playWireframe.show(0);
    resultWireframe.show(0);
    playBuildCount.hidden = true;
    resultBuildCount.hidden = true;
    if (!limit) {
      void loadCoinWallet().then(wallet => {
        if (wireRound !== newWireRound) return;
        newWireRound.goal = wallet?.mathCoinTarget(key)?.value;
        showBuild(coinResult ? 'result' : 'play');
      });
    }
    const drawQuestion = createQuestionQueue(game, count);
    const firstQuestion = drawQuestion();
    pending = { drawQuestion, firstQuestion };
    reactionAnimation?.cancel();
    delete feedback.dataset.reaction;
    feedbackText.textContent = '';
    feedbackPenalty.textContent = '';
    updatePad(firstQuestion.game.input, true);
    syncInput(firstQuestion.game.input);
    progressText.textContent = count ? `0/${count}` : '0';
    scoreStat.hidden = Boolean(count);
    scoreText.textContent = '0';
    timeLabel.textContent = count ? 'TIME' : 'LEFT';
    timeText.textContent = count ? '0.00s' : `${(firstQuestion.duration / 1000).toFixed(1)}s`;
    progress.max = count || firstQuestion.duration;
    progress.value = count ? 0 : firstQuestion.duration;
    find('#round-title').textContent = game.title;
    find('#round-mode').textContent = modeLabel(count);
    progress.setAttribute('aria-label', count ? '正解数の進みぐあい' : '残り時間');
    show('ready');
    find('#ready-title').focus();
    scheduleStart();
  }

  function showBuild(view, reaction) {
    const { goal, value, key } = wireRound;
    const dancers = !count && goal ? Math.floor(value / goal) : 0;
    const progress = count ? value : value - dancers * (goal ?? 0);
    const level = goal ? Math.min(buildSteps, Math.floor(progress * buildSteps / goal)) : 0;
    if (dancers || level === buildSteps) unlockModel(key);

    const onResult = view === 'result';
    const label = onResult ? resultBuildCount : playBuildCount;
    label.hidden = !dancers;
    if (dancers) {
      const text = `完成 ${dancers}体`;
      if (label.textContent !== text) label.textContent = text;
    }
    (onResult ? resultWireframe : playWireframe).show(level, reaction, dancers);
  }

  function scheduleStart() {
    clearTimeout(readyTimer);
    if (pending && !document.hidden) readyTimer = setTimeout(start, readyDuration);
  }

  function start() {
    const { drawQuestion, firstQuestion } = pending;
    pending = null;
    state = {
      correct: 0, streak: 0, points: 0, penalty: 0, started: performance.now(),
      selected: new Set(), drawQuestion, rankingRun: ranking.start(modeKey(game, count)),
    };
    show('play');
    nextQuestion(firstQuestion);
    questionText.focus();
    tick();
  }

  function nextQuestion(question = state.drawQuestion()) {
    const previousInput = state.question?.game.input;
    state.question = question;
    state.duration = state.question.duration;
    state.deadline = performance.now() + state.duration;
    state.entry = '';
    state.selected.clear();
    const [before, after] = question.text.split('□');
    questionBefore.textContent = before;
    questionAfter.textContent = after;
    questionKind.textContent = state.question.game.title;
    questionKind.hidden = game !== mixGame;
    questionText.setAttribute('aria-describedby', game === mixGame ? 'question-kind input-hint' : 'input-hint');
    const inputType = question.game.input;
    find('#input-hint').textContent = inputHints[inputType ?? 'choice'];
    updatePad(inputType);
    syncInput(inputType);
    if (game === mixGame && state.correct && previousInput !== inputType) questionText.focus();
  }

  function updatePad(inputType, disabled = false) {
    for (const button of numberButtons) button.hidden = inputType !== 'number';
    for (const button of pad.children) button.disabled = disabled;
  }

  function showAnswer(value) {
    const text = value || '□';
    answerBox.toggleAttribute('data-empty', !value);
    if (answerBox.textContent !== text) answerBox.textContent = text;
    answerBox.style.setProperty('--answer-length', text.length);
  }

  function clearAnswerHit() {
    clearTimeout(answerHitTimer);
    answerHit?.remove();
    answerHit = null;
    problem.removeAttribute('data-hit');
  }

  function showAnswerHit(value, { penalty, onFinish } = {}) {
    answerHit = problem.cloneNode(true);
    answerHit.className = 'math-answer-hit';
    answerHit.setAttribute('aria-hidden', 'true');
    answerHit.removeAttribute('id');
    for (const element of answerHit.querySelectorAll('[id]')) element.removeAttribute('id');
    const equation = answerHit.querySelector('.equation');
    equation.removeAttribute('tabindex');
    equation.removeAttribute('aria-describedby');
    const answer = equation.querySelector('.math-answer');
    answer.removeAttribute('aria-live');
    answer.removeAttribute('data-empty');
    answer.textContent = value;
    answer.style.setProperty('--answer-length', value.length);
    if (penalty) {
      answerHit.setAttribute('data-penalty', '');
      const digits = document.createElement('span');
      digits.className = 'math-answer-fragments';
      for (const [index, character] of Array.from(value).entries()) {
        const fragment = document.createElement('span');
        fragment.textContent = character;
        fragment.style.setProperty('--fall-delay', `${index % 4 * 14}ms`);
        fragment.style.setProperty('--fall-direction', index % 2 ? '1' : '-1');
        digits.append(fragment);
      }
      const badge = document.createElement('span');
      badge.className = 'math-answer-penalty';
      badge.textContent = penalty;
      answer.replaceChildren(digits, badge);
    }
    problem.after(answerHit);
    problem.setAttribute('data-hit', '');
    answerHitTimer = setTimeout(() => {
      clearAnswerHit();
      onFinish?.();
    }, penalty ? wrongAnswerDuration : 175);
  }

  function sumExpression() {
    return state ? [...state.selected].join(' + ') : '';
  }

  function syncInput(inputType) {
    questionText.toggleAttribute('data-sum', inputType === 'sum');
    showAnswer(inputType === 'sum' ? sumExpression() : state?.entry);
    const canSubmit = inputType === 'number' && Boolean(state?.entry);
    if (!canSubmit && document.activeElement === submitButton) questionText.focus();
    submitButton.disabled = !canSubmit;
    for (const button of pad.children) {
      if (inputType === 'sum' && !button.hidden) button.setAttribute('aria-pressed', String(state?.selected.has(Number(button.dataset.digit)) ?? false));
      else button.removeAttribute('aria-pressed');
    }
  }

  function sum() {
    return [...state.selected].reduce((total, digit) => total + digit, 0);
  }

  function input(action) {
    if (!state || (count && state.correct === count)) return;
    const now = performance.now();
    if (!count && now >= state.deadline) {
      finishAfterPenalty(now);
      return;
    }
    if (answerHit) clearAnswerHit();
    const inputType = state.question.game.input;
    if (inputType === 'number') {
      if (action === 'clear') state.entry = '';
      else if (action === 'delete') state.entry = state.entry.slice(0, -1);
      else if (action === 'submit') {
        if (state.entry) answer(Number(state.entry), now);
        return;
      } else if (state.entry.length < String(state.question.answer).length + 1) state.entry += action;
    } else if (inputType === 'sum') {
      if (state.selected.has(action)) state.selected.delete(action);
      else state.selected.add(action);
      const total = sum();
      if (total >= state.question.answer) {
        answer(total, now);
        return;
      }
    } else {
      answer(action, now);
      return;
    }

    syncInput(inputType);
  }

  function answer(value, now) {
    const correct = value === state.question.answer;
    const sumGame = state.question.game.input === 'sum';
    const submitted = sumGame ? sumExpression() : state.entry || String(value);
    const penaltySeconds = (wrongAnswerPenalty / 1000).toFixed(1);
    cancelAnimationFrame(frame);
    feedbackText.lang = !correct && sumGame ? 'ja' : 'en';
    feedbackText.textContent = correct ? `${value} · CORRECT!`
      : sumGame ? '合計が目標を超えたよ。' : 'TRY AGAIN';
    feedbackPenalty.textContent = correct ? ''
      : count ? `タイムに ${penaltySeconds} 秒加算` : `残り時間が ${penaltySeconds} 秒減少`;
    state.streak = correct ? state.streak + 1 : 0;
    if (correct) {
      const step = Math.min(state.streak - 1, maxStreakPitchStep);
      const sound = step === maxStreakPitchStep ? 'mathStreakMax' : 'correct';
      audio(sound, 2 ** (step / 16));
    } else {
      audio('mathWrong');
    }
    showReaction(feedback, correct ? 'correct' : 'wrong');

    if (!correct) {
      state.entry = '';
      state.selected.clear();
      state.penalty += wrongAnswerPenalty;
      state.deadline -= wrongAnswerPenalty;
      showAnswerHit(submitted, {
        penalty: `${count ? '+' : '−'}${penaltySeconds}s`,
        onFinish: () => {
          const endedAt = performance.now();
          if (!count && state && endedAt >= state.deadline) finish('timeout', endedAt);
        },
      });
      syncInput(state.question.game.input);
      showBuild('play', 'wrong');
    } else {
      state.correct++;
      const remaining = Math.max(0, state.deadline - now);
      if (!count) {
        state.points += sumGame
          ? Math.floor(state.correct + remaining / 50) * (2 ** state.selected.size)
          : Math.floor(remaining / 20);
        scoreText.textContent = state.points;
      }
      progressText.textContent = count ? `${state.correct}/${count}` : state.correct;
      wireRound.value = count ? state.correct : state.points;
      const cleared = count && state.correct === count;
      showAnswerHit(submitted, { onFinish: cleared ? () => finish('clear', now) : undefined });
      showBuild('play', 'correct');
      if (cleared) return;
      nextQuestion();
    }
    tick();
  }

  function showReaction(target, reaction) {
    reactionAnimation?.cancel();
    screenShake?.cancel();
    if (!reaction) {
      delete target.dataset.reaction;
      return;
    }
    target.dataset.reaction = reaction;
    if (reducedMotion.matches) return;
    const movement = reaction === 'correct'
      ? ['translateY(0)', 'translateY(-4px) scale(1.15)', 'translateY(0)']
      : ['translateX(0)', 'translateX(-3px)', 'translateX(3px)', 'translateX(0)'];
    reactionAnimation = target.querySelector('.math-feedback-icon').animate(
      movement.map(transform => ({ transform })),
      { duration: 240, easing: 'steps(4, end)' },
    );
    if (reaction === 'wrong') {
      screenShake = questionScreen.animate(
        [0, -5, 4, -3, 2, 0].map(offset => ({ transform: `translateX(${offset}px)` })),
        { duration: 210 },
      );
    }
  }

  function tick(now = performance.now()) {
    if (!state) return;
    const remaining = Math.max(0, state.deadline - now);
    progress.max = count || state.duration;
    progress.value = count ? state.correct : remaining;
    const time = count
      ? formatTime(Math.max(0, now - state.started) + state.penalty)
      : `${(remaining / 1000).toFixed(1)}s`;
    if (timeText.textContent !== time) timeText.textContent = time;
    if (!count && remaining === 0) finishAfterPenalty(now);
    else frame = requestAnimationFrame(tick);
  }

  function finishAfterPenalty(now) {
    if (!answerHit?.hasAttribute('data-penalty')) finish('timeout', now);
  }

  function finish(outcome, now) {
    const outcomes = { clear: 'CLEAR!', timeout: 'TIME UP' };
    const elapsed = now - state.started + state.penalty;
    const points = count ? elapsed : state.points;
    const key = modeKey(game, count);
    const recordable = count ? state.correct === count : state.points > 0;
    const record = recordMath(key, points, { timed: Boolean(count), recordable, finished: outcome !== 'stopped' });
    cancelAnimationFrame(frame);
    const result = { mode: key, correct: state.correct, value: points, date: new Date(), recordable };
    if (outcome === 'stopped') {
      if (recordable) void ranking.finish(state.rankingRun, key, points, { correct: state.correct }, find('#result'));
      returnToSelection();
      if (recordable) void showCoinResult(result);
      return;
    }
    find('#result-outcome').textContent = outcomes[outcome];
    resultModelName.hidden = outcome !== 'clear';
    resultModelName.textContent = outcome === 'clear' ? modelForMode(game, count).name : '';
    find('#result-metric').textContent = formatScore(points, count);
    find('#best').textContent = formatScore(record.best, count);
    find('#result-plays').textContent = record.plays.toLocaleString('ja-JP');
    find('#result-coin-goal').textContent = '—';
    find('#result-coin-claimed').hidden = true;
    if (recordable) void ranking.finish(state.rankingRun, key, points, { correct: state.correct }, find('#result'));
    state = null;
    coinResult = result;
    show('result');
    showBuild('result', outcome === 'clear' ? 'complete' : undefined);
    showResultStars(result.mode, wireRound.goal);
    showHistory(record.history);
    showReaction(resultTitle, outcome === 'clear' ? 'correct' : null);
    resultTitle.focus();
    void showCoinResult(coinResult);
  }

  function showResultStars(mode, goalPoints) {
    const goals = starGoals(mode, count, mathRecord(mode), goalPoints);
    setStars(find('#result-stars'), goals);
    showStarGoals(find('#result-star-goals'), goals);
    return goals;
  }

  function showNewStars(result, goals, goalPoints) {
    const { startingRecord, startingModelUnlocked } = wireRound;
    const previous = starGoals(result.mode, count, startingRecord, goalPoints, startingModelUnlocked);
    const earned = goals.filter((goal, index) => goal.reached && !previous[index].reached);
    if (!earned.length) return;

    let index = 0;
    const icon = find('#star-award-icon');
    let animation;
    const showStar = () => {
      const { label } = earned[index];
      find('#star-award-goal').textContent = label;
      animation?.cancel();
      if (!reducedMotion.matches) {
        animation = icon.animate([
          { transform: 'scale(.55)', opacity: .25 },
          { transform: 'scale(1.16)', opacity: 1, offset: .65 },
          { transform: 'scale(1)', opacity: 1 },
        ], { duration: 340, easing: 'ease-out' });
      }
    };

    return new Promise(resolve => {
      starAward.addEventListener('close', () => {
        animation?.cancel();
        starAwardNext.onclick = null;
        if (coinResult === result) resultTitle.focus();
        resolve();
      }, { once: true });
      starAwardNext.onclick = () => {
        index++;
        if (index === earned.length) starAward.close();
        else showStar();
      };
      showStar();
      starAward.showModal();
      starAwardNext.focus();
    });
  }

  function showHistory(history) {
    const chart = find('#history-chart');
    chart.hidden = history.length < 2;
    if (chart.hidden) return;

    const canvas = find('#history-line');
    const title = count ? 'クリアタイムの履歴' : '得点の履歴';
    const change = history.at(-1).points - history.at(-2).points;
    const magnitude = count ? Math.round(Math.abs(change) / 10) * 10 : Math.abs(change);
    const sign = magnitude === 0 ? '' : change > 0 ? '+' : '-';
    const delta = find('#history-delta');
    const improved = count ? change < 0 : change > 0;
    delta.textContent = `${sign}${formatScore(magnitude, count)}`;
    delta.dataset.trend = magnitude === 0 ? 'same' : improved ? 'better' : 'worse';
    const results = history.map(({ play, points }) => `第${play}回 ${formatScore(points, count)}`);
    canvas.setAttribute('aria-label', `${title}。${results.join('、')}`);

    const values = history.map(entry => entry.points);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const formatLimit = value => count ? formatTime(value) : value.toLocaleString('ja-JP');
    find('#history-max').textContent = formatLimit(max);
    find('#history-min').textContent = formatLimit(min);

    const context = canvas.getContext('2d');
    if (!context) return;
    const { width, height } = canvas;
    const inset = 12;
    const coordinates = values.map((value, index) => {
      const x = inset + index / (values.length - 1) * (width - 2 * inset);
      const fraction = min === max ? .5 : (value - min) / (max - min);
      const y = inset + (1 - fraction) * (height - 2 * inset);
      return { x, y };
    });

    context.clearRect(0, 0, width, height);
    const colors = getComputedStyle(canvas);
    context.strokeStyle = colors.getPropertyValue('--crt-light').trim();
    context.lineWidth = 5;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(coordinates[0].x, coordinates[0].y);
    for (const { x, y } of coordinates.slice(1)) context.lineTo(x, y);
    context.stroke();

    const latest = coordinates.at(-1);
    context.fillStyle = colors.getPropertyValue('--crt-amber').trim();
    context.beginPath();
    context.arc(latest.x, latest.y, 8, 0, Math.PI * 2);
    context.fill();
  }

  async function showCoinResult(result, firstCheck = true, starsFinished) {
    if (coinResult === result) {
      resultActions.inert = result.recordable;
      coinRetry.hidden = true;
      coinStatus.textContent = result.recordable ? 'ガチャコインを確認中…' : '';
    }
    try {
      const wallet = await loadCoinWallet();
      if (coinResult === result) {
        const target = wallet?.mathCoinTarget(result.mode);
        find('#result-coin-goal').textContent = formatCoinGoal(target);
        find('#result-coin-claimed').hidden = !coinClaimedToday(wallet, result.mode);
        const goals = showResultStars(result.mode, target?.value);
        if (firstCheck) starsFinished = showNewStars(result, goals, target?.value);
      }
      if (result.recordable && !wallet) throw new Error('ガチャコインを保存できませんでした。');
      if (!result.recordable || !wallet.qualifiesForMathCoin(result)) {
        if (coinResult === result) coinStatus.textContent = '';
        return;
      }
      const { reward } = await wallet.rewardMathMode(result, result.date);
      const claimedToday = coinClaimedToday(wallet, result.mode);
      if (coinResult === result) {
        find('#result-coin-claimed').hidden = !claimedToday;
        coinStatus.textContent = '';
      } else if (!selection.hidden && result.mode === modeKey(game, selectedCount())) {
        selection.querySelector('#setup-coin-claimed').hidden = !claimedToday;
      }
      if (reward) {
        await starsFinished;
        if (!starsFinished || coinResult === result) await showGachaReward(wallet, result, reward);
      }
    } catch {
      if (coinResult !== result && firstCheck) return await showCoinResult(result, false, starsFinished);
      if (coinResult === result) {
        coinStatus.textContent = 'ガチャコインを保存できませんでした。';
        coinRetry.onclick = () => void showCoinResult(result, false, starsFinished);
        coinRetry.hidden = false;
      }
    } finally {
      if (coinResult === result) resultActions.inert = false;
    }
  }

  async function showGachaReward(wallet, result, reward) {
    try {
      wallet.configureCoinNotice({ workbookId: reward.workbookId, townURL });
      coinNotice ??= await import(new URL('rewards/coin-notice.js', townScripts).href);
      if (!document.hidden) {
        coinNotice.showCoinNotice(reward);
        if (coinResult === result) coinStatus.textContent = '';
        return;
      }
    } catch {
      // The coin has already been saved even if the toast cannot load.
    }
    if (coinResult === result) {
      coinStatus.textContent = `ガチャコイン +${reward.amount}枚　所持 ${reward.balanceAfter}枚`;
    }
  }

  function returnToSelection(moveFocus = true) {
    coinNotice?.closeCoinNotice();
    if (starAward.open) starAward.close();
    clearTimeout(readyTimer);
    clearAnswerHit();
    cancelAnimationFrame(frame);
    reactionAnimation?.cancel();
    screenShake?.cancel();
    pending = null;
    state = null;
    coinResult = null;
    wireRound = null;
    show('setup');
    showRecords();
    if (moveFocus) startButton.focus();
  }

  startButton.onclick = () => prepareRound(selectedCount());
  modes.addEventListener('change', event => {
    if (game.input !== 'sum') preferredMode = event.target;
    showRecords();
  });
  stopButton.onclick = () => {
    if (pending) returnToSelection();
    else if (state && (!count || state.correct < count)) finish('stopped', performance.now());
  };
  find('#again').onclick = () => prepareRound(count);
  find('#back').onclick = () => returnToSelection();
  document.addEventListener('visibilitychange', scheduleStart);
  document.addEventListener('keydown', event => {
    if (!state || event.altKey || event.ctrlKey || event.metaKey) return;
    const numberGame = state.question.game.input === 'number';
    let action;
    if (/^[0-9]$/.test(event.key) && (numberGame || event.key !== '0')) action = Number(event.key);
    else if (numberGame && event.key === 'Backspace') action = 'delete';
    else if (numberGame && event.key === 'Escape') action = 'clear';
    else if (numberGame && event.key === 'Enter' && !event.target.closest('button, a')) action = 'submit';
    else return;
    event.preventDefault();
    if (!event.repeat) input(action);
  });

  return (selected, requestedCount, fromHistory) => {
    const requestedMode = modeInputs.find(input => input.value === requestedCount);
    if (requestedMode && selected.input !== 'sum') preferredMode = requestedMode;
    const option = selected.input === 'sum' ? endlessMode : preferredMode;
    const changedCount = !option.checked;
    option.checked = true;
    if (selected !== game) selectGame(selected);
    else if (fromHistory && selection.hidden) returnToSelection();
    else if (changedCount) showRecords();
  };
}

const choices = { ...games, mix: mixGame };
const first = Object.keys(games)[0];
const menu = document.querySelector('#math-games');
const selectGame = mountMathGame();
const guideDialog = document.querySelector('#guide-dialog');
const guides = new Map([...guideDialog.querySelectorAll('.guide')].map(guide => [guide.id, guide]));
const guideButtons = new Map();
let guideOpener;

for (const [id, game] of Object.entries(choices)) {
  const link = document.createElement('a');
  link.className = 'math-option';
  link.dataset.game = id;
  link.href = id === first ? './' : `?game=${id}`;
  const symbol = document.createElement('span');
  symbol.className = 'math-option-symbol';
  symbol.setAttribute('aria-hidden', 'true');
  symbol.textContent = game.symbol;
  const title = document.createElement('span');
  title.className = 'math-game-name';
  title.textContent = game.title;
  link.append(symbol, title);

  const guide = guides.get(`guide-${id}`);
  if (!guide) {
    menu.append(link);
    continue;
  }
  const card = document.createElement('div');
  card.className = 'math-option-with-guide';
  const help = document.createElement('button');
  help.type = 'button';
  help.className = 'math-option-guide';
  help.textContent = '?';
  help.setAttribute('aria-label', `${game.title}の解き方`);
  help.setAttribute('aria-haspopup', 'dialog');
  help.setAttribute('aria-controls', guideDialog.id);
  help.addEventListener('click', () => openGuide(guide, help));
  guideButtons.set(guide.id, help);
  card.append(link, help);
  menu.append(card);
}

function openGuide(guide, opener) {
  for (const section of guides.values()) section.hidden = section !== guide;
  guideOpener = opener;
  if (!guideDialog.open) guideDialog.showModal();
  guideDialog.querySelector('#guide-title').focus();
  guideDialog.scrollTop = 0;
}

function closeGuide() {
  guideDialog.close();
  if (guides.has(location.hash.slice(1))) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  guideOpener?.focus();
}

function syncSelection(fromHistory = false) {
  const params = new URLSearchParams(location.search);
  const requested = params.get('game');
  const selected = Object.hasOwn(choices, requested) ? requested : first;
  for (const link of menu.querySelectorAll('a[data-game]')) {
    const active = link.dataset.game === selected;
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  selectGame(choices[selected], params.get('count'), fromHistory);
  const activeGuide = guides.get(`guide-${selected}`);
  if (activeGuide && location.hash === `#${activeGuide.id}`) openGuide(activeGuide, guideButtons.get(activeGuide.id));
  else if (guideDialog.open) guideDialog.close();
}

function followSelectionLink(event) {
  const link = event.target.closest('a[data-game]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.href === location.href) return;
  history.pushState(null, '', link.href);
  syncSelection();
}

menu.addEventListener('click', followSelectionLink);
guideDialog.addEventListener('click', event => {
  const link = event.target.closest('.guide a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const guide = guides.get(link.hash.slice(1));
  if (!guide) return;
  event.preventDefault();
  openGuide(guide, guideOpener);
});
guideDialog.querySelector('#guide-close').addEventListener('click', closeGuide);
guideDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeGuide();
});
window.addEventListener('popstate', () => syncSelection(true));
syncSelection();
