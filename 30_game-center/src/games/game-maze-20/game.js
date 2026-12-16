import { gameAudio } from '../../common/audio.js';
import { load, save } from '../../common/storage.js';
import { buy, directions, enterFloor, heal, items, move, newSave, open, price, TILE, validSave } from './rules.js';
import { mazeScene } from './scene.js';

const root = document.querySelector('#game');
root.innerHTML = `
  <section class="panel stack" id="setup">
    <h2 id="setup-title" tabindex="-1" lang="en">HOW TO PLAY</h2>
    <p>矢じるしで いどう。金のかぎを ひろい、とびらの マスで「OPEN」を おすと、つぎの かいへ。つるはしが あれば かべを こわせます。</p>
    <p>銀のかぎは たからばこに つかいます。あるくと たいりょくが へるので、くすりで かいふくできます。</p>
    <div class="actions">
      <button class="primary" id="start" type="button" lang="en">START</button>
      <button id="resume" type="button" lang="en" hidden>CONTINUE</button>
    </div>
    <p role="status" id="launch-status"></p>
  </section>
  <section class="panel stack" id="shop" hidden>
    <h2 id="shop-title" tabindex="-1" lang="en"></h2>
    <p id="wallet" class="arcade-hud" lang="en"></p>
    <div id="goods" class="actions"></div>
    <div class="actions arcade-play-actions">
      <button id="shop-stop" type="button" lang="en">BACK</button>
      <button class="primary" id="enter" type="button" lang="en">ENTER</button>
    </div>
  </section>
  <section class="panel stack" id="play" hidden>
    <h2 id="floor" tabindex="-1" lang="en"></h2>
    <p id="stats" class="arcade-hud" lang="en"></p>
    <progress id="hp" aria-label="たいりょく"></progress>
    <p id="inventory"></p>
    <div class="cabinet maze-screen" id="screen"></div>
    <p id="location" class="muted"></p>
    <p class="feedback" id="message" role="status"></p>
    <div class="directions keypad" aria-label="いどう">
      <button type="button" data-direction="up" aria-label="うえ">↑</button>
      <button type="button" data-direction="left" aria-label="ひだり">←</button>
      <button type="button" data-direction="down" aria-label="した">↓</button>
      <button type="button" data-direction="right" aria-label="みぎ">→</button>
    </div>
    <div class="actions">
      <button id="open" type="button" lang="en">OPEN</button>
      <button id="heal" type="button" lang="en">HEAL</button>
      <button id="stop" type="button" lang="en">STOP</button>
    </div>
    <p class="muted">キーボード  矢じるしで いどう、Enterで あける、Hで くすり</p>
  </section>
  <section class="panel stack" id="result" hidden>
    <h2 id="result-title" tabindex="-1" lang="en"></h2>
    <div class="arcade-result-display" lang="en">
      <p id="summary"></p>
      <p id="result-coins"></p>
    </div>
    <div class="actions arcade-play-actions">
      <a class="button" href="../../" lang="en">EXIT</a>
      <button id="back" class="primary" type="button" lang="en">BACK</button>
    </div>
  </section>`;

const find = selector => root.querySelector(selector);
const audio = gameAudio(document.querySelector('#sound'), { iconOnly: true });
let phase = 'setup';
let run;
let game;
let render;
let busy = false;
const goods = Object.entries(items).filter(([, item]) => item.price);

const tileNames = {
  [TILE.FLOOR]: 'つうろ', [TILE.WALL]: 'かべ',
  [TILE.COIN]: 'コイン', [TILE.PEAK]: 'トゲ',
  [TILE.KEY1]: '銀のかぎ', [TILE.KEY2]: '金のかぎ',
  [TILE.PLUS0_PORTION]: 'かいふく', [TILE.RANDOM0_PORTION]: 'ふしぎな くすり',
  [TILE.PLUS_PORTION]: 'くすり', [TILE.MATTOCK]: 'つるはし', [TILE.SWORD]: 'けん',
  [TILE.CHEST1]: 'たからばこ', [TILE.CHEST2]: '金の たからばこ', [TILE.DOOR]: 'とびら',
};
const directionNames = { up: '上', right: '右', down: '下', left: '左' };

function nameOf(tile) {
  return tile >= TILE.ENEMY0 ? 'てき' : tileNames[tile] ?? 'かべ';
}

function show(panel) {
  phase = panel;
  for (const id of ['setup', 'shop', 'play', 'result']) find('#' + id).hidden = id !== panel;
}

function checkpoint() {
  const value = load('maze:checkpoint', null);
  return validSave(value) ? structuredClone(value) : null;
}

function saveCheckpoint() {
  save('maze:checkpoint', structuredClone(run));
}

