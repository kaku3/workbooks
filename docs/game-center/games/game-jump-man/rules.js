import Random from '../../common/random.js';
import { load, mathRecord } from '../../common/storage.js';
import { characters } from './characters.js';
import { cardEffect, cardMultiplier, newCardRun, stepCards, useCardEffect } from './cards.js';

export const WIDTH = 320;
export const HEIGHT = 448;
const GROUND_HEIGHT = 64;
export const START_SCROLL = HEIGHT - GROUND_HEIGHT;
const ROW_HEIGHT = 48;
const GRAVITY = 400;
const MIN_JUMP_SPEED = 245;
const MAX_JUMP_SPEED = 400;
const ROLL_SPEED_WINDOW = 56;
const FAST_SCROLL_LINE = HEIGHT * .4;
const HEAVY_LANDING_DROP = ROW_HEIGHT * 4;
const landingRanks = [
  { rise: 176, label: 'EXCELLENT', points: 3 },
  { rise: 144, label: 'GREAT', points: 2 },
  { rise: 96, label: 'COOL', points: 1 },
  { rise: 32, label: 'NICE', points: 0 },
];

const stages = [
  [[3, 3, 1, 0, 3, 3, 1, 2, 3, 0, 2], [4, 3, 6, 0, 5, 4, 12, 6, 4, 0, 6]],
  [[3, 2, 1, 0, 2, 3, 1, 2, 3, 0, 2], [4, 8, 6, 0, 5, 4, 12, 6, 4, 0, 6]],
  [[2, 2, 1, 0, 2, 3, 1, 3, 1, 0, 3], [4, 8, 6, 0, 5, 4, 8, 4, 4, 0, 6]],
  [[3, 2, 1, 0, 2, 3, 1, 2, 3, 1, 2], [4, 8, 6, 0, 5, 4, 12, 6, 4, 2, 6]],
  [[3, 2, 1, 0, 2, 3, 1, 2, 3, 0, 2], [4, 8, 6, 0, 5, 4, 12, 6, 4, 0, 6]],
  [[3, 2, 1, 0, 2, 3, 1, 2, 3, 0, 2], [4, 7, 6, 0, 5, 4, 4, 6, 4, 0, 4]],
  [[3, 2, 1, 0, 2, 3, 1, 2, 3, 0, 2], [4, 8, 6, 0, 5, 4, 12, 6, 4, 0, 6]],
];

export const stageCount = stages.length;
export const stageNames = ['VILLAGE', 'TOWN', 'CITY', 'MOUNTAIN', 'FOREST', 'DESERT', 'COAST'];

export function unlockProgress(character) {
  const { mode, field, cond, value: target } = character;
  let current;
  let unit;
  let lower = false;
  if (mode === 'maze20') {
    current = load('maze:best', 0);
    if (!Number.isFinite(current)) current = 0;
    unit = '階';
  } else {
    const record = mathRecord(mode);
    if (field === 'count') {
      current = record.count;
      unit = '回';
    } else if (cond === 'LE') {
      current = record.best === null ? null : Math.floor(record.best / 1000);
      lower = true;
      unit = '秒';
    } else {
      current = record.best ?? 0;
      unit = '点';
    }
  }
  const reached = current !== null && (lower ? current <= target : current >= target);
  const ratio = reached ? 1 : current === null ? 0 : lower ? target / current : Math.max(0, current / target);
  return { current, target, unit, lower, reached, ratio };
}

export function unlocked(character) {
  return !character.mode || unlockProgress(character).reached;
}

function makeRow(random, count, maxWidth, offset) {
  const [start, end, gap] = [[0, 0, 0], [20 / 3, 40 / 3, 0], [5, 15, 3], [0, 20, 1]][count];
  // The original samples layouts until it finds the right number of platforms.
  for (let attempt = 0; attempt < 256; attempt++) {
    const platforms = [];
    for (let x = start + offset; x < end; x += 2) {
      if (random.nextFloat1() >= .6) continue;
      let width = maxWidth > 3 ? random.nextInt(3, maxWidth) : maxWidth;
      if (count === 3 && platforms.length === 2) width = end - x;
      platforms.push([x, width]);
      x += width + gap;
    }
    if (platforms.length === count) return platforms;
  }
  return Array.from({ length: count }, (_, i) => [4 + i * 5, 4]);
}

function extendPlatforms(game) {
  const [steps, widths] = stages[game.stage];
  let height = 0;
  for (let row = 0; height < HEIGHT; row++) {
    const index = row % steps.length;
    if (steps[index]) {
      for (const [x, w] of makeRow(game.random, steps[index], widths[index], row % 2)) {
        game.platforms.push({ x: x * 16, y: -game.mapHeight - height, w: w * 16, h: 18 });
      }
    }
    height += ROW_HEIGHT + game.random.nextInt(0, 4) * ROW_HEIGHT / 4;
  }
  game.mapHeight += height;
  game.platforms = game.platforms.filter(platform => platform.y + game.scroll < HEIGHT * 1.5);
}

