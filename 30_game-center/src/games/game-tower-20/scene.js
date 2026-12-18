import { drawPixels } from '../../common/stage.js';
import { LANTERN, OPEN_CHEST1, OPEN_CHEST2, sightRadius, TILE, tileKey } from './tower-rules.js';

const size = 32;
const columns = 9;
const rows = 9;
const width = columns * size;
const height = rows * size;

const openChest = ['.22222.', '2333332', '2333332', '2222222', '3112113', '3111113', '.33333.'];
const meat = ['...222.', '..21112', '..21111', '..1111.', '.3111..', '333....', '33.....'];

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
};
const enemy = ['2.....2', '21...12', '.11111.', '1121211', '1111111', '.33333.', '.3...3.'];
const enemyColors = ['#ff806b', '#d596e7', '#99a9f9', '#f7a27b', '#fcac73'];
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

export function itemIcon(tile) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const scale = tile === TILE.COIN ? 2 : 3;
  const inset = (24 - scale * 7) / 2;
  if (ctx) drawIcon((x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }, icons[tile], inset, inset, scale);
  return canvas;
}

function cameraOffset(position, length, visible) {
  if (length < visible) return -Math.floor((visible - length) / 2);
  return Math.min(Math.max(position - Math.floor(visible / 2), 0), length - visible);
}

export function mazePoint(game) {
  return { x: (game.x - cameraOffset(game.x, game.map[0].length, columns) + .5) / columns,
    y: (game.y - cameraOffset(game.y, game.map.length, rows) + .5) / rows };
}

function drawStone(ctx, rect, x, y, wall, variation) {
  if (!wall) {
    rect(x, y, size, size, '#343935');
    rect(x + 1, y + 1, size - 2, size - 2, variation ? '#62604e' : '#5b5a4b');
    rect(x + 2, y + 2, size - 4, 1, '#777260');
    rect(x + 2, y + 3, 1, size - 5, '#6a6655');
    rect(x + 3, y + size - 3, size - 6, 1, '#4a4a40');
    rect(x + (variation ? 8 : 21), y + (variation ? 10 : 21), 3, 1, '#535247');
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

function drawRunner(ctx, rect, x, y, stride, meal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bite = meal ? Math.min(1, meal.progress * 3, (1 - meal.progress) * 5) : 0;
  const handX = 6.5 - 4 * bite;
  const handY = 1 - 14 * bite;

  ctx.beginPath();
  for (const side of [-1, 1]) {
    const swing = side * stride;
    ctx.moveTo(side * 4, -7);
    if (side === 1 && meal) ctx.lineTo(handX, handY);
    else ctx.lineTo(side * (6.5 + Math.max(0, swing)), 1 - swing * 1.4);
    ctx.moveTo(side * 2.1, -1);
    ctx.lineTo(side * (2.1 + Math.abs(stride) * 1.1), 8 - Math.max(0, swing) * 3);
  }
  ctx.strokeStyle = '#152720';
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.strokeStyle = '#eaffeb';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4.5, 1.5);
  ctx.lineTo(-4.5, -6.5);
  ctx.quadraticCurveTo(-4.5, -9.8, 0, -9.8);
  ctx.quadraticCurveTo(4.5, -9.8, 4.5, -6.5);
  ctx.lineTo(4.5, 1.5);
  ctx.closePath();
  ctx.fillStyle = '#eaffeb';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -16.2, 5.2, 0, Math.PI * 2);
  ctx.strokeStyle = '#152720';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#152720';
  for (const eye of [-1.8, 1.8]) {
    ctx.beginPath();
    ctx.arc(eye, -16.9, .92, 0, Math.PI * 2);
    ctx.fill();
  }
  const chew = meal && meal.progress > .33 ? Math.abs(Math.sin(meal.progress * 6 * Math.PI)) : 0;
  ctx.fillRect(-1.3, -14.2, 2.6, .95 + chew * .75);
  if (meal && meal.progress < .65) {
    const scale = .9 * Math.min(1, (.65 - meal.progress) * 5);
    drawIcon(rect, icons[meal.tile], handX - 1, handY - 4, scale);
  }
  ctx.restore();
}

