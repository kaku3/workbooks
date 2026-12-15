import { gameAudio } from './audio.js';
import { mathRecord, recordMath, starsForPlays } from './storage.js';
import { answerTime, games, modeKey } from './math-rules.js';

const formatTime = millis => (millis / 1000).toFixed(2) + '秒';

export function mountMathGame(id) {
  const game = games[id];
  const root = document.querySelector('#game');
  const sumGame = game.input === 'sum';
  const numberGame = game.input === 'number';
  root.innerHTML = `
    <section class="panel stack" id="setup">
      <h2 id="setup-title" tabindex="-1">あそびかた</h2>
      <p>${sumGame ? 'かずを えらんで、めざす かずに ぴったり あわせよう。おなじ かずは 1かい つかえます。' : '□ に はいる かずを こたえよう。'}${numberGame ? ' かずを 入れたら「こたえる」を おします。' : ''}</p>
      <div class="actions" id="modes">
        ${sumGame ? '<button type="button" class="primary" data-count="0">はじめる</button>' : `
          <button type="button" class="primary" data-count="10">10もん</button>
          <button type="button" data-count="30">30もん</button>
          <button type="button" data-count="0">エンドレス</button>`}
      </div>
      <p class="muted" id="records"></p>
    </section>
    <section class="panel stack" id="play" hidden>
      <p class="stats"><span id="progress-text"></span><span id="time"></span></p>
      <progress id="progress" aria-label="プレイのしんちょく"></progress>
      <p class="equation" id="question" tabindex="-1"></p>
      <p id="entered" class="muted" hidden></p>
      <p class="feedback" id="feedback" role="status"></p>
      <div class="keypad" id="pad" aria-label="すうじのボタン"></div>
      <button type="button" id="stop">おわる</button>
    </section>
    <section class="panel stack" id="result" hidden>
      <h2 id="result-title" tabindex="-1">けっか</h2>
      <p id="summary"></p>
      <p id="best"></p>
      <div class="actions">
        <button type="button" class="primary" id="again">もういちど</button>
        <button type="button" id="back">${sumGame ? 'あそびかたへ' : 'モードをえらぶ'}</button>
        <a class="button" href="../../">ゲームいちらん</a>
      </div>
    </section>
    <div class="actions panel"><button type="button" id="sound"></button></div>`;

  const find = selector => root.querySelector(selector);
  const questionText = find('#question');
  const progress = find('#progress');
  const progressText = find('#progress-text');
  const timeText = find('#time');
  const feedback = find('#feedback');
  const pad = find('#pad');
  const entered = find('#entered');
  const audio = gameAudio(find('#sound'));
  const digits = numberGame ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 'clear', 0, 'submit'] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const labels = { clear: 'けす', submit: 'こたえる' };
  let state;
  let count;
  let frame = 0;

  for (const digit of digits) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = labels[digit] ?? digit;
    button.dataset.digit = digit;
    if (sumGame) button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => input(digit));
    pad.append(button);
  }

  function show(panel) {
    for (const id of ['setup', 'play', 'result']) find('#' + id).hidden = id !== panel;
  }

  function showRecords() {
    const modes = sumGame ? [0] : [10, 30, 0];
    const stars = modes.reduce((total, limit) => total + starsForPlays(mathRecord(modeKey(game, limit)).today), 0);
    find('#records').textContent = `きょうの ★ ${stars}`;
  }

  function start(limit) {
    cancelAnimationFrame(frame);
    count = limit;
    state = { correct: 0, points: 0, penalty: 0, started: performance.now(), selected: new Set(), entry: '' };
    show('play');
    feedback.textContent = '';
    nextQuestion();
    questionText.focus();
    tick();
  }

  function nextQuestion() {
    state.question = game.question({
      count, correct: state.correct, previous: state.question?.first, random: Math.random,
    });
    state.duration = answerTime(game, state.correct);
    state.deadline = performance.now() + state.duration;
    state.entry = '';
    state.selected.clear();
    questionText.textContent = state.question.text;
    showEntered();
  }

  function showEntered() {
    entered.hidden = !numberGame && !sumGame;
    if (numberGame) entered.textContent = `いれた かず  ${state.entry || '—'}`;
    if (sumGame) {
      const values = [...state.selected];
      entered.textContent = values.length ? values.join(' + ') + ' = ' + sum() : 'えらんだ かず  —';
      for (const button of pad.children) button.setAttribute('aria-pressed', String(state.selected.has(Number(button.dataset.digit))));
    }
  }

  function sum() {
    return [...state.selected].reduce((total, digit) => total + digit, 0);
  }

  function input(action) {
    if (!state) return;
    const now = performance.now();
    if (!count && now >= state.deadline) {
      finish('じかん いっぱい', now);
      return;
    }
    if (numberGame) {
      if (action === 'clear') state.entry = '';
      else if (action === 'delete') state.entry = state.entry.slice(0, -1);
      else if (action === 'submit') {
        if (state.entry) answer(Number(state.entry), now);
      } else if (state.entry.length < String(state.question.answer).length + 1) state.entry += action;
    } else if (sumGame) {
      if (state.selected.has(action)) state.selected.delete(action);
      else state.selected.add(action);
      const total = sum();
      if (total >= state.question.answer) answer(total, now);
    } else answer(action, now);

    if (state) showEntered();
  }

  function answer(value, now) {
    const correct = value === state.question.answer;
    feedback.dataset.error = String(!correct);
    feedback.textContent = correct ? `○ ${value}、せいかい！`
      : sumGame ? '× おおすぎたよ。もういちど。' : '× もういちど かんがえよう。';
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
    progressText.textContent = count ? `せいかい ${state.correct} / ${count}` : `せいかい ${state.correct}　${state.points} 点`;
    progress.max = count || state.duration;
    progress.value = count ? state.correct : remaining;
    timeText.textContent = count ? formatTime(Math.max(0, now - state.started) + state.penalty) : (remaining / 1000).toFixed(1) + '秒';
    if (!count && remaining === 0) finish('じかん いっぱい', now);
    else frame = requestAnimationFrame(tick);
  }

  function finish(message, now = performance.now()) {
    const elapsed = now - state.started + state.penalty;
    const points = count ? elapsed : state.points;
    const key = modeKey(game, count);
    const completed = count ? state.correct === count : state.points > 0;
    const record = completed ? recordMath(key, points, Boolean(count)) : mathRecord(key);
    cancelAnimationFrame(frame);
    find('#summary').textContent = `${message}　せいかい ${state.correct}もん　${count ? formatTime(elapsed) : points + '点'}`;
    const best = record.best === null ? '—' : count ? formatTime(record.best) : record.best + '点';
    find('#best').textContent = `じこベスト ${best}　きょうの ★ ${starsForPlays(record.today)}`;
    state = null;
    show('result');
    find('#result-title').focus();
  }

  find('#modes').addEventListener('click', event => {
    const button = event.target.closest('[data-count]');
    if (button) start(Number(button.dataset.count));
  });
  find('#stop').onclick = () => finish('ここで おわり');
  find('#again').onclick = () => start(count);
  find('#back').onclick = () => {
    show('setup');
    showRecords();
    find('#setup-title').focus();
  };
  document.addEventListener('keydown', event => {
    if (!state || event.altKey || event.ctrlKey || event.metaKey) return;
    let action;
    if (/^[0-9]$/.test(event.key) && (numberGame || event.key !== '0')) action = Number(event.key);
    else if (numberGame && event.key === 'Backspace') action = 'delete';
    else if (numberGame && event.key === 'Escape') action = 'clear';
    else if (numberGame && event.key === 'Enter' && !event.target.closest('button, a')) action = 'submit';
    else return;
    event.preventDefault();
    if (!event.repeat) input(action);
  });

  showRecords();
}