function title() {
  const saved = checkpoint();
  show('setup');
  find('#resume').hidden = !saved;
  if (saved) find('#resume').textContent = `CONTINUE · ${saved.floor}F SHOP`;
}

for (const [key] of goods) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.item = key;
  button.addEventListener('click', () => {
    if (!buy(run, key)) return;
    audio('item');
    saveCheckpoint();
    updateShop();
    if (button.disabled) find('#enter').focus();
  });
  find('#goods').append(button);
}

function updateShop() {
  find('#shop-title').textContent = `${run.floor}F SHOP`;
  find('#wallet').textContent = `COIN ${run.coin} · HP ${run.hp} / ${run.hpMax}`;
  for (const button of find('#goods').children) {
    const key = button.dataset.item;
    const cost = price(run, key);
    button.textContent = `${items[key].label} ${cost}コイン（${run[key]}こ）`;
    button.disabled = run.coin < cost;
  }
}

function shop() {
  game = null;
  show('shop');
  updateShop();
  find('#shop-title').focus();
}

async function enter() {
  if (busy) return;
  busy = true;
  const trigger = phase === 'shop' ? find('#enter') : find('#start');
  trigger.disabled = true;
  if (phase === 'setup') find('#launch-status').textContent = 'ゲームを よみこんでいます。';
  try {
    game = enterFloor(run);
    render ??= await mazeScene(find('#screen'), () => game);
    show('play');
    find('#message').textContent = run.floor === 0 ? 'れんしゅうの かい。右に すすんでみよう。' : '';
    find('#floor').textContent = run.floor === 0 ? 'PRACTICE' : `FLOOR ${run.floor}`;
    updatePlay();
    find('#floor').focus();
    find('#launch-status').textContent = '';
  } catch {
    game = null;
    title();
    find('#launch-status').textContent = 'ゲーム画面を 表示できませんでした。';
  } finally {
    trigger.disabled = false;
    busy = false;
  }
}

function updatePlay() {
  find('#stats').textContent = `HP ${run.hp} / ${run.hpMax} · COIN ${run.coin}`;
  find('#hp').max = run.hpMax;
  find('#hp').value = run.hp;
  find('#inventory').textContent = Object.entries(items).map(([key, item]) => `${item.label} ${run[key]}`).join('　');
  const nearby = Object.entries(directions).map(([direction, [dx, dy]]) =>
    `${directionNames[direction]} ${nameOf(game.map[game.y + dy]?.[game.x + dx])}`);
  find('#location').textContent = `いま ${nameOf(game.map[game.y][game.x])}　${nearby.join('　')}`;
  render();
}

function respond(result) {
  if (result.sound) audio(result.sound);
  if (result.advance) {
    if (run.floor >= 21) finish('CLEAR!');
    else {
      saveCheckpoint();
      shop();
    }
    return;
  }
  if (run.hp <= 0) {
    finish('GAME OVER');
    return;
  }
  find('#message').textContent = result.message;
  updatePlay();
}

function finish(message) {
  const previous = load('maze:best', 0);
  save('maze:best', Math.max(run.floor, Number.isFinite(previous) ? previous : 0));
  save('maze:checkpoint', null);
  find('#result-title').textContent = message;
  find('#summary').textContent = `FLOOR ${Math.min(20, run.floor)}`;
  find('#result-coins').textContent = `COIN ${run.coin}`;
  game = null;
  show('result');
  find('#result-title').focus();
}

function leave() {
  game = null;
  title();
  find('#setup-title').focus();
}

function useMedicine() {
  respond({ message: heal(run), sound: 'correct' });
}

find('#start').onclick = () => {
  if (checkpoint() && !window.confirm('まえの つづきを けして はじめますか？')) return;
  run = newSave();
  save('maze:checkpoint', null);
  void enter();
};
find('#resume').onclick = () => {
  run = checkpoint();
  if (run) shop();
};
find('#enter').onclick = enter;
find('#stop').onclick = leave;
find('#shop-stop').onclick = leave;
find('#back').onclick = leave;
find('#open').onclick = () => respond(open(game));
find('#heal').onclick = useMedicine;
for (const button of root.querySelectorAll('[data-direction]')) {
  button.onclick = () => respond(move(game, button.dataset.direction));
}
const arrowKeys = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
document.addEventListener('keydown', event => {
  if (phase !== 'play' || busy || event.altKey || event.metaKey || event.ctrlKey) return;
  const direction = arrowKeys[event.key];
  if (direction) {
    event.preventDefault();
    respond(move(game, direction));
  } else if (!event.repeat && event.key === 'Enter' && !event.target.closest('a, button')) {
    event.preventDefault();
    respond(open(game));
  } else if (!event.repeat && event.key.toLowerCase() === 'h') {
    event.preventDefault();
    useMedicine();
  }
});
title();