export function newJump(stage, characterId, cardSeed = Math.floor(Math.random() * 0x7fffffff)) {
  const game = {
    stage, character: characters[characterId], random: new Random(stage),
    x: WIDTH / 4, y: 0, direction: 1, velocity: 0,
    scroll: START_SCROLL, scrollSpeed: 0, mapHeight: 56,
    phase: 'walk', charge: 0, score: 0, heightScore: 0, lives: characters[characterId].life,
    combo: 0, bonusScore: 0, praise: null,
    walkDistance: 0, airborneTop: 0, launchY: null, takeoff: null, roll: null, wallKick: null, shake: null,
    landingWalkDistance: 0, landingAge: 0, hardLanding: false, rolled: false, kicked: false,
    ...newCardRun(cardSeed),
    platforms: [{ x: 0, y: 0, w: WIDTH, h: GROUND_HEIGHT }],
  };
  extendPlatforms(game);
  return game;
}

export function startCharge(game) {
  if (game.phase !== 'walk') return;
  game.charge = 0;
  game.phase = 'charge';
}

function chargedJump(game) {
  const max = MAX_JUMP_SPEED * cardMultiplier(cardEffect(game, 'max'));
  const min = Math.min(max - 1, MIN_JUMP_SPEED * cardMultiplier(cardEffect(game, 'tap')));
  const duration = cardMultiplier(cardEffect(game, 'charge') + (cardEffect(game, 'wet') ? .2 : 0)
    - (game.hardLanding && cardEffect(game, 'soft') ? .25 : 0));
  const level = Math.min(1, game.charge * game.character.jp / (3 * duration * (MAX_JUMP_SPEED - MIN_JUMP_SPEED)));
  const boost = (cardEffect(game, 'wind') ? .12 : 0)
    + (game.walkDistance - game.landingWalkDistance >= 36 ? cardEffect(game, 'runup') : 0)
    + (game.landingAge <= .28 ? cardEffect(game, 'quick') : 0);
  const speed = (min + (max - min) * level) * cardMultiplier(boost);
  return { level, velocity: Math.min(MAX_JUMP_SPEED * 1.4, speed) };
}

export function jumpChargeLevel(game) {
  return chargedJump(game).level;
}

export function jumpChargeHeight(game) {
  return chargedJump(game).velocity ** 2 / (2 * GRAVITY);
}

export function releaseCharge(game) {
  if (game.phase !== 'charge') return false;
  // A tap still reaches the first row. Holding raises the jump toward the original cap.
  const { velocity, level } = chargedJump(game);
  game.velocity = velocity;
  useCardEffect(game, 'wind');
  useCardEffect(game, 'wet');
  if (game.hardLanding) useCardEffect(game, 'soft');
  game.airborneTop = game.y;
  game.launchY = game.y;
  // Jump height is proportional to the square of the launch speed.
  game.takeoff = { x: game.x, y: game.y, strength: (game.velocity / MAX_JUMP_SPEED) ** 2, progress: 0 };
  game.roll = level === 1 ? { progress: 0, direction: null } : null;
  game.rolled = game.kicked = false;
  game.phase = 'air';
  return true;
}

function supports(platform, x, reach = 0) {
  return platform.x - reach <= x && x <= platform.x + platform.w + reach;
}

function advanceEffect(effect, seconds, duration) {
  if (!effect) return null;
  effect.progress += seconds / duration;
  return effect.progress < 1 ? effect : null;
}

function scoreLanding(game) {
  const rise = game.launchY === null ? 0 : game.launchY - game.y;
  const rank = landingRanks.find(entry => rise >= entry.rise);
  game.launchY = null;
  let bonus = 0;
  if (rank?.points) {
    game.combo++;
    bonus = rank.points * game.combo * (cardEffect(game, 'double') ? 2 : 1) + cardEffect(game, 'cool')
      + (rank.label === 'EXCELLENT' ? cardEffect(game, 'excellent') : 0)
      + (game.rolled ? cardEffect(game, 'roll') : 0) + (game.kicked ? cardEffect(game, 'wallScore') : 0);
  } else if (game.combo && !(game.hardLanding && useCardEffect(game, 'safe')) && !(rank && useCardEffect(game, 'keep'))) {
    game.combo = 0;
  }
  game.bonusScore += bonus;
  game.heightScore = Math.max(game.heightScore, Math.floor(-game.y / 32));
  game.score = game.heightScore + game.bonusScore;
  game.praise = rank ? { rank: rank.label, combo: game.combo, bonus, progress: 0 } : null;
}

