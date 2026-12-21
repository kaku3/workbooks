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
    ['..222..33', '.21112.33', '.14141.33', '.21112.13', '311111113', '31133311.', '33333333.', '.33...33.'],
    '#bd8052', '#e6bb82', '#694637', '#fff0b8',
  ],
  [TILE.ENEMY4]: [
    ['2..3.3..2.', '23.331.234', '2333112344', '.333111124', '..3111111.', '..31122213', '.311111331', '331..33.31', '.33..3..3.'],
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
  const size = enemies[tile] ? 32 : 24;
  const scale = tile === TILE.COIN ? 2 : 3;
  return iconCanvas(size, size, rect => {
    if (tile === TILE.PEAK) drawTrapHoles(rect, 12, 12);
    else drawCenteredIcon(rect, iconFor(tile), size / 2, size / 2, scale);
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
  return Math.min(Math.max(position - Math.floor(visible / 2), 0), length - visible);
}

const clamp01 = value => Math.max(0, Math.min(1, value));
const ease = progress => progress * progress * (3 - 2 * progress);
const specialChargeEnd = 235;
const specialStrikes = [320, 470, 620, 770, 965];
const specialRecovery = 290;

export function combatAnimation(swordsUsed) {
  const special = swordsUsed === 5;
  const strikes = special ? specialStrikes : Array.from({ length: swordsUsed }, (_, index) => 28 + 84 * index);
  return { special, strikes, duration: (strikes.at(-1) ?? 20) + (special ? specialRecovery : 230) };
}

function reactionCamera(combat, trap, chest, offsetX, offsetY) {
  const combatZoom = combat ? (combat.special ? .19 : .12)
    * ease(clamp01((combat.elapsed + 90) / 165)) * ease(clamp01((combat.duration - combat.elapsed) / 155)) : 0;
  const trapZoom = trap ? .1 * ease(clamp01(trap.progress * 5)) * ease(clamp01((1 - trap.progress) * 2)) : 0;
  const chestZoom = chest ? .09 * ease(clamp01(chest.progress * 4)) * ease(clamp01((1 - chest.progress) * 1.8)) : 0;
  const zoom = Math.max(combatZoom, trapZoom, chestZoom);
  const focus = (combatZoom === zoom && combat) || (trapZoom === zoom && trap) || chest;
  const focusX = (focus.x - offsetX + .5 - (focus.dx ?? 0) * .3) * size;
  const focusY = (focus.y - offsetY + .5 - (focus.dy ?? 0) * .3) * size;
  return { x: -focusX * zoom, y: -focusY * zoom, scale: 1 + zoom };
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

function drawRockWall(ctx, rect, x, y, lit, variation) {
  const facet = (color, points) => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(x + (variation ? size - px : px), y + py);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  rect(x, y, size, size, lit ? '#354050' : '#232d38');
  facet(lit ? '#77818a' : '#45515b', [[0, 6], [8, 0], [25, 0], [32, 6], [21, 14], [10, 12], [4, 17], [0, 14]]);
  facet(lit ? '#576375' : '#334352', [[0, 14], [4, 17], [10, 12], [21, 14], [25, 23], [16, 28], [6, 25], [0, 30]]);
  facet(lit ? '#687685' : '#3d4c5b', [[16, 28], [25, 23], [32, 24], [32, 32], [9, 32]]);
  facet(lit ? '#a0a4a0' : '#55616a', [[4, 5], [10, 1], [18, 1], [11, 4], [7, 8]]);
  facet(lit ? '#424c5a' : '#2b3643', [[22, 15], [32, 8], [32, 19], [25, 22]]);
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

function drawRunner(ctx, rect, x, y, stride, meal, attack, injured) {
  ctx.save();
  ctx.translate(x, y);
  if (injured) {
    ctx.translate(0, 2);
    ctx.rotate(-.19 + Math.max(0, stride) * .12);
    stride *= .42;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const color = injured ? '#ff816e' : '#eaffeb';
  const outline = injured ? '#482023' : '#152720';
  const bite = meal ? Math.min(1, meal.progress * 3, (1 - meal.progress) * 5) : 0;
  const handX = 6.5 - 4 * bite;
  const handY = 1 - 14 * bite;
  const swing = attack?.progress ?? 0;
  const strike = Math.sin(swing * Math.PI);
  const attackHandY = attack?.weapon === 'sword' ? -8 + 10 * swing : -5;
  const attackHandX = (attack?.facing ?? 1) * (7 + 8 * strike);

  ctx.beginPath();
  for (const side of [-1, 1]) {
    const swing = side * stride;
    ctx.moveTo(side * 4, -7);
    if (side === attack?.facing) ctx.lineTo(attackHandX, attackHandY);
    else if (side === 1 && meal) ctx.lineTo(handX, handY);
    else ctx.lineTo(side * (6.5 + Math.max(0, swing)), 1 - swing * 1.4);
    ctx.moveTo(side * 2.1, -1);
    ctx.lineTo(side * (2.1 + Math.abs(stride) * 1.1), 8 - Math.max(0, swing) * 3);
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4.5, 1.5);
  ctx.lineTo(-4.5, -6.5);
  ctx.quadraticCurveTo(-4.5, -9.8, 0, -9.8);
  ctx.quadraticCurveTo(4.5, -9.8, 4.5, -6.5);
  ctx.lineTo(4.5, 1.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -16.2, 5.2, 0, Math.PI * 2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = outline;
  for (const eye of [-1.8, 1.8]) {
    ctx.beginPath();
    ctx.arc(eye, -16.9, .92, 0, Math.PI * 2);
    ctx.fill();
  }
  const chew = meal && meal.progress > .33 ? Math.abs(Math.sin(meal.progress * 6 * Math.PI)) : 0;
  ctx.fillRect(-1.3, -14.2, 2.6, .95 + chew * .75);
  if (attack?.weapon === 'sword') {
    ctx.save();
    ctx.translate(attackHandX, attackHandY);
    ctx.scale(attack.facing, 1);
    ctx.rotate((swing - .45) * 1.6);
    drawIcon(rect, icons[TILE.SWORD], -4, -9, 1.8);
    ctx.restore();
  }
  if (meal && meal.progress < .65) {
    const scale = .9 * Math.min(1, (.65 - meal.progress) * 5);
    drawIcon(rect, icons[meal.tile], handX - 1, handY - 4, scale);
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

function drawMovementTools(ctx, rect, game, offsetX, offsetY, time) {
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
    ctx.restore();
  }
  return visibleTool;
}

const specialPath = [
  [0, -3, 0], [130, -24, 0], [specialChargeEnd, -27, 0],
  [specialStrikes[0], 0, -8], [395, 32, 0],
  [specialStrikes[1], 0, 10], [545, -32, 0],
  [specialStrikes[2], 0, -10], [695, 32, 0],
  [specialStrikes[3], 0, 10], [855, -34, 0],
  [specialStrikes[4], 0, 0], [1030, 33, 0], [specialStrikes[4] + specialRecovery, 0, 0],
];

function specialPosition(combat, x, y, elapsed) {
  const index = specialPath.findIndex(([time]) => elapsed < time);
  if (index <= 0) return { x, y };
  const [start, from, fromSide] = specialPath[index - 1];
  const [end, to, toSide] = specialPath[index];
  const linear = (elapsed - start) / (end - start);
  const progress = start < specialChargeEnd || start >= 1030 ? ease(linear) : linear;
  const forward = from + (to - from) * progress;
  const side = fromSide + (toSide - fromSide) * progress;
  return { x: x + combat.dx * forward - combat.dy * side, y: y + combat.dy * forward + combat.dx * side };
}

function drawSplitEnemy(ctx, rect, x, y, { tile, dx, dy, special, strikes }, progress) {
  const icon = enemies[tile];
  const [pattern] = icon;
  const bounds = Math.hypot(pattern[0].length, pattern.length) * 1.5 + 2;
  const angle = Math.atan2(dy, dx) + (strikes.length % 2 ? -.65 : .65);
  const alongX = Math.cos(angle) * bounds;
  const alongY = Math.sin(angle) * bounds;
  const acrossX = -alongY;
  const acrossY = alongX;
  const spread = 1 - (1 - progress) ** 3;
  const distance = (special ? 50 : 33) * spread;
  const split = (special ? 17 : 11) * spread;
  const rise = Math.sin(progress * Math.PI) * (special ? 13 : 7);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + dx * distance + side * acrossX / bounds * split, y + dy * distance - rise + side * acrossY / bounds * split);
    ctx.rotate(side * .55 * spread);
    ctx.globalAlpha = 1 - progress ** 1.4;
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
  const mirror = index % 2 ? -1 : 1;
  const span = long ? 33 : special ? 24 : 19;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(1, mirror);
  ctx.translate(6 * age, 0);
  ctx.beginPath();
  ctx.moveTo(-span, span * .68);
  ctx.quadraticCurveTo(span * .28, span * .35, span, -span * .72);
  ctx.globalAlpha = (1 - age) ** 1.3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = last ? '#ffbe68' : '#63e8cf';
  ctx.lineWidth = long ? 10 : 5.5;
  ctx.stroke();
  ctx.strokeStyle = '#fffad7';
  ctx.lineWidth = long ? 3.4 : 1.8;
  ctx.stroke();
  for (const side of [-1, 1]) {
    const reach = (long ? 32 : 17) * age;
    rect(8 + reach, side * (7 + reach * .55), long ? 6 : 3, 2, '#fff1b6');
  }
  ctx.restore();
}

function drawSwordFight(ctx, rect, x, y, combat) {
  const { tile, dx, dy, strikes, elapsed, duration, special } = combat;
  const finalHit = strikes.at(-1);
  if (elapsed >= finalHit) drawSplitEnemy(ctx, rect, x, y, combat, clamp01((elapsed - finalHit) / (duration - finalHit)));
  else {
    const lastHit = strikes.findLast(time => time <= elapsed);
    const recoil = lastHit === undefined ? 0 : Math.max(0, 1 - (elapsed - lastHit) / 80) * 5;
    drawCenteredIcon(rect, enemies[tile], x + dx * recoil, y + dy * recoil, 3);
  }
  for (const [index, time] of strikes.entries()) {
    const age = (elapsed - time) / (special && time === finalHit ? 180 : 120);
    if (age >= 0 && age < 1) drawSlash(ctx, rect, x, y, combat, index, age);
  }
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

export function mazeScene(canvas) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  return (game, position = game, { trap, chest, aura = -1, bounce = 0, meal, combat, exitProgress = null, enemyTime = null } = {}) => {
    const { bob = 0, stride = 0 } = position;
    const offsetX = cameraOffset(position.x, game.map[0].length, columns);
    const offsetY = cameraOffset(position.y, game.map.length, rows);
    const playerX = (position.x - offsetX) * size;
    const playerY = (position.y - offsetY) * size;
    const centerX = playerX + size / 2;
    const centerY = playerY + size / 2;
    const doorX = (game.x - offsetX + .5) * size;
    const doorY = (game.y - offsetY + .5) * size;
    const growth = Math.min(1, (exitProgress ?? 0) / .39);
    const doorGrowth = growth * growth * (3 - 2 * growth);
    const targetScale = doorOpeningHeight / (doorPattern.length - 2);
    const doorScale = doorMapScale + (targetScale - doorMapScale) * doorGrowth;
    const sill = doorMapSillOffset + (doorSillOffset - doorMapSillOffset) * doorGrowth;
    const radius = sightRadius(game) * size;
    const floor = floorByDamage[walkingDamage(game.save.floor)];
    const litTiles = [];
    let animatedEnemies = false;
    rect(0, 0, width, height, '#101619');
    ctx.save();
    if (exitProgress !== null) {
      const zoom = 1 - (1 - exitProgress) ** 2;
      const focusY = doorY + (sill - doorPattern.length * doorScale / 2) * doorGrowth;
      ctx.translate(doorX + (width / 2 - doorX) * zoom, focusY + (height / 2 - focusY) * zoom);
      ctx.scale(1 + zoom * 2.7, 1 + zoom * 2.7);
      ctx.translate(-doorX, -focusY);
    } else if (combat || trap || chest) {
      const view = reactionCamera(combat, trap, chest, offsetX, offsetY);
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
    for (let mapY = Math.floor(offsetY); mapY < offsetY + rows; mapY++) {
      for (let mapX = Math.floor(offsetX); mapX < offsetX + columns; mapX++) {
        const key = tileKey(mapX, mapY);
        if (!game.seen.has(key)) continue;
        const x = Math.round((mapX - offsetX) * size);
        const y = Math.round((mapY - offsetY) * size);
        const wall = game.seen.get(key);
        const rock = wall && isRockWall(game, mapX, mapY);
        const variation = (mapX * 3 + mapY) % 5 < 2;
        if (rock) drawRockWall(ctx, rect, x, y, false, variation);
        else {
          rect(x, y, size - 1, size - 1, wall ? '#354249' : floor.edge);
          if (wall) rect(x + 1, y + 1, size - 3, 2, '#45545a');
        }
        if (game.lit.has(key)) {
          litTiles.push({ x, y, rock, variation, tile: game.map[mapY][mapX], showIcon: game.visible.has(key),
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
      if (rock) drawRockWall(ctx, rect, x, y, true, variation);
      else drawStone(ctx, rect, x, y, tile === TILE.WALL, variation, floor);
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
      drawIcon(rect, icon, x + (size - span) / 2 + sway, floorY - pattern.length * scale - rise, scale);
    }
    ctx.restore();
    if (exitProgress !== null) {
      const opening = Math.max(0, Math.min(1, (exitProgress - .39) / .25));
      drawOpeningDoor(ctx, rect, doorX, doorY + sill, doorScale, opening);
    }
    let fighter = { x: centerX, y: centerY };
    let attack;
    if (combat && game.visible.has(tileKey(combat.x, combat.y))) {
      const x = (combat.x - offsetX + .5) * size;
      const y = (combat.y - offsetY + .5) * size;
      const { elapsed, special, strikes, swordsUsed, dx, dy } = combat;
      if (special && elapsed >= 0) {
        fighter = specialPosition(combat, x, y, elapsed);
        if (elapsed < specialChargeEnd) {
          const charge = elapsed / specialChargeEnd;
          ctx.beginPath();
          ctx.ellipse(fighter.x, fighter.y + 10, 18 - charge * 10, 6 - charge * 3, 0, 0, 2 * Math.PI);
          ctx.strokeStyle = `rgba(255, 198, 108, ${charge})`;
          ctx.lineWidth = 1 + charge * 2;
          ctx.stroke();
          attack = { weapon: 'sword', facing: dx || dy, progress: .16 };
        } else if (elapsed < 1100) {
          for (const lag of [66, 38, 18]) {
            const trail = specialPosition(combat, x, y, Math.max(specialChargeEnd, elapsed - lag));
            ctx.save();
            ctx.globalAlpha = .29 - lag / 360;
            drawRunner(ctx, rect, trail.x, trail.y + 3, 2, null, null, false);
            ctx.restore();
          }
        }
      }
      const swing = swordsUsed ? strikes.findLastIndex(time => elapsed >= time - 24) : 0;
      if (swing >= 0) {
        const progress = (elapsed - (strikes[swing] ?? 0) + 24) / 118;
        if (progress >= 0 && progress < 1) {
          const side = special && swing % 2 ? -1 : 1;
          attack = { weapon: swordsUsed ? 'sword' : 'bare', facing: (dx || dy) * side, progress };
        }
      }
      const drawAttack = swordsUsed ? drawSwordFight : drawBareHit;
      drawAttack(ctx, rect, x, y, combat);
    }
    const walkIn = exitProgress === null ? 0 : Math.max(0, (exitProgress - .64) / .36);
    shadow(ctx, fighter.x, fighter.y + 12 - walkIn * 15, 8 - walkIn * 4, 2.5 - walkIn);
    if (aura >= 0 && aura < 1) drawHealAura(ctx, rect, fighter.x, fighter.y - bob, aura);
    ctx.save();
    ctx.translate(fighter.x, fighter.y + 3 - bob - bounce - walkIn * 12);
    ctx.scale(1 - walkIn * .5, 1 - walkIn * .5);
    ctx.globalAlpha = 1 - walkIn;
    const injured = game.save.hp / game.save.hpMax <= .25;
    if (injured) {
      const pulse = enemyTime === null ? .55 : .52 + Math.sin(enemyTime / 180) * .2;
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 100, 78, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    drawRunner(ctx, rect, 0, 0, walkIn ? Math.sin(walkIn * 2 * Math.PI) : stride, meal, attack, injured);
    if (injured) dangerMark(rect);
    ctx.restore();
    if (trap) {
      const x = Math.round((trap.x - offsetX + .5) * size);
      const y = Math.round((trap.y - offsetY + .5) * size);
      drawTrapSpikes(rect, x, y, trap.extension);
      drawBlood(rect, x, y, trap.blood);
    }
    const toolsVisible = exitProgress === null && drawMovementTools(ctx, rect, game, offsetX, offsetY, enemyTime);
    ctx.restore();
    return animatedEnemies || (enemyTime !== null && (injured || toolsVisible));
  };
}