function drawSwordCut(ctx, rect, x, y, { tile, facing, progress }) {
  const palette = { 1: enemyColors[tile - TILE.ENEMY0], 2: '#fff5c8', 3: '#733648' };
  if (progress < 0) {
    sprite(rect, enemy, x - 10.5, y - 10.5, 3, palette);
    return;
  }
  const spread = 1 - (1 - progress) ** 2;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * (1 + 14 * spread), y + 8 * progress ** 2);
    ctx.rotate(side * .42 * spread);
    ctx.globalAlpha = 1 - progress;
    ctx.beginPath();
    ctx.moveTo(8 * facing, -12);
    ctx.lineTo(-8 * facing, 12);
    ctx.lineTo(side * 12, 12);
    ctx.lineTo(side * 12, -12);
    ctx.closePath();
    ctx.clip();
    sprite(rect, enemy, -10.5, -10.5, 3, palette);
    ctx.restore();
  }
  const glow = Math.max(0, 1 - progress * 2.5);
  if (!glow) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.beginPath();
  ctx.moveTo(-14, 12);
  ctx.quadraticCurveTo(4, 5, 14, -14);
  ctx.globalAlpha = glow;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#63e8cf';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#fffad7';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawOpeningDoor(ctx, rect, x, y, opening) {
  rect(x - 12, y - 15, 24, 29, '#394742');
  rect(x - 11, y - 14, 22, 3, '#b9c9a1');
  rect(x - 10, y - 11, 20, 24, '#111816');
  rect(x - 10, y + 12, 20, 2, '#78907a');

  const angle = opening * Math.PI * .44;
  const edge = x - 9 + 18 * Math.cos(angle);
  const depth = 6 * Math.sin(angle);
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 11);
  ctx.lineTo(edge, y - 11 + depth);
  ctx.lineTo(edge, y + 12 - depth * .45);
  ctx.lineTo(x - 9, y + 12);
  ctx.closePath();
  ctx.fillStyle = '#45675a';
  ctx.fill();
  ctx.strokeStyle = '#acc8a1';
  ctx.lineWidth = .8;
  ctx.stroke();
  rect(edge - 3, y + 2, 1.8, 1.8, '#eac678');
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
  return (game, position = game, { trap, aura = -1, bounce = 0, meal, slashes = [], exitProgress = null } = {}) => {
    const { bob = 0, stride = 0 } = position;
    const offsetX = cameraOffset(position.x, game.map[0].length, columns);
    const offsetY = cameraOffset(position.y, game.map.length, rows);
    const playerX = (position.x - offsetX) * size;
    const playerY = (position.y - offsetY) * size;
    const centerX = playerX + size / 2;
    const centerY = playerY + size / 2;
    const doorX = (game.x - offsetX + .5) * size;
    const doorY = (game.y - offsetY + .5) * size;
    const radius = sightRadius(game) * size;
    const litTiles = [];
    rect(0, 0, width, height, '#101619');
    ctx.save();
    if (exitProgress !== null) {
      const zoom = 1 - (1 - exitProgress) ** 2;
      ctx.translate(doorX + (width / 2 - doorX) * zoom, doorY + (height / 2 - doorY) * zoom);
      ctx.scale(1 + zoom * 2.7, 1 + zoom * 2.7);
      ctx.translate(-doorX, -doorY);
    }
    ctx.save();
    if (exitProgress !== null) {
      const fall = Math.min(1, exitProgress / .53);
      const angle = fall * fall * (3 - 2 * fall) * Math.PI / 2;
      const threshold = doorY + 13;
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
        rect(x, y, size - 1, size - 1, wall ? '#354249' : '#252e30');
        if (wall) rect(x + 1, y + 1, size - 3, 2, '#45545a');
        if (game.lit.has(key)) {
          litTiles.push({ x, y, tile: game.map[mapY][mapX], showIcon: game.visible.has(key), variation: (mapX * 3 + mapY) % 5 < 2 });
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
    for (const { x, y, tile, variation } of litTiles) drawStone(ctx, rect, x, y, tile === TILE.WALL, variation);
    const light = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    light.addColorStop(0, game.fuel ? 'rgba(255, 190, 92, .38)' : 'rgba(255, 206, 128, .25)');
    light.addColorStop(.74, 'rgba(255, 206, 128, .04)');
    light.addColorStop(1, 'rgba(17, 24, 27, .48)');
    rect(centerX - radius, centerY - radius, radius * 2, radius * 2, light);
    ctx.restore();

    // Keep visible objects crisp at the edge of the light, and never draw hidden ones.
    for (const { x, y, tile, showIcon } of litTiles) {
      if (!showIcon) continue;
      if (exitProgress !== null && tile === TILE.DOOR) continue;
      if (tile === TILE.PEAK) {
        drawTrapHoles(rect, x + size / 2, y + size / 2);
        continue;
      }
      const icon = tile >= TILE.ENEMY0 ? [enemy, enemyColors[tile - TILE.ENEMY0], '#fff5c8', '#733648'] : icons[tile];
      if (!icon) continue;
      const [pattern] = icon;
      const scale = tile === TILE.COIN ? 2 : compactIcons.has(tile) ? 2.5 : 3;
      const span = pattern[0].length * scale;
      shadow(ctx, x + 16, y + 25, span / 2, 3);
      drawIcon(rect, icon, x + (size - span) / 2, y + 26 - pattern.length * scale, scale);
    }
    ctx.restore();
    if (exitProgress !== null) {
      const opening = Math.max(0, Math.min(1, (exitProgress - .39) / .25));
      drawOpeningDoor(ctx, rect, doorX, doorY, opening);
    }
    const walkIn = exitProgress === null ? 0 : Math.max(0, (exitProgress - .64) / .36);
    shadow(ctx, centerX, playerY + 28 - walkIn * 15, 8 - walkIn * 4, 2.5 - walkIn);
    if (aura >= 0 && aura < 1) drawHealAura(ctx, rect, centerX, centerY - bob, aura);
    ctx.save();
    ctx.translate(centerX, centerY + 3 - bob - bounce - walkIn * 12);
    ctx.scale(1 - walkIn * .5, 1 - walkIn * .5);
    ctx.globalAlpha = 1 - walkIn;
    drawRunner(ctx, rect, 0, 0, walkIn ? Math.sin(walkIn * 2 * Math.PI) : stride, meal);
    ctx.restore();
    for (const slash of slashes) {
      if (!game.visible.has(tileKey(slash.x, slash.y))) continue;
      drawSwordCut(ctx, rect, (slash.x - offsetX + .5) * size, (slash.y - offsetY + .5) * size, slash);
    }
    if (trap) {
      const x = Math.round((trap.x - offsetX + .5) * size);
      const y = Math.round((trap.y - offsetY + .5) * size);
      drawTrapSpikes(rect, x, y, trap.extension);
      drawBlood(rect, x, y, trap.blood);
    }
    ctx.restore();
  };
}
