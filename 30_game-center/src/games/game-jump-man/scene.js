import { createStage, drawPixels } from '../../common/stage.js';
import { drawJumpBackground } from './background.js';
import { HEIGHT, START_SCROLL, WIDTH, jumpChargeHeight, jumpChargeLevel } from './rules.js';

const costumes = ['#67d6a3', '#f18abe', '#ffae65', '#67a4f5', '#f17177', '#a1c957'];
const figureBody = ['..111..', '.1122..', '.12221.', '..3333.', '.3333..'];
const standing = ['..333..', '..3.3..', '.44.44.'];
const walking = [standing, ['.3333..', '.3..3..', '44..44.'],
  ['..333..', '..33...', '..44...'], ['..3333.', '..3..3.', '.44..44']];
const airborne = ['..333..', '.43.3..', '....44.'];
const chargedPalette = { 1: '#ffe987', 2: '#fff0b6', 3: '#fcffcb', 4: '#ffd266' };
const chargeColors = ['#529b9c', '#abf9ff', '#e3fff5'];

const materials = [
  { ceiling: 144, fill: '#384854', rim: '#a9bac3', detail: '#28343e',
    pattern: ['....1...', '....1...', '11111111', '1.......', '1.......'] },
  { ceiling: 384, fill: '#6b4535', rim: '#e8b581', detail: '#a06b48',
    pattern: ['...11...', '.11..11.', '........', '11111111', '........'] },
  { ceiling: 768, fill: '#385777', rim: '#99d6f5', detail: '#7894ac',
    pattern: ['........', '.11..11.', '.11..11.', '........', '11111111'] },
  { ceiling: 1280, fill: '#326747', rim: '#afff82', detail: '#62af74',
    pattern: ['.1...1..', '..1...1.', '...1...1', '....1...', '11111111'] },
  { ceiling: Infinity, fill: '#533768', rim: '#e6afff', detail: '#a968c3',
    pattern: ['..1...1.', '.1.1.1.1', '1...1...', '.1.1.1.1', '..1...1.'] },
];

function drawPlatform(rect, platform, y) {
  const { x, w, h } = platform;
  const material = materials.find(({ ceiling }) => -platform.y < ceiling);
  rect(x, y, w, h, material.fill);
  rect(x, y, w, 4, material.rim);
  const palette = { 1: material.detail };
  const textureHeight = material.pattern.length * 2;
  for (let row = 6; row + textureHeight <= h; row += textureHeight) {
    for (let col = 0; col + 16 <= w; col += 16) {
      drawPixels(rect, material.pattern, x + col, y + row, 2, palette);
    }
  }
}

function drawTakeoff(rect, { x, y, strength, progress }, scroll, reducedMotion) {
  const age = reducedMotion ? 0 : progress;
  const floorY = Math.round(y + scroll);
  const spread = Math.round((12 + 32 * strength) * (.35 + .65 * age));
  const size = Math.max(1, Math.round((2 + 4 * strength) * (1 - .65 * age)));
  const lift = Math.round((8 + 18 * strength) * (.25 + .75 * age));
  for (const side of [-1, 1]) {
    rect(Math.round(x + side * spread) - size, floorY - size, 2 * size, size, '#afff82');
    rect(Math.round(x + side * spread * .72), floorY - lift, size, size, '#ffe29c');
    rect(Math.round(x + side * spread * .4), floorY - lift - size * 2, size, size, '#f7ffdc');
  }
}

function drawChargeArc(rect, x, y, radius, color) {
  const size = 2;
  for (let inset = 0; inset <= radius * Math.SQRT1_2; inset += size) {
    const reach = Math.round(Math.sqrt(radius ** 2 - inset ** 2));
    const upper = y - Math.round(reach * .72);
    const lower = y - Math.round(inset * .72);
    rect(x - inset, upper, size, size, color);
    rect(x + inset, upper, size, size, color);
    rect(x - reach, lower, size, size, color);
    rect(x + reach, lower, size, size, color);
  }
}

function drawCharge(rect, game, x, level, reducedMotion) {
  const footY = Math.round(game.y + game.scroll);
  const y = footY - 2;
  const apexY = Math.round(footY - jumpChargeHeight(game));
  const markerY = Math.max(4, apexY);
  const markerX = Math.max(14, Math.min(WIDTH - 14, x));
  const markerColor = level === 1 ? '#ffe889' : '#abf9ff';
  rect(markerX - 13, markerY, 8, 2, markerColor);
  rect(markerX + 5, markerY, 8, 2, markerColor);
  rect(markerX - 1, markerY - 2, 2, 2, markerColor);
  if (apexY < markerY) rect(markerX - 3, markerY, 6, 2, markerColor);

  if (level === 1) {
    drawChargeArc(rect, x, y, 31, '#ffb943');
    drawChargeArc(rect, x, y, 24, '#ffe889');
    rect(x - 13, y, 26, 2, '#ffe889');
    return;
  }

  const travel = reducedMotion ? 0 : game.charge / 320;
  const outerRadius = reducedMotion ? 70 : 70 + level * 24;
  for (let ring = 0; ring < chargeColors.length; ring++) {
    const progress = (travel + ring / chargeColors.length) % 1;
    const radius = Math.round(10 + (outerRadius - 10) * (1 - progress));
    const color = chargeColors[Math.floor(progress * chargeColors.length)];
    drawChargeArc(rect, x, y, radius, color);
  }
}

