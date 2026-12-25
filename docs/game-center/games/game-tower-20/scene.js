import { drawPixels } from '../../common/stage.js';
import { directions, isRockWall, LANTERN, movementTool, OPEN_CHEST1, OPEN_CHEST2, sightRadius, TILE, tileKey, TRAP_KIT, walkingDamage } from './tower-rules.js';

const size = 32;
const columns = 9;
const rows = 9;
const doorMapScale = 3;
const doorMapSillOffset = 26 - size / 2;
const doorSillOffset = 13;
const runnerHeight = 33;
const doorOpeningHeight = Math.round(runnerHeight * 1.25);
const width = columns * size;
const height = rows * size;

const openChest = ['.22222.', '2333332', '2333332', '2222222', '3112113', '3111113', '.33333.'];
const meat = ['...222.', '..21112', '..21111', '..1111.', '.3111..', '333....', '33.....'];
const coinStackTop = [
  '....222222222....',
  '..2222222111222..',
  '.222211111111133.',
  '22221111111111333',
  '32211111111111333',
  '33111111111333333',
];
const coinStackLayer = ['33444444444444333', '34121111211131433', '34121111211131433'];

// Each icon has an item-specific silhouette, a lit face, and a shaded face.
const icons = {
  [TILE.COIN]: [['..111..', '.11211.', '1123111', '1123111', '1123111', '.11133.', '..333..'], '#ffc45b', '#fff4a1', '#c47626'],
  [TILE.KEY1]: [['.111...', '11.11..', '11.11..', '.11111.', '....111', '....1.1', '.......'], '#b9d7ed', '#fcffff', '#66849d'],
  [TILE.KEY2]: [['.111...', '12121..', '12.21..', '.11111.', '....121', '....1.1', '.......'], '#ffc54a', '#fff3a5', '#bc7621'],
  [TILE.PLUS0_PORTION]: [meat, '#b25236', '#ffb17a', '#fff0ce'],
  [TILE.RANDOM0_PORTION]: [meat, '#826492', '#d8aff2', '#ded2ae'],
  [TILE.PLUS_PORTION]: [['..333..', '..111..', '.11111.', '1124211', '1144411', '1124211', '.11111.'], '#278aa6', '#81dfea', '#e8b577', '#f6ffff'],
  [TILE.MATTOCK]: [['.2222..', '21.112.', '...1.12', '...3...', '...3...', '...3...', '...3...'], '#9cb5c6', '#eef8ff', '#d19965'],
  [TILE.SWORD]: [['.....22', '....221', '...221.', '..221..', '3.21...', '.31....', '3..3...'], '#8abed6', '#ecfbff', '#e7ac61'],
  [TILE.CHEST1]: [['.22222.', '2111112', '2112112', '3332333', '3111113', '3111113', '.33333.'], '#a66d48', '#e3ab72', '#5f372d'],
  [TILE.CHEST2]: [['.22222.', '2111112', '2112112', '3332333', '3111113', '3111113', '.33333.'], '#d4a444', '#fff0a7', '#8e5223'],
  [OPEN_CHEST1]: [openChest, '#a66d48', '#e3ab72', '#4d2d2a'],
  [OPEN_CHEST2]: [openChest, '#d4a444', '#fff0a7', '#5c3726'],
  [TILE.DOOR]: [['.22222.', '2211122', '2131312', '2131312', '2131222', '2131312', '2222222'], '#609a83', '#d6f4bc', '#315c56'],
  [LANTERN]: [['..222..', '..232..', '.22222.', '.21212.', '.21212.', '.21112.', '.33333.'], '#ffc254', '#fff5be', '#af612a'],
  [TRAP_KIT]: [['.......', '.22222.', '2111112', '2131312', '2133312', '2111112', '.22222.'], '#3ea498', '#b4f5df', '#24404b'],
};
const doorIcon = icons[TILE.DOOR];
const [doorPattern, ...doorColors] = doorIcon;
const doorFrame = [doorPattern.map((row, index) =>
  index === 0 || index === doorPattern.length - 1 ? row : row[0] + '.'.repeat(row.length - 2) + row.at(-1)), ...doorColors];
const doorLeaf = [doorPattern.slice(1, -1).map(row => row.slice(1, -1)), ...doorColors];
const enemies = {
  [TILE.ENEMY0]: [
    ['..222..', '.22111.', '.21111.', '1141411', '3333333'],
    '#ed7468', '#ffbba3', '#a73d55', '#481e35',
  ],
  [TILE.ENEMY1]: [
    ['2..22..2', '11.11.11', '.111111.', '..1414..', '..1111.2', '.33333.2', '.3.333.2', '..3..3..'],
    '#7ca951', '#c8df84', '#6d4733', '#2c3924',
  ],
  [TILE.ENEMY2]: [
    ['...222..4', '..22122.4', '..24242.4', '...222..2', '.11331112', '111131112', '.132231..', '.133331..', '..3..3...'],
    '#668ccb', '#dbebd3', '#34486a', '#f5cb64',
  ],
  [TILE.ENEMY3]: [
    [
      '..222.33', '.2112.33', '.1414.33', '.2112..3', '31111113', '31133133',
      '.113311.', '.333333.', '.33..33.', '.31..13.', '.33..33.',
    ],
    '#bd8052', '#e6bb82', '#694637', '#fff0b8',
  ],
  [TILE.ENEMY4]: [
    [
      '..2..3....2..', '.223.33...234', '2233333122344', '.333311111124',
      '..33111112113', '.3111111133..', '331..33..33..', '.3...3....3..',
    ],
    '#ca7735', '#ffe095', '#803b39', '#ffefad',
  ],
};
const compactIcons = new Set([TILE.CHEST1, TILE.CHEST2, OPEN_CHEST1, OPEN_CHEST2]);
const trapHoles = [[-9, -8], [9, -8], [0, 0], [-9, 8], [9, 8]];

function sprite(rect, pattern, x, y, scale, palette) {
  const outline = Math.max(1, Math.floor(scale / 2));
  for (const [dx, dy] of [[-outline, 0], [outline, 0], [0, -outline], [0, outline]]) {
    drawPixels(rect, pattern, x + dx, y + dy, scale, { 1: '#101416', 2: '#101416', 3: '#101416', 4: '#101416' });
  }
  drawPixels(rect, pattern, x, y, scale, palette);
}

function drawIcon(rect, [pattern, face, bright, shaded, accent], x, y, scale) {
  sprite(rect, pattern, x, y, scale, { 1: face, 2: bright, 3: shaded, 4: accent });
}

function iconFor(tile) {
  return enemies[tile] ?? icons[tile];
}

function drawCenteredIcon(rect, icon, x, y, scale) {
  const [pattern] = icon;
  drawIcon(rect, icon, x - pattern[0].length * scale / 2, y - pattern.length * scale / 2, scale);
}

function iconCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  draw((x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  });
  return canvas;
}

export function itemIcon(tile) {
  const scale = tile === TILE.COIN ? 2 : 3;
  const icon = iconFor(tile);
  const pattern = icon?.[0];
  const iconSize = enemies[tile] ? Math.max(32, Math.max(pattern.length, pattern[0].length) * scale + 2) : 24;
  return iconCanvas(iconSize, iconSize, rect => {
    if (tile === TILE.PEAK) drawTrapHoles(rect, 12, 12);
    else drawCenteredIcon(rect, icon, iconSize / 2, iconSize / 2, scale);
  });
}

export function coinStackIcon(count) {
  const [, face, bright, shaded] = icons[TILE.COIN];
  const pattern = [...coinStackTop];
  for (let i = 0; i < count; i++) pattern.push(...coinStackLayer);
  pattern.push('.333333333333333.');
  const width = 32;
  const height = Math.max(width, pattern.length + 2);
  const left = Math.floor((width - pattern[0].length) / 2);
  return iconCanvas(width, height, rect => {
    drawIcon(rect, [pattern, face, bright, shaded, '#101416'], left, height - pattern.length - 1, 1);
  });
}

