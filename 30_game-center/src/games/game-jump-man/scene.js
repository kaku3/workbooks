import { createStage, drawPixels } from '../../common/stage.js';
import { drawJumpBackground } from './background.js';
import { hasCardPower } from './cards.js';
import { characterFrame, FRAME_WIDTH, FRAME_HEIGHT } from './character-art.js';
import { characterPalette } from './characters.js';
import { HEIGHT, START_SCROLL, WIDTH, jumpChargeHeight, jumpChargeLevel } from './rules.js';

const spriteSize = 3;
const spriteHalfWidth = Math.floor(FRAME_WIDTH * spriteSize / 2);
const chargedPalette = { 1: '#ffe987', 2: '#fff0b6', 3: '#fcffcb', 4: '#d49835',
  5: '#ffbc40', 6: '#fff8d6', 7: '#745130' };
const chargeColors = ['#529b9c', '#abf9ff', '#e3fff5'];

export function jumpPreview(canvas) {
  const context = canvas.getContext('2d');
  const scenery = document.createElement('canvas');
  scenery.width = canvas.width = WIDTH;
  scenery.height = canvas.height = 128;
  const background = scenery.getContext('2d');
  if (!context || !background) return () => {};

  const ground = canvas.height - 12;
  let lastStage;
  const paint = context => (x, y, w, h, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  };
  const land = paint(background);
  const sprite = paint(context);
  return (stage, character, time) => {
    if (stage !== lastStage) {
      drawJumpBackground(land, land, { stage, ascent: 0, reducedMotion: true, height: ground });
      land(0, ground, WIDTH, 12, stage === 5 ? '#a66e40' : '#1d2b26');
      land(0, ground, WIDTH, 2, stage === 5 ? '#edbe76' : '#60795f');
      for (let x = 5; x < WIDTH; x += 18) land(x, ground + 6, 7, 2, stage === 5 ? '#bc8952' : '#31443a');
      lastStage = stage;
    }
    context.drawImage(scenery, 0, 0);
    const edge = 26;
    const lane = WIDTH - edge * 2;
    const distance = Math.floor(time * .042);
    const offset = distance % (lane * 2);
    const x = time ? edge + Math.min(offset, lane * 2 - offset) : WIDTH / 2;
    const direction = offset < lane ? 1 : -1;
    const pattern = characterFrame(character, 'walk', direction, distance);
    drawPixels(sprite, pattern, x - spriteHalfWidth, ground - FRAME_HEIGHT * spriteSize,
      spriteSize, characterPalette(character));
  };
}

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

const sandPlatform = { fill: '#a66e40', rim: '#edbe76', detail: '#c39560',
  pattern: ['.1......', '.....1..', '...1....', '.......1', '1....1..'] };

function drawPlatform(rect, platform, y, stage) {
  const { x, w, h } = platform;
  const material = stage === 5 && -platform.y < materials[0].ceiling
    ? sandPlatform : materials.find(({ ceiling }) => -platform.y < ceiling);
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
    // Thinner, spaced pixels taper the tips and let the scene show through.
    const tip = inset < radius / 5 ? 1 : size;
    rect(x - reach, lower, tip, tip, color);
    rect(x + reach, lower, tip, tip, color);
  }
  const curl = Math.round(radius * .16);
  for (let tail = 2; tail <= curl; tail += 2) {
    const spread = Math.round(Math.sqrt(radius ** 2 - (tail / .72) ** 2));
    rect(x - spread + 1, y + tail, 1, 1, color);
    rect(x + spread, y + tail, 1, 1, color);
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
  const centerY = headY + FRAME_HEIGHT * spriteSize / 2;
  drawPixels((px, py, w, h, fill) => {
    const offsetX = px + w / 2 - centerX;
    const offsetY = py + h / 2 - centerY;
    const rotatedX = centerX + offsetX * horizontal - offsetY * vertical;
    const rotatedY = centerY + offsetX * vertical + offsetY * horizontal;
    rect(Math.round(rotatedX) - 2, Math.round(rotatedY) - 2, 4, 4, fill);
  }, pattern, x - spriteHalfWidth, headY, spriteSize, palette);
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
    headY: Math.round(game.y + game.scroll) - FRAME_HEIGHT * spriteSize - (game.phase === 'charge' ? -3 : 1),
    dx,
    dy,
  };
}

