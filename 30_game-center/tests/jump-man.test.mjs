import assert from 'node:assert/strict';
import test from 'node:test';
import { recordTowerFloor, save } from '../src/common/storage.js';
import { jumpBackdrop } from '../src/games/game-jump-man/background.js';
import { chargeTarget, drawCharge, drawTakeoff } from '../src/games/game-jump-man/charge-art.js';
import { characters } from '../src/games/game-jump-man/characters.js';
import { createComboFeedback } from '../src/games/game-jump-man/combo-art.js';
import { drawFigurine } from '../src/games/game-jump-man/figurine.js';
import { drawHazards } from '../src/games/game-jump-man/hazard-art.js';
import { addHazardRow, stepHazards } from '../src/games/game-jump-man/hazards.js';
import { drawBarrierFloor, drawPlatform } from '../src/games/game-jump-man/platform-art.js';
import { createPreviewBackdrop } from '../src/games/game-jump-man/preview-backdrop.js';
import { jumpFramePosition } from '../src/games/game-jump-man/scene.js';
import { HEIGHT, WIDTH, characterClearKey, clearKey, jumpChargeHeight, jumpChargeLevel, jumpStageProgress, newJump, releaseCharge, stageNames, startCharge, stepJump, unlocked, unlockProgress } from '../src/games/game-jump-man/rules.js';

const step = .02;

test('stage progression shows one locked stage and counts distinct characters across clear records', () => {
  const first = jumpStageProgress();
  assert.deepEqual([first.lastUnlocked, first.lastVisible], [0, 1]);
  assert.deepEqual(first.stages.map(({ required }) => required), [0, 1, 2, 4, 8, 12, 16]);

  const rewarded = new Set();
  for (let stage = 0; stage < stageNames.length - 1; stage++) {
    const needed = first.stages[stage + 1].required;
    for (let id = 0; id < needed - 1; id++) rewarded.add(`${stage}:${id}`);
    const progress = jumpStageProgress(rewarded);
    assert.equal(progress.lastUnlocked, stage);
    assert.equal(progress.lastVisible, stage + 1);
    rewarded.add(`${stage}:${needed - 1}`);
    assert.equal(jumpStageProgress(rewarded).lastUnlocked, stage + 1);
  }
  assert.equal(jumpStageProgress(rewarded).lastVisible, stageNames.length - 1);

  save(characterClearKey(1, 0), true);
  const merged = jumpStageProgress(new Set(['0:0', '1:0', '1:999']));
  assert.equal(merged.stages[1].clearedCharacters.size, 1);
  assert.equal(merged.lastUnlocked, 1);
  assert.equal(jumpStageProgress(new Set(['0:0', '1:1'])).lastUnlocked, 2);
  save(clearKey(4), true);
  assert.equal(jumpStageProgress().lastUnlocked, 4);
});

function generateCourse(game) {
  const platforms = new Set(game.platforms);
  game.nextCardHeight = Infinity;
  for (let scroll = HEIGHT; scroll < game.goalHeight; scroll += HEIGHT) {
    game.scroll = scroll - 1;
    game.y = -scroll + 200;
    stepJump(game, step);
    for (const platform of game.platforms) platforms.add(platform);
  }
  return [...platforms];
}

test('VILLAGE alternates large platforms between the left and right, with a gap on each row', () => {
  const game = newJump(0, 0);
  const rows = Map.groupBy(game.platforms.filter(platform => platform.y < 0), platform => platform.y);
  for (const [index, [left, right]] of [...rows.values()].entries()) {
    const [wide, narrow] = index % 2 === 0 ? [left, right] : [right, left];
    assert.ok(wide.w > WIDTH / 2);
    assert.ok(narrow.w < WIDTH / 5);
    assert.ok(right.x - (left.x + left.w) >= 40);
  }
});

test('TOWN alternates groups of three and two platform rows with one skipped row between groups', () => {
  const platforms = generateCourse(newJump(1, 0));
  const heights = [...new Set(platforms.map(platform => -platform.y || 0))];
  assert.deepEqual(heights, [0, 56, 118, 240, 417, 485, 677, 817, 888, 1080, 1211, 1403, 1467, 1591, 1783, 1858, 1920]);
  for (let index = 1; index < heights.length; index++) {
    assert.ok(heights[index] - heights[index - 1] <= 192);
  }
});