function cameraOffset(position, length, visible) {
  if (length < visible) return -Math.floor((visible - length) / 2);
  return Math.min(Math.max(position - Math.floor(visible / 2), -1), length - visible + 1);
}

const clamp01 = value => Math.max(0, Math.min(1, value));
const ease = progress => progress * progress * (3 - 2 * progress);
export const chestTiming = { lid: 270, closeUp: 420, pullBack: 660, end: 800 };

function chestPose(elapsed) {
  const returnToCenter = ease(clamp01((chestTiming.end - elapsed) / (chestTiming.end - chestTiming.pullBack)));
  return {
    turn: ease(clamp01(elapsed / 145)) * returnToCenter,
    reach: ease(clamp01((elapsed - 65) / (chestTiming.lid - 65))) * returnToCenter,
    opening: ease(clamp01((elapsed - chestTiming.lid) / (chestTiming.closeUp - chestTiming.lid))),
  };
}

function drawOpeningChest(ctx, rect, closedTile, openTile, x, floorY, scale, opening) {
  const [openPattern, ...openPalette] = icons[openTile];
  const [closedPattern, ...closedPalette] = icons[closedTile];
  const hingeY = floorY - 3 * scale;
  drawIcon(rect, [openPattern.slice(4), ...openPalette], x, hingeY, scale);
  const lifted = opening >= .5;
  const lid = lifted ? openPattern : closedPattern;
  const palette = lifted ? openPalette : closedPalette;
  ctx.save();
  ctx.translate(x, hingeY);
  ctx.scale(1, .22 + .78 * Math.abs(opening * 2 - 1));
  drawIcon(rect, [lid.slice(0, 4), ...palette], 0, -4 * scale, scale);
  ctx.restore();
}

export const doorTiming = { openAt: .39, walkAt: .64, landings: [.69, .81, .93] };

export function combatAnimation(swordsUsed) {
  const special = swordsUsed === 5;
  const lead = special ? 100 : 82;
  const first = special ? 310 : 192;
  const finisherCharge = special ? 190 : 0;
  const strikes = Array.from({ length: swordsUsed }, (_, index) =>
    first + index * (special ? 205 : 180) + (index === swordsUsed - 1 ? finisherCharge : 0));
  const finishHold = special ? 690 : swordsUsed === 1 ? 570 : 440;
  return { special, lead, strikes, finisherCharge, finishHold,
    duration: swordsUsed ? strikes.at(-1) + finishHold + 155 : 250 };
}

function reactionCamera(combat, trap, chest, offsetX, offsetY) {
  const combatZoom = combat ? (combat.special ? .53 : .39)
    * ease(clamp01((combat.elapsed + (combat.swordsUsed ? 0 : 90)) / 110))
    * ease(clamp01((combat.duration - combat.elapsed) / 160)) : 0;
  const trapZoom = trap ? .1 * ease(clamp01(trap.progress * 5)) * ease(clamp01((1 - trap.progress) * 2)) : 0;
  const chestZoom = chest ? .12 * ease(clamp01(chest.elapsed / chestTiming.closeUp))
    * ease(clamp01((chestTiming.end - chest.elapsed) / (chestTiming.end - chestTiming.pullBack))) : 0;
  const zoom = Math.max(combatZoom, trapZoom, chestZoom);
  const focus = (combatZoom === zoom && combat) || (trapZoom === zoom && trap) || chest;
  const focusX = (focus.x - offsetX + .5 - (focus.dx ?? 0) * .3) * size;
  const focusY = (focus.y - offsetY + .5 - (focus.dy ?? 0) * .3) * size;
  const pan = focus === combat ? combatZoom * .7 : 0;
  const center = (coordinate, span) => Math.max(-span * zoom, Math.min(0,
    -coordinate * zoom + (span / 2 - coordinate) * pan));
  return { x: center(focusX, width), y: center(focusY, height), scale: 1 + zoom };
}

export function mazePoint(game, lift = 0, { camera = game, tile = game, combat, trap, chest } = {}) {
  const offsetX = cameraOffset(camera.x, game.map[0].length, columns);
  const offsetY = cameraOffset(camera.y, game.map.length, rows);
  const x = (tile.x - offsetX + .5) * size;
  const y = (tile.y - offsetY + .5) * size - lift;
  if (!combat && !trap && !chest) return { x: x / width, y: y / height };
  const view = reactionCamera(combat, trap, chest, offsetX, offsetY);
  return { x: (x * view.scale + view.x) / width, y: (y * view.scale + view.y) / height };
}

const shopFloor = { edge: '#343935', faces: ['#5b5a4b', '#62604e'], top: '#777260', left: '#6a6655', seam: '#4a4a40', fleck: '#535247' };
const floorByDamage = {
  1: { edge: '#243e3d', faces: ['#42716d', '#4b8079'], top: '#78aaa0', left: '#628d84', seam: '#344f4d', fleck: '#3d5e5a' },
  2: { edge: '#462b2d', faces: ['#865451', '#975f57'], top: '#c08775', left: '#ab7266', seam: '#623e40', fleck: '#744b48' },
};

function drawStone(ctx, rect, x, y, wall, variation, floor = shopFloor) {
  if (!wall) {
    rect(x, y, size, size, floor.edge);
    rect(x + 1, y + 1, size - 2, size - 2, floor.faces[Number(variation)]);
    rect(x + 2, y + 2, size - 4, 1, floor.top);
    rect(x + 2, y + 3, 1, size - 5, floor.left);
    rect(x + 3, y + size - 3, size - 6, 1, floor.seam);
    rect(x + (variation ? 8 : 21), y + (variation ? 10 : 21), 3, 1, floor.fleck);
    return;
  }
  rect(x, y, size, size, '#242d30');
  const top = ctx.createLinearGradient(x, y, x, y + 13);
  top.addColorStop(0, '#9da496');
  top.addColorStop(1, '#7e887d');
  rect(x + 1, y + 1, size - 2, 13, top);
  rect(x + 2, y + 1, size - 4, 2, '#c2c6ab');
  rect(x + (variation ? 11 : 20), y + 3, 1, 10, '#68776e');
  rect(x + 1, y + 14, size - 2, 2, '#535e57');
  const face = ctx.createLinearGradient(x, y + 16, x, y + 31);
  face.addColorStop(0, '#616e67');
  face.addColorStop(1, '#39474a');
  rect(x + 1, y + 16, size - 2, 14, face);
  rect(x + 2, y + 23, size - 4, 1, '#39474a');
  rect(x + (variation ? 16 : 9), y + 16, 1, 7, '#45534e');
  rect(x + (variation ? 8 : 22), y + 24, 1, 6, '#303b3d');
}

const wallFinishes = [
  { brick: [32, 29], rock: [211, 15] },
  { brick: [83, 27], rock: [135, 21] },
  { brick: [197, 30], rock: [224, 25] },
  { brick: [271, 27], rock: [252, 23] },
  { brick: [44, 37], rock: [40, 18] },
].map(({ brick, rock }) => {
  const shades = ([hue, saturation], lightness) => lightness.map(light => `hsl(${hue} ${saturation}% ${light}%)`);
  return {
    brick: [
      shades(brick, [14, 31, 38, 29, 24, 20, 16, 11]),
      shades(brick, [17, 55, 71, 48, 41, 34, 27, 13]),
    ],
    rock: [
      shades(rock, [18, 31, 24, 28, 39, 20]),
      shades(rock, [26, 49, 39, 46, 62, 31]),
    ],
  };
});

const wallFinish = floor => wallFinishes[Math.min(wallFinishes.length - 1, Math.floor(floor / 5))];

export function wallFragmentColors(floor) {
  const [, top, edge, , , , seam] = wallFinish(floor).brick[1];
  return { top, edge, seam };
}

