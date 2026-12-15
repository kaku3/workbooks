import { gameAudio } from '../../common/audio.js';
import { mathRecord, recordMath, starsForPlays } from '../../common/storage.js';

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
    title: 'たして１０', symbol: '+', mode: 'mode', minTime: 1200,
    question({ previous = 0, random }) {
      const first = (previous * 3 + integer(0, 99, random)) % 9 + 1;
      return { text: `${first} + □ = 10`, answer: 10 - first, first };
    },
  },
  'game-plus-single': {
    title: 'ヒトケタス', symbol: '+', mode: 'modeSingle', input: 'sum', minTime: 2000, timeStep: 200,
    question({ correct, random }) {
      const max = Math.min(45, Math.floor(correct / 3) * 3 + Math.floor(correct / 10) * 12 + 6);
      const min = Math.min(20, Math.floor(correct / 5) + 3);
      const answer = integer(min, max, random);
      return { text: `□ = ${answer}`, answer };
    },
  },
  'game-minus-20': {
    title: 'ひきざん２０', symbol: '−', mode: 'minus', minTime: 2000,
    question({ correct, count, random }) {
      const level = Math.floor(correct / (count === 10 ? 2 : 4));
      const left = Math.max(3, Math.floor(integer(3, 6, random) + random() * level * 7) % 17);
      const right = integer(Math.max(1, left - 9), left - 1, random);
      return { text: `${left} − ${right} = □`, answer: left - right };
    },
  },
  'game-mul-99': {
    title: 'かけざん９９', symbol: '×', mode: 'mul99', minTime: 1200,
    question({ random }) {
      const left = integer(1, 9, random);
      const answer = integer(1, 9, random);
      return { text: `${left} × □ = ${left * answer}`, answer };
    },
  },
  'game-mul-1x': {
    title: 'かけざん１ｘ', symbol: '×', mode: 'mul1x',
    input: 'number', initialTime: 20000, minTime: 3200, question: product(10, 19),
  },
  'game-mul-9x': {
    title: 'かけざん９ｘ', symbol: '×', mode: 'mul9x',
    input: 'number', initialTime: 30000, minTime: 6200, question: product(91, 99),
  },
};

const mixGame = { title: 'ミックス', symbol: '✦', mode: 'mix' };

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

const formatTime = millis => (millis / 1000).toFixed(2) + '秒';
const readyDuration = 1800;