test('CITY and MOUNTAIN skip progressively more platform rows', () => {
  for (const [stage, minGap, maxGap, pattern] of [
    [2, 56, 72, [1, 2, 2]],
    [3, 60, 78, [1, 2, 2, 2]],
  ]) {
    const platforms = generateCourse(newJump(stage, 0));
    const rows = [...new Set(platforms.filter(platform => platform.y < 0 && !platform.goal).map(platform => platform.y))];
    assert.ok(rows.length > pattern.length);
    for (let index = 1; index < rows.length; index++) {
      const gap = rows[index - 1] - rows[index];
      const steps = pattern[(index - 1) % pattern.length];
      assert.ok(gap >= minGap * steps && gap <= maxGap * steps, `${stageNames[stage]}, gap ${index}: ${gap}`);
    }
  }
});

test('TOWN and FOREST have shorter climbs, COAST is the longest, and platform coverage varies by stage', () => {
  const heights = stageNames.map((_, stage) => newJump(stage, 0).goalHeight);
  assert.ok(heights[1] < heights[0] && heights[1] < heights[2]);
  assert.ok(heights[4] < heights[3] && heights[4] < heights[5]);
  assert.ok(heights[6] > Math.max(...heights.slice(0, 6)) * 1.5);
  const widths = stageNames.map((_, stage) => {
    const game = newJump(stage, 0);
    const platforms = generateCourse(game).filter(platform => platform.y < 0 && !platform.goal);
    assert.ok(platforms.every(p => p.x >= 0 && p.x + p.w <= WIDTH));
    return platforms.reduce((sum, platform) => sum + platform.w, 0) / new Set(platforms.map(p => p.y)).size;
  });
  const [village, town, city, mountain, forest, desert, coast] = widths;
  assert.ok(village < WIDTH && village > town && town > city && mountain > city);
  assert.ok(mountain > forest && forest > desert && desert > coast);
});

test('each stage generates one goal floor and ends only after landing on it', () => {
  for (const [stage] of stageNames.entries()) {
    const game = newJump(stage, 0);
    const platforms = generateCourse(game);
    const [goal, extra] = platforms.filter(platform => platform.goal);
    assert.equal(extra, undefined);
    assert.equal(goal?.y, -game.goalHeight);
    assert.ok(platforms.every(p => p.y >= goal.y));
    game.phase = 'air';
    game.scroll = game.goalHeight + 200;
    game.y = goal.y + 2;
    game.velocity = 200;
    stepJump(game, step);
    assert.equal(game.phase, 'air');
    game.velocity = -200;
    assert.equal(stepJump(game, .04), 'clear');
    assert.equal(game.phase, 'clear');
    assert.equal(game.y, goal.y);
    assert.equal(stepJump(game, step), undefined);
    assert.equal(game.y, goal.y);
  }
});

test('unlock progress shares the record and threshold used to unlock each character', () => {
  assert.equal(unlocked(characters[0]), true);
  assert.equal(unlockProgress(characters[5]).current, null);
  assert.equal(unlockProgress(characters[5]).ratio, 0);
  save('math:modeSprint-10', { count: 21, best: 20500 });
  assert.equal(unlocked(characters[5]), true);
  assert.equal(unlocked(characters[6]), false);
  assert.equal(unlockProgress(characters[6]).ratio, 10 / 20);
  save('math:modeSprint-30', { count: 1 });
  assert.equal(unlockProgress(characters[1]).ratio, 1 / 8);
  save('math:modeSingle', { best: 500000 });
  assert.equal(unlockProgress(characters[8]).ratio, 1 / 2);
});

test('Tower characters unlock from the highest floor across old saves and lower-scoring runs', () => {
  save('maze:best', 4);
  assert.equal(unlockProgress(characters[17]).ratio, 4 / 5);
  assert.equal(unlocked(characters[17]), false);

  save('maze:best', { floor: 5, earnedCoins: 500 });
  assert.equal(unlocked(characters[17]), true);
  assert.equal(unlocked(characters[18]), false);

  save('maze:checkpoint', { floor: 15, earnedCoins: 100 });
  recordTowerFloor();
  save('maze:checkpoint', null);
  recordTowerFloor(4);
  assert.equal(unlockProgress(characters[18]).current, 15);
  assert.equal(unlocked(characters[18]), true);

  recordTowerFloor(20);
  assert.equal(unlocked(characters[19]), false);
  recordTowerFloor(21);
  save('maze:best', { floor: 12, earnedCoins: 600 });
  assert.equal(unlocked(characters[19]), true);
});

