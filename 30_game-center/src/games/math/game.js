import { gameAudio } from '../../common/audio.js';
import { mathRecord, recordMath } from '../../common/storage.js';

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
    title: 'たしテン', symbol: '+', mode: 'mode', minTime: 1200,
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
    title: 'ヒク２０', symbol: '−', mode: 'minus', minTime: 2000,
    question({ correct, count, random }) {
      const level = Math.floor(correct / (count === 10 ? 2 : 4));
      const left = Math.max(3, Math.floor(integer(3, 6, random) + random() * level * 7) % 17);
      const right = integer(Math.max(1, left - 9), left - 1, random);
      return { text: `${left} − ${right} = □`, answer: left - right };
    },
  },
  'game-mul-99': {
    title: 'カケ９９', symbol: '×', mode: 'mul99', minTime: 1200,
    question({ random }) {
      const left = integer(1, 9, random);
      const answer = integer(1, 9, random);
      return { text: `${left} × □ = ${left * answer}`, answer };
    },
  },
  'game-mul-1x': {
    title: 'カケ１ｘ', symbol: '×', mode: 'mul1x',
    input: 'number', initialTime: 20000, minTime: 3200, question: product(10, 19),
  },
  'game-mul-9x': {
    title: 'カケ９ｘ', symbol: '×', mode: 'mul9x',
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

const formatTime = millis => (millis / 1000).toFixed(2) + 's';
const formatScore = (value, timed) => value === null ? '—' : timed ? formatTime(value) : `${value} PTS`;
const formatCoinGoal = target => target
  ? `${formatScore(target.value, target.count)} ${target.count ? '以内' : '以上'}` : '—';
const sourceLayout = new URL('../../', import.meta.url).pathname.endsWith('/30_game-center/src/');
const townScripts = new URL(sourceLayout ? '../../../../27_town/src/scripts/' : '../../../town/scripts/', import.meta.url);
let walletModule;

function loadCoinWallet() {
  walletModule ??= import(new URL('gacha-state.js', townScripts).href).catch(() => {
    walletModule = null;
    return null;
  });
  return walletModule;
}

const readyDuration = 1800;
const inputHints = {
  choice: '数字パッドで、□に入る数字を選択。',
  sum: 'たして答えになる数字を選択。',
  number: '数を入力して「OK」を押す。',
};

function mountMathGame() {
  const selection = document.querySelector('#math-selection');
  const modes = selection.querySelector('#modes');
  const modeLabel = count => modes.querySelector(`input[value="${count}"]`).labels[0].textContent.trim();
  selection.querySelector('#fixed-mode-label').textContent = modeLabel(0);
  const startButton = selection.querySelector('#start');
  const root = document.querySelector('#game');
  root.innerHTML = `
    <section class="panel stack math-round" id="round" aria-labelledby="round-title" hidden>
      <header class="round-header">
        <h2 id="round-title" class="math-game-name"></h2>
        <p id="round-mode" lang="en"></p>
      </header>
      <div class="math-play" id="play" hidden>
        <div class="math-stats" id="round-stats">
          <p class="stats" lang="en"><span id="progress-text"></span><span id="time"></span></p>
          <progress id="progress"></progress>
        </div>
        <div class="question-display math-screen">
          <div class="ready-display" id="ready" hidden>
            <p id="ready-title" lang="en" tabindex="-1">READY</p>
          </div>
          <div id="problem" hidden>
            <p class="question-kind math-game-name muted" id="question-kind" hidden></p>
            <p class="equation" id="question" tabindex="-1" aria-describedby="question-kind input-hint"><span></span><span class="math-answer" data-empty aria-live="polite">□</span><span></span></p>
            <p id="input-hint" class="math-input-hint"></p>
          </div>
        </div>
        <p class="feedback math-feedback" id="feedback" role="status" aria-atomic="true">
          <span class="math-feedback-icon" aria-hidden="true"></span><span id="feedback-text"></span>
        </p>
        <div class="keypad math-keypad" id="pad" role="group" aria-label="数字の入力ボタン"></div>
        <div class="math-round-actions">
          <button type="button" id="cancel" lang="en" hidden>BACK</button>
          <button type="button" id="stop" lang="en" hidden>STOP</button>
        </div>
      </div>
      <div class="stack" id="result" hidden>
        <div class="math-screen math-result-screen" lang="en">
          <h2 id="result-title" class="math-feedback" tabindex="-1">
            <span class="math-feedback-icon" aria-hidden="true"></span><span id="result-outcome"></span>
          </h2>
          <p id="result-metric"></p>
          <p id="result-correct"></p>
        </div>
        <dl class="math-record math-result-record">
          <div lang="en"><dt>BEST</dt><dd id="best"></dd></div>
          <div><dt lang="en">COIN GOAL</dt><dd id="result-coin-goal"></dd></div>
        </dl>
        <p id="record-status" class="muted" hidden></p>
        <p id="coin-status" class="math-coin-status" role="status"></p>
        <div class="actions math-menu-actions math-result-actions" id="result-actions">
          <button type="button" id="back" lang="en">BACK</button>
          <button type="button" class="primary" id="again" lang="en">RETRY</button>
        </div>
      </div>
    </section>
    <dialog class="panel stack math-stop-dialog" id="stop-dialog" aria-labelledby="stop-title" aria-describedby="stop-description">
      <h2 id="stop-title" lang="en">STOP?</h2>
      <p id="stop-description">プレイに戻ると、同じ問題から続けられます。</p>
      <div class="actions">
        <button type="button" class="primary" id="resume" lang="en" autofocus>CONTINUE</button>
        <button type="button" id="confirm-stop" lang="en">STOP</button>
      </div>
    </dialog>`;

  const find = selector => root.querySelector(selector);
  const round = find('#round');
  const ready = find('#ready');
  const questionText = find('#question');
  const [questionBefore, answerBox, questionAfter] = questionText.children;
  const questionKind = find('#question-kind');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const progress = find('#progress');
  const progressText = find('#progress-text');
  const timeText = find('#time');
  const feedback = find('#feedback');
  const feedbackText = find('#feedback-text');
  const resultTitle = find('#result-title');
  const resultActions = find('#result-actions');
  const coinStatus = find('#coin-status');
  const stopDialog = find('#stop-dialog');
  const pad = find('#pad');
  const sound = document.querySelector('#sound');
  const soundHome = sound.parentElement;
  const roundActions = find('.math-round-actions');
  const audio = gameAudio(sound, { iconOnly: true });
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
  let pausedAt = null;
  let answerAnimation;
  let reactionAnimation;
  let coinResult;

  for (const digit of digits) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = labels[digit] ?? digit;
    button.dataset.digit = digit;
    if (labels[digit]) button.lang = 'en';
    if (labels[digit] || digit === 0) numberButtons.push(button);
    if (digit === 'submit') submitButton = button;
    button.addEventListener('click', () => input(digit));
    pad.append(button);
  }

  function show(view) {
    const choosing = view === 'setup';
    const waiting = view === 'ready';
    const playing = waiting || view === 'play';
    document.body.classList.toggle('math-playing', playing);
    const soundHost = playing ? roundActions : soundHome;
    if (sound.parentElement !== soundHost) soundHost.prepend(sound);
    selection.hidden = !choosing;
    round.hidden = choosing;
    round.classList.toggle('round-ready', waiting);
    ready.hidden = !waiting;
    find('#round-stats').setAttribute('aria-hidden', String(waiting));
    find('#problem').hidden = view !== 'play';
    find('#play').hidden = !playing;
    find('#result').hidden = view !== 'result';
    find('#cancel').hidden = !waiting;
    find('#stop').hidden = view !== 'play';
  }

  function selectedCount() {
    return game.input === 'sum' ? 0 : Number(modes.querySelector('input:checked').value);
  }

  function showRecords() {
    const limit = selectedCount();
    const mode = modeKey(game, limit);
    selection.querySelector('#setup-best').textContent = formatScore(mathRecord(mode).best, limit);
    const goal = selection.querySelector('#setup-coin-goal');
    goal.textContent = '—';
    void loadCoinWallet().then(wallet => {
      if (mode === modeKey(game, selectedCount())) goal.textContent = formatCoinGoal(wallet?.mathCoinTarget(mode));
    });
  }

  function selectGame(selectedGame) {
    if (game === selectedGame) return;
    const returning = Boolean(game) && selection.hidden;
    game = selectedGame;
    const sumOnly = game.input === 'sum';
    const directions = game === mixGame ? '6種類の問題が出題されます。' : inputHints[game.input ?? 'choice'];
    selection.querySelector('#directions').textContent = directions;
    modes.hidden = sumOnly;
    selection.querySelector('#fixed-mode').hidden = !sumOnly;
    returnToSelection(returning);
  }

  function prepareRound(limit) {
    coinResult = null;
    count = limit;
    const drawQuestion = createQuestionQueue(game, count);
    const firstQuestion = drawQuestion();
    pending = { drawQuestion, firstQuestion };
    reactionAnimation?.cancel();
    delete feedback.dataset.reaction;
    feedbackText.textContent = '';
    updatePad(firstQuestion.game.input, true);
    syncInput(firstQuestion.game.input);
    progressText.textContent = count ? `CORRECT 0 / ${count}` : 'CORRECT 0 · 0 PTS';
    timeText.textContent = count ? 'TIME 0.00s' : 'LEFT 0.0s';
    find('#round-title').textContent = game.title;
    find('#round-mode').textContent = modeLabel(count);
    progress.setAttribute('aria-label', count ? '正解数の進みぐあい' : '残り時間');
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

  function showAnswer(value, wrong = false) {
    const text = value || '□';
    answerBox.toggleAttribute('data-empty', !value);
    answerBox.toggleAttribute('data-wrong', wrong);
    if (answerBox.textContent !== text) answerBox.textContent = text;
    answerBox.style.setProperty('--answer-length', text.length);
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
    if (!state || pausedAt !== null || answerAnimation) return;
    const now = performance.now();
    if (!count && now >= state.deadline) {
      finish('timeout', now);
      return;
    }
    const inputType = state.question.game.input;
    if (inputType === 'number') {
      if (action === 'clear') state.entry = '';
      else if (action === 'delete') state.entry = state.entry.slice(0, -1);
      else if (action === 'submit') {
        if (state.entry) void answer(Number(state.entry), now);
        return;
      } else if (state.entry.length < String(state.question.answer).length + 1) state.entry += action;
    } else if (inputType === 'sum') {
      if (state.selected.has(action)) state.selected.delete(action);
      else state.selected.add(action);
      const total = sum();
      if (total >= state.question.answer) {
        void answer(total, now);
        return;
      }
    } else {
      void answer(action, now);
      return;
    }

    syncInput(inputType);
  }

  async function answer(value, now) {
    const correct = value === state.question.answer;
    const sumGame = state.question.game.input === 'sum';
    cancelAnimationFrame(frame);
    showAnswer(sumGame ? sumExpression() : state.entry || String(value), !correct);
    feedbackText.lang = !correct && sumGame ? 'ja' : 'en';
    feedbackText.textContent = correct ? `${value} · CORRECT!`
      : sumGame ? '合計が目標を超えたよ。' : 'TRY AGAIN';
    audio(correct ? 'correct' : 'wrong');
    showReaction(feedback, correct ? 'correct' : 'wrong');

    let resumedAt = now;
    if (!reducedMotion.matches) {
      const movement = correct ? [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 1, transform: 'scale(1.08)', offset: .35 },
        { opacity: 0, transform: 'scale(1.22)' },
      ] : [
        { opacity: 1, transform: 'translate(0, 0)' },
        { opacity: 1, transform: 'translate(-4px, 0)', offset: .16 },
        { opacity: 1, transform: 'translate(4px, 0)', offset: .32 },
        { opacity: 1, transform: 'translate(-2px, 0)', offset: .47 },
        { opacity: 1, transform: 'translate(0, 0)', offset: .6, easing: 'ease-in' },
        { opacity: 0, transform: 'translate(0, 18px)' },
      ];
      answerAnimation = answerBox.animate(movement, { duration: correct ? 240 : 320, easing: correct ? 'ease-out' : 'linear' });
      try {
        await answerAnimation.finished;
      } catch {
        return;
      }
      answerAnimation = null;
      resumedAt = performance.now();
    }

    if (!correct) {
      state.entry = '';
      state.selected.clear();
      state.penalty += 1000;
      state.deadline += resumedAt - now - 1000;
      syncInput(state.question.game.input);
    } else {
      state.correct++;
      const remaining = Math.max(0, state.deadline - now);
      if (!count) {
        state.points += sumGame
          ? Math.floor(state.correct + remaining / 50) * (2 ** state.selected.size)
          : Math.floor(remaining / 20);
      }
      if (count && state.correct === count) {
        finish('clear', now);
        return;
      }
      nextQuestion();
    }
    // Keep the answer animation out of the measured play time.
    state.started += resumedAt - now;
    tick();
  }

  function showReaction(target, reaction) {
    reactionAnimation?.cancel();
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
  }

  function tick(now = performance.now()) {
    if (!state || pausedAt !== null) return;
    const remaining = Math.max(0, state.deadline - now);
    progressText.textContent = count ? `CORRECT ${state.correct} / ${count}` : `CORRECT ${state.correct} · ${state.points} PTS`;
    progress.max = count || state.duration;
    progress.value = count ? state.correct : remaining;
    timeText.textContent = count
      ? `TIME ${formatTime(Math.max(0, now - state.started) + state.penalty)}`
      : `LEFT ${(remaining / 1000).toFixed(1)}s`;
    if (!count && remaining === 0) finish('timeout', now);
    else frame = requestAnimationFrame(tick);
  }

  function finish(outcome, now) {
    const outcomes = { clear: 'CLEAR!', timeout: 'TIME UP', stopped: 'GAME END' };
    const elapsed = now - state.started + state.penalty;
    const points = count ? elapsed : state.points;
    const key = modeKey(game, count);
    const recordable = count ? state.correct === count : state.points > 0;
    const record = recordable ? recordMath(key, points, Boolean(count)) : mathRecord(key);
    cancelAnimationFrame(frame);
    const stopped = outcome === 'stopped';
    find('#result-outcome').textContent = outcomes[outcome];
    find('#result-metric').textContent = formatScore(points, count);
    find('#result-correct').textContent = `CORRECT ${state.correct}${count ? ` / ${count}` : ''}`;
    find('#best').textContent = formatScore(record.best, count);
    find('#result-coin-goal').textContent = '—';
    coinResult = { mode: key, correct: state.correct, value: points, date: new Date(), recordable };
    const recordStatus = find('#record-status');
    recordStatus.hidden = !stopped;
    recordStatus.textContent = recordable ? '今回の得点は記録の対象です。' : '今回は記録の対象外です。';
    state = null;
    pausedAt = null;
    show('result');
    if (stopDialog.open) stopDialog.close();
    showReaction(resultTitle, outcome === 'clear' ? 'correct' : null);
    resultTitle.focus();
    void showCoinResult(coinResult);
  }

  async function showCoinResult(result, retry = true) {
    resultActions.inert = result.recordable;
    coinStatus.textContent = result.recordable ? 'ガチャコインを確認中…' : '';
    try {
      const wallet = await loadCoinWallet();
      if (coinResult !== result) return;
      find('#result-coin-goal').textContent = formatCoinGoal(wallet?.mathCoinTarget(result.mode));
      if (result.recordable && !wallet) throw new Error('ガチャコインを保存できませんでした。');
      if (!result.recordable || !wallet.qualifiesForMathCoin(result)) {
        coinStatus.textContent = '';
        return;
      }
      const { reward } = await wallet.rewardMathMode(result, result.date);
      if (coinResult === result) {
        coinStatus.textContent = reward
          ? `ガチャコイン +${reward.amount}枚　所持 ${reward.balanceAfter}枚`
          : 'このモードのガチャコインは本日獲得済みです。';
      }
    } catch {
      if (coinResult === result) {
        if (retry) return await showCoinResult(result, false);
        coinStatus.textContent = 'ガチャコインを保存できませんでした。';
      }
    } finally {
      if (coinResult === result) resultActions.inert = false;
    }
  }

  function openStopDialog() {
    if (!state || pausedAt !== null || answerAnimation) return;
    const now = performance.now();
    if (!count && now >= state.deadline) {
      finish('timeout', now);
      return;
    }
    pausedAt = now;
    cancelAnimationFrame(frame);
    stopDialog.showModal();
  }

  function resumeRound() {
    if (!state || pausedAt === null) return;
    const now = performance.now();
    const pause = now - pausedAt;
    state.started += pause;
    state.deadline += pause;
    pausedAt = null;
    stopDialog.close();
    questionText.focus();
    tick(now);
  }

  function returnToSelection(moveFocus = true) {
    clearTimeout(readyTimer);
    cancelAnimationFrame(frame);
    reactionAnimation?.cancel();
    answerAnimation?.cancel();
    answerAnimation = null;
    pending = null;
    state = null;
    coinResult = null;
    pausedAt = null;
    show('setup');
    if (stopDialog.open) stopDialog.close();
    showRecords();
    if (moveFocus) startButton.focus();
  }

  startButton.onclick = () => prepareRound(selectedCount());
  modes.addEventListener('change', showRecords);
  find('#cancel').onclick = () => returnToSelection();
  find('#stop').onclick = openStopDialog;
  find('#resume').onclick = resumeRound;
  find('#confirm-stop').onclick = () => finish('stopped', pausedAt);
  stopDialog.addEventListener('cancel', event => {
    event.preventDefault();
    resumeRound();
  });
  find('#again').onclick = () => prepareRound(count);
  find('#back').onclick = () => returnToSelection();
  document.addEventListener('visibilitychange', scheduleStart);
  document.addEventListener('keydown', event => {
    if (!state || pausedAt !== null || event.altKey || event.ctrlKey || event.metaKey) return;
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
    const option = Array.from(modes.querySelectorAll('input')).find(input => input.value === requestedCount);
    const changedCount = Boolean(option && !option.checked);
    if (option) option.checked = true;
    if (selected !== game) selectGame(selected);
    else if (fromHistory && selection.hidden) returnToSelection();
    else if (changedCount) showRecords();
  };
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
  const title = document.createElement('span');
  title.className = 'math-game-name';
  title.textContent = game.title;
  link.append(symbol, title);
  menu.append(link);
}

const guideDialog = document.querySelector('#guide-dialog');
const guides = guideDialog.querySelectorAll('.guide');
const guideButton = document.querySelector('#guide-open');

function openGuide() {
  if (!guideDialog.open) guideDialog.showModal();
  guideDialog.querySelector('#guide-title').focus();
  guideDialog.scrollTop = 0;
}

function closeGuide() {
  guideDialog.close();
  if ([...guides].some(guide => !guide.hidden && location.hash === '#' + guide.id)) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  guideButton.focus();
}

function syncSelection(fromHistory = false) {
  const params = new URLSearchParams(location.search);
  const requested = params.get('game');
  const selected = Object.hasOwn(choices, requested) ? requested : first;
  for (const link of menu.children) {
    const active = link.dataset.game === selected;
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  const activeGuide = [...guides].find(guide => guide.id === 'guide-' + selected);
  for (const guide of guides) guide.hidden = guide !== activeGuide;
  guideButton.hidden = !activeGuide;
  selectGame(choices[selected], params.get('count'), fromHistory);
  if (activeGuide && location.hash === '#' + activeGuide.id) openGuide();
  else if (guideDialog.open) guideDialog.close();
}

function followSelectionLink(event) {
  const link = event.target.closest('a[data-game], .guide a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.href === location.href) return;
  history.pushState(null, '', link.href);
  syncSelection();
}

menu.addEventListener('click', followSelectionLink);
guideDialog.addEventListener('click', followSelectionLink);
guideButton.addEventListener('click', openGuide);
guideDialog.querySelector('#guide-close').addEventListener('click', closeGuide);
guideDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeGuide();
});
window.addEventListener('popstate', () => syncSelection(true));
syncSelection();
