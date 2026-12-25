import { drawPixels } from '../../common/stage.js';
import { HEIGHT, WIDTH } from './rules.js';

const skies = [
  [20, 39, 45], [48, 27, 40], [17, 39, 57], [39, 23, 53], [20, 44, 37], [71, 56, 63], [20, 44, 55],
];
const dioramaSkies = [
  [114, 124, 87], [26, 36, 70], [44, 91, 113], [76, 62, 104], [49, 79, 70], [105, 58, 43], [128, 91, 107],
];
const upperSky = [23, 37, 75];
const spaceSky = [7, 10, 32];
const horizonColors = [[38,55,80], [62,49,70], [41,58,96], [54,63,89], [32,68,63], [82,49,57], [38,74,90]];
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

function drawVillage(rect, sky, horizon, scale, light) {
  const color = tone => rgb(mix(sky, tone, light));
  const hedges = color([40, 80, 62]);
  const leaves = color([58, 109, 75]);
  const timber = color([101, 79, 59]);
  const straw = color([183, 143, 72]);
  const windows = color([234, 192, 109]);
  rect(0, horizon - 14, WIDTH, 14, hedges);
  for (let x = 9, index = 0; x < WIDTH; x += 64, index++) {
    const floor = horizon - 3;
    const y = floor - Math.round((26 + index % 3 * 5) * scale);
    rect(x + 3, y, 28, floor - y, timber);
    for (let step = 0; step < 5; step++) rect(x + 13 - step * 3, y - 13 + step * 3, 8 + step * 6, 3, straw);
    rect(x + 7, y + 5, 5, 6, windows);
    rect(x + 21, floor - 11, 6, 11, hedges);
    rect(x + 45, floor - 18, 4, 18, timber);
    rect(x + 40, floor - 30, 14, 13, leaves);
    rect(x + 37, floor - 25, 20, 7, leaves);
  }
}

function drawTownHouse(rect, x, y, rise, wall, trim, glow, awning) {
  rect(x, y, 33, rise, wall);
  rect(x + 2, y - 5, 29, 5, trim);
  rect(x + 24, y - 11, 5, 6, wall);
  for (let floor = 9; floor + 17 < rise; floor += 17) {
    rect(x + 6, y + floor, 5, 8, glow);
    rect(x + 21, y + floor, 5, 8, glow);
  }
  rect(x + 4, y + rise - 15, 25, 5, awning);
  for (let stripe = 7; stripe < 29; stripe += 8) rect(x + stripe, y + rise - 15, 3, 5, trim);
  rect(x + 13, y + rise - 10, 7, 10, glow);
}

function drawDunes(rect, sky, horizon, scale, light) {
  const dunes = [[86, 17, 1, [181, 128, 78]], [59, 14, 3.5, [224, 171, 100]], [31, 9, .2, [196, 143, 79]]];
  for (const [rise, swell, phase, tone] of dunes) {
    const sand = rgb(mix(sky, tone, light));
    for (let x = 0; x < WIDTH; x += 8) {
      const crest = Math.round(scale * (rise + Math.sin(x / 68 + phase) * swell));
      rect(x, horizon - crest, 8, crest, sand);
    }
  }
}

export function drawJumpBackground(rect, fillScreen, { stage, ascent, reducedMotion, height = HEIGHT, paintDiorama }) {
  const space = transition(ascent, 650, 1650);
  const baseSky = paintDiorama ? dioramaSkies[stage] : skies[stage];
  const sky = mix(mix(baseSky, upperSky, transition(ascent, 100, 950)), spaceSky, space);
  if (paintDiorama) {
    const opacity = 1 - transition(ascent, 360, 1150);
    paintDiorama(rgb(sky), opacity, reducedMotion ? 0 : Math.min(ascent * .14, height * .34) / height);
    if (opacity > .65) return;
  } else {
    fillScreen(0, 0, WIDTH, height, rgb(sky));
  }

  // Distant objects move by a fraction of the camera's rise.
  const drift = reducedMotion ? 0 : ascent;
  const starColor = rgb(mix(sky, [194, 217, 255], .44 + space * .4));
  const newStarColor = rgb(mix(sky, [194, 217, 255], space * .84));
  const starCount = space > 0 ? 40 : 14;
  for (let index = 0; index < starCount; index++) {
    const near = index % 2 === 0;
    const x = (index * 97 + 88) % WIDTH;
    const y = (index * 47 + 20 + Math.floor(drift * (near ? .085 : .04))) % height;
    const size = near && index % 5 === 0 ? 3 : 2;
    rect(x, y, size, size, index < 14 ? starColor : newStarColor);
  }

  const city = 1 - transition(ascent, 560, 1050);
  if (city > 0 && !paintDiorama) {
    const skylineOffset = Math.round(drift * .22);
    const buildings = rgb(mix(sky, horizonColors[stage], city));
    const windows = rgb(mix(sky, [83, 103, 128], city));
    rect(28, Math.round(height * 44 / HEIGHT) + Math.round(drift * .10), 32, 32, rgb(mix(sky, [255, 210, 139], city)));
    const scale = Math.min(1, .45 + .55 * height / HEIGHT);
    const townTrim = rgb(mix(sky, [150, 87, 80], city));
    const townGlow = rgb(mix(sky, [232, 159, 91], city));
    const townAwning = rgb(mix(sky, [134, 59, 73], city));
    if (stage === 0) drawVillage(rect, sky, height + skylineOffset, scale, city);
    if (stage === 5) drawDunes(rect, sky, height + skylineOffset, scale, city);
    for (let index = 0; stage !== 0 && stage !== 5 && index < 12; index++) {
      const x = index * 34 - 36;
      const variation = ((index + stage * 3) * 43) % 130;
      const buildingHeight = stage === 1 ? 56 + Math.round(variation * .47) : 60 + variation + (stage === 2 ? 30 : 0);
      const rise = Math.round(buildingHeight * scale);
      const y = height - rise + skylineOffset;
      if (y >= height) continue;
      if (stage === 3 || stage === 4) {
        const peak = stage === 4 ? Math.min(rise, 96) : rise;
        for (let band = 0; band < 7; band++) {
          const w = 7 + band * (stage === 4 ? 5 : 8);
          rect(x + 16 - w / 2, height + skylineOffset - peak + band * peak / 7, w, Math.ceil(peak / 7), buildings);
        }
        if (stage === 3) rect(x + 14, y, 4, 5, windows);
      } else if (stage === 6) {
        rect(x, height - 38 + skylineOffset, 34, 38, buildings);
        rect(x + 5, height - 29 + skylineOffset - index % 3 * 3, 19, 2, windows);
      } else if (stage === 1) {
        drawTownHouse(rect, x, y, rise, buildings, townTrim, townGlow, townAwning);
      } else {
        rect(x, y, 32, rise, buildings);
        rect(x + 7, y + 15, 6, 10, windows);
        rect(x + 19, y + 15, 4, 15, windows);
      }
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