test('CITY has faster normal scrolling and the camera speeds up near the top in every phase', () => {
  const lower = newJump(0, 0);
  lower.scrollSpeed = 24;
  const start = lower.scroll;
  stepJump(lower, step);
  assert.ok(Math.abs(lower.scroll - start - 30 * step) < .001);
  const city = newJump(2, 0);
  city.scrollSpeed = 24;
  stepJump(city, step);
  assert.ok(Math.abs(city.scroll - start - 30 * 1.12 * step) < .001);

  for (const phase of ['walk', 'charge', 'air']) {
    const upper = newJump(0, 0);
    upper.y = upper.airborneTop = -280;
    upper.platforms.push({ x: 0, y: upper.y, w: WIDTH, h: 18 });
    upper.phase = phase;
    stepJump(upper, step);
    assert.ok(Math.abs(upper.scroll - start - 300 * step) < .001, phase);
  }
});

test('the walking distance advances on steps, but not while turning or charging', () => {
  const game = newJump(0, 0);
  game.x = WIDTH - 8;
  stepJump(game, step);
  assert.equal(game.direction, -1);
  assert.equal(game.walkDistance, 0);
  assert.equal(game.wallKick, null);
  stepJump(game, step);
  assert.ok(game.walkDistance > 0);
  const distance = game.walkDistance;
  startCharge(game);
  stepJump(game, step);
  assert.equal(game.walkDistance, distance);
});

test('an airborne rebound leaves a short effect at the wall it touched', () => {
  for (const side of [-1, 1]) {
    const game = newJump(0, 0);
    game.x = side < 0 ? 8 : WIDTH - 8;
    game.direction = side;
    game.phase = 'air';
    game.y = game.airborneTop = -48;
    stepJump(game, step);
    assert.equal(game.direction, -side);
    assert.deepEqual(game.wallKick, { side, y: -61, progress: 0 });
    for (let index = 0; index < 16; index++) stepJump(game, step);
    assert.equal(game.wallKick, null);
  }
});

test('a charged jump has a stronger takeoff effect, anchored to its starting point', () => {
  const tap = newJump(0, 0);
  startCharge(tap);
  assert.ok(releaseCharge(tap));
  assert.equal(tap.takeoff.x, tap.x);
  assert.equal(tap.takeoff.y, tap.y);

  const charged = newJump(0, 0);
  startCharge(charged);
  for (let index = 0; index < 32; index++) stepJump(charged, step);
  assert.ok(releaseCharge(charged));
  assert.ok(charged.velocity > tap.velocity);
  assert.equal(charged.takeoff.strength, 1);
  assert.ok(charged.takeoff.strength > tap.takeoff.strength);
  for (let index = 0; index < 20; index++) stepJump(charged, step);
  assert.equal(charged.takeoff, null);
});

test('the charge display reaches MAX at the same limit as takeoff for each jump strength', () => {
  for (const character of [0, 6, 7]) {
    const game = newJump(0, character);
    startCharge(game);
    assert.equal(jumpChargeLevel(game), 0);
    const fullChargeMs = 465 / game.character.jp;
    game.charge = fullChargeMs - 1;
    assert.ok(jumpChargeLevel(game) < 1);
    const almostFull = { ...game };
    releaseCharge(almostFull);
    assert.ok(almostFull.velocity < 400);
    game.charge = fullChargeMs + 1;
    assert.equal(jumpChargeLevel(game), 1);
    releaseCharge(game);
    assert.equal(game.velocity, 400);
    assert.equal(game.takeoff.strength, 1);
  }
});

test('the height preview rises with charge and uses the capped launch speed', () => {
  const game = newJump(0, 0);
  startCharge(game);
  const tapHeight = jumpChargeHeight(game);
  game.charge = 250;
  assert.ok(jumpChargeHeight(game) > tapHeight);
  assert.ok(jumpChargeHeight(game) < 200);
  game.charge = 600;
  assert.equal(jumpChargeHeight(game), 200);
  releaseCharge(game);
  assert.equal(game.velocity ** 2 / 800, jumpChargeHeight(game));
});

test('only a full charge rolls once, near the apex and facing forward', () => {
  const tap = newJump(0, 0);
  startCharge(tap);
  releaseCharge(tap);
  assert.equal(tap.roll, null);

  for (const direction of [-1, 1]) {
    const game = newJump(0, 0);
    game.x = WIDTH / 2;
    game.direction = direction;
    game.platforms = [];
    startCharge(game);
    game.charge = 500;
    releaseCharge(game);
    assert.equal(game.roll.progress, 0);
    for (let frame = 0; frame < 50; frame++) stepJump(game, step);
    assert.equal(game.velocity, 0);
    assert.ok(Math.abs(game.roll.progress - .5) < .001);
    assert.equal(game.roll.direction, direction);
    for (let frame = 0; frame < 8; frame++) stepJump(game, step);
    assert.equal(game.roll, null);
    assert.equal(game.phase, 'air');
  }
});

