import Random from '../../common/random.js';
import { load, mathRecord } from '../../common/storage.js';
import { characters } from './characters.js';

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

export function unlocked(character) {
  if (!character.mode) return true;
  if (character.mode === 'maze20') return (load('maze:best', 0) || 0) >= character.value;
  const record = mathRecord(character.mode);
  if (character.field === 'count') return record.count >= character.value;
  if (record.best === null) return false;
  return character.cond === 'LE' ? Math.floor(record.best / 1000) <= character.value : record.best >= character.value;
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

export function newJump(stage, characterId) {
  const game = {
    stage, character: characters[characterId], random: new Random(stage),
    x: WIDTH / 4, y: 0, direction: 1, velocity: 0,
    scroll: START_SCROLL, scrollSpeed: 0, mapHeight: 56,
    phase: 'walk', charge: 0, score: 0, heightScore: 0, lives: characters[characterId].life,
    combo: 0, bonusScore: 0, praise: null,
    walkDistance: 0, airborneTop: 0, launchY: null, takeoff: null, roll: null, wallKick: null, shake: null,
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

function chargedSpeed(game) {
  return Math.min(MAX_JUMP_SPEED, MIN_JUMP_SPEED + game.charge * game.character.jp / 3);
}

export function jumpChargeLevel(game) {
  return (chargedSpeed(game) - MIN_JUMP_SPEED) / (MAX_JUMP_SPEED - MIN_JUMP_SPEED);
}

export function jumpChargeHeight(game) {
  return chargedSpeed(game) ** 2 / (2 * GRAVITY);
}

export function releaseCharge(game) {
  if (game.phase !== 'charge') return false;
  // A tap still reaches the first row. Holding raises the jump toward the original cap.
  game.velocity = chargedSpeed(game);
  game.airborneTop = game.y;
  game.launchY = game.y;
  // Jump height is proportional to the square of the launch speed.
  game.takeoff = { x: game.x, y: game.y, strength: (game.velocity / MAX_JUMP_SPEED) ** 2, progress: 0 };
  game.roll = game.velocity === MAX_JUMP_SPEED ? { progress: 0, direction: null } : null;
  game.phase = 'air';
  return true;
}

function supports(platform, x) {
  return platform.x <= x && x <= platform.x + platform.w;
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
  game.combo = rank?.points ? game.combo + 1 : 0;
  const bonus = rank ? rank.points * game.combo : 0;
  game.bonusScore += bonus;
  game.heightScore = Math.max(game.heightScore, Math.floor(-game.y / 32));
  game.score = game.heightScore + game.bonusScore;
  game.praise = rank ? { rank: rank.label, combo: game.combo, bonus, progress: 0 } : null;
}

export function stepJump(game, seconds) {
  if (game.phase === 'over') return;
  game.takeoff = advanceEffect(game.takeoff, seconds, .36);
  game.wallKick = advanceEffect(game.wallKick, seconds, .28);
  game.shake = advanceEffect(game.shake, seconds, .32);
  game.praise = advanceEffect(game.praise, seconds, 1.25);

  const oldScroll = game.scroll;
  const screenY = game.y + oldScroll;
  const normalSpeed = game.phase === 'walk' && screenY < HEIGHT / 2 ? 72 : game.scrollSpeed * game.character.spy;
  const fastSpeed = Math.min(240, Math.max(0, FAST_SCROLL_LINE - screenY) * 5);
  game.scroll += Math.max(normalSpeed, fastSpeed) * seconds;
  if (Math.floor(oldScroll / HEIGHT) !== Math.floor(game.scroll / HEIGHT)) extendPlatforms(game);

  const speed = 56 * game.character.spx * game.direction * seconds;
  if (game.phase === 'charge') game.charge += seconds * 1000;
  if (game.phase === 'walk') {
    const x = game.x + speed;
    if (x < 8 || x > WIDTH - 8 || !game.platforms.some(p => p.y === game.y && supports(p, x))) {
      game.direction *= -1;
    } else {
      game.x = x;
      game.walkDistance += Math.abs(speed);
    }
  }
  if (game.phase === 'air') {
    const x = game.x + speed * 2;
    if (x < 8 || x > WIDTH - 8) {
      game.wallKick = { side: x < 8 ? -1 : 1, y: game.y - 13, progress: 0 };
      game.direction *= -1;
    } else game.x = x;
    const fromY = game.y;
    game.y -= game.velocity * seconds;
    game.velocity -= GRAVITY * seconds;
    if (game.roll && game.velocity < ROLL_SPEED_WINDOW) {
      game.roll.direction ??= game.direction;
      game.roll.progress = (ROLL_SPEED_WINDOW - game.velocity) / (2 * ROLL_SPEED_WINDOW);
      if (game.roll.progress >= 1) game.roll = null;
    }
    game.airborneTop = Math.min(game.airborneTop, game.y);
    if (game.y >= fromY) {
      const surface = game.platforms
        .filter(p => fromY <= p.y && p.y <= game.y && supports(p, game.x))
        .reduce((nearest, p) => !nearest || p.y < nearest.y ? p : nearest, null);
      if (surface) {
        const drop = surface.y - game.airborneTop;
        if (drop >= HEAVY_LANDING_DROP) {
          game.shake = { strength: Math.min(8, 3 + (drop - HEAVY_LANDING_DROP) / 36), progress: 0 };
        }
        game.y = surface.y;
        game.phase = 'walk';
        game.roll = null;
        scoreLanding(game);
        game.scrollSpeed = Math.min(-game.y / 120, 36);
        return 'land';
      }
    }
  }
  if (game.scroll - START_SCROLL - 96 > -game.y) {
    game.lives--;
    game.combo = 0;
    game.praise = null;
    game.launchY = null;
    game.roll = null;
    if (!game.lives) game.phase = 'over';
    else {
      game.y = -game.scroll - 32;
      game.airborneTop = game.y;
      game.velocity = 0;
      game.phase = 'air';
      game.takeoff = game.wallKick = game.shake = null;
    }
    return 'hit';
  }
}
