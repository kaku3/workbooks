import { gameAudio } from '../../common/audio.js';
import { load, save } from '../../common/storage.js';
import { characters } from './characters.js';
import { HEIGHT, WIDTH, newJump, releaseCharge, stageCount, startCharge, stepJump, unlocked } from './rules.js';
import { jumpFramePosition, jumpScene } from './scene.js';

const root = document.querySelector('#game');
root.innerHTML = `
  <section class="panel stack" id="setup">
    <h2 lang="en">HOW TO PLAY</h2>
    <p>スペースキーか「JUMP」を押して、はなすとジャンプ。長く押すほど高くとべます。</p>
    <div class="arcade-fields">
      <label><span lang="en">STAGE</span><select id="stage" lang="en"></select></label>
      <label><span lang="en">CHARACTER</span><select id="character" lang="en"></select></label>
    </div>
    <p class="arcade-hud" id="best" lang="en"></p>
    <div class="actions">
      <button type="button" class="primary" id="start" lang="en">START</button>
    </div>
    <p role="status" id="launch-status"></p>
    <details class="arcade-help"><summary>キャラが ふえる じょうけん</summary><ul id="collection"></ul></details>
  </section>
  <section class="panel stack" id="play" hidden>
    <p class="arcade-hud" id="score" lang="en"></p>
    <div class="cabinet jump-screen">
      <div class="jump-display">
        <div id="screen"></div>
        <div class="jump-praise" id="praise" lang="en" role="status" aria-atomic="true">
          <strong id="praise-rank"></strong>
          <span id="praise-combo" hidden></span>
        </div>
      </div>
    </div>
    <div class="actions arcade-play-actions">
      <button type="button" id="stop" lang="en">STOP</button>
      <button type="button" class="primary" id="jump" lang="en">JUMP</button>
    </div>
  </section>
  <section class="panel stack" id="result" hidden>
    <h2 id="result-title" tabindex="-1" lang="en"></h2>
    <div class="arcade-result-display" lang="en">
      <p id="summary"></p>
      <p id="result-best"></p>
    </div>
    <div class="actions arcade-play-actions">
      <a class="button" href="../../" lang="en">EXIT</a>
      <div class="actions">
        <button type="button" id="back" lang="en">BACK</button>
        <button type="button" class="primary" id="again" lang="en">RETRY</button>
      </div>
    </div>
  </section>`;

const find = selector => root.querySelector(selector);
const stage = find('#stage');
const character = find('#character');
const jump = find('#jump');
const screen = find('#screen');
const praise = find('#praise');
const praiseRank = find('#praise-rank');
const praiseCombo = find('#praise-combo');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const startButton = find('#start');
const plays = find('#play');
const audio = gameAudio(document.querySelector('#sound'), { iconOnly: true });
let game;
let render;
let frame = 0;
let lastTime = 0;
let busy = false;
let pointer = null;
let displayedPraise = null;

new ResizeObserver(([{ contentRect }]) => {
  praise.style.setProperty('--praise-edge', `${contentRect.width / 2 + 4}px`);
  praise.style.setProperty('--praise-min-top', `${contentRect.height + 4}px`);
}).observe(praise);

for (let i = 0; i < stageCount; i++) stage.add(new Option(`STAGE ${i + 1}`, i));
for (const entry of characters) {
  const available = unlocked(entry);
  if (available) character.add(new Option(entry.name, entry.id));
  const row = document.createElement('li');
  row.textContent = `${entry.name}  ${available ? '✓ あそべる' : entry.condition}`;
  find('#collection').append(row);
}

function best() {
  const value = load('jump:stage:' + stage.value, 0);
  return Number.isFinite(value) ? value : 0;
}

function showBest() {
  find('#best').textContent = `BEST ${best()} PTS`;
}

function score() {
  const value = `SCORE ${game.score} · LEFT ${game.lives}`;
  if (find('#score').textContent !== value) find('#score').textContent = value;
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

async function start() {
  if (busy || game) return;
  busy = true;
  pointer = null;
  startButton.disabled = true;
  find('#again').disabled = true;
  find('#launch-status').textContent = 'ゲームを よみこんでいます。';
  try {
    game = newJump(Number(stage.value), Number(character.value));
    render ??= await jumpScene(screen, () => game);
    find('#setup').hidden = find('#result').hidden = true;
    plays.hidden = false;
    score();
    render();
    lastTime = 0;
    frame = requestAnimationFrame(tick);
    jump.focus();
  } catch {
    game = null;
    find('#result').hidden = true;
    find('#setup').hidden = false;
    find('#launch-status').textContent = 'ゲーム画面を 表示できませんでした。';
  } finally {
    busy = false;
    startButton.disabled = false;
    find('#again').disabled = false;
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
  render();
  if (game.phase === 'over') finish('GAME OVER');
  else frame = requestAnimationFrame(tick);
}

function finish(message) {
  if (!game || busy) return;
  cancelAnimationFrame(frame);
  const points = game.score;
  const record = Math.max(points, best());
  if (points > best()) save('jump:stage:' + stage.value, record);
  game = null;
  pointer = null;
  plays.hidden = true;
  find('#result').hidden = false;
  find('#result-title').textContent = message;
  find('#summary').textContent = `${points} PTS`;
  find('#result-best').textContent = `BEST ${record} PTS`;
  find('#result-title').focus();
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
  if (!game || event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  if (!event.repeat) press();
});
document.addEventListener('keyup', event => {
  if (!game || event.code !== 'Space' || event.target.closest('a, button:not(#jump), select')) return;
  event.preventDefault();
  release();
});
window.addEventListener('blur', release);
startButton.onclick = start;
find('#again').onclick = start;
find('#stop').onclick = () => finish('GAME END');
find('#back').onclick = () => {
  find('#result').hidden = true;
  find('#setup').hidden = false;
  showBest();
  stage.focus();
};
stage.onchange = showBest;
showBest();