test('only a long fall shakes the camera on landing, and the effect expires', () => {
  function landFrom(top) {
    const game = newJump(0, 0);
    game.phase = 'air';
    game.y = -3;
    game.airborneTop = top;
    game.velocity = -380;
    assert.equal(stepJump(game, step), 'land');
    assert.equal(game.phase, 'walk');
    return game;
  }
  assert.equal(landFrom(-144).shake, null);
  const hardLanding = landFrom(-288);
  assert.ok(hardLanding.shake.strength > 3);
  assert.equal(hardLanding.shake.progress, 0);
  for (let index = 0; index < 20; index++) stepJump(hardLanding, step);
  assert.equal(hardLanding.shake, null);
});

function landJump(game, startY, rise) {
  const surfaceY = startY - rise;
  game.phase = 'air';
  game.launchY = startY;
  game.y = surfaceY - 2;
  game.airborneTop = game.y;
  game.scroll = 300 - surfaceY;
  game.velocity = -200;
  game.platforms = [{ x: 0, y: surfaceY, w: WIDTH, h: 18 }];
  game.hazards = [];
  assert.equal(stepJump(game, step), 'land');
}

test('landing ratings compare the landing height with the takeoff height', () => {
  for (const [rise, expected] of [[0, null], [31, null], [32, 'NICE'], [95, 'NICE'], [96, 'COOL'],
    [143, 'COOL'], [144, 'GREAT'], [175, 'GREAT'], [176, 'EXCELLENT']]) {
    const game = newJump(0, 0);
    landJump(game, -1300, rise);
    assert.equal(game.praise?.rank ?? null, expected, `rise ${rise}`);
  }
});

test('consecutive COOL or better landings add points and misses reset only the streak', () => {
  const game = newJump(0, 0);
  game.nextCardHeight = Infinity;
  landJump(game, 0, 96);
  assert.equal(game.praise.bonus, 1);
  landJump(game, game.y, 144);
  assert.equal(game.praise.combo, 2);
  assert.equal(game.praise.bonus, 4);
  landJump(game, game.y, 176);
  assert.equal(game.praise.combo, 3);
  assert.equal(game.praise.bonus, 9);
  assert.equal(game.bonusScore, 14);
  assert.equal(game.score, game.heightScore + 14);

  for (let frame = 0; frame < 65; frame++) stepJump(game, step);
  assert.equal(game.praise, null);
  assert.equal(game.combo, 3);
  assert.equal(game.comboBonus, 9);

  game.cardEffects.keep = 1;
  landJump(game, game.y, 48);
  assert.equal(game.combo, 3);
  assert.equal(game.comboBonus, 9);

  landJump(game, game.y, 48);
  assert.equal(game.praise.rank, 'NICE');
  assert.equal(game.praise.bonus, 0);
  assert.equal(game.combo, 0);
  assert.equal(game.comboBonus, 0);
  assert.equal(game.score, game.heightScore + 14);

  landJump(game, game.y, 96);
  assert.equal(game.praise.combo, 1);
  game.y = HEIGHT + 96 - game.scroll;
  stepJump(game, step);
  assert.equal(game.combo, 0);
  assert.equal(game.comboBonus, 0);
  assert.equal(game.praise, null);
  assert.equal(game.bonusScore, 15);
});

test('the combo display counts in order when the orbs arrive and clears pending gains on a miss', () => {
  const box = (left, top, width, height) => ({ left, top, width, height });
  const commands = [];
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, {
    get: (_, method) => (...args) => { commands.push([method, ...args]); return gradient; },
  });
  const canvas = {
    parentElement: { getBoundingClientRect: () => box(10, 20, 320, 448) },
    getContext: () => context,
  };
  const attrs = new Map();
  const label = { toggleAttribute: (key, value) => attrs.set(key, value) };
  const count = { textContent: '', getBoundingClientRect: () => box(20, 52, 80, 20) };
  const points = { textContent: '' };
  const praise = { getBoundingClientRect: () => box(218, 270, 85, 25) };
  const feedback = createComboFeedback(canvas, label, count, points, praise);
  const game = { combo: 1, comboBonus: 3, comboTime: 5 };
  const previousRatio = globalThis.devicePixelRatio;
  try {
    globalThis.devicePixelRatio = 2;
    feedback.update(game, { combo: 1, bonus: 3 }, 0, false);
    assert.equal(count.textContent, 'COMBO 0');
    assert.equal(points.textContent, '');
    assert.ok(!canvas.hidden && commands.some(([method]) => method === 'createRadialGradient'));
    Object.assign(game, { combo: 2, comboBonus: 6 });
    feedback.update(game, { combo: 2, bonus: 6 }, .22, false);
    assert.equal(count.textContent, 'COMBO 0');
    feedback.update(game, null, .22, false);
    assert.equal(count.textContent, 'COMBO 1');
    assert.equal(points.textContent, '+3 pts');
    assert.equal(attrs.get('data-impact'), true);
    feedback.update(game, null, .43, false);
    assert.equal(count.textContent, 'COMBO 2');
    assert.equal(points.textContent, '+6 pts');

    Object.assign(game, { combo: 3, comboBonus: 3 });
    feedback.update(game, { combo: 3, bonus: 3 }, .1, false);
    Object.assign(game, { combo: 0, comboBonus: 0, comboTime: 0 });
    feedback.update(game, null, .1, false);
    assert.ok(canvas.hidden && label.hidden);
    Object.assign(game, { combo: 1, comboBonus: 1, comboTime: 5 });
    feedback.update(game, { combo: 1, bonus: 1 }, 0, true);
    assert.equal(count.textContent, 'COMBO 1');
    assert.ok(canvas.hidden && !label.hidden);
  } finally {
    if (previousRatio === undefined) delete globalThis.devicePixelRatio;
    else globalThis.devicePixelRatio = previousRatio;
  }
});

