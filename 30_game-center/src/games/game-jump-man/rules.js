import Random from '../../common/random.js';
import { load, mathRecord } from '../../common/storage.js';
import { characters } from './characters.js';
import { cardEffect, cardMultiplier, newCardRun, stepCards, useCardEffect } from './cards.js';
import { addHazardRow, stepHazards } from './hazards.js';

export const WIDTH = 320;
export const HEIGHT = 448;
const GROUND_HEIGHT = 64;
export const START_SCROLL = HEIGHT - GROUND_HEIGHT;
const ROW_HEIGHT = 48;
const GRAVITY = 400;
const MIN_JUMP_SPEED = 245;
const MAX_JUMP_SPEED = 400;
const TOWN_MAX_PLATFORM_GAP = 192;
const TOWN_PLATFORM_PATTERN = [true, true, true, false, true, true, false];
const COMBO_DURATION = 5;
const ROLL_SPEED_WINDOW = 56;
const FAST_SCROLL_LINE = HEIGHT * .4;
const SCROLL_SPEED_SCALE = 1.25;
const HEAVY_LANDING_DROP = ROW_HEIGHT * 4;
const DEFEAT_DURATION = .65;
const landingRanks = [
  { rise: 176, label: 'EXCELLENT', points: 3 },
  { rise: 144, label: 'GREAT', points: 2 },
  { rise: 96, label: 'COOL', points: 1 },
  { rise: 32, label: 'NICE', points: 0 },
];

export const stageNames = ['VILLAGE', 'TOWN', 'CITY', 'MOUNTAIN', 'FOREST', 'DESERT', 'COAST'];
export const stageCount = stageNames.length;
const requiredClears = [0, 1, 2, 4, 8, 12, 16];
export const stageKey = stage => `jump:stage:${stage}`;
export const characterKey = (stage, id) => `${stageKey(stage)}:character:${id}`;
export const clearKey = stage => `${stageKey(stage)}:clear`;
export const characterClearKey = (stage, id) => `${characterKey(stage, id)}:clear`;
const goalHeights = [2000, 1920, 2400, 3000, 2280, 3800, 7200];
export const stageGoalHeight = stage => goalHeights[stage];
const rowCounts = [2, 3, 2, 1, 2, 3];
const coverageAfterVillage = [65, 61, 58, 54, 46, 40];
const stageGapSteps = [[1], [1, 2], [1, 2, 2], [1, 2, 2, 2]];

export function jumpStageProgress(rewardedClears = new Set()) {
  const stages = stageNames.map((_, stage) => {
    const clearedCharacters = new Set(characters.filter(({ id }) =>
      load(characterClearKey(stage, id), false) === true || rewardedClears.has(`${stage}:${id}`)
    ).map(({ id }) => id));
    const cleared = clearedCharacters.size > 0 || load(clearKey(stage), false) === true;
    return { cleared, clearedCharacters, required: requiredClears[stage] };
  });

  // A stage cleared before progression was added remains playable.
  let lastUnlocked = Math.max(0, stages.findLastIndex(stage => stage.cleared));
  while (lastUnlocked < stageCount - 1 &&
    Math.max(Number(stages[lastUnlocked].cleared), stages[lastUnlocked].clearedCharacters.size) >= stages[lastUnlocked + 1].required) {
    lastUnlocked++;
  }
  return { stages, lastUnlocked, lastVisible: Math.min(lastUnlocked + 1, stageCount - 1) };
}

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

