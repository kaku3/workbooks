import { WIDTH } from './rules.js';

const terrain = [
  { face: '#726044', top: '#a98a54', edge: '#f1d79f', grain: '#937b54', joint: '#4c422f', span: 33, course: 5 },
  { face: '#514750', top: '#847474', edge: '#e7c7b5', grain: '#66565b', joint: '#352d3a', span: 22, course: 6 },
  { face: '#354c57', top: '#647d87', edge: '#c5e3ed', grain: '#4b6470', joint: '#253643', span: 36, course: 10 },
  { face: '#514653', top: '#837380', edge: '#e6cce1', grain: '#6c5a6d', joint: '#352f40', span: 29, course: 5 },
  { face: '#3e4b42', top: '#72815a', edge: '#d2dba7', grain: '#526352', joint: '#2c3932', span: 23, course: 6 },
  { face: '#945637', top: '#ba7d50', edge: '#ffdaa6', grain: '#aa6d4b', joint: '#643b30', span: 31, course: 4 },
  { face: '#4b625e', top: '#839b8f', edge: '#e0edca', grain: '#648071', joint: '#374747', span: 21, course: 6 },
];

const goalMaterial = {
  face: '#665442', top: '#9d8258', edge: '#ffe3a6', grain: '#9b815f', joint: '#3d302d', span: 24, course: 6,
};
const barrierMaterial = {
  face: '#326662', top: '#58a496', edge: '#b0ffdb', grain: '#498e7f', joint: '#203c40', span: 24, course: 5,
};

function drawSurface(rect, x, y, w, h, material, seed) {
  const { face, top, edge, grain, joint, span, course } = material;
  rect(x, y, w, h, joint);
  rect(x + 1, y + 1, w - 2, h - 3, face);
  rect(x, y + 3, w, 2, '#211b20');
  rect(x, y, w, 1, edge);
  rect(x + 1, y + 1, w - 2, 1, edge);
  rect(x + 1, y + 2, w - 2, 1, top);

  // Seams and scuffs use world coordinates so they stay attached to each platform as the camera moves.
  for (let row = 5; row < h - 3; row += course) {
    const depth = Math.min(course, h - 2 - row);
    const offset = (seed + row * 3) % span;
    for (let block = -offset; block < w - 2; block += span) {
      const left = Math.max(2, block + 1);
      const right = Math.min(w - 2, block + span - 1);
      if (right <= left) continue;
      rect(x + left, y + row, right - left, 1, grain);
      if (block > 1) rect(x + block, y + row, 1, depth, joint);
      if (right - left > 9 && depth > 3) {
        const scuff = left + 2 + (seed + row + block + offset) % 5;
        rect(x + scuff, y + row + 2, 4, 1, top);
      }
    }
  }
}

export function drawPlatform(rect, platform, y, stage) {
  const { x, w, h, goal } = platform;
  drawSurface(rect, x, y, w, h, goal ? goalMaterial : terrain[stage], Math.round(x + Math.abs(platform.y)));
}

export function drawBarrierFloor(rect, y) {
  drawSurface(rect, 0, y, WIDTH, 10, barrierMaterial, 0);
}