test('scoring landings renew the combo timer and expiration preserves earned points', () => {
  const game = newJump(0, 0);
  landJump(game, 0, 96);
  game.scrollSpeed = 0;
  for (let frame = 0; frame < 210; frame++) stepJump(game, step);
  assert.equal(game.combo, 1);
  assert.ok(game.comboTime <= 1);

  landJump(game, game.y, 96);
  assert.equal(game.combo, 2);
  assert.equal(game.comboTime, 5);
  game.scrollSpeed = 0;
  for (let frame = 0; frame < 251; frame++) stepJump(game, step);
  assert.deepEqual([game.combo, game.comboBonus, game.comboTime], [0, 0, 0]);
  assert.equal(game.bonusScore, 3);
});

test('the upper sky fades in above the color of each diorama and keeps a static crop in reduced motion', () => {
  const initial = stageNames.map((_, stage) => jumpBackdrop(stage, 0, false));
  assert.equal(new Set(initial.map(backdrop => backdrop.sky)).size, stageNames.length);
  assert(initial.every(backdrop => backdrop.upperOpacity === 0 && backdrop.groundDrift === 0));
  const rising = jumpBackdrop(1, 800, false);
  assert.ok(rising.upperOpacity > 0 && rising.upperOpacity < 1);
  assert.ok(rising.groundDrift > 0 && rising.upperDrift > 0);
  const above = jumpBackdrop(1, 1800, false);
  assert.equal(above.upperOpacity, 1);
  assert.equal(above.upperDrift, .375);
  assert.equal(jumpBackdrop(1, 800, true).groundDrift, 0);
  assert.equal(jumpBackdrop(1, 800, true).upperDrift, jumpBackdrop(1, 1800, true).upperDrift);
});

test('title preview holds existing scenery while loading and blurs only during the crossfade', t => {
  const savedImage = globalThis.Image;
  const savedDocument = globalThis.document;
  t.after(() => {
    if (savedImage === undefined) delete globalThis.Image;
    else globalThis.Image = savedImage;
    if (savedDocument === undefined) delete globalThis.document;
    else globalThis.document = savedDocument;
  });
  const images = new Map();
  globalThis.Image = class {
    complete = false;
    naturalWidth = 0;
    listeners = {};
    set src(url) { images.set(url.split('/').at(-1), this); }
    addEventListener(type, callback) { this.listeners[type] = callback; }
    finish() {
      this.complete = true;
      this.naturalWidth = 800;
      this.listeners.load?.();
    }
  };
  globalThis.document = { createElement() {
    const commands = [];
    const context = { globalAlpha: 1, drawImage(...args) { commands.push({ args, alpha: this.globalAlpha }); } };
    return { getContext: () => context, commands };
  } };
  let redraws = 0;
  const painted = [];
  const render = createPreviewBackdrop(176, (_, stage, image) => painted.push({ stage, image }), () => redraws++);
  const visible = render(0, 100, false);
  images.get('village-diorama.webp').finish();
  render(0, 110, true);
  render(1, 120, false);
  assert.equal(painted.at(-1).stage, 0);
  render(2, 130, false);
  images.get('town-diorama.webp').finish();
  assert.equal(redraws, 1);
  images.get('city-diorama.webp').finish();
  assert.equal(redraws, 2);
  render(2, 140, false);
  assert.equal(painted.at(-1).stage, 2);
  visible.commands.length = 0;
  render(2, 275, false);
  assert.equal(visible.commands.length, 10);
  assert.ok(visible.commands.some(command => command.args[1] < 0 && command.args[2] === 0));
  assert.ok(visible.commands.some(command => command.alpha > 0 && command.alpha < 1));
  visible.commands.length = 0;
  render(2, 500, false);
  assert.equal(visible.commands.length, 1);
  assert.equal(visible.commands[0].alpha, 1);
});