export function stepJump(game, seconds) {
  if (game.phase === 'over') return;
  const previous = { x: game.x, y: game.y, air: game.phase === 'air' };
  game.takeoff = advanceEffect(game.takeoff, seconds, .36);
  game.wallKick = advanceEffect(game.wallKick, seconds, .28);
  game.shake = advanceEffect(game.shake, seconds, .32);
  game.praise = advanceEffect(game.praise, seconds, 1.25);
  if (game.phase === 'walk') game.landingAge += seconds;

  const oldScroll = game.scroll;
  const screenY = game.y + oldScroll;
  const normalSpeed = game.phase === 'walk' && screenY < HEIGHT / 2 ? 72 : game.scrollSpeed * game.character.spy;
  const fastSpeed = Math.min(240, Math.max(0, FAST_SCROLL_LINE - screenY) * 5);
  const scrollModifier = cardMultiplier(cardEffect(game, 'hurry') - (cardEffect(game, 'breath') ? .3 : 0));
  game.scroll += Math.max(normalSpeed * scrollModifier, fastSpeed) * seconds;
  if (Math.floor(oldScroll / HEIGHT) !== Math.floor(game.scroll / HEIGHT)) extendPlatforms(game);

  const speed = 56 * game.character.spx * game.direction * seconds;
  if (game.phase === 'charge') game.charge += seconds * 1000;
  if (game.phase === 'walk') {
    const x = game.x + speed * cardMultiplier(cardEffect(game, 'walk'));
    if (x < 8 || x > WIDTH - 8 || !game.platforms.some(p => p.y === game.y && supports(p, x))) {
      game.direction *= -1;
    } else {
      game.walkDistance += Math.abs(x - game.x);
      game.x = x;
    }
  }
  if (game.phase === 'air') {
    const airModifier = cardEffect(game, 'air') + (game.velocity < 0 ? cardEffect(game, 'brake') : 0)
      + (game.wallKick ? cardEffect(game, 'wall') : 0);
    const x = game.x + speed * 2 * cardMultiplier(airModifier);
    if (x < 8 || x > WIDTH - 8) {
      game.wallKick = { side: x < 8 ? -1 : 1, y: game.y - 13, progress: 0 };
      game.direction *= -1;
      game.kicked = true;
      if (useCardEffect(game, 'highWall')) game.velocity = Math.max(0, game.velocity) + 75;
    } else game.x = x;
    const fromY = game.y;
    game.y -= game.velocity * seconds * (game.velocity < 0 ? cardMultiplier(cardEffect(game, 'fall')) : 1);
    game.velocity -= GRAVITY * seconds;
    if (game.roll && (game.roll.direction !== null || game.velocity < ROLL_SPEED_WINDOW)) {
      if (game.roll.direction === null) {
        game.roll.direction = game.direction;
        game.roll.progress = (ROLL_SPEED_WINDOW - game.velocity) / (2 * ROLL_SPEED_WINDOW);
      } else game.roll.progress += GRAVITY * seconds / (2 * ROLL_SPEED_WINDOW);
      if (game.roll.progress >= 1) {
        game.rolled = true;
        game.roll = null;
      }
    }
    game.airborneTop = Math.min(game.airborneTop, game.y);
    if (game.y >= fromY) {
      const crossed = game.platforms.filter(p => fromY <= p.y && p.y <= game.y);
      const grip = Math.max(-8, Math.min(16, cardEffect(game, 'grip')));
      const nearest = reach => crossed.reduce((top, p) => supports(p,game.x,reach) && (!top || p.y < top.y) ? p : top, null);
      let surface = nearest(grip);
      if (!surface && cardEffect(game, 'heel')) {
        surface = nearest(12);
        if (surface) useCardEffect(game, 'heel');
      }
      if (surface) {
        const drop = surface.y - game.airborneTop;
        game.hardLanding = drop >= HEAVY_LANDING_DROP;
        if (game.hardLanding) {
          game.shake = { strength: Math.min(8, 3 + (drop - HEAVY_LANDING_DROP) / 36), progress: 0 };
        }
        game.y = surface.y;
        game.x = Math.max(8, Math.min(WIDTH - 8, Math.max(surface.x, Math.min(surface.x + surface.w, game.x))));
        game.phase = 'walk';
        game.landingAge = 0;
        game.landingWalkDistance = game.walkDistance;
        game.roll = null;
        stepCards(game, seconds, previous, HEIGHT);
        scoreLanding(game);
        game.scrollSpeed = Math.min(-game.y / 120, 36);
        return 'land';
      }
    }
  }
  stepCards(game, seconds, previous, HEIGHT);
  if (game.scroll - START_SCROLL - 96 > -game.y) {
    if (useCardEffect(game, 'net')) {
      game.y = HEIGHT - 25 - game.scroll;
      game.velocity = 320;
      game.airborneTop = game.y;
      game.phase = 'air';
      game.launchY = null;
      game.roll = null;
      return 'jump';
    }
    if (!useCardEffect(game, 'shield')) game.lives--;
    delete game.cardEffects.clean;
    game.combo = 0;
    game.praise = null;
    game.launchY = null;
    game.roll = null;
    if (!game.lives) game.phase = 'over';
    else {
      const recovery = useCardEffect(game, 'recovery');
      game.y = -game.scroll - (recovery ? 64 : 32);
      if (recovery) game.x = WIDTH / 2;
      game.airborneTop = game.y;
      game.velocity = 0;
      game.phase = 'air';
      game.takeoff = game.wallKick = game.shake = null;
    }
    return 'hit';
  }
}