export function jumpScene(element, currentGame) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let lastGame;
  let previousScroll = 0;
  const trail = [];
  return createStage(element, WIDTH, HEIGHT, screenRect => {
    const game = currentGame();
    if (!game) return;
    if (game !== lastGame) {
      trail.length = 0;
      previousScroll = game.scroll;
      lastGame = game;
    }
    const reduced = reducedMotion.matches;
    const { x, headY, dx, dy } = jumpFramePosition(game, reduced);
    const rect = dx || dy ? (x, y, w, h, fill) => screenRect(x + dx, y + dy, w, h, fill) : screenRect;
    drawJumpBackground(rect, screenRect, { stage: game.stage,
      ascent: Math.max(0, game.scroll - START_SCROLL), reducedMotion: reduced });
    const boost = game.powerFlash;
    const powered = boost > 0 || hasCardPower(game);
    const scroll = game.scroll - previousScroll;
    if (powered && !reduced && (scroll > .1 || boost > 0)) {
      const length = Math.min(120, Math.round(12 + scroll * 9 + boost * 42));
      for (let index = 0; index < 13; index++) {
        const lineX = (index * 71 + 12) % WIDTH;
        const top = (Math.round(game.scroll * (1 + boost)) + index * 91) % HEIGHT;
        rect(lineX, top, index % 3 === 0 ? 2 : 1, length, boost ? '#376665' : '#294956');
        if (boost) rect(lineX, top + Math.round(length * .35), 1, Math.round(length * .45), '#61abad');
      }
    }
    previousScroll = game.scroll;
    for (const platform of game.platforms) {
      const y = Math.round(platform.y + game.scroll);
      if (y > HEIGHT || y + platform.h < 0) continue;
      drawPlatform(rect, platform, y, game.stage);
    }
    if (game.takeoff) drawTakeoff(rect, game.takeoff, game.scroll, reduced);
    const charging = game.phase === 'charge';
    const chargeLevel = charging ? jumpChargeLevel(game) : 0;
    const fullCharge = chargeLevel === 1;
    if (charging) drawCharge(rect, game, x, chargeLevel, reduced);

    const roll = !reduced && game.roll?.progress ? game.roll : null;
    const direction = roll?.direction ?? game.direction;
    const walkDistance = game.phase === 'walk' && !reduced ? game.walkDistance : 0;
    const pattern = characterFrame(game.character.id, game.phase, direction, walkDistance);
    const tremble = fullCharge && !reduced ? Math.round(Math.sin(game.charge / 18) * 1.5) : 0;
    const palette = fullCharge ? chargedPalette : characterPalette(game.character.id);
    if (boost && !fullCharge) {
      palette[1] = '#caffee';
      palette[3] = '#a3ffe2';
    }
    if (powered && !reduced) {
      trail.push({ x, worldY: headY - game.scroll });
      if (trail.length > 12) trail.shift();
      for (let index = 0; index < trail.length - 1; index += 2) {
        const echo = trail[index];
        const color = index < 4 ? '#264551' : index < 8 ? '#3e6976' : '#66a7a1';
        drawPixels(rect, pattern, echo.x - spriteHalfWidth, Math.round(echo.worldY + game.scroll), spriteSize,
          { 1: color, 2: color, 3: color, 4: color, 5: color, 6: color, 7: color });
      }
    } else trail.length = 0;
    if (roll) drawRollingFigure(rect, pattern, x, headY, palette, roll);
    else drawPixels(rect, pattern, x - spriteHalfWidth + tremble, headY, spriteSize, palette);
    if (game.wallKick) drawWallKick(rect, game.wallKick, game.scroll, reduced);
  });
}
