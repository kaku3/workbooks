import { createStage, drawPixels } from '../../common/stage.js';
import { TILE } from './rules.js';

const size = 32;
const columns = 11;
const rows = 9;

const icon = {
  [TILE.COIN]: [['.222.', '22122', '22122', '22122', '.222.'], '#edc76b'],
  [TILE.KEY1]: [['222..', '2.2..', '22222', '...2.', '.....'], '#c6d9e1'],
  [TILE.KEY2]: [['222..', '2.2..', '22222', '...2.', '.....'], '#ffd06e'],
  [TILE.PLUS0_PORTION]: [['.222.', '..2..', '.222.', '22222', '.222.'], '#8ed5ab'],
  [TILE.RANDOM0_PORTION]: [['.222.', '..2..', '.222.', '22222', '.222.'], '#c4a4e5'],
  [TILE.PLUS_PORTION]: [['.222.', '..2..', '.222.', '22222', '.222.'], '#efb1a3'],
  [TILE.MATTOCK]: [['.222.', '2.2.2', '..2..', '..2..', '..2..'], '#b8c4cb'],
  [TILE.SWORD]: [['....2', '...22', '2.22.', '.22..', '2.2..'], '#dce8e7'],
  [TILE.CHEST1]: [['.....', '.222.', '22122', '22222', '.....'], '#c69067'],
  [TILE.CHEST2]: [['.....', '.222.', '22122', '22222', '.....'], '#e6b96c'],
  [TILE.PEAK]: [['.....', '.....', '.2.2.', '.222.', '22222'], '#eea098'],
  [TILE.DOOR]: [['22222', '2...2', '2..12', '2...2', '2...2'], '#adcf96'],
};
const enemy = ['.222.', '21212', '22222', '2.2.2', '.....'];
const player = ['.111.', '.122.', '33332', '.333.', '.3.3.'];

function cameraOffset(position, length, visible) {
  if (length < visible) return -Math.floor((visible - length) / 2);
  return Math.min(Math.max(position - Math.floor(visible / 2), 0), length - visible);
}

export function mazeScene(element, currentGame) {
  return createStage(element, columns * size, rows * size, rect => {
    rect(0, 0, columns * size, rows * size, '#242e30');
    const game = currentGame();
    if (!game) return;
    const offsetX = cameraOffset(game.x, game.map[0].length, columns);
    const offsetY = cameraOffset(game.y, game.map.length, rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const tile = game.map[row + offsetY]?.[col + offsetX];
        if (tile === undefined) continue;
        const x = col * size;
        const y = row * size;
        if (tile === TILE.WALL) {
          rect(x, y, size - 1, size - 1, '#4d625e');
          rect(x + 2, y + 2, size - 5, 4, '#70837a');
          rect(x + (row % 2 ? 10 : 21), y + 7, 2, size - 9, '#405451');
        } else {
          rect(x, y, size - 1, size - 1, '#344741');
          if (icon[tile]) {
            const [pattern, color] = icon[tile];
            drawPixels(rect, pattern, x + 6, y + 6, 4, { 1: '#524937', 2: color });
          }
          if (tile >= TILE.ENEMY0) {
            const colors = ['#a6b877', '#d2a6bb', '#abafe7', '#e4a883', '#f3c278'];
            drawPixels(rect, enemy, x + 6, y + 6, 4, { 1: '#394541', 2: colors[tile - TILE.ENEMY0] });
          }
        }
      }
    }
    drawPixels(rect, player, (game.x - offsetX) * size + 6, (game.y - offsetY) * size + 6, 4,
      { 1: '#e5eee9', 2: '#e7ba8a', 3: '#82b8af' });
  });
}
