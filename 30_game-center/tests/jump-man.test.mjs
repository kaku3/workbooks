import assert from 'node:assert/strict';
import test from 'node:test';
import { save } from '../src/common/storage.js';
import { drawJumpBackground } from '../src/games/game-jump-man/background.js';
import { characters } from '../src/games/game-jump-man/characters.js';
import { HEIGHT, WIDTH, jumpChargeHeight, jumpChargeLevel, newJump, releaseCharge, startCharge, stepJump, unlocked, unlockProgress } from '../src/games/game-jump-man/rules.js';

const step = .02;

test('unlock progress shares the record and threshold used to unlock each character', () => {
  assert.equal(unlocked(characters[0]), true);
  assert.equal(unlockProgress(characters[5]).current, null);
  assert.equal(unlockProgress(characters[5]).ratio, 0);
  save('math:modeSprint-10', { count: 21, best: 20500 });
  assert.equal(unlocked(characters[5]), true);
  assert.equal(unlocked(characters[6]), false);
  assert.equal(unlockProgress(characters[6]).ratio, 8 / 20);
  save('math:modeSprint-30', { count: 1 });
  assert.equal(unlockProgress(characters[1]).ratio, 1 / 10);
  save('math:modeSingle', { best: 500000 });
  assert.equal(unlockProgress(characters[8]).ratio, 1 / 2);
  save('maze:best', 4);
  assert.equal(unlockProgress(characters[17]).ratio, 4 / 5);
  assert.equal(unlocked(characters[17]), false);
});

test('the camera speeds up near the top while walking, charging or jumping', () => {
  const lower = newJump(0, 0);
  lower.scrollSpeed = 24;
  const start = lower.scroll;
  stepJump(lower, step);
  assert.ok(Math.abs(lower.scroll - start - 24 * step) < .001);

  for (const phase of ['walk', 'charge', 'air']) {
    const upper = newJump(0, 0);
    upper.y = upper.airborneTop = -280;
    upper.platforms.push({ x: 0, y: upper.y, w: WIDTH, h: 18 });
    upper.phase = phase;
    stepJump(upper, step);
    assert.ok(upper.scroll - start > 3 * 72 * step, phase);
    assert.ok(upper.scroll - start < 241 * step, phase);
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

  landJump(game, game.y, 48);
  assert.equal(game.praise.rank, 'NICE');
  assert.equal(game.praise.bonus, 0);
  assert.equal(game.combo, 0);
  assert.equal(game.score, game.heightScore + 14);

  landJump(game, game.y, 96);
  assert.equal(game.praise.combo, 1);
  game.y = HEIGHT + 96 - game.scroll;
  stepJump(game, step);
  assert.equal(game.combo, 0);
  assert.equal(game.praise, null);
  assert.equal(game.bonusScore, 15);
});

test('distant layers drift at different speeds and give way to space', () => {
  function background(ascent, reducedMotion = false) {
    const shapes = [];
    const draw = (x, y, width, height, color) => shapes.push({ x, y, width, height, color });
    drawJumpBackground(draw, draw, { stage: 0, ascent, reducedMotion });
    return shapes;
  }
  const building = shapes => shapes.find(shape => shape.x === 12 && shape.width === 28);
  const star = shapes => shapes.find(shape => shape.x === 88 && shape.width === 3);
  const start = background(0);
  const higher = background(100);
  const staticLayers = background(100, true);
  assert.equal(building(higher).y - building(start).y, 22);
  assert.equal(star(higher).y - star(start).y, 8);
  assert.equal(building(staticLayers).y, building(start).y);
  assert.equal(star(staticLayers).y, star(start).y);

  const atmosphere = background(900);
  const space = background(2000);
  assert.notEqual(atmosphere[0].color, start[0].color);
  assert.notEqual(atmosphere[0].color, space[0].color);
  assert.equal(space[0].color, 'rgb(7, 10, 32)');
  assert.equal(building(space), undefined);
  assert(space.some(shape => shape.x === 51 && shape.width === 9));
});