function mountMathGame() {
  const selection = document.querySelector('#math-selection');
  const modes = selection.querySelector('#modes');
  const root = document.querySelector('#game');
  root.innerHTML = `
    <section class="panel stack" id="setup">
      <h2 lang="en">HOW TO PLAY</h2>
      <p id="directions"></p>
      <p class="muted" id="records"></p>
    </section>
    <section class="panel stack math-round" id="round" aria-labelledby="round-title" hidden>
      <header class="round-header">
        <h2 id="round-title"></h2>
        <p class="muted" id="round-mode"></p>
      </header>
      <div class="stack" id="play" hidden>
        <p class="stats"><span id="progress-text"></span><span id="time"></span></p>
        <progress id="progress" aria-label="プレイの進捗"></progress>
        <div class="question-display">
          <p class="question-kind muted" id="question-kind" hidden></p>
          <p class="equation" id="question" tabindex="-1"></p>
          <div class="ready-display" id="ready" hidden>
            <p id="ready-title" lang="en" tabindex="-1">READY ...</p>
            <p>まもなく開始します。</p>
          </div>
          <div class="question-noise" aria-hidden="true"></div>
        </div>
        <p id="entered" class="muted" hidden></p>
        <p class="feedback" id="feedback" role="status"></p>
        <div class="keypad" id="pad" aria-label="数字の入力ボタン"></div>
        <button type="button" id="cancel" hidden>設定に戻る</button>
        <button type="button" id="stop">終了</button>
      </div>
      <div class="stack" id="result" hidden>
        <h2 id="result-title" tabindex="-1">結果</h2>
        <p id="summary"></p>
        <p id="best"></p>
        <div class="actions">
          <button type="button" class="primary" id="again">もう一度</button>
          <button type="button" id="back">設定に戻る</button>
        </div>
      </div>
    </section>`;

  const find = selector => root.querySelector(selector);
  const round = find('#round');
  const ready = find('#ready');
  const questionText = find('#question');
  const questionKind = find('#question-kind');
  const noise = find('.question-noise');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const progress = find('#progress');
  const progressText = find('#progress-text');
  const timeText = find('#time');
  const feedback = find('#feedback');
  const pad = find('#pad');
  const entered = find('#entered');
  const audio = gameAudio(document.querySelector('#sound'), { iconOnly: true });
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'clear', 0, 'submit'];
  const labels = { clear: '消去', submit: '回答' };
  const numberButtons = [];
  let game;
  let pending;
  let state;
  let count;
  let frame = 0;
  let readyTimer;

  for (const digit of digits) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = labels[digit] ?? digit;
    button.dataset.digit = digit;
    if (labels[digit] || digit === 0) numberButtons.push(button);
    button.addEventListener('click', () => input(digit));
    pad.append(button);
  }

  function show(view) {
    const choosing = view === 'setup';
    const waiting = view === 'ready';
    selection.hidden = !choosing;
    find('#setup').hidden = !choosing;
    round.hidden = choosing;
    round.classList.toggle('round-enter', waiting);
    ready.hidden = !waiting;
    find('#play').hidden = !waiting && view !== 'play';
    find('#result').hidden = view !== 'result';
    find('#cancel').hidden = !waiting;
    find('#stop').hidden = waiting;
  }

  function showRecords() {
    const modes = game.input === 'sum' ? [0] : [10, 30, 0];
    const stars = modes.reduce((total, limit) => total + starsForPlays(mathRecord(modeKey(game, limit)).today), 0);
    find('#records').textContent = `今日の ★ ${stars}`;
  }

  function selectGame(selectedGame) {
    if (game === selectedGame) return;
    const returning = Boolean(game) && selection.hidden;
    clearTimeout(readyTimer);
    cancelAnimationFrame(frame);
    pending = null;
    state = null;
    game = selectedGame;
    const sumOnly = game.input === 'sum';
    const directions = game === mixGame
      ? '6種類の問題が出題されます。ヒトケタスでは、数字を選んで合計を目標の数に合わせてください。'
      : sumOnly ? '数字を選び、合計を目標の数に合わせてください。同じ数字は1回だけ使えます。'
      : game.input === 'number' ? '□に入る数を入力し、「回答」を押してください。'
      : '□に入る数を選んでください。';
    find('#directions').textContent = directions;
    modes.hidden = sumOnly;
    questionKind.hidden = game !== mixGame;
    show('setup');
    showRecords();
    if (returning) selection.focus();
  }

  function prepareRound(limit) {
    count = limit;
    const drawQuestion = createQuestionQueue(game, count);
    const firstQuestion = drawQuestion();
    pending = { drawQuestion, firstQuestion };
    const inputType = firstQuestion.game.input;
    questionText.textContent = '';
    questionKind.textContent = '';
    feedback.textContent = '';
    timeText.textContent = '—';
    progressText.textContent = count ? `正解 0 / ${count}` : '正解 0　0点';
    progress.max = count || firstQuestion.duration;
    progress.value = 0;
    updatePad(inputType, true);
    showEntered(inputType);
    find('#round-title').textContent = game.title;
    find('#round-mode').textContent = count ? `${count}問` : 'エンドレス';
    show('ready');
    find('#ready-title').focus();
    scheduleStart();
  }

  function scheduleStart() {
    clearTimeout(readyTimer);
    if (pending && !document.hidden) readyTimer = setTimeout(start, readyDuration);
  }

  function start() {
    const { drawQuestion, firstQuestion } = pending;
    pending = null;
    state = {
      correct: 0, points: 0, penalty: 0, started: performance.now(),
      selected: new Set(), drawQuestion,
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
    questionText.textContent = state.question.text;
    questionKind.textContent = state.question.game.title;
    const inputType = question.game.input;
    updatePad(inputType);
    if (game === mixGame && state.correct && previousInput !== inputType) questionText.focus();
    showEntered(inputType);
    if (!reducedMotion.matches) {
      for (const animation of noise.getAnimations()) animation.cancel();
      noise.animate([
        { opacity: .58, transform: 'translateY(-65%)' },
        { opacity: .42, transform: 'translateY(-5%)', offset: .48 },
        { opacity: 0, transform: 'translateY(70%)' },
      ], { duration: 210, easing: 'steps(7, end)' });
    }
  }

  function updatePad(inputType, disabled = false) {
    for (const button of numberButtons) button.hidden = inputType !== 'number';
    for (const button of pad.children) button.disabled = disabled;
  }

  function showEntered(inputType) {
    entered.hidden = !inputType;
    if (inputType === 'number') entered.textContent = `入力した数　${state?.entry || '—'}`;
    if (inputType === 'sum') {
      const values = [...(state?.selected ?? [])];
      entered.textContent = values.length ? values.join(' + ') + ' = ' + sum() : '選んだ数　—';
    }
    for (const button of pad.children) {
      if (inputType === 'sum' && !button.hidden) button.setAttribute('aria-pressed', String(state?.selected.has(Number(button.dataset.digit)) ?? false));
      else button.removeAttribute('aria-pressed');
    }
  }

  function sum() {
    return [...state.selected].reduce((total, digit) => total + digit, 0);
  }

  function input(action) {
    if (!state) return;
    const now = performance.now();
    if (!count && now >= state.deadline) {
      finish('時間切れ', now);
      return;
    }
    const inputType = state.question.game.input;
    if (inputType === 'number') {
      if (action === 'clear') state.entry = '';
      else if (action === 'delete') state.entry = state.entry.slice(0, -1);
      else if (action === 'submit') {
        if (state.entry) answer(Number(state.entry), now);
      } else if (state.entry.length < String(state.question.answer).length + 1) state.entry += action;
    } else if (inputType === 'sum') {
      if (state.selected.has(action)) state.selected.delete(action);
      else state.selected.add(action);
      const total = sum();
      if (total >= state.question.answer) answer(total, now);
    } else answer(action, now);

    if (state) showEntered(state.question.game.input);
  }

  function answer(value, now) {
    const correct = value === state.question.answer;
    const sumGame = state.question.game.input === 'sum';
    feedback.dataset.error = String(!correct);
    feedback.textContent = correct ? `○ ${value}、正解！`
      : sumGame ? '× 合計が目標の数を超えています。' : '× もう一度考えてください。';
    audio(correct ? 'correct' : 'wrong');
    if (!correct) {
      state.entry = '';
      state.selected.clear();
      state.penalty += 1000;
      state.deadline -= 1000;
      return;
    }
    state.correct++;
    const remaining = Math.max(0, state.deadline - now);
    if (!count) {
      state.points += sumGame
        ? Math.floor(state.correct + remaining / 50) * (2 ** state.selected.size)
        : Math.floor(remaining / 20);
    }
    if (count && state.correct === count) finish('クリア！', now);
    else nextQuestion();
  }

  function tick(now = performance.now()) {
    if (!state) return;
    const remaining = Math.max(0, state.deadline - now);
    progressText.textContent = count ? `正解 ${state.correct} / ${count}` : `正解 ${state.correct}　${state.points}点`;
    progress.max = count || state.duration;
    progress.value = count ? state.correct : remaining;
    timeText.textContent = count ? formatTime(Math.max(0, now - state.started) + state.penalty) : (remaining / 1000).toFixed(1) + '秒';
    if (!count && remaining === 0) finish('時間切れ', now);
    else frame = requestAnimationFrame(tick);
  }

  function finish(message, now = performance.now()) {
    const elapsed = now - state.started + state.penalty;
    const points = count ? elapsed : state.points;
    const key = modeKey(game, count);
    const completed = count ? state.correct === count : state.points > 0;
    const record = completed ? recordMath(key, points, Boolean(count)) : mathRecord(key);
    cancelAnimationFrame(frame);
    find('#summary').textContent = `${message}　正解 ${state.correct}問　${count ? formatTime(elapsed) : points + '点'}`;
    const best = record.best === null ? '—' : count ? formatTime(record.best) : record.best + '点';
    find('#best').textContent = `自己ベスト ${best}　今日の ★ ${starsForPlays(record.today)}`;
    state = null;
    show('result');
    find('#result-title').focus();
  }

  function returnToSelection() {
    clearTimeout(readyTimer);
    pending = null;
    show('setup');
    showRecords();
    selection.focus();
  }

  selection.querySelector('#start').onclick = () => {
    prepareRound(game.input === 'sum' ? 0 : Number(modes.querySelector('input:checked').value));
  };
  find('#cancel').onclick = returnToSelection;
  find('#stop').onclick = () => finish('プレイ終了');
  find('#again').onclick = () => prepareRound(count);
  find('#back').onclick = returnToSelection;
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

  return selectGame;
}