function extendPlatforms(game) {
  const { random, stage, goalHeight } = game;
  const gapSteps = stageGapSteps[stage] ?? stageGapSteps[0];
  const widthScale = stage === 1 ? .9 : stage === 2 ? .8 : 1;
  const extraGap = stage === 1 ? 5 : 0;
  const minGap = stage === 0 ? 44 : ROW_HEIGHT + stage * 4 + extraGap;
  const maxGap = stage === 0 ? 52 : ROW_HEIGHT + 12 + stage * 6 + extraGap;
  const limit = game.mapHeight + HEIGHT;
  while (game.mapHeight < limit && game.mapHeight < goalHeight) {
    const row = game.row++;
    const isTown = stage === 1;
    // Keep the original random draws so removing TOWN rows preserves the remaining platform widths and lanes.
    const keepRow = !isTown || TOWN_PLATFORM_PATTERN[row % TOWN_PLATFORM_PATTERN.length];
    const height = isTown ? Math.min(game.mapHeight, game.townPlatformHeight + TOWN_MAX_PLATFORM_GAP) : game.mapHeight;
    const y = -height;
    const rowStart = game.platforms.length;
    if (stage === 0) {
      const wide = random.nextInt(194, 206);
      const narrow = random.nextInt(42, 48);
      const margin = random.nextInt(8, 12);
      const [left, right] = row % 2 === 0 ? [wide, narrow] : [narrow, wide];
      game.platforms.push({ x: margin, y, w: left, h: 18 }, { x: WIDTH - margin - right, y, w: right, h: 18 });
    } else {
      const count = rowCounts[row % rowCounts.length];
      const slot = Math.floor(WIDTH / count);
      for (let index = 0; index < count; index++) {
        const coverage = (coverageAfterVillage[stage - 1] + random.nextInt(-6, 6)) / 100;
        const width = Math.round(slot * coverage);
        const shift = Math.min(40, Math.floor((slot - width) / 2) - 2);
        const x = index * slot + Math.floor((slot - width) / 2) + random.nextInt(-shift, shift);
        const narrowedWidth = Math.round(width * widthScale);
        if (keepRow) {
          game.platforms.push({ x: x + Math.floor((width - narrowedWidth) / 2), y, w: narrowedWidth, h: 18 });
        }
      }
    }
    if (keepRow) {
      addHazardRow(game, game.platforms.slice(rowStart), WIDTH);
      if (isTown) game.townPlatformHeight = height;
    }
    const steps = gapSteps[row % gapSteps.length];
    game.mapHeight += random.nextInt(minGap, maxGap) * steps;
    if (goalHeight - game.mapHeight < ROW_HEIGHT / 2) {
      game.platforms.push({ x: 0, y: -goalHeight, w: WIDTH, h: 18, goal: true });
      game.mapHeight = goalHeight;
    }
  }
  game.platforms = game.platforms.filter(platform => platform.y + game.scroll < HEIGHT * 1.5);
}

