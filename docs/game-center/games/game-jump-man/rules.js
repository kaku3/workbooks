import Random from '../../common/random.js';
import { load, mathRecord } from '../../common/storage.js';
import { characters } from './characters.js';

export const WIDTH = 320;
export const HEIGHT = 448;
const GROUND_HEIGHT = 64;
const ROW_HEIGHT = 48;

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
    scroll: HEIGHT - GROUND_HEIGHT, scrollSpeed: 0, mapHeight: 56,
    phase: 'walk', charge: 0, score: 0, lives: characters[characterId].life,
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

export function releaseCharge(game) {
  if (game.phase !== 'charge') return false;
  // A tap still reaches the first row. Holding raises the jump toward the original cap.
  game.velocity = Math.min(400, 245 + game.charge * game.character.jp / 3);
  game.phase = 'air';
  return true;
}

function supports(platform, x) {
  return platform.x <= x && x <= platform.x + platform.w;
}

export function stepJump(game, seconds) {
  if (game.phase === 'over') return;
  const oldScroll = game.scroll;
  const hurry = game.phase === 'walk' && -game.y > game.scroll - HEIGHT / 2;
  game.scroll += (hurry ? 72 : game.scrollSpeed * game.character.spy) * seconds;
  if (Math.floor(oldScroll / HEIGHT) !== Math.floor(game.scroll / HEIGHT)) extendPlatforms(game);

  const speed = 56 * game.character.spx * game.direction * seconds;
  if (game.phase === 'charge') game.charge += seconds * 1000;
  if (game.phase === 'walk') {
    const x = game.x + speed;
    if (x < 8 || x > WIDTH - 8 || !game.platforms.some(p => p.y === game.y && supports(p, x))) {
      game.direction *= -1;
    } else game.x = x;
  }
  if (game.phase === 'air') {
    const x = game.x + speed * 2;
    if (x < 8 || x > WIDTH - 8) game.direction *= -1;
    else game.x = x;
    const fromY = game.y;
    game.y -= game.velocity * seconds;
    game.velocity -= 400 * seconds;
    if (game.y >= fromY) {
      const surface = game.platforms
        .filter(p => fromY <= p.y && p.y <= game.y && supports(p, game.x))
        .reduce((nearest, p) => !nearest || p.y < nearest.y ? p : nearest, null);
      if (surface) {
        game.y = surface.y;
        game.phase = 'walk';
        game.score = Math.max(game.score, Math.floor(-game.y / 32));
        game.scrollSpeed = Math.min(-game.y / 120, 36);
        return 'land';
      }
    }
  }
  if (game.scroll - (HEIGHT - GROUND_HEIGHT) - 96 > -game.y) {
    game.lives--;
    if (!game.lives) game.phase = 'over';
    else {
      game.y = -game.scroll - 32;
      game.velocity = 0;
      game.phase = 'air';
    }
    return 'hit';
  }
}