test('every roster figurine uses its own standing and walking cells', () => {
  const image = {};
  const calls = [];
  const context = new Proxy({}, {
    get: (_, method) => (...args) => calls.push([method, ...args]),
  });
  const cell = (character, distance, reduced) => {
    calls.length = 0;
    drawFigurine(context, image, { character, x: 100, feet: 200, direction: 1, phase: 'walk', distance, reduced });
    const [, , x, y] = calls.find(([method]) => method === 'drawImage');
    return x / 96 + y / 112 * (character === 0 ? 3 : 8);
  };
  for (const { id } of characters) {
    const stance = id === 0 ? 0 : (id - 1) * 2;
    assert.equal(cell(id, 0, true), stance);
    assert.equal(cell(id, 8, false), id === 0 ? 2 : stance + 1);
  }
});

test('stage platform finishes stay within the collision surface and scroll without shifting the texture', () => {
  const platform = { x: 27, y: -504, w: 39, h: 18 };
  const render = (stage, y) => {
    const draws = [];
    drawPlatform((x, top, w, h, color) => draws.push({ x, top, w, h, color }), platform, y, stage);
    return draws;
  };
  const faces = stageNames.map((_, stage) => render(stage, 100)[1].color);
  assert.equal(new Set(faces).size, stageNames.length);
  const town = render(1, 100);
  assert(town.every(({ x, top, w, h }) =>
    x >= platform.x && x + w <= platform.x + platform.w && top >= 100 && top + h <= 100 + platform.h));
  const surface = town.find(draw => draw.top === 100 && draw.h === 1);
  assert.deepEqual([surface.x, surface.w], [platform.x, platform.w]);
  const lip = town.find(draw => draw.top === 103 && draw.w === platform.w);
  assert.notEqual(lip.color, surface.color);
  assert.deepEqual(render(1, 125), town.map(draw => ({ ...draw, top: draw.top + 25 })));

  const barrier = [];
  drawBarrierFloor((x, y, w, h) => barrier.push({ x, y, w, h }), 180);
  assert.deepEqual(barrier[0], { x: 0, y: 180, w: WIDTH, h: 10 });
});

test('charge light keeps the height marker, switches to gold at MAX, and holds the particles in reduced motion', () => {
  const commands = [];
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, {
    get: (_, method) => (...args) => { commands.push([method, ...args]); return gradient; },
    set: (_, property, value) => { commands.push([property, value]); return true; },
  });
  assert.deepEqual(chargeTarget(5, 200, 250), { x: 14, y: 4, clipped: true });
  const pose = { x: 160, feet: 220, height: 120, time: 100 };
  drawCharge(context, { ...pose, level: .5, reduced: false });
  assert(commands.some(([property, value]) => property === 'strokeStyle' && value === '#b9dbff'));
  assert(commands.some(([method, , y]) => method === 'moveTo' && y === 100));
  assert(commands.some(([method]) => method === 'arc'));
  commands.length = 0;
  drawCharge(context, { ...pose, level: 1, reduced: true });
  assert(commands.some(([property, value]) => property === 'strokeStyle' && value === '#ffd18a'));
  assert(!commands.some(([method]) => method === 'arc'));
  commands.length = 0;
  drawTakeoff(context, { x: 160, y: 0, strength: 1, progress: .25 }, 220, 0, 0, false);
  assert(commands.some(([method]) => method === 'ellipse'));
});

test('hazard sprites use a muted shadow and the crow keeps its overhead marker', () => {
  const paint = (kind, reducedMotion) => {
    const draws = [];
    const hazards = [{ kind, floor: 120, age: .2, pose: { direction: -1, body: { x: 80, y: 80, h: 14 } } }];
    drawHazards((x, y, w, h, color) => draws.push({ x, y, w, h, color }), { hazards, scroll: 0 }, HEIGHT, reducedMotion);
    return draws;
  };
  for (const reducedMotion of [false, true]) {
    const crow = paint('crow', reducedMotion);
    assert.equal(crow[0].color, '#282635');
    assert.deepEqual(crow.at(-1), { x: 79, y: 64.5, w: 2, h: 2, color: '#ead096' });
  }
  const spy = paint('spy', false);
  assert.equal(spy[0].color, '#282635');
  assert.ok(spy.every(rect => rect.w <= 3 && rect.h <= 3));
  assert.ok(spy.every(rect => rect.color !== '#ead096' && rect.color !== '#ffc4af'));
});