function drawBreakableWall(rect, x, y, variation, [base, top, edge, first, second, third, seam, shadow]) {
  rect(x, y, size, size, base);
  rect(x + 1, y + 1, 30, 6, top);
  rect(x + 2, y + 1, 28, 1, edge);

  for (const [row, stone] of [first, second, third].entries()) {
    const rowY = y + 8 + row * 7;
    const split = variation === (row % 2 === 0) ? 11 : 20;
    rect(x + 1, rowY, 30, 6, stone);
    rect(x + 2, rowY, 28, 1, top);
    rect(x + split, rowY, 2, 6, seam);
  }
  const crack = x + (variation ? 18 : 13);
  rect(crack, y + 8, 1, 5, shadow);
  rect(crack - 2, y + 12, 3, 1, shadow);
  rect(crack - 2, y + 13, 1, 4, shadow);
  rect(crack - 4, y + 16, 3, 1, shadow);
  rect(x + 1, y + 28, 30, 4, shadow);
}

function drawRockWall(ctx, rect, x, y, variation, [base, top, middle, bottom, edge, seam]) {
  const facet = (color, points) => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(x + (variation ? size - px : px), y + py);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  rect(x, y, size, size, base);
  facet(top, [[0, 6], [8, 0], [25, 0], [32, 6], [21, 14], [10, 12], [4, 17], [0, 14]]);
  facet(middle, [[0, 14], [4, 17], [10, 12], [21, 14], [25, 23], [16, 28], [6, 25], [0, 30]]);
  facet(bottom, [[16, 28], [25, 23], [32, 24], [32, 32], [9, 32]]);
  facet(edge, [[4, 5], [10, 1], [18, 1], [11, 4], [7, 8]]);
  facet(seam, [[22, 15], [32, 8], [32, 19], [25, 22]]);
}

function drawOutside(ctx, image, floor, offsetX) {
  if (!image?.naturalWidth || !image.complete) return;
  const altitude = clamp01(floor / 20);
  const span = Math.floor(Math.min(image.naturalWidth, image.naturalHeight) * .88);
  const x = Math.round((image.naturalWidth - span) * (.32 + .32 * clamp01(offsetX / 14)));
  const y = Math.round((image.naturalHeight - span) * (1 - altitude));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, x, y, span, span, 0, 0, width, height);
  ctx.restore();
}

function drawMapFog(ctx, rect, x, y, mapWidth, mapHeight) {
  const fog = '12, 17, 23';
  rect(x, y, mapWidth, mapHeight, `rgba(${fog}, .67)`);
  rect(x + 4, y + 4, mapWidth - 8, mapHeight - 8, `rgba(${fog}, .34)`);
  const inset = 9;
  const right = x + mapWidth - inset;
  const innerHeight = mapHeight - inset * 2;
  rect(x + inset, y + inset, mapWidth - inset * 2, innerHeight, `rgba(${fog}, .25)`);
  ctx.fillStyle = `rgba(${fog}, .5)`;
  ctx.beginPath();
  for (let stripeX = x + inset; stripeX < right; stripeX += 12) {
    ctx.rect(stripeX, y + inset, Math.min(10, right - stripeX), innerHeight);
  }
  ctx.fill();
}

export function drawMazeShop(canvas) {
  canvas.width = 320;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  for (let row = 0; row < 10; row++) {
    for (let column = -1; column < 10; column++) {
      drawStone(ctx, rect, column * size + row % 2 * 16, row * size, row < 8, (column + row * 3) % 4 < 2);
    }
  }
  rect(0, 0, 320, 320, '#18191478');
  ctx.beginPath();
  ctx.moveTo(117, 158);
  ctx.lineTo(117, 73);
  ctx.arc(160, 73, 43, Math.PI, 0);
  ctx.lineTo(203, 158);
  ctx.closePath();
  ctx.fillStyle = '#191b18';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#766955';
  ctx.stroke();

  for (const x of [15, 222]) {
    rect(x, 40, 83, 94, '#211811');
    rect(x + 2, 42, 79, 90, '#3d2a1d');
    for (const y of [42, 83, 128]) {
      rect(x, y, 83, 6, '#8d613a');
      rect(x, y, 83, 2, '#c28c51');
    }
  }
  drawIcon(rect, icons[TILE.PLUS_PORTION], 26, 60, 3);
  drawIcon(rect, icons[TILE.KEY1], 58, 63, 2.5);
  drawIcon(rect, icons[TILE.CHEST1], 40, 105, 3);
  drawIcon(rect, icons[TILE.MATTOCK], 235, 60, 3);
  drawIcon(rect, icons[TILE.SWORD], 267, 61, 3);
  drawIcon(rect, icons[TILE.CHEST2], 251, 105, 3);

  rect(40, 220, 240, 45, '#4c3021');
  for (let x = 45; x < 280; x += 22) rect(x, 232, 2, 31, '#39261c');
  rect(33, 215, 254, 12, '#a07446');
  rect(33, 215, 254, 3, '#cc9b59');
  for (const x of [106, 214]) {
    const glow = ctx.createRadialGradient(x, 96, 2, x, 96, 92);
    glow.addColorStop(0, '#ffc66e74');
    glow.addColorStop(1, '#ffad4e00');
    rect(x - 92, 4, 184, 184, glow);
    drawIcon(rect, icons[LANTERN], x - 7, 89, 2);
  }
}

