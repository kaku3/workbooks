export const defaultPalette = [
  ['#25324a', '濃紺'], ['#f7efda', 'アイボリー'], ['#ffffff', '白'],
  ['#cf514b', '赤'], ['#e58949', '橙'], ['#f1c65b', '黄'],
  ['#50835e', '緑'], ['#4b91a4', '青緑'], ['#526eb9', '青'], ['#805c99', '紫'],
  ['#17171c', '黒'], ['#959599', '灰'], ['#82543c', '茶'],
  ['#e889a4', '桃'], ['#a8c65a', '黄緑'], ['#8ac6e8', '水色'],
];

const legacySlot = 255;
const transparent = [0, 0, 0, 0];

function rgbHex(pixels, offset) {
  const packed = (pixels[offset] << 16) | (pixels[offset + 1] << 8) | pixels[offset + 2];
  return '#' + packed.toString(16).padStart(6, '0');
}

function rgba(color) {
  const packed = Number.parseInt(color.slice(1), 16);
  return [packed >> 16, (packed >> 8) & 255, packed & 255, 255];
}

export function preparePalette(work) {
  if (work.slots && work.palette) return;
  const colors = defaultPalette.map(([color]) => color);
  const frequencies = new Map();
  for (let offset = 0; offset < work.pixels.length; offset += 4) {
    if (work.pixels[offset + 3] !== 255) continue;
    const color = rgbHex(work.pixels, offset);
    frequencies.set(color, (frequencies.get(color) ?? 0) + 1);
  }
  const free = colors.flatMap((color, index) => frequencies.has(color) ? [] : [index]);
  const custom = [...frequencies].filter(([color]) => !colors.includes(color)).sort((a, b) => b[1] - a[1]);
  for (const [color] of custom.slice(0, free.length)) colors[free.pop()] = color;

  const slots = new Uint8Array(work.pixels.length / 4);
  for (let index = 0; index < slots.length; index++) {
    const offset = index * 4;
    const alpha = work.pixels[offset + 3];
    if (!alpha) continue;
    const slot = alpha === 255 ? colors.indexOf(rgbHex(work.pixels, offset)) : -1;
    slots[index] = slot < 0 ? legacySlot : slot + 1;
  }
  work.palette = colors;
  work.slots = slots;
}

export function copyPalettePixels(work) {
  return {pixels: work.pixels.slice(), slots: work.slots.slice(), palette: work.palette.slice()};
}

export function paintSlot(work, index, slot) {
  if (work.slots[index] === slot) return false;
  work.slots[index] = slot;
  work.pixels.set(slot ? rgba(work.palette[slot - 1]) : transparent, index * 4);
  return true;
}

export function samePaint(work, a, b) {
  const slot = work.slots[a];
  if (slot !== work.slots[b]) return false;
  if (slot !== legacySlot) return true;
  for (let channel = 0; channel < 4; channel++) {
    if (work.pixels[a * 4 + channel] !== work.pixels[b * 4 + channel]) return false;
  }
  return true;
}

export function replaceColor(work, slot, color) {
  if (work.palette[slot - 1] === color) return false;
  work.palette[slot - 1] = color;
  const value = rgba(color);
  for (const [index, pixelSlot] of work.slots.entries()) {
    if (pixelSlot === slot) work.pixels.set(value, index * 4);
  }
  return true;
}

export function pickedSlot(work, index) {
  const slot = work.slots[index];
  if (slot !== legacySlot) return slot;
  // Old drawings can contain more than 16 colors. Preserve them and pick the closest available slot.
  let closest = 1;
  let best = Infinity;
  for (const [colorIndex, color] of work.palette.entries()) {
    const [r, g, b] = rgba(color);
    const offset = index * 4;
    const difference = (work.pixels[offset] - r) ** 2 + (work.pixels[offset + 1] - g) ** 2 + (work.pixels[offset + 2] - b) ** 2;
    if (difference < best) {
      best = difference;
      closest = colorIndex + 1;
    }
  }
  return closest;
}