test('character abilities remove their matching hazards before contact or a trap triggers', () => {
  for (const [stage, character, kind, height, age] of [
    [4, 12, 'dragon', 0, 3],
    [0, 8, 'crow', 29, 0],
    [1, 7, 'spikes', 0, 0],
    [3, 4, 'rock', 26, 2.5],
    [2, 9, 'drone', 30, 0],
    [6, 11, 'crab', 0, 0],
  ]) {
    const game = newJump(stage, character, 12);
    if (!game.hazards.length) {
      addHazardRow(game, [{ x: 20, y: -450, w: 105 }, { x: 170, y: -450, w: 105 }], WIDTH);
    }
    const hazard = game.hazards.find(candidate => candidate.kind === kind);
    assert.ok(hazard, kind);
    hazard.span = 0;
    hazard.age = age;
    game.hazards = [hazard];
    game.phase = 'charge';
    game.x = hazard.center;
    game.y = hazard.floor - height;
    game.scroll = 240 - hazard.floor;
    game.nextCardHeight = Infinity;
    const lives = game.lives;
    assert.equal(stepJump(game, step), undefined, kind);
    assert.deepEqual(game.hazards, []);
    assert.equal(game.lives, lives);
    assert.equal(game.abilityEffect.ability, game.character.ability);
    assert.equal(game.abilityCooldown, game.character.ability.cooldown);
  }
});

test('a ranged ability selects one visible target in range and can be used again after its cooldown', () => {
  const game = newJump(0, 8, 12);
  const crow = game.hazards[0];
  const near = { ...crow, center: 80, span: 0 };
  const far = { ...crow, center: 125, span: 0 };
  const offscreen = { ...crow, floor: crow.floor - 190, center: 60, span: 0 };
  const outOfRange = { ...crow, center: 220, span: 0 };
  game.hazards = [far, outOfRange, near, offscreen];
  game.phase = 'charge';
  game.x = 45;
  game.y = crow.floor - 29;
  game.scroll = 200 - crow.floor;
  assert.equal(stepHazards(game, step, game, HEIGHT), false);
  assert.deepEqual(game.hazards, [far, outOfRange, offscreen]);
  const firstEffect = game.abilityEffect;
  assert.equal(stepHazards(game, 1, game, HEIGHT), false);
  assert.equal(game.abilityEffect, firstEffect);
  assert.equal(stepHazards(game, 2.5, game, HEIGHT), false);
  assert.deepEqual(game.hazards, [outOfRange, offscreen]);
  assert.notEqual(game.abilityEffect, firstEffect);
});

test('an ability does not remove enemies and traps outside its specialties', () => {
  const game = newJump(1, 8, 12);
  const spikes = game.hazards[0];
  game.phase = 'charge';
  game.x = spikes.center;
  game.y = spikes.floor;
  game.scroll = 220 - spikes.floor;
  assert.equal(stepJump(game, step), 'hit');
  assert.equal(game.abilityEffect, null);
  assert.ok(game.hazards.includes(spikes));
});

test('each course introduces its signature obstacle away from the start and goal with a second platform on its row', () => {
  const expected = ['crow', 'spikes', 'drone', 'rock', 'dragon', 'spy', 'crab'];
  expected.forEach((kind, stage) => {
    const game = newJump(stage, 0);
    const hazards = new Set(game.hazards);
    const platforms = new Set(game.platforms);
    for (let scroll = HEIGHT; scroll < game.goalHeight; scroll += HEIGHT) {
      game.scroll = scroll - 1;
      game.y = -scroll + 200;
      stepJump(game, step);
      for (const hazard of game.hazards) hazards.add(hazard);
      for (const platform of game.platforms) platforms.add(platform);
    }
    assert.equal([...hazards][0].kind, kind);
    for (const hazard of hazards) {
      assert.ok(hazard.floor <= -330 && hazard.floor >= 190 - game.goalHeight);
      assert.ok([...platforms].filter(platform => platform.y === hazard.floor).length >= 2);
    }
  });
});

test('hazards stay out of a card’s falling path even when their initial pose is clear', () => {
  const game = newJump(0, 0, 12);
  const platforms = [{ x: 20, y: -450, w: 120 }, { x: 200, y: -450, w: 100 }];
  game.hazards = [];
  game.hazardCount = 0;
  game.nextHazardHeight = 420;
  addHazardRow(game, platforms, WIDTH);
  const crow = game.hazards[0];
  const card = { x: 127, y: -590, taken: false };
  assert.ok(Math.abs(crow.pose.body.x - card.x) > 40);

  game.cardRow = { y: -485, options: [card] };
  game.scroll = 600;
  stepHazards(game, 0, game, HEIGHT);
  assert.deepEqual(game.hazards, []);

  game.hazardCount = 0;
  game.nextHazardHeight = 420;
  addHazardRow(game, platforms, WIDTH);
  assert.equal(game.hazards.length, 1);
  assert.equal(game.hazards[0].center, 250);
  stepHazards(game, 0, game, HEIGHT);
  assert.equal(game.hazards.length, 1);
});

