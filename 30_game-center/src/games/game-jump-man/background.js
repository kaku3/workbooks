import { drawPixels } from '../../common/stage.js';
import { HEIGHT, WIDTH } from './rules.js';

const skies = [
  [20, 25, 55], [48, 27, 40], [17, 39, 57], [39, 23, 53], [20, 44, 37], [50, 29, 39], [20, 44, 55],
];
const upperSky = [23, 37, 75];
const spaceSky = [7, 10, 32];
const cloud = ['....111.....', '..1111111...', '.111111111..', '222222222222', '..22222222..'];
const planet = [
  '.....111.....', '...1122211...', '..112222211..', '.12223332221.',
  '1223333332221', '1333333322221', '1222222244441', '.24444444421.',
  '..114444411..', '...1111111...', '.....111.....',
];

function transition(ascent, start, end) {
  return Math.max(0, Math.min(1, (ascent - start) / (end - start)));
}

function mix(from, to, fraction) {
  return from.map((component, index) => Math.round(component + (to[index] - component) * fraction));
}

function rgb(components) {
  return `rgb(${components.join(', ')})`;
}

export function drawJumpBackground(rect, fillScreen, { stage, ascent, reducedMotion }) {
  const space = transition(ascent, 650, 1650);
  const sky = mix(mix(skies[stage], upperSky, transition(ascent, 100, 950)), spaceSky, space);
  fillScreen(0, 0, WIDTH, HEIGHT, rgb(sky));

  // Distant objects move by a fraction of the camera's rise.
  const drift = reducedMotion ? 0 : ascent;
  const starColor = rgb(mix(sky, [194, 217, 255], .44 + space * .4));
  const newStarColor = rgb(mix(sky, [194, 217, 255], space * .84));
  const starCount = space > 0 ? 40 : 14;
  for (let index = 0; index < starCount; index++) {
    const near = index % 2 === 0;
    const x = (index * 97 + 88) % WIDTH;
    const y = (index * 47 + 20 + Math.floor(drift * (near ? .085 : .04))) % HEIGHT;
    const size = near && index % 5 === 0 ? 3 : 2;
    rect(x, y, size, size, index < 14 ? starColor : newStarColor);
  }

  const city = 1 - transition(ascent, 560, 1050);
  if (city > 0) {
    const skylineOffset = Math.round(drift * .22);
    const buildings = rgb(mix(sky, [38, 55, 80], city));
    const windows = rgb(mix(sky, [83, 103, 128], city));
    rect(28, 44 + Math.round(drift * .10), 32, 32, rgb(mix(sky, [255, 210, 139], city)));
    for (let index = 0; index < 12; index++) {
      const x = index * 34 - 36;
      const height = 60 + ((index + stage * 3) * 43) % 130;
      const y = HEIGHT - height + skylineOffset;
      if (y >= HEIGHT) continue;
      rect(x, y, 32, height, buildings);
      rect(x + 7, y + 15, 6, 10, windows);
    }
  }

  const clouds = transition(ascent, 160, 420) * (1 - transition(ascent, 980, 1500));
  if (clouds > 0) {
    const palette = { 1: rgb(mix(sky, [129, 175, 224], .46 * clouds)),
      2: rgb(mix(sky, [101, 124, 192], .36 * clouds)) };
    for (const [x, baseY] of [[-18, 10], [170, -65], [46, -130], [228, -200], [14, -275]]) {
      drawPixels(rect, cloud, x, baseY + Math.round(drift * .15), 6, palette);
    }
  }

  const planetLight = transition(ascent, 1080, 1650);
  if (planetLight > 0) {
    const y = reducedMotion ? 53 : Math.min(100, Math.round(-38 + (ascent - 1080) * .12));
    const palette = { 1: rgb(mix(sky, [99, 83, 165], planetLight)),
      2: rgb(mix(sky, [137, 102, 207], planetLight)), 3: rgb(mix(sky, [211, 157, 244], planetLight)),
      4: rgb(mix(sky, [111, 130, 211], planetLight)) };
    drawPixels(rect, planet, 203, y, 6, palette);
    rect(51, y + 112, 9, 9, rgb(mix(sky, [168, 204, 238], planetLight)));
  }
}