function shadow(ctx, x, y, radiusX, radiusY) {
  ctx.fillStyle = 'rgba(12, 15, 17, .62)';
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHalo(ctx, opacity) {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.beginPath();
  ctx.ellipse(0, -25.5, 6.4, 2.25, -.08, 0, 2 * Math.PI);
  ctx.strokeStyle = '#ffc96e';
  ctx.lineWidth = 2.4;
  ctx.shadowColor = '#ffde91';
  ctx.shadowBlur = 7;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff5c9';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

const finishPoses = [
  { reach: 13, handY: 2, lean: .12, blade: .92 },
  { reach: 9, handY: -15, lean: -.15, blade: -.38 },
  { reach: 16, handY: -5, lean: .23, blade: 1.58 },
];

const vomitStart = .52;
function drawMealParticles(ctx, rect, mouthX, mouthY, progress, sick) {
  const bursts = sick ? [vomitStart, .67] : [.08, .33, .58];
  const colors = sick ? ['#84a93d', '#cfe879', '#f4e38e'] : ['#e58b5c', '#ffca91', '#fff0c2'];
  const duration = sick ? .27 : .2;
  ctx.save();
  for (const start of bursts) {
    const burst = (progress - start) / duration;
    if (sick && burst >= 0 && burst < .65) {
      ctx.globalAlpha = clamp01(burst * 9) * clamp01((.65 - burst) * 5);
      const reach = 4 + 11 * clamp01(burst * 3);
      ctx.beginPath();
      ctx.moveTo(mouthX, mouthY);
      ctx.quadraticCurveTo(mouthX + reach * .58, mouthY - 2.5, mouthX + reach, mouthY + 2);
      ctx.strokeStyle = '#354623';
      ctx.lineWidth = 4.4;
      ctx.stroke();
      ctx.strokeStyle = '#b8d46b';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    for (let index = 0; index < 5; index++) {
      const age = (progress - start - index * .012) / duration;
      if (age < 0 || age >= 1) continue;
      const travel = age * (sick ? 12 + index * 2 : 4 + index);
      const arc = age * (index - 3) * 1.8 + age * age * (sick ? 9 : 5);
      const size = sick && index % 2 === 0 ? 3 : 1.5;
      ctx.globalAlpha = Math.min(1, (1 - age) * 3);
      rect(mouthX + travel, mouthY + arc, size, size, colors[index % colors.length]);
    }
  }
  ctx.restore();
}

function mattockAttack({ dx, dy, progress, recoil }) {
  const facing = dx || 1;
  const lift = ease(clamp01(progress / .58));
  const strike = ease(clamp01((progress - .58) / .42));
  const followThrough = strike * (1 - ease(recoil));
  const aim = Math.atan2(dy, Math.abs(dx)) + Math.PI / 2;
  const raisedAngle = dy < 0 ? -.95 : -.58;
  return {
    facing,
    mattock: {
      handX: facing * (5 + 2 * lift + (dx ? 6 : 1) * followThrough),
      handY: 1 - 11 * lift + (dy * 8 + 6) * strike,
      angle: .08 + (raisedAngle - .08) * lift + (aim - raisedAngle) * strike + .28 * recoil,
      lean: facing * (.14 * followThrough - .1 * lift * (1 - strike)),
      opacity: 1 - ease(clamp01((recoil - .42) / .58)),
    },
  };
}

function bottlePose({ drinking, progress }) {
  if (drinking) {
    const tip = ease(clamp01(progress / .31)) * ease(clamp01((1 - progress) / .26));
    const swallow = Math.sin(progress * 40) * .55 * tip;
    return { x: 8 + 3 * tip, y: -3 - 10 * tip + swallow, angle: -1.48 * tip, lean: -.16 * tip,
      crouch: 0, alpha: 1 - ease(clamp01((progress - .85) / .15)) };
  }
  const lift = ease(clamp01((progress - .08) / .52));
  const stash = ease(clamp01((progress - .72) / .28));
  return { x: 8 - 4 * stash, y: 7 - 15 * lift + 6 * stash, angle: -.24 * lift,
    lean: .16 * (1 - lift), crouch: 3.5 * (1 - lift), alpha: 1 - stash };
}

function drawRunner(ctx, rect, x, y, stride, meal, attack, injured, raisedKey, chest, bottle) {
  ctx.save();
  ctx.translate(x, y);
  const finish = attack?.finish;
  const mattock = attack?.mattock;
  if (finish) ctx.rotate(finish.lean * attack.facing);
  if (mattock) ctx.rotate(mattock.lean);
  const chestTurn = chest?.turn ?? 0;
  const reach = chest?.reach ?? 0;
  if (chestTurn > 0) {
    ctx.rotate((.12 + .13 * (1 - chest.opening)) * reach);
    stride *= 1 - chestTurn;
  }
  if (injured) {
    ctx.translate(0, 2);
    ctx.rotate(-.19 + Math.max(0, stride) * .12);
    stride *= .42;
  }
  const mealProgress = meal?.progress ?? 0;
  const eating = meal?.sick ? clamp01(mealProgress / .32) : mealProgress;
  const chew = meal ? Math.max(0, Math.sin(eating * 8 * Math.PI))
    * Math.min(1, eating * 12, (1 - eating) * 10) : 0;
  const nausea = meal?.sick ? ease(clamp01((mealProgress - .30) / .13))
    * ease(clamp01((.91 - mealProgress) / .27)) : 0;
  const heave = meal?.sick ? ease(clamp01((mealProgress - (vomitStart - .055)) / .09))
    * ease(clamp01((1 - mealProgress) / .24)) : 0;
  if (meal) {
    ctx.scale(meal.facing, 1);
    ctx.translate(0, 2.6 * chew - nausea + heave * (3 + Math.sin(mealProgress * 22) * 1.5));
    ctx.rotate(.13 * chew + .52 * heave);
    stride *= 1 - Math.max(chew, heave) * .85;
  }
  const holding = bottle && bottlePose(bottle);
  if (holding) {
    ctx.scale(bottle.facing, 1);
    ctx.translate(0, holding.crouch);
    ctx.rotate(holding.lean);
    stride *= .35;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const color = injured ? '#ff816e' : '#eaffeb';
  const outline = injured ? '#482023' : '#152720';
  const bite = meal ? ease(clamp01(eating * 15)) * ease(clamp01((1 - eating) * 5)) * (.68 + chew * .32) : 0;
  const handX = 6.5 - 3 * bite - 3 * heave;
  const handY = 1 - 14 * bite - 3 * heave;
  const swing = attack?.progress ?? 0;
  const strike = Math.sin(swing * Math.PI);
  const attackHandY = mattock?.handY ?? finish?.handY ?? (attack?.weapon === 'sword' ? -8 + 10 * swing : -5);
  const attackHandX = mattock?.handX ?? (attack?.facing ?? 1) * (finish?.reach ?? 7 + 8 * strike);
  const lift = raisedKey === undefined ? 0 : ease(clamp01(raisedKey * 5)) * ease(clamp01((1 - raisedKey) * 5));
  const lootLift = chest?.lootTile === undefined ? 0 : ease(clamp01((chest.elapsed - chestTiming.closeUp) / 90))
    * ease(clamp01((chestTiming.end - chest.elapsed) / (chestTiming.end - chestTiming.pullBack)));
  const lootHandX = 6 + 6 * lootLift;
  const lootHandY = 1 - 13 * lootLift;
  const latchHandX = 5.2 + 10 * reach;
  const latchHandY = 1.5 - (3 + 7 * (chest?.opening ?? 0)) * reach;
  const chestHandX = latchHandX + (lootHandX - latchHandX) * lootLift;
  const chestHandY = latchHandY + (lootHandY - latchHandY) * lootLift;

  ctx.beginPath();
  for (const side of [-1, 1]) {
    const step = side * stride;
    const forward = Math.max(0, step);
    ctx.moveTo(side * 3.2, -7.6);
    if (holding) {
      ctx.lineTo(holding.x + side * 3.4, holding.y + 3.7);
    } else if (side === 1 && chestTurn > 0) {
      ctx.lineTo(4.5 + 4.5 * reach, -3 + 2 * lootLift);
      ctx.lineTo(chestHandX, chestHandY);
    } else if (raisedKey !== undefined) ctx.lineTo(side * (7 - 4 * lift), -5 - 24 * lift);
    else if (side === attack?.facing) ctx.lineTo(attackHandX, attackHandY);
    else if (side === 1 && meal) ctx.lineTo(handX, handY);
    else if (heave > 0) {
      ctx.lineTo(-5, -2);
      ctx.lineTo(-5 + 6 * heave, 1.5 - 4 * heave);
    }
    else {
      ctx.lineTo(side * (4.5 + forward * 1.2), -3 - step * 1.2);
      ctx.lineTo(side * (5.2 + forward * 1.7), 1.5 - step * 2.5);
    }
    ctx.moveTo(side * 1.6, -.7);
    ctx.lineTo(side * (1.8 + forward * 1.5), 4 - forward * 2.1);
    ctx.lineTo(side * (2.1 + Math.abs(stride) * 1.7), 9 - forward * 4);
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.7;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-2.6, 1.5);
  ctx.lineTo(-3.5, -6.8);
  ctx.quadraticCurveTo(-3.4, -10.2, 0, -10.2);
  ctx.quadraticCurveTo(3.4, -10.2, 3.5, -6.8);
  ctx.lineTo(2.6, 1.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(1.1 * chestTurn, -15.8 + 1.3 * reach, 4.55 + 1.15 * nausea, 4.55 + .9 * nausea, 0, 0, Math.PI * 2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.fill();
  if (nausea > 0) {
    ctx.save();
    ctx.globalAlpha *= nausea;
    ctx.fillStyle = '#6ba8f5';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = nausea > .35 ? '#152c59' : outline;
  for (const eye of [-1.55, 1.55]) {
    ctx.beginPath();
    const eyeX = eye * (1 - .35 * chestTurn) + 2.55 * chestTurn;
    const eyeY = -16.35 + 2 * reach;
    if (heave > .45) {
      ctx.fillRect(eyeX - .8, eyeY, 1.6, .7);
    } else {
      ctx.arc(eyeX, eyeY, (eye < 0 ? .8 * (1 - .7 * chestTurn) : .8) + .22 * nausea, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const mouthX = 2.65 * chestTurn + 1.15 * heave;
  const mouthY = -14.2 + 1.7 * reach;
  ctx.fillRect(mouthX - 1.3, mouthY, 2.6 - 1.3 * chestTurn + heave * .65, .95 + chew * 1.45 + heave * 1.8);
  if (attack?.weapon === 'sword') {
    ctx.save();
    ctx.translate(attackHandX, attackHandY);
    ctx.scale(attack.facing, 1);
    ctx.rotate(finish?.blade ?? (swing - .45) * 1.6);
    drawIcon(rect, icons[TILE.SWORD], -4, -9, 1.8);
    ctx.restore();
  }
  if (mattock) {
    ctx.save();
    ctx.translate(attackHandX, attackHandY);
    ctx.scale(attack.facing, 1);
    ctx.rotate(mattock.angle);
    ctx.globalAlpha *= mattock.opacity;
    drawIcon(rect, icons[TILE.MATTOCK], -6.3, -11.7, 1.8);
    ctx.restore();
  }
  if (meal && eating < .78) {
    const scale = (1.16 - Math.floor(eating * 4) * .17) * Math.min(1, (.78 - eating) * 9);
    drawCenteredIcon(rect, icons[meal.tile], handX + 1, handY - 2, scale);
  }
  if (meal) drawMealParticles(ctx, rect, mouthX + 1.3, mouthY + 1, mealProgress, meal.sick);
  if (holding) {
    ctx.save();
    ctx.globalAlpha *= holding.alpha;
    ctx.translate(holding.x, holding.y);
    ctx.rotate(holding.angle);
    drawCenteredIcon(rect, icons[TILE.PLUS_PORTION], 0, 0, 2.25);
    ctx.restore();
  }
  if (chest && reach > 0 && chest.elapsed < chestTiming.lid) {
    ctx.save();
    ctx.globalAlpha = ease(clamp01(reach * 2));
    ctx.translate(chestHandX + 2, chestHandY);
    ctx.rotate(-.6 + .4 * reach);
    drawCenteredIcon(rect, icons[TILE.KEY1], 0, 0, .85);
    ctx.restore();
  }
  if (lootLift > 0) {
    ctx.save();
    ctx.globalAlpha = lootLift;
    ctx.shadowColor = '#ffdc91';
    ctx.shadowBlur = 5 * lootLift;
    drawCenteredIcon(rect, icons[chest.lootTile], chestHandX + 3, chestHandY - 8, 1.5 + .45 * lootLift);
    ctx.restore();
  }
  if (raisedKey !== undefined) {
    const keyY = -10 - 25 * lift;
    ctx.save();
    ctx.globalAlpha = clamp01((1 - raisedKey) * 6);
    ctx.shadowColor = '#ffcb54';
    ctx.shadowBlur = 11 * lift;
    drawCenteredIcon(rect, icons[TILE.KEY2], 0, keyY, 2.2 + lift * .55);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2 + raisedKey * 2;
      const radius = 11 + 9 * lift;
      const px = Math.cos(angle) * radius;
      const py = keyY + Math.sin(angle) * radius * .65;
      rect(px - 2, py, 5, 1, '#ffe79c');
      rect(px, py - 2, 1, 5, '#ffe79c');
    }
    ctx.restore();
  }
  ctx.restore();
}

function dangerMark(rect) {
  rect(7, -24, 9, 13, '#37191d');
  rect(8, -23, 7, 11, '#ff7964');
  rect(10, -22, 3, 5, '#fff0be');
  rect(10, -16, 3, 2, '#fff0be');
}

const previewTiles = { mattock: TILE.MATTOCK, sword: TILE.SWORD, trapKit: TRAP_KIT };
const directionArrow = ['..1..', '.111.', '11111'];

function drawMovementTools(ctx, rect, game, offsetX, offsetY, time, playerAtTile) {
  let visibleTool = false;
  for (const [dx, dy] of Object.values(directions)) {
    const x = game.x + dx;
    const y = game.y + dy;
    const tool = movementTool(game, x, y);
    if (!tool) continue;
    visibleTool = true;
    const owned = game.save[tool.key] ?? 0;
    const float = time === null ? 0 : Math.sin(time / 220 + dx - dy) * 2;
    const centerX = (x - offsetX + .5) * size;
    const centerY = Math.max(9, (y - offsetY) * size + 5 + float);
    const scale = tool.count >= 3 ? 1 : 2;
    const spacing = scale === 1 ? 9 : 14;
    const icon = icons[previewTiles[tool.key]];
    ctx.save();
    for (let index = 0; index < tool.count; index++) {
      ctx.globalAlpha = index < owned ? .66 : .3;
      const row = Math.floor(index / 3);
      const rowCount = Math.min(3, tool.count - row * 3);
      const x = centerX + (index % 3 - (rowCount - 1) / 2) * spacing;
      drawCenteredIcon(rect, icon, Math.round(x), Math.round(centerY + row * spacing), scale);
    }
    if (playerAtTile || tool.key === 'mattock') {
      const lastRow = Math.floor((tool.count - 1) / 3);
      const keyY = Math.round(centerY + lastRow * spacing + icon[0].length * scale / 2 + 6);
      ctx.globalAlpha = .5;
      ctx.translate(Math.round(centerX) + .5, keyY + .5);
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#27332b';
      ctx.fill();
      ctx.rotate(Math.atan2(dx, -dy));
      drawPixels(rect, directionArrow, -2.5, -1.5, 1, { 1: '#fff0c9' });
    }
    ctx.restore();
  }
  return visibleTool;
}

const swordPassDirection = index => index % 2 ? -1 : 1;

function jumpingFinisher({ dx, dy, lead, finishHold, duration }, x, y, hit, age, facing, reach) {
  const approach = ease(clamp01(1 + age / lead));
  const landing = clamp01(age / 125);
  const settle = ease(clamp01((age - finishHold) / (duration - hit - finishHold)));
  const forward = age < 0 ? -reach * (1 - approach) : reach * .62 * ease(landing) * (1 - settle);
  const height = age < 0 ? 13 * approach : 13 * (1 - landing ** 2);
  const chop = ease(clamp01((age + 45) / 105));
  return {
    x: x + dx * forward,
    y: y + dy * forward,
    height,
    attack: settle < .5 ? { weapon: 'sword', facing, finish: {
      reach: 6 + 6 * chop, handY: -18 + 23 * chop, lean: -.13 + .34 * chop, blade: -.8 + 3 * chop,
    } } : null,
  };
}

function swordMotion(combat, x, y, elapsed) {
  const { dx, dy, lead, special, strikes, finisherCharge, finishHold, duration, from } = combat;
  const first = strikes[0];
  const startX = from ? (from.x - combat.x) * size : -dx * size;
  const startY = from ? (from.y - combat.y) * size : -dy * size;
  const pass = strikes.findLastIndex(time => elapsed >= time - lead);
  if (pass < 0) {
    const charge = special ? clamp01(elapsed / (first - lead)) : undefined;
    const pull = 6 * ease(charge ?? 0);
    return { x: x + startX - dx * pull, y: y + startY - dy * pull, charge,
      attack: { weapon: 'sword', facing: dx || dy, progress: .13 } };
  }

  const hit = strikes[pass];
  const direction = swordPassDirection(pass);
  const facing = (dx || dy) * direction;
  const reach = special ? 43 : 36;
  const exitTime = special ? 50 : 45;
  const age = elapsed - hit;
  const chargeStart = strikes.at(-1) - lead - finisherCharge;
  if (finisherCharge && pass === strikes.length - 2 && elapsed >= chargeStart) {
    const charge = clamp01((elapsed - chargeStart) / finisherCharge);
    return { x: x + dx * direction * reach, y: y + dy * direction * reach, charge,
      attack: { weapon: 'sword', facing: -facing, progress: .13 + charge * .13 } };
  }
  if (special && pass === strikes.length - 1) return jumpingFinisher(combat, x, y, hit, age, facing, reach);
  if (age < 0) {
    const remaining = 1 - clamp01(1 + age / lead) ** 1.4;
    const offset = -direction * reach * remaining;
    return {
      x: x + (pass === 0 ? (startX - dx * (special ? 6 : 0)) * remaining : dx * offset),
      y: y + (pass === 0 ? (startY - dy * (special ? 6 : 0)) * remaining : dy * offset),
      attack: { weapon: 'sword', facing, progress: .18 + (1 - remaining) * .48 },
    };
  }
  const settle = pass === strikes.length - 1 ? ease(clamp01((age - finishHold) / (duration - hit - finishHold))) : 0;
  const slide = 1 - (1 - clamp01(age / exitTime)) ** 2;
  const forward = direction * reach * slide * (1 - settle);
  const lane = direction * (special ? 11 : 7) * Math.sin(Math.PI * slide);
  return { x: x + dx * forward - dy * lane, y: y + dy * forward + dx * lane,
    attack: settle < .5 ? { weapon: 'sword', facing, finish: finishPoses[pass % finishPoses.length] } : null };
}

function drawSplitEnemy(ctx, rect, x, y, { tile, dx, dy, special, strikes }, progress) {
  const icon = enemies[tile];
  const [pattern] = icon;
  const singleHit = strikes.length === 1;
  const bounds = Math.hypot(pattern[0].length, pattern.length) * 1.5 + 2;
  const swing = swordPassDirection(strikes.length - 1);
  const angle = Math.atan2(dy, dx) - swing * .65;
  const alongX = Math.cos(angle) * bounds;
  const alongY = Math.sin(angle) * bounds;
  const acrossX = -alongY;
  const acrossY = alongX;
  const flight = clamp01(progress / .76);
  const spread = 1 - (1 - flight) ** 2;
  const knockX = dx * swing;
  const knockY = dy * swing;
  const view = ctx.getTransform();
  const screenX = view.a * x + view.e;
  const screenY = view.d * y + view.f;
  const room = knockX
    ? (knockX > 0 ? width - screenX : screenX) / view.a - pattern[0].length * 1.5
    : (knockY > 0 ? height - screenY : screenY) / view.d - pattern.length * 1.5;
  const reach = Math.min(special ? 65 : 46, Math.max(8, room - 9));
  const distance = reach * spread;
  const separation = singleHit ? 1 - (1 - clamp01(progress / .48)) ** 2 : spread;
  const split = Math.min((special ? 17 : singleHit ? 14 : 11) * separation, distance * .7);
  const rise = Math.sin(flight * Math.PI) * (special ? 13 : 7);
  const driftX = -knockY * rise;
  const driftY = knockX ? -rise : 0;
  const fadeAt = singleHit ? .64 : .54;
  const transparency = singleHit ? .18 : .26;
  const opacity = (1 - transparency * ease(clamp01(progress / .15))) * (1 - ease(clamp01((progress - fadeAt) / (1 - fadeAt))));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + knockX * distance + driftX + side * acrossX / bounds * split,
      y + knockY * distance + driftY + side * acrossY / bounds * split);
    ctx.rotate(side * .55 * spread);
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.moveTo(-alongX, -alongY);
    ctx.lineTo(alongX, alongY);
    ctx.lineTo(alongX + side * acrossX, alongY + side * acrossY);
    ctx.lineTo(-alongX + side * acrossX, -alongY + side * acrossY);
    ctx.closePath();
    ctx.clip();
    drawCenteredIcon(rect, icon, 0, 0, 3);
    ctx.restore();
  }
}

function drawSlash(ctx, rect, x, y, { dx, dy, special, strikes }, index, age) {
  const last = index === strikes.length - 1;
  const long = special && last;
  const direction = swordPassDirection(index);
  const span = long ? 54 : special ? 41 : 32;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  if (long) {
    ctx.translate(dx * 5, 8 * age);
    ctx.moveTo(-10, -span);
    ctx.quadraticCurveTo(10, -span * .25, 3, span * .66);
  } else {
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(1, direction);
    ctx.translate(direction * 12 * age, 0);
    ctx.moveTo(-span, span * .68);
    ctx.quadraticCurveTo(span * .28, span * .35, span, -span * .72);
  }
  ctx.globalAlpha = (1 - age) ** 1.3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = last ? '#ffbe68' : '#63e8cf';
  ctx.lineWidth = long ? 13 : 8;
  ctx.stroke();
  ctx.strokeStyle = '#fffad7';
  ctx.lineWidth = long ? 4.4 : 2.8;
  ctx.stroke();
  for (const side of [-1, 1]) {
    const reach = (long ? 32 : 17) * age;
    rect(direction * (8 + reach), side * (7 + reach * .55), long ? 6 : 3, 2, '#fff1b6');
  }
  ctx.restore();
}

function drawSwordFight(ctx, rect, x, y, combat) {
  const { tile, dx, dy, strikes, elapsed, finishHold, special } = combat;
  const finalHit = strikes.at(-1);
  if (elapsed >= finalHit) {
    const split = (elapsed - finalHit) / finishHold;
    if (split < 1) drawSplitEnemy(ctx, rect, x, y, combat, split);
  } else {
    const lastHit = strikes.findLast(time => time <= elapsed);
    const recoil = lastHit === undefined ? 0 : Math.max(0, 1 - (elapsed - lastHit) / 80) * 5;
    drawCenteredIcon(rect, enemies[tile], x + dx * recoil, y + dy * recoil, 3);
  }
  for (const [index, time] of strikes.entries()) {
    const age = (elapsed - time) / (special && time === finalHit ? 270 : 195);
    if (age >= 0 && age < 1) drawSlash(ctx, rect, x, y, combat, index, age);
  }
}

const bareStrike = [0];
function drawConcentrationLines(ctx, x, y, { elapsed, strikes, special }) {
  const hits = strikes.length ? strikes : bareStrike;
  const strike = hits.findIndex(time => elapsed >= time - 85 && elapsed < time + 84);
  if (strike < 0) return;
  const age = elapsed - hits[strike];
  const opacity = ease(clamp01((age + 85) / 70)) * ease(clamp01((84 - age) / 66));
  if (!opacity) return;
  ctx.save();
  ctx.globalAlpha = opacity * (special ? .54 : .39);
  ctx.fillStyle = special ? '#ffe4a1' : '#d6f5ef';
  ctx.beginPath();
  for (let i = 0; i < 28; i++) {
    const angle = i * Math.PI / 14 + strike * .079 + Math.sin(i * 12.3 + strike * 1.7) * .105;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const reach = Math.min((dx > 0 ? width - x : x) / Math.max(.001, Math.abs(dx)),
      (dy > 0 ? height - y : y) / Math.max(.001, Math.abs(dy)));
    if (reach < 40) continue;
    const inner = Math.max(42, reach * (.57 - opacity * .09 + ((i + strike) % 5) * .072));
    const thickness = i % 3 === 0 ? 2.4 : .9;
    ctx.moveTo(x + dx * inner, y + dy * inner);
    ctx.lineTo(x + dx * reach - dy * thickness, y + dy * reach + dx * thickness);
    ctx.lineTo(x + dx * reach + dy * thickness, y + dy * reach - dx * thickness);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawBareHit(ctx, rect, x, y, { tile, dx, dy, elapsed, duration }) {
  const age = clamp01(elapsed / duration);
  const recoil = (1 - (1 - age) ** 2) * 22;
  ctx.save();
  ctx.globalAlpha = 1 - age;
  drawCenteredIcon(rect, enemies[tile], x + dx * recoil, y + dy * recoil - Math.sin(age * Math.PI) * 7, 3);
  ctx.restore();
  if (elapsed < 0 || age >= .42) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.globalAlpha = 1 - age / .42;
  const hitX = 8 + age * 10;
  rect(hitX - 3, -9, 7, 4, '#fff1b6');
  rect(hitX + 6, -13 - age * 12, 4, 3, '#ffc866');
  rect(hitX + 7, -2 + age * 12, 5, 3, '#ffc866');
  ctx.restore();
}

function drawOpeningDoor(ctx, rect, x, threshold, scale, opening) {
  const span = doorPattern[0].length * scale;
  const left = x - span / 2;
  const top = threshold - doorPattern.length * scale;
  if (!opening) {
    drawIcon(rect, doorIcon, left, top, scale);
    return;
  }

  const insetLeft = left + scale;
  const insetTop = top + scale;
  const openingWidth = span - 2 * scale;
  const openingHeight = (doorPattern.length - 2) * scale;
  rect(insetLeft, insetTop, openingWidth, openingHeight, '#111816');

  const bottomStep = threshold - scale;
  const stepRise = scale * .4;
  for (let step = 3; step >= 0; step--) {
    const tread = openingWidth * (.9 - step * .16);
    const level = bottomStep - (step + 1) * stepRise;
    rect(x - tread / 2, level, tread, stepRise, step < 2 ? '#737863' : '#505b4f');
    rect(x - tread / 2, level, tread, stepRise * .24, step < 2 ? '#a8ac88' : '#727d66');
  }

  const angle = opening * Math.PI * .44;
  ctx.save();
  ctx.beginPath();
  ctx.rect(insetLeft, insetTop, openingWidth, openingHeight);
  ctx.clip();
  ctx.transform(Math.cos(angle), Math.sin(angle) * .15, 0, 1, insetLeft, insetTop);
  drawIcon(rect, doorLeaf, 0, 0, scale);
  ctx.restore();
  drawIcon(rect, doorFrame, left, top, scale);
}

function drawTrapHoles(rect, x, y) {
  for (const [dx, dy] of trapHoles) {
    const cx = x + dx;
    const cy = y + dy;
    rect(cx - 3, cy - 1, 7, 4, '#a48b70');
    rect(cx - 2, cy - 3, 5, 6, '#302322');
    rect(cx - 3, cy - 2, 7, 4, '#201920');
    rect(cx - 2, cy + 2, 5, 1, '#c09a7a');
  }
}

function drawTrapSpikes(rect, x, y, extension) {
  const height = Math.round(13 * extension);
  for (const [dx, dy] of trapHoles) {
    const cx = x + dx;
    const cy = y + dy;
    for (let rise = 0; rise < height; rise++) {
      const half = rise > height * .65 ? 0 : rise > height * .32 ? 1 : 2;
      rect(cx - half, cy - rise, half * 2 + 1, 1, '#d47169');
      rect(cx - half, cy - rise, half + 1, 1, '#ffe3cc');
    }
  }
}

function drawBlood(rect, x, y, progress) {
  if (progress < 0) return;
  const spread = 1 - (1 - progress) ** 2;
  const fade = 1 - progress;
  const drops = [[-23, -14], [-19, 5], [-13, -22], [-5, -27], [7, -23], [13, -12], [22, -16], [20, 5]];
  drops.forEach(([dx, dy], index) => {
    const left = Math.round(x + dx * spread);
    const top = Math.round(y - 3 + dy * spread + 12 * progress ** 2);
    const pixel = index % 3 === 0 ? 4 : 3;
    rect(left, top, pixel, pixel, `rgba(180, 29, 48, ${fade})`);
    rect(left, top, pixel - 1, 1, `rgba(255, 102, 117, ${fade})`);
  });
}

function drawHealAura(ctx, rect, x, y, progress) {
  const radius = 16 + 15 * progress;
  const opacity = Math.min(progress * 8, 1) * (1 - progress);
  const glow = ctx.createRadialGradient(x, y, 3, x, y, radius);
  glow.addColorStop(0, `rgba(148, 255, 160, ${opacity * .32})`);
  glow.addColorStop(.62, `rgba(98, 255, 135, ${opacity * .45})`);
  glow.addColorStop(1, 'rgba(98, 255, 135, 0)');
  rect(x - radius, y - radius, 2 * radius, 2 * radius, glow);
  ctx.beginPath();
  ctx.ellipse(x, y + 10 - 8 * progress, radius - 2, 5 + 5 * progress, 0, 0, 2 * Math.PI);
  ctx.strokeStyle = `rgba(132, 255, 165, ${opacity * .8})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + progress;
    const px = Math.round(x + Math.cos(angle) * (radius - 4));
    const py = Math.round(y + Math.sin(angle) * 12 - 14 * progress);
    rect(px, py, 2, 3, `rgba(175, 255, 185, ${opacity})`);
  }
}

export function mazeScene(canvas, landscape, outside) {
  canvas.width = landscape.width = width;
  canvas.height = landscape.height = height;
  const ctx = canvas.getContext('2d');
  const landscapeContext = landscape.getContext('2d', { alpha: false });
  if (!ctx || !landscapeContext) throw new Error('Canvas unavailable');
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  return (game, position = game, { trap, chest, aura = -1, bounce = 0, meal, bottle, combat, intactWall, wallSwing, raisedKey,
    exitProgress = null, deathProgress = null, enemyTime = null } = {}) => {
    const { bob = 0, stride = 0 } = position;
    const offsetX = cameraOffset(position.x, game.map[0].length, columns);
    const offsetY = cameraOffset(position.y, game.map.length, rows);
    const playerX = (position.x - offsetX) * size;
    const playerY = (position.y - offsetY) * size;
    const centerX = playerX + size / 2;
    const centerY = playerY + size / 2;
    const doorX = (game.x - offsetX + .5) * size;
    const doorY = (game.y - offsetY + .5) * size;
    const growth = Math.min(1, (exitProgress ?? 0) / doorTiming.openAt);
    const doorGrowth = growth * growth * (3 - 2 * growth);
    const targetScale = doorOpeningHeight / (doorPattern.length - 2);
    const doorScale = doorMapScale + (targetScale - doorMapScale) * doorGrowth;
    const sill = doorMapSillOffset + (doorSillOffset - doorMapSillOffset) * doorGrowth;
    const radius = sightRadius(game) * size;
    const floor = floorByDamage[walkingDamage(game.save.floor)];
    const walls = wallFinish(game.save.floor);
    const fog = '#101619';
    const litTiles = [];
    if (chest) chest = { ...chest, ...chestPose(chest.elapsed) };
    let animatedEnemies = false;
    let view;
    const mapWidth = game.map[0].length;
    const mapHeight = game.map.length;
    landscapeContext.fillStyle = fog;
    landscapeContext.fillRect(0, 0, width, height);
    drawOutside(landscapeContext, outside, game.save.floor, offsetX);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    if (exitProgress !== null) {
      const zoom = 1 - (1 - exitProgress) ** 2;
      const focusY = doorY + (sill - doorPattern.length * doorScale / 2) * doorGrowth;
      ctx.translate(doorX + (width / 2 - doorX) * zoom, focusY + (height / 2 - focusY) * zoom);
      ctx.scale(1 + zoom * 2.7, 1 + zoom * 2.7);
      ctx.translate(-doorX, -focusY);
    } else if (combat || trap || chest) {
      view = reactionCamera(combat, trap, chest, offsetX, offsetY);
      ctx.translate(view.x, view.y);
      ctx.scale(view.scale, view.scale);
    }
    ctx.save();
    if (exitProgress !== null) {
      const fall = Math.min(1, exitProgress / .53);
      const angle = fall * fall * (3 - 2 * fall) * Math.PI / 2;
      const threshold = doorY + sill;
      // Project the floor rotating around the doorstep. The door is drawn after restoring this transform.
      ctx.translate(0, threshold);
      ctx.scale(1, Math.max(.001, Math.cos(angle)));
      ctx.translate(0, -threshold);
    }
    // The veil shows the landscape beneath it. Only the seen tiles are drawn above it.
    drawMapFog(ctx, rect, Math.round(-offsetX * size), Math.round(-offsetY * size), mapWidth * size, mapHeight * size);
    for (let mapY = Math.floor(offsetY); mapY < offsetY + rows; mapY++) {
      for (let mapX = Math.floor(offsetX); mapX < offsetX + columns; mapX++) {
        const key = tileKey(mapX, mapY);
        if (!game.seen.has(key)) continue;
        const x = Math.round((mapX - offsetX) * size);
        const y = Math.round((mapY - offsetY) * size);
        const breakingWall = intactWall?.x === mapX && intactWall.y === mapY;
        const wall = breakingWall || game.seen.get(key);
        const rock = wall && isRockWall(game, mapX, mapY);
        const variation = (mapX * 3 + mapY) % 5 < 2;
        if (rock) drawRockWall(ctx, rect, x, y, variation, walls.rock[0]);
        else if (wall) drawBreakableWall(rect, x, y, variation, walls.brick[0]);
        else {
          rect(x, y, size, size, fog);
          rect(x, y, size - 1, size - 1, floor.edge);
        }
        if (game.lit.has(key)) {
          const closedChest = chest?.x === mapX && chest.y === mapY && chest.elapsed < chestTiming.lid;
          const tile = breakingWall ? TILE.WALL : closedChest ? chest.closedTile : game.map[mapY][mapX];
          litTiles.push({ x, y, rock, variation, tile, showIcon: game.visible.has(key),
            enemyOffset: mapX * 137 + mapY * 83 });
        }
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();
    for (const { x, y } of litTiles) ctx.rect(x, y, size, size);
    ctx.clip();
    for (const { x, y, tile, variation, rock } of litTiles) {
      if (rock) drawRockWall(ctx, rect, x, y, variation, walls.rock[1]);
      else if (tile === TILE.WALL) drawBreakableWall(rect, x, y, variation, walls.brick[1]);
      else drawStone(ctx, rect, x, y, false, variation, floor);
    }
    const light = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    light.addColorStop(0, game.fuel ? 'rgba(255, 190, 92, .38)' : 'rgba(255, 206, 128, .25)');
    light.addColorStop(.74, 'rgba(255, 206, 128, .04)');
    light.addColorStop(1, 'rgba(17, 24, 27, .48)');
    rect(centerX - radius, centerY - radius, radius * 2, radius * 2, light);
    ctx.restore();

    // Keep visible objects crisp at the edge of the light, and never draw hidden ones.
    for (const { x, y, tile, showIcon, enemyOffset } of litTiles) {
      if (!showIcon) continue;
      if (exitProgress !== null && tile === TILE.DOOR) continue;
      if (tile === TILE.PEAK) {
        drawTrapHoles(rect, x + size / 2, y + size / 2);
        continue;
      }
      const icon = iconFor(tile);
      if (!icon) continue;
      const [pattern] = icon;
      const scale = tile === TILE.DOOR ? doorMapScale : tile === TILE.COIN ? 2 : compactIcons.has(tile) ? 2.5 : 3;
      const span = pattern[0].length * scale;
      const floorY = y + (enemies[tile] ? 29 : 26);
      shadow(ctx, x + 16, floorY - 1, span / 2, 3);
      let sway = 0, rise = 0;
      if (enemyTime !== null && (tile === TILE.ENEMY0 || tile === TILE.ENEMY2)) {
        animatedEnemies = true;
        const time = enemyTime + enemyOffset;
        if (tile === TILE.ENEMY0) {
          const hop = Math.min(1, time % 900 / 390);
          rise = Math.round(5 * Math.sin(Math.PI * hop));
        } else {
          const wave = time * 2 * Math.PI / 1250;
          sway = Math.round(2 * Math.sin(wave));
          rise = Math.round(1.5 * (1 - Math.cos(wave)));
        }
      }
      const iconX = x + (size - span) / 2 + sway;
      if (chest && chest.opening > 0 && chest.opening < 1
        && x === Math.round((chest.x - offsetX) * size) && y === Math.round((chest.y - offsetY) * size)) {
        drawOpeningChest(ctx, rect, chest.closedTile, tile, iconX, floorY, scale, chest.opening);
      } else {
        drawIcon(rect, icon, iconX, floorY - pattern.length * scale - rise, scale);
      }
    }
    ctx.restore();
    if (exitProgress !== null) {
      const opening = clamp01((exitProgress - doorTiming.openAt) / (doorTiming.walkAt - doorTiming.openAt));
      drawOpeningDoor(ctx, rect, doorX, doorY + sill, doorScale, opening);
    }
    let fighter = { x: centerX, y: centerY };
    if (chest) {
      // The chest and player occupy the same tile in the rules. Step to its side for the close-up.
      fighter.x += ((chest.x - offsetX + .5) * size - 15 - centerX) * chest.turn;
      fighter.y += ((chest.y - offsetY + .5) * size + 2 - centerY) * chest.turn;
    }
    let attack = wallSwing ? mattockAttack(wallSwing) : null;
    if (combat && game.visible.has(tileKey(combat.x, combat.y))) {
      const x = (combat.x - offsetX + .5) * size;
      const y = (combat.y - offsetY + .5) * size;
      const { elapsed, special, lead, strikes, swordsUsed, dx, dy } = combat;
      if (swordsUsed) {
        fighter = swordMotion(combat, x, y, elapsed);
        attack = fighter.attack;
        const chargeEnd = strikes[0] - lead;
        if (fighter.charge !== undefined) {
          const { charge } = fighter;
          ctx.beginPath();
          ctx.ellipse(fighter.x, fighter.y + 10, 18 - charge * 10, 6 - charge * 3, 0, 0, 2 * Math.PI);
          ctx.strokeStyle = `rgba(255, 198, 108, ${charge})`;
          ctx.lineWidth = 1 + charge * 2;
          ctx.stroke();
        } else if (elapsed >= chargeEnd && elapsed < strikes.at(-1) + 80) {
          const dashing = strikes.some(time => elapsed >= time - lead && elapsed < time + 64);
          for (const lag of dashing ? [50, 24] : []) {
            const trail = swordMotion(combat, x, y, Math.max(chargeEnd, elapsed - lag));
            ctx.save();
            ctx.globalAlpha = .29 - lag / 360;
            drawRunner(ctx, rect, trail.x, trail.y + 3 - (trail.height ?? 0), 2, null, null, false);
            ctx.restore();
          }
        }
      } else {
        const progress = (elapsed + 24) / 118;
        if (progress >= 0 && progress < 1) {
          attack = { weapon: 'bare', facing: dx || dy, progress };
        }
      }
      const drawAttack = swordsUsed ? drawSwordFight : drawBareHit;
      drawAttack(ctx, rect, x, y, combat);
    }
    const walkIn = exitProgress === null ? 0 : clamp01((exitProgress - doorTiming.walkAt) / (1 - doorTiming.walkAt));
    const dying = deathProgress !== null;
    const rise = dying ? 44 * deathProgress ** 1.25 : 0;
    const fade = dying ? 1 - ease(clamp01((deathProgress - .3) / .7)) : 1;
    ctx.save();
    ctx.globalAlpha *= fade;
    shadow(ctx, fighter.x, fighter.y + 12 - walkIn * 15, (8 - walkIn * 4) * (.65 + .35 * fade), 2.5 - walkIn);
    if (!dying && aura >= 0 && aura < 1) drawHealAura(ctx, rect, fighter.x, fighter.y - bob, aura);
    const drift = dying ? 2 * Math.sin(deathProgress * 2 * Math.PI) : 0;
    ctx.translate(fighter.x + drift, fighter.y + 3 - bob - bounce - walkIn * 12 - rise - (fighter.height ?? 0));
    ctx.scale(1 - walkIn * .5, 1 - walkIn * .5);
    ctx.globalAlpha *= 1 - walkIn;
    const injured = !dying && game.save.hp / game.save.hpMax <= .25;
    if (injured) {
      const pulse = enemyTime === null ? .55 : .52 + Math.sin(enemyTime / 180) * .2;
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 100, 78, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (dying) {
      drawRunner(ctx, rect, 0, 0, 0);
      drawHalo(ctx, ease(clamp01(deathProgress * 8)));
    } else {
      drawRunner(ctx, rect, 0, 0, walkIn ? Math.sin(walkIn * 3 * Math.PI) : stride, meal, attack, injured, raisedKey, chest, bottle);
      if (injured) dangerMark(rect);
    }
    ctx.restore();
    if (trap) {
      const x = Math.round((trap.x - offsetX + .5) * size);
      const y = Math.round((trap.y - offsetY + .5) * size);
      drawTrapSpikes(rect, x, y, trap.extension);
      drawBlood(rect, x, y, trap.blood);
    }
    const playerAtTile = position.x === game.x && position.y === game.y;
    const toolsVisible = exitProgress === null && !combat && !intactWall
      && drawMovementTools(ctx, rect, game, offsetX, offsetY, enemyTime, playerAtTile);
    ctx.restore();
    if (combat && view) drawConcentrationLines(ctx, doorX * view.scale + view.x, doorY * view.scale + view.y, combat);
    return animatedEnemies || (enemyTime !== null && (injured || toolsVisible));
  };
}
