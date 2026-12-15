import { gameAudio } from '../../common/audio.js';
import { load, save } from '../../common/storage.js';
import { characters } from './characters.js';
import { newJump, releaseCharge, stageCount, startCharge, stepJump, unlocked } from './rules.js';
import { jumpScene } from './scene.js';

const root = document.querySelector('#game');
root.innerHTML = `
  <section class="panel stack" id="setup">
    <p>スペース、または ジャンプボタンを おして はなすと ジャンプ。長めに おすと 高く とべます。</p>
    <div class="actions">
      <label for="stage">ステージ</label><select id="stage"></select>
      <label for="character">キャラ</label><select id="character"></select>
    </div>
    <p class="muted" id="best"></p>
    <div class="actions">
      <button type="button" class="primary" id="start">はじめる</button>
      <button type="button" id="sound"></button>
    </div>
    <p role="status" id="launch-status"></p>
    <details><summary>キャラが ふえる じょうけん</summary><ul id="collection"></ul></details>
  </section>
  <section class="panel stack" id="play" hidden>
    <p class="stats" id="score"></p>
    <div class="cabinet jump-screen" id="screen"></div>
    <div class="actions">
      <button type="button" class="primary" id="jump">ジャンプ</button>
      <button type="button" id="stop">おわる</button>
    </div>
  </section>
  <section class="panel stack" id="result" hidden>
    <h2 id="result-title" tabindex="-1">けっか</h2>
    <p id="summary"></p>
    <div class="actions">
      <button type="button" class="primary" id="again">もういちど</button>
      <button type="button" id="back">ステージを えらぶ</button>
      <a class="button" href="../../">ゲームいちらん</a>
    </div>
  </section>`;

const find = selector => root.querySelector(selector);
const stage = find('#stage');
const character = find('#character');
const jump = find('#jump');
const screen = find('#screen');
const startButton = find('#start');
const plays = find('#play');
const audio = gameAudio(find('#sound'));
let game;
let render;
let frame = 0;
let lastTime = 0;
let busy = false;
let pointer = null;

for (let i = 0; i < stageCount; i++) stage.add(new Option(`ステージ ${i + 1}`, i));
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
  find('#best').textContent = `ステージ ${Number(stage.value) + 1} の じこベスト  ${best()}点`;
}

function score() {
  const value = `スコア ${game.score}　のこり ${game.lives}`;
  if (find('#score').textContent !== value) find('#score').textContent = value;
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
  if (game.phase === 'over') finish('ゲームオーバー');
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
  find('#summary').textContent = `${message}　${points}点　じこベスト ${record}点`;
  find('#result-title').focus();
}

function press() {
  if (game && !busy) startCharge(game);
}

function release() {
  if (game && releaseCharge(game)) audio('jump');
}

for (const target of [jump, screen]) {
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
find('#stop').onclick = () => finish('ここで おわり');
find('#back').onclick = () => {
  find('#result').hidden = true;
  find('#setup').hidden = false;
  showBest();
  stage.focus();
};
stage.onchange = showBest;
showBest();