export function newJump(stage, characterId, cardSeed = Math.floor(Math.random() * 0x7fffffff)) {
  const game = {
    stage, character: characters[characterId], random: new Random(stage),
    x: WIDTH / 4, y: 0, direction: 1, velocity: 0,
    scroll: START_SCROLL, scrollSpeed: 0, mapHeight: 56, row: 0, goalHeight: stageGoalHeight(stage),
    phase: 'walk', charge: 0, score: 0, heightScore: 0, lives: characters[characterId].life,
    combo: 0, comboBonus: 0, comboTime: 0, bonusScore: 0, praise: null,
    townPlatformHeight: 0,
    walkDistance: 0, airborneTop: 0, launchY: null, takeoff: null, roll: null, wallKick: null, shake: null,
    landingWalkDistance: 0, landingAge: 0, hardLanding: false, rolled: false, kicked: false,
    ...newCardRun(cardSeed),
    hazards: [], hazardCount: 0, hazardGrace: 0, hitStop: null, defeatProgress: null,
    abilityCooldown: 0, abilityEffect: null,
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

export function hasFloorBarrier(game, platform) {
  return game.barrierBaseY !== null && platform.y < game.barrierBaseY && !platform.goal;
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
    game.comboBonus = bonus;
    game.comboTime = COMBO_DURATION;
  } else if (game.combo && !(game.hardLanding && useCardEffect(game, 'safe')) && !(rank && useCardEffect(game, 'keep'))) {
    game.combo = game.comboBonus = game.comboTime = 0;
  }
  game.bonusScore += bonus;
  game.heightScore = Math.max(game.heightScore, Math.floor(-game.y / 32));
  game.score = game.heightScore + game.bonusScore;
  game.praise = rank ? { rank: rank.label, combo: game.combo, bonus, progress: 0 } : null;
}

function takeHit(game) {
  const blocked = useCardEffect(game, 'shield');
  if (!blocked) game.lives--;
  delete game.cardEffects.clean;
  game.combo = game.comboBonus = game.comboTime = 0;
  game.praise = null;
  game.launchY = null;
  game.roll = null;
  return !blocked;
}

function recoverFromHazard(game) {
  game.hazardGrace = 1.6;
  game.velocity = 205;
  game.airborneTop = game.y;
  game.phase = 'air';
  game.defeatProgress = null;
}

function hitHazard(game, seconds, previous) {
  if (!stepHazards(game, seconds, previous, HEIGHT)) return false;
  game.charge = 0;
  game.takeoff = game.wallKick = game.shake = null;
  const lostLife = takeHit(game);
  game.hitStop = { remaining: lostLife ? .5 : .08, blocked: !lostLife, phase: previous.air ? 'air' : 'walk' };
  if (lostLife) {
    game.phase = 'defeat';
    game.defeatProgress = 0;
  } else recoverFromHazard(game);
  return true;
}

export function stepJump(game, seconds) {
  if (game.phase === 'over' || game.phase === 'clear') return;
  if (game.hitStop) {
    const remaining = game.hitStop.remaining - seconds;
    if (remaining > 0) {
      game.hitStop.remaining = remaining;
      return;
    }
    game.hitStop = null;
    seconds = -remaining;
  }
  if (game.phase === 'defeat') {
    game.defeatProgress = Math.min(1, game.defeatProgress + seconds / DEFEAT_DURATION);
    if (game.defeatProgress === 1) {
      if (game.lives) recoverFromHazard(game);
      else game.phase = 'over';
    }
    return;
  }
  game.takeoff = advanceEffect(game.takeoff, seconds, .36);
  game.wallKick = advanceEffect(game.wallKick, seconds, .28);
  game.shake = advanceEffect(game.shake, seconds, .32);
  game.abilityEffect = advanceEffect(game.abilityEffect, seconds, 1.05);
  game.praise = advanceEffect(game.praise, seconds, 1.25);
  if (game.combo) {
    game.comboTime = Math.max(0, game.comboTime - seconds);
    if (!game.comboTime) game.combo = game.comboBonus = 0;
  }
  if (game.phase === 'walk') game.landingAge += seconds;

  const oldScroll = game.scroll;
  const screenY = game.y + oldScroll;
  const normalSpeed = game.phase === 'walk' && screenY < HEIGHT / 2 ? 72 : game.scrollSpeed * game.character.spy;
  const fastSpeed = Math.min(240, Math.max(0, FAST_SCROLL_LINE - screenY) * 5);
  const stageSpeed = game.stage === 2 ? 1.12 : 1;
  const scrollModifier = cardMultiplier(cardEffect(game, 'hurry') - (cardEffect(game, 'breath') ? .3 : 0));
  game.scroll += Math.max(normalSpeed * stageSpeed * scrollModifier, fastSpeed) * SCROLL_SPEED_SCALE * seconds;
  if (Math.floor(oldScroll / HEIGHT) !== Math.floor(game.scroll / HEIGHT)) extendPlatforms(game);

  const onPlatform = x => game.platforms.some(p => p.y === game.y && (hasFloorBarrier(game, p) || supports(p, x)));
  if (game.barrierBaseY !== null) {
    game.cardEffects.barrier = Math.max(0, cardEffect(game, 'barrier') - seconds);
    if (!game.cardEffects.barrier) {
      game.barrierBaseY = null;
      if (game.phase !== 'air' && !onPlatform(game.x)) {
        game.phase = 'air';
        game.velocity = 0;
        game.airborneTop = game.y;
      }
    }
  }

  const previous = { x: game.x, y: game.y, air: game.phase === 'air' };
  const speed = 56 * game.character.spx * game.direction * seconds;
  if (game.phase === 'charge') game.charge += seconds * 1000;
  if (game.phase === 'walk') {
    const x = game.x + speed * cardMultiplier(cardEffect(game, 'walk'));
    if (x < 8 || x > WIDTH - 8 || !onPlatform(x)) {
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
      const stageGrip = game.stage === 0 ? 14 : (stageCount - 1 - game.stage) * 2;
      const grip = Math.max(-8, Math.min(16, stageGrip + cardEffect(game, 'grip')));
      const nearest = reach => crossed.reduce((top, p) => {
        const reachable = hasFloorBarrier(game, p) || supports(p, game.x, reach);
        return reachable && (!top || p.y < top.y) ? p : top;
      }, null);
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
        if (!hasFloorBarrier(game, surface)) {
          game.x = Math.max(8, Math.min(WIDTH - 8, Math.max(surface.x, Math.min(surface.x + surface.w, game.x))));
        }
        game.phase = surface.goal ? 'clear' : 'walk';
        game.landingAge = 0;
        game.landingWalkDistance = game.walkDistance;
        game.roll = null;
        stepCards(game, seconds, previous, HEIGHT);
        if (hitHazard(game, seconds, previous)) return 'hit';
        scoreLanding(game);
        game.scrollSpeed = Math.min(-game.y / 120, 36);
        return surface.goal ? 'clear' : 'land';
      }
    }
  }
  stepCards(game, seconds, previous, HEIGHT);
  if (hitHazard(game, seconds, previous)) return 'hit';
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
    takeHit(game);
    if (!game.lives) game.phase = 'over';
    else {
      game.hazardGrace = Math.max(game.hazardGrace, 1.6);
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
