import { WIDTH } from './rules.js';

const cool = '#b9dbff';
const warm = '#ffd18a';

export function chargeTarget(x, feet, height) {
  const ideal = feet - height;
  return { x: Math.max(14, Math.min(WIDTH - 14, x)), y: Math.max(4, ideal), clipped: ideal < 4 };
}

function halo(context, x, y, radius, color, opacity) {
  context.save();
  context.translate(x, y);
  context.scale(1, .38);
  context.globalAlpha = opacity;
  const light = context.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, `${color}a0`);
  light.addColorStop(.4, `${color}54`);
  light.addColorStop(1, `${color}00`);
  context.fillStyle = light;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);
  context.restore();
}

function drawTarget(context, { x, y, clipped }, color) {
  context.beginPath();
  context.moveTo(x - 11, y);
  context.lineTo(x - 4, y);
  context.moveTo(x + 4, y);
  context.lineTo(x + 11, y);
  context.moveTo(x - 2, y);
  context.lineTo(x, y - (clipped ? 2.5 : 1.5));
  context.lineTo(x + 2, y);
  context.strokeStyle = '#11172ccb';
  context.lineWidth = 3.2;
  context.stroke();
  context.strokeStyle = color;
  context.lineWidth = 1.2;
  context.stroke();
}

export function drawCharge(context, { x, feet, height, level, time, reduced }) {
  const full = level === 1;
  const color = full ? warm : cool;
  const y = feet - 2;
  halo(context, x, y, 17 + level * 14, color, .6 + level * .3);
  context.save();
  context.lineCap = 'round';
  drawTarget(context, chargeTarget(x, feet, height), color);

  for (let index = 0; index < 2; index++) {
    const phase = reduced ? .5 + .24 * index : (time / 460 + index / 2) % 1;
    const width = full ? 25 - index * 6 : 16 + (1 - phase) * (31 + level * 12);
    const thread = context.createLinearGradient(x - width, 0, x + width, 0);
    thread.addColorStop(0, `${color}00`);
    thread.addColorStop(.27, `${color}b5`);
    thread.addColorStop(.54, `${color}36`);
    thread.addColorStop(.81, `${color}cb`);
    thread.addColorStop(1, `${color}00`);
    context.globalAlpha = full ? .8 - index * .22 : .25 + .59 * Math.sin(phase * Math.PI);
    context.strokeStyle = thread;
    context.shadowColor = color;
    context.shadowBlur = full ? 9 : 6;
    context.lineWidth = full ? 1.6 : 1.05;
    context.beginPath();
    context.ellipse(x, y, width, width * .5, 0, Math.PI, Math.PI * 2);
    context.stroke();
  }

  if (!reduced) {
    context.fillStyle = color;
    context.shadowBlur = 5;
    for (let index = 0; index < 7; index++) {
      const phase = (time / 490 + index / 7) % 1;
      const angle = -Math.PI * (.08 + index * .14) + phase * .22;
      const radius = 5 + (1 - phase) * (full ? 21 : 37);
      context.globalAlpha = Math.sin(phase * Math.PI) ** 2 * .78;
      context.beginPath();
      context.arc(x + radius * Math.cos(angle), y + radius * .64 * Math.sin(angle), .65 + phase * .45, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}

export function drawTakeoff(context, { x, y, strength, progress }, scroll, dx, dy, reduced) {
  const feet = y + scroll + dy;
  const center = x + dx;
  const color = strength >= .94 ? warm : cool;
  const opacity = (1 - progress) ** 2;
  halo(context, center, feet, 14 + strength * 11 + (reduced ? 0 : progress * 14), color, opacity * .85);
  if (reduced) return;

  context.save();
  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 6;
  context.globalAlpha = opacity * .84;
  for (const side of [-1, 1]) {
    for (let index = 0; index < 4; index++) {
      const spread = (6 + index * 5) * (.6 + strength * .6 + progress);
      const lift = (4 - index * .58) * (1 + progress * 7);
      context.beginPath();
      context.ellipse(center + side * spread, feet - lift, 1.45 - index * .15, .75, side * .35, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}
