import { createStage, drawPixels } from '../../common/stage.js';
import { HEIGHT, WIDTH } from './rules.js';

const skies = ['#cbdcd2', '#e8d4ac', '#cedce6', '#d9cadd', '#ccdfce', '#e4c9b3', '#bacdd2'];
const costumes = ['#557d70', '#8b5d79', '#8d643c', '#3f6b9e', '#8e5355', '#546e54'];
const figure = ['..111..', '.1122..', '.12221.', '..3333.', '.3333..', '..333..', '..3.3..', '.44.44.'];

export function jumpScene(element, currentGame) {
  return createStage(element, WIDTH, HEIGHT, rect => {
    const game = currentGame();
    if (!game) return;
    rect(0, 0, WIDTH, HEIGHT, skies[game.stage]);
    rect(28, 44, 32, 32, '#f8edcc');
    for (let index = 0; index < 12; index++) {
      const x = index * 34 - 36;
      const height = 60 + ((index + game.stage * 3) * 43) % 130;
      rect(x, HEIGHT - height, 32, height, '#9cac9c');
      rect(x + 7, HEIGHT - height + 15, 6, 10, '#dfe6d6');
    }
    for (const platform of game.platforms) {
      const { x, w, h } = platform;
      const y = Math.round(platform.y + game.scroll);
      if (y > HEIGHT || y + h < 0) continue;
      rect(x, y, w, h, '#415a54');
      rect(x, y, w, 4, '#769184');
      for (let inset = 12; inset < w; inset += 16) rect(x + inset, y + 8, 2, 6, '#657e72');
    }
    const pattern = game.direction < 0 ? figure.map(line => [...line].reverse().join('')) : figure;
    const y = Math.round(game.y + game.scroll) - (game.phase === 'charge' ? 21 : 25);
    drawPixels(rect, pattern, Math.round(game.x) - 10, y, 3, {
      1: '#394649', 2: '#eab98e', 3: costumes[game.character.id % costumes.length], 4: '#343f45',
    });
  });
}