function drawRollingFigure(rect, pattern, x, headY, palette, roll) {
  const angle = roll.direction * roll.progress * 2 * Math.PI;
  const horizontal = Math.cos(angle);
  const vertical = Math.sin(angle);
  const centerX = x + .5;
  const centerY = headY + 12;
  drawPixels((px, py, w, h, fill) => {
    const offsetX = px + w / 2 - centerX;
    const offsetY = py + h / 2 - centerY;
    const rotatedX = centerX + offsetX * horizontal - offsetY * vertical;
    const rotatedY = centerY + offsetX * vertical + offsetY * horizontal;
    rect(Math.round(rotatedX) - 2, Math.round(rotatedY) - 2, 4, 4, fill);
  }, pattern, x - 10, headY, 3, palette);
}

function drawWallKick(rect, { side, y, progress }, scroll, reducedMotion) {
  const age = reducedMotion ? 0 : progress;
  const edge = side < 0 ? 0 : WIDTH;
  const centerY = Math.round(y + scroll);
  const reach = Math.round(15 + 23 * age);
  const spread = Math.round(8 + 13 * age);
  const size = Math.max(1, Math.round(4 - 3 * age));
  const tipX = edge - side * reach;
  const trailX = edge - side * Math.round(reach * .55);
  rect(tipX - size, centerY, size * 2, size, '#ffe29c');
  rect(trailX - 1, centerY - spread, size, size, '#abf9ff');
  rect(trailX - 1, centerY + spread, size, size, '#abf9ff');
  rect(side < 0 ? 0 : WIDTH - 2, centerY - size, 2, size * 2, '#f7ffdc');
}

export function jumpFramePosition(game, reducedMotion) {
  let dx = 0;
  let dy = 0;
  if (game.shake && !reducedMotion) {
    const { progress, strength } = game.shake;
    const amplitude = strength * (1 - progress);
    dx = Math.round(Math.sin(progress * 29) * amplitude);
    dy = Math.round(Math.cos(progress * 37) * amplitude);
  }
  return {
    x: Math.round(game.x),
    headY: Math.round(game.y + game.scroll) - (game.phase === 'charge' ? 21 : 25),
    dx,
    dy,
  };
}

export function jumpScene(element, currentGame) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  return createStage(element, WIDTH, HEIGHT, screenRect => {
    const game = currentGame();
    if (!game) return;
    const reduced = reducedMotion.matches;
    const { x, headY, dx, dy } = jumpFramePosition(game, reduced);
    const rect = dx || dy ? (x, y, w, h, fill) => screenRect(x + dx, y + dy, w, h, fill) : screenRect;
    drawJumpBackground(rect, screenRect, { stage: game.stage,
      ascent: Math.max(0, game.scroll - START_SCROLL), reducedMotion: reduced });
    for (const platform of game.platforms) {
      const y = Math.round(platform.y + game.scroll);
      if (y > HEIGHT || y + platform.h < 0) continue;
      drawPlatform(rect, platform, y);
    }
    if (game.takeoff) drawTakeoff(rect, game.takeoff, game.scroll, reduced);
    const charging = game.phase === 'charge';
    const chargeLevel = charging ? jumpChargeLevel(game) : 0;
    const fullCharge = chargeLevel === 1;
    if (charging) drawCharge(rect, game, x, chargeLevel, reduced);

    let legs = standing;
    if (game.phase === 'air') legs = airborne;
    else if (game.phase === 'walk' && !reduced) {
      legs = walking[Math.floor(game.walkDistance / 8) % walking.length];
    }
    const figure = [...figureBody, ...legs];
    const roll = !reduced && game.roll?.progress ? game.roll : null;
    const direction = roll?.direction ?? game.direction;
    const pattern = direction < 0 ? figure.map(line => [...line].reverse().join('')) : figure;
    const tremble = fullCharge && !reduced ? Math.round(Math.sin(game.charge / 18) * 1.5) : 0;
    const palette = fullCharge ? chargedPalette : {
      1: '#79a1bd', 2: '#ffbd8a', 3: costumes[game.character.id % costumes.length], 4: '#7b93c0',
    };
    if (roll) drawRollingFigure(rect, pattern, x, headY, palette, roll);
    else drawPixels(rect, pattern, x - 10 + tremble, headY, 3, palette);
    if (game.wallKick) drawWallKick(rect, game.wallKick, game.scroll, reduced);
  });
}