const choices = { ...games, mix: mixGame };
const first = Object.keys(games)[0];
const menu = document.querySelector('#math-games');
const selectGame = mountMathGame();

for (const [id, game] of Object.entries(choices)) {
  const link = document.createElement('a');
  link.className = 'math-option';
  link.dataset.game = id;
  link.href = id === first ? './' : `?game=${id}`;
  const symbol = document.createElement('span');
  symbol.className = 'math-option-symbol';
  symbol.setAttribute('aria-hidden', 'true');
  symbol.textContent = game.symbol;
  link.append(symbol, game.title);
  menu.append(link);
}

const guides = document.querySelectorAll('details.guide');

function syncSelection() {
  const requested = new URLSearchParams(location.search).get('game');
  const selected = Object.hasOwn(choices, requested) ? requested : first;
  for (const link of menu.children) {
    const active = link.dataset.game === selected;
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  for (const guide of guides) {
    guide.hidden = guide.id !== 'guide-' + selected;
    guide.open = !guide.hidden && location.hash === '#' + guide.id;
  }
  selectGame(choices[selected]);
}

menu.closest('section').addEventListener('click', event => {
  const link = event.target.closest('a[data-game], .guide a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.href === location.href) return;
  history.pushState(null, '', link.href);
  syncSelection();
  if (link.hash) document.getElementById(link.hash.slice(1))?.querySelector('summary').focus();
});
window.addEventListener('popstate', syncSelection);
syncSelection();
