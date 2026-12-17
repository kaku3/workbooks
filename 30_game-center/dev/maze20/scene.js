import { drawPixels } from '../../src/common/stage.js';
import { LANTERN, OPEN_CHEST1, OPEN_CHEST2, sightRadius, TILE, tileKey } from './rules.js';

const size = 32;
const columns = 9;
const rows = 9;
const width = columns * size;
const height = rows * size;

const openChest = ['.22222.', '2333332', '2333332', '2222222', '3112113', '3111113', '.33333.'];

// Each icon has an item-specific silhouette, a lit face, and a shaded face.
const icons = {
  [TILE.COIN]: [['..111..', '.11211.', '1123111', '1123111', '1123111', '.11133.', '..333..'], '#ffc45b', '#fff4a1', '#c47626'],
  [TILE.KEY1]: [['.111...', '11.11..', '11.11..', '.11111.', '....111', '....1.1', '.......'], '#b9d7ed', '#fcffff', '#66849d'],
  [TILE.KEY2]: [['.111...', '12121..', '12.21..', '.11111.', '....121', '....1.1', '.......'], '#ffc54a', '#fff3a5', '#bc7621'],
  [TILE.PLUS0_PORTION]: [['..222..', '...3...', '..111..', '.12111.', '.12111.', '.11113.', '..333..'], '#70df95', '#ddffdc', '#248f54'],
  [TILE.RANDOM0_PORTION]: [['..222..', '...3...', '..111..', '.12211.', '.11121.', '.11213.', '..333..'], '#b891ed', '#f6e3ff', '#7446ad'],
  [TILE.PLUS_PORTION]: [['..222..', '...3...', '..111..', '.12111.', '.12111.', '.11113.', '..333..'], '#f47d8b', '#ffdfea', '#ad4760'],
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
const player = ['...111...', '..11111..', '.1111111.', '.1131311.', '.1111111.', '.1111112.', '.1111112.', '.2111122.', '..22.22..'];
const trapHoles = [[-9, -8], [9, -8], [0, 0], [-9, 8], [9, 8]];

function sprite(rect, pattern, x, y, scale, palette) {
  const outline = Math.max(1, Math.floor(scale / 2));
  for (const [dx, dy] of [[-outline, 0], [outline, 0], [0, -outline], [0, outline]]) {
    drawPixels(rect, pattern, x + dx, y + dy, scale, { 1: '#101416', 2: '#101416', 3: '#101416', 4: '#101416' });
  }
  drawPixels(rect, pattern, x, y, scale, palette);
}

export function itemIcon(tile) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const [pattern, face, bright, shaded] = icons[tile];
  if (ctx) sprite((x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }, pattern, 1, 1, 3, { 1: face, 2: bright, 3: shaded });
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

function shadow(ctx, x, y, radiusX, radiusY) {
  ctx.fillStyle = 'rgba(12, 15, 17, .62)';
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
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
  return (game, position = game, bob = 0, trap, aura = -1) => {
    const offsetX = cameraOffset(position.x, game.map[0].length, columns);
    const offsetY = cameraOffset(position.y, game.map.length, rows);
    const playerX = Math.round((position.x - offsetX) * size);
    const playerY = Math.round((position.y - offsetY) * size);
    const centerX = playerX + size / 2;
    const centerY = playerY + size / 2;
    const radius = sightRadius(game) * size;
    const litTiles = [];
    rect(0, 0, width, height, '#101619');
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
      if (tile === TILE.PEAK) {
        drawTrapHoles(rect, x + size / 2, y + size / 2);
        continue;
      }
      const icon = tile >= TILE.ENEMY0 ? [enemy, enemyColors[tile - TILE.ENEMY0], '#fff5c8', '#733648'] : icons[tile];
      if (!icon) continue;
      const [pattern, face, bright, shaded] = icon;
      shadow(ctx, x + 16, y + 25, 11, 3);
      sprite(rect, pattern, x + 5, y + 5, 3, { 1: face, 2: bright, 3: shaded });
    }
    shadow(ctx, centerX, playerY + 28, 10, 3);
    if (aura >= 0 && aura < 1) drawHealAura(ctx, rect, centerX, centerY - bob, aura);
    sprite(rect, player, playerX + 7, playerY + 11 - Math.round(bob), 2,
      { 1: '#fffdf4', 2: '#c1c8ca', 3: '#303740' });
    if (trap) {
      const x = Math.round((trap.x - offsetX + .5) * size);
      const y = Math.round((trap.y - offsetY + .5) * size);
      drawTrapSpikes(rect, x, y, trap.extension);
      drawBlood(rect, x, y, trap.blood);
    }
  };
}