test('dragon and spy warn before attacking and only hit in their displayed range', () => {
  for (const stage of [4, 5]) {
    const game = newJump(stage, 0);
    const hazard = game.hazards[0];
    game.scroll = 240 - hazard.floor;
    game.hazards = [hazard];
    game.x = 160;
    game.y = hazard.floor + 100;
    const advance = () => stepHazards(game, .04, game, HEIGHT);
    for (let i = 0; i < 100 && !hazard.pose.warning; i++) advance();
    const { warning } = hazard.pose;
    assert.ok(warning);
    game.x = warning.x;
    game.y = warning.y + 13;
    assert.equal(stepHazards(game, 0, game, HEIGHT), false);
    for (let i = 0; i < 100 && !hazard.pose.attack; i++) advance();
    const first = hazard.pose.attack;
    assert.ok(first);
    advance();
    const attack = hazard.pose.attack;
    if (stage === 4) assert.equal(attack.w, 72);
    else assert.notEqual(first.x, attack.x);
    game.x = attack.x;
    game.y = attack.y + 13;
    assert.equal(stepHazards(game, 0, game, HEIGHT), true);
    game.y += 24;
    assert.equal(stepHazards(game, 0, game, HEIGHT), false);
  }
});

test('a shield absorbs an obstacle hit and recovery prevents another hit on the same obstacle', () => {
  const game = newJump(1, 0);
  const hazard = game.hazards[0];
  const placeOnSpikes = () => {
    game.x = hazard.center;
    game.y = hazard.floor;
    game.phase = 'charge';
  };
  game.scroll = 220 - hazard.floor;
  game.cardEffects.shield = 1;
  placeOnSpikes();
  assert.equal(stepJump(game, step), 'hit');
  assert.equal(game.lives, 1);
  assert.equal(game.cardEffects.shield, 0);
  assert.equal(game.phase, 'air');
  assert.equal(game.hitStop.blocked, true);
  const hazardAge = hazard.age;
  stepJump(game, .04);
  assert.equal(hazard.age, hazardAge);
  stepJump(game, .04);
  assert.equal(game.hitStop, null);
  placeOnSpikes();
  assert.equal(stepJump(game, step), undefined);
  game.hazardGrace = 0;
  assert.equal(stepJump(game, step), 'hit');
  assert.equal(game.phase, 'defeat');
  assert.equal(game.lives, 0);
  const head = jumpFramePosition(game, false).headY;
  assert.deepEqual([game.hitStop.remaining, game.hitStop.blocked], [.5, false]);
  stepJump(game, .25);
  assert.equal(jumpFramePosition(game, false).headY, head);
  assert.equal(game.defeatProgress, 0);
  assert.equal(hazard.age, hazardAge + 2 * step);
  stepJump(game, .25);
  assert.equal(game.hitStop, null);
  stepJump(game, .32);
  assert.equal(game.phase, 'defeat');
  assert.ok(jumpFramePosition(game, false).headY > head);
  assert.equal(jumpFramePosition(game, true).headY, head);
  stepJump(game, .34);
  assert.equal(game.phase, 'over');
  assert.ok(jumpFramePosition(game, false).headY >= HEIGHT);
});

test('losing one of several lives freezes play during defeat and then resumes with hit protection', () => {
  const game = newJump(1, 9);
  const hazard = game.hazards[0];
  game.x = hazard.center;
  game.y = hazard.floor;
  game.scroll = 220 - hazard.floor;
  startCharge(game);
  assert.equal(stepJump(game, step), 'hit');
  assert.equal(game.lives, 1);
  assert.equal(game.phase, 'defeat');
  const position = [game.x, game.y, game.scroll];
  startCharge(game);
  assert.equal(releaseCharge(game), false);
  for (let i = 0; i < 20; i++) stepJump(game, step);
  assert.equal(game.phase, 'defeat');
  assert.deepEqual([game.x, game.y, game.scroll], position);
  stepJump(game, .76);
  assert.equal(game.phase, 'air');
  assert.equal(game.defeatProgress, null);
  assert.ok(game.hazardGrace > 0);
  assert.equal(game.lives, 1);
});
