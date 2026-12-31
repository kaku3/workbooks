const landscape = (id, title, sky, hill, ground, sun, detail) => ({
  id, title, sky, hill, ground, sun, detail,
});
const stillLife = (id, title, sky, detail) => ({id, title, sky, detail});

export const exhibition = [
  landscape('morning', '朝の山', '#f8bd8e', '#7479a4', '#4c496f', '#fff0b8', 'mountain'),
  stillLife('orange', 'みかん', '#f7df91', 'orange'),
  landscape('harbor', '夕暮れの港', '#ee978f', '#8e5775', '#415875', '#ffe5a0', 'boat'),
  stillLife('tea', 'ひと休み', '#cab9a4', 'tea'),
  landscape('night', '月の森', '#263a61', '#3e5776', '#244f56', '#ffeeae', 'trees'),
  stillLife('cat', '窓辺の猫', '#86678e', 'cat'),
  landscape('spring', '春の小径', '#edd4df', '#a892bc', '#6d9878', '#fff5d4', 'path'),
  stillLife('flower', '青い花瓶', '#e7bd92', 'flower'),
  landscape('snow', '雪あかり', '#a4bfd5', '#58809a', '#e9e5e2', '#f6f3d0', 'house'),
  stillLife('lamp', '夜更けの灯り', '#413d63', 'lamp'),
];

export const archive = [
  landscape('seaside', '夏の波止場', '#87cbdc', '#527f9d', '#377aa2', '#fff0aa', 'boat'),
  stillLife('green-tea', '緑茶の時間', '#b8c99f', 'tea'),
  landscape('trail', '秋の散歩道', '#f1c58b', '#b17474', '#ae7954', '#fff3c5', 'path'),
];

export function paintExhibit(context, work) {
  const rect = (x, y, width, height, color) => {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  };
  const disc = (x, y, rx, ry, color) => {
    for (let line = -ry; line <= ry; line++) {
      const half = Math.floor(rx * Math.sqrt(1 - (line / ry) ** 2));
      rect(x - half, y + line, 2 * half + 1, 1, color);
    }
  };
  const triangle = (x, y, width, height, color) => {
    for (let line = 0; line < height; line++) {
      const half = Math.floor(width * (line + 1) / height / 2);
      rect(x - half, y + line, half * 2 + 1, 1, color);
    }
  };
  rect(0, 0, 32, 32, work.sky);
  if (work.hill) {
    disc(23, 9, 5, 5, work.sun);
    triangle(8, 10, 26, 13, work.hill);
    triangle(22, 14, 25, 9, work.hill);
    rect(0, 22, 32, 10, work.ground);
  } else {
    rect(0, 25, 32, 7, '#675569');
    disc(17, 26, 12, 2, '#554856');
  }
  const scenes = {
    mountain() {
      triangle(8, 10, 8, 4, '#f6e4d3');
      triangle(7, 22, 8, 8, '#333b53');
      triangle(25, 23, 8, 7, '#333b53');
    },
    boat() {
      rect(19, 6, 7, 1, '#f4c7a4');
      for (const [x, y, width] of [[2, 24, 7], [20, 25, 9], [4, 30, 11], [22, 29, 7]]) rect(x, y, width, 1, '#94b1b4');
      rect(10, 24, 14, 2, '#2d374c');
      rect(12, 26, 10, 1, '#2d374c');
      rect(16, 15, 1, 9, '#3c3a49');
      for (let row = 0; row < 8; row++) rect(17, 16 + row, 1 + Math.floor(row / 2), 1, '#fff0ce');
    },
    trees() {
      for (const [x, y] of [[3, 13], [11, 17], [19, 20], [28, 14]]) {
        rect(x, y + 7, 2, 6, '#1d3745');
        triangle(x, y, 9, 10, '#1d3745');
      }
      for (const [x, y] of [[5, 4], [14, 6], [28, 4], [10, 1]]) rect(x, y, 1, 1, '#a9bed0');
    },
    path() {
      for (let y = 22; y < 32; y++) rect(19 - (y - 22), y, (y - 21) + 2, 1, '#f1d093');
      for (const [x, y] of [[2, 23], [8, 26], [4, 29], [26, 24], [30, 29], [23, 28]]) rect(x, y, 2, 1, '#f5d791');
    },
    house() {
      rect(10, 21, 13, 8, '#aa6b56');
      triangle(16, 15, 18, 7, '#ede8df');
      rect(13, 23, 3, 3, '#f7ce77');
      rect(19, 23, 3, 6, '#625565');
      for (const [x, y] of [[3, 3], [11, 5], [30, 6], [28, 18], [4, 16]]) rect(x, y, 1, 1, '#ffffff');
    },
    orange() {
      disc(16, 18, 10, 8, '#c55838');
      disc(15, 17, 9, 7, '#f38e42');
      disc(12, 15, 4, 2, '#ffb654');
      rect(15, 7, 2, 3, '#6d5941');
      disc(19, 8, 4, 2, '#50835e');
    },
    tea() {
      disc(22, 19, 5, 4, '#f7e8cc');
      disc(23, 19, 2, 2, work.sky);
      rect(8, 15, 14, 8, '#f7e8cc');
      rect(10, 23, 10, 2, '#ded5c8');
      disc(15, 15, 7, 2, '#8f644d');
      rect(12, 10, 2, 2, '#fff2dc');
      rect(14, 7, 2, 3, '#fff2dc');
      rect(18, 8, 2, 4, '#fff2dc');
    },
    cat() {
      rect(5, 4, 22, 22, '#f2ca9a');
      rect(7, 6, 18, 17, '#4d5675');
      rect(15, 6, 1, 17, '#f2ca9a');
      disc(18, 24, 8, 4, '#413548');
      triangle(12, 13, 5, 6, '#413548');
      triangle(21, 13, 5, 6, '#413548');
      disc(17, 20, 8, 5, '#413548');
      rect(13, 20, 2, 1, '#f5d28f');
      rect(19, 20, 2, 1, '#f5d28f');
    },
    flower() {
      rect(14, 8, 1, 13, '#56765e');
      rect(18, 7, 1, 14, '#56765e');
      disc(13, 9, 5, 4, '#e78c9e');
      disc(20, 7, 4, 4, '#eaaa73');
      rect(12, 17, 8, 8, '#456f94');
      rect(10, 19, 12, 7, '#456f94');
      rect(12, 20, 2, 5, '#80b5cc');
    },
    lamp() {
      disc(16, 15, 12, 12, '#66526e');
      disc(16, 15, 9, 9, '#9b686f');
      rect(15, 14, 2, 11, '#eebc7a');
      rect(12, 24, 8, 2, '#eebc7a');
      triangle(16, 8, 14, 9, '#f4c779');
      rect(11, 8, 11, 2, '#f4c779');
      rect(9, 17, 15, 1, '#ffe3a2');
    },
  };
  scenes[work.detail]();
}
