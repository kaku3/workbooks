import { arcHeight, clamp, flightPosition, HEIGHT, impactOffsets, isOverSand, LAND_TIME, landing, MUZZLE, projectileScale, sandHorizon, SCORE_ARRIVAL, shotPoint, weapons, WIDTH } from './rules.js';
import { drawPart } from './scene.js';

const grades = {
  perfect: { label: 'PERFECT', color: '#ffe587', size: 52 },
  crazy: { label: 'CRAZY', color: '#ffb4e6', size: 52 },
  solid: { label: 'HIT', color: '#fff0c9', size: 42 },
  graze: { label: 'GRAZE', color: '#d4e8ee', size: 38 },
};
let sandMask;

function clipToSand(context) {
  if (!sandMask) {
    sandMask = new Path2D();
    sandMask.moveTo(sandHorizon[0], sandHorizon[1]);
    for (let index = 2; index < sandHorizon.length; index += 2) sandMask.lineTo(sandHorizon[index], sandHorizon[index + 1]);
    sandMask.lineTo(WIDTH, HEIGHT);
    sandMask.lineTo(0, HEIGHT);
    sandMask.closePath();
  }
  context.clip(sandMask);
}

export function paintEffects(context, run, reduced, guide, scoreDock) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  if (!run) return;
  if (!reduced && !run.done) {
    for (const target of run.targets) {
      if ((target.happy || target.entering) && !target.stop) paintDash(context, target);
    }
  }
  for (const effect of run.effects) {
    if (effect.type === 'ground') paintLanding(context, effect, reduced);
    if (effect.type === 'escapeDust' && !reduced) paintEscapeDust(context, effect);
  }
  if (guide) drawGuide(context, run.weapon, guide);
  for (const shot of run.shots) {
    const ratio = shot.age / shot.duration;
    const point = shotPoint(shot);
    const position = flightPosition(shot, point, ratio);
    if (!reduced) {
      const previous = flightPosition(shot, point, Math.max(0, ratio - .16));
      context.strokeStyle = '#fff0bcb0';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(previous.x, previous.y);
      context.lineTo(position.x, position.y);
      context.stroke();
      context.save();
      clipToSand(context);
      context.strokeStyle = '#75533e9c';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(previous.x, previous.groundY);
      context.lineTo(position.x, position.groundY);
      context.stroke();
      context.restore();
    }
    paintProjectile(context, shot.type, position, reduced);
  }
  for (const effect of run.effects) {
    if (effect.type === 'ground' || effect.type === 'escapeDust') continue;
    context.save();
    context.globalAlpha = 1 - effect.age / effect.duration;
    if (effect.type === 'muzzle') {
      const size = reduced ? 9 : 7 + effect.age * 64;
      context.beginPath();
      context.arc(MUZZLE.x, MUZZLE.y, size, 0, Math.PI * 2);
      context.lineWidth = 4;
      context.strokeStyle = weapons[effect.weapon].color;
      context.stroke();
    } else if (effect.type === 'impact') {
      paintImpact(context, effect, reduced);
    } else if (effect.type === 'arrival') {
      label(context, '♥', effect.x, effect.y - (reduced ? 0 : effect.age * 24), 19, '#fca88c');
    } else if (effect.type === 'score') {
      paintScore(context, effect, reduced, scoreDock);
    } else if (effect.type === 'level') {
      label(context, `LV ${effect.level}`, clamp(effect.x, 45, WIDTH - 45), Math.max(18, effect.y - 55), 23, '#beecc3');
    }
    context.restore();
  }
}

function paintEscapeDust(context, { x, y, age, duration, direction, scale }) {
  const t = age / duration;
  context.save();
  context.translate(x - direction * t * 38 * scale, y - t * 20 * scale);
  context.scale(scale * direction, scale);
  for (const [index, color] of ['#bd875d', '#e4b984', '#f9d6a4'].entries()) {
    const radius = (12 + t * 23) * (1 - index * .16);
    const px = -index * (9 + t * 9), py = -index * (4 + t * 6);
    context.globalAlpha = (1 - t) ** 1.15 * (.64 + index * .1);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(px - radius, py + radius * .23);
    context.lineTo(px - radius * .76, py - radius * .35);
    context.lineTo(px - radius * .23, py - radius * .68);
    context.lineTo(px + radius * .57, py - radius * .44);
    context.lineTo(px + radius, py + radius * .19);
    context.lineTo(px + radius * .43, py + radius * .48);
    context.closePath();
    context.fill();
  }
  context.restore();
}

function paintScore(context, effect, reduced, dock) {
  const { age, quality } = effect;
  const grade = grades[quality];
  const scoreSize = 32 + (clamp(effect.score, 10, 100) - 20) * .3;
  const labelGap = (grade.size + scoreSize) * .45 + 5;
  const top = labelGap + grade.size * .55 + 10;
  const start = { x: clamp(effect.x, 34, WIDTH - 34), y: Math.max(top, effect.y - (effect.fitted ? 75 : 67)) };
  if (age < .5) {
    context.globalAlpha = 1 - clamp((age - .29) / .21, 0, 1);
    const lift = reduced ? 0 : Math.min(age * 18, 6);
    label(context, grade.label, start.x, start.y - labelGap - lift, grade.size, grade.color, true);
    if (age > .08) {
      const side = start.x < WIDTH * .75 ? 1 : -1;
      label(context, '♥', start.x + side * scoreSize * 1.3, start.y - lift, 17, '#fca88c', true);
    }
    if (effect.fitted && age < .28 && !reduced) label(context, '✦', effect.x - 8, effect.y - 16, 16, '#fff3be');
  }
  if (age >= SCORE_ARRIVAL) return;
  const flight = clamp((age - .25) / (SCORE_ARRIVAL - .25), 0, 1);
  context.globalAlpha = 1;
  if (reduced || !flight) {
    if (reduced) context.globalAlpha = 1 - flight * .8;
    label(context, `+${effect.score}`, start.x, start.y, scoreSize, grade.color, true);
    return;
  }

  const bendX = start.x + (dock.x - start.x) * .35 + (start.x < dock.x ? -32 : 32);
  const bendY = Math.min(start.y - 35, dock.bottom + 40);
  const along = t => ({
    x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * bendX + t * t * dock.x,
    y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * bendY + t * t * dock.y,
  });
  const lead = flight ** 1.35;
  context.fillStyle = grade.color;
  for (let index = 1; index <= 6; index++) {
    const t = lead - index * .045;
    if (t < 0) continue;
    const point = along(t);
    const radius = (7 - index) * .76;
    context.globalAlpha = (7 - index) / 8;
    context.beginPath();
    context.moveTo(point.x, point.y - radius);
    context.lineTo(point.x + radius, point.y);
    context.lineTo(point.x, point.y + radius);
    context.lineTo(point.x - radius, point.y);
    context.fill();
  }
  const point = along(lead);
  context.globalAlpha = 1;
  if (flight < .82) label(context, `+${effect.score}`, point.x, point.y, scoreSize * (1 - flight * .68), grade.color, true);
  else {
    context.beginPath();
    context.arc(point.x, point.y, 4, 0, Math.PI * 2);
    context.fill();
  }
}

function paintDash(context, target) {
  const rear = target.x - target.dir * 35 * target.scale;
  context.save();
  context.strokeStyle = '#fff0ca';
  context.globalAlpha = .65;
  context.lineWidth = 2.2;
  context.lineCap = 'round';
  context.beginPath();
  for (let index = 0; index < 3; index++) {
    const x = rear - target.dir * (index * 7 + Math.abs(Math.sin(target.gait + index)) * 9);
    const y = target.y + (8 + index * 7) * target.scale;
    context.moveTo(x, y);
    context.lineTo(x - target.dir * (27 - index * 4) * target.scale, y);
  }
  context.stroke();
  context.restore();
}

function paintImpact(context, hit, reduced) {
  const progress = hit.age / hit.duration;
  const expansion = reduced ? .22 : 1 - (1 - progress) ** 2;
  const head = hit.anchor === 'head';
  const leg = typeof hit.anchor === 'number';
  const perfect = hit.quality === 'perfect';
  const graze = hit.quality === 'graze';
  const crazy = hit.quality === 'crazy';
  const ink = perfect ? '#fff2b4' : head ? '#ffd477' : leg ? '#cde6eb' : '#ffd6a0';
  const radius = (perfect ? 17 : graze ? 6 : 10) + expansion * (perfect ? 25 : graze ? 7 : 14);
  context.translate(hit.x, hit.y);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  if (crazy) {
    const swirl = reduced ? 0 : expansion * .85;
    context.rotate(swirl * hit.direction);
    context.strokeStyle = '#ffb4e6';
    context.lineWidth = 3;
    for (let index = 0; index < 3; index++) {
      context.rotate(Math.PI * 2 / 3);
      context.beginPath();
      context.moveTo(5, 0);
      context.quadraticCurveTo(radius * .8, -radius * .8, radius + 9, -3);
      context.stroke();
      context.fillStyle = '#ffe9a1';
      context.fillRect(radius + 6, 2, 4, 4);
    }
    return;
  }
  if (perfect) {
    context.beginPath();
    for (let side = 0; side < 8; side++) {
      const angle = side * Math.PI / 4;
      const edge = radius * (side % 2 ? .45 : 1);
      context.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge);
    }
    context.closePath();
    context.strokeStyle = '#5a3b27';
    context.lineWidth = 7;
    context.stroke();
    context.strokeStyle = '#ffbd60';
    context.lineWidth = 4;
    context.stroke();
    if (progress < .15) {
      context.beginPath();
      context.arc(0, 0, 5 * (1 - progress), 0, Math.PI * 2);
      context.fillStyle = ink;
      context.fill();
    }
    return;
  }
  context.strokeStyle = '#71513c';
  context.lineWidth = graze ? 4 : 6;
  context.beginPath();
  if (head) {
    context.arc(0, 0, radius, -.25, Math.PI * 1.45);
    context.moveTo(radius + 4, -radius - 4);
    context.lineTo(radius * .63, -radius * .55);
  } else if (leg) {
    context.moveTo(-radius, -radius * .55);
    context.lineTo(-radius * .53, -radius * .38);
    context.lineTo(-radius * .7, 1);
    context.moveTo(radius * .5, radius * .23);
    context.lineTo(radius, radius * .5);
    context.moveTo(radius * .22, -radius * .41);
    context.lineTo(radius * .37, -radius);
  } else {
    for (const offset of [-.82, -.38, .11]) {
      const side = hit.direction;
      context.moveTo(side * radius * .25, radius * offset * .38);
      context.lineTo(side * radius, radius * offset);
    }
    context.moveTo(-radius * .88, radius * .45);
    context.quadraticCurveTo(0, radius, radius * .75, radius * .45);
  }
  context.stroke();
  context.strokeStyle = ink;
  context.lineWidth = graze ? 1.8 : 3;
  context.stroke();
}

function paintProjectile(context, type, { x, y, groundY, angle }, reduced) {
  const size = projectileScale[type];
  const altitude = clamp((groundY - y) / 110, 0, 1);
  if (isOverSand(x, groundY)) {
    context.save();
    clipToSand(context);
    context.fillStyle = `rgba(106, 73, 48, ${.51 - altitude * .31})`;
    context.beginPath();
    context.ellipse(x, groundY, (11 - altitude * 3) * size, (3 - altitude) * size, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
  context.save();
  context.translate(x, y);
  context.rotate(reduced ? -.2 : angle);
  drawPart(context, type, size);
  context.restore();
}

function paintLanding(context, effect, reduced) {
  const { age, x, y, groundY, angle, direction } = effect;
  if (!effect.landsOnSand) {
    const t = age / effect.duration;
    context.save();
    context.globalAlpha = 1 - t;
    context.translate(x + direction * t * 11, y - t * 5);
    context.rotate(reduced ? -.2 : angle);
    drawPart(context, effect.weapon, projectileScale[effect.weapon] * (1 - t * .5));
    context.restore();
    return;
  }
  const descent = clamp(age / LAND_TIME, 0, 1);
  const settling = clamp((age - LAND_TIME) / .29, 0, 1);
  const lift = reduced ? 0 : Math.abs(Math.sin(settling * Math.PI * 2)) * (1 - settling) * 11;
  const travel = reduced ? 0 : direction * (5 * descent + 12 * (1 - (1 - settling) ** 2));
  const fade = 1 - clamp((age - .57) / (effect.duration - .57), 0, 1);
  context.save();
  context.globalAlpha = fade;
  paintProjectile(context, effect.weapon, {
    x: x + travel, y: y + (groundY - y) * descent ** 1.6 - lift, groundY,
    angle: angle + direction * (descent * .6 + settling * 1.55),
  }, reduced);
  if (!reduced && age >= LAND_TIME && age < .39) {
    context.globalAlpha = (1 - (age - LAND_TIME) / .22) * .7;
    dust(context, { x: x + direction * 5, y: groundY - 16, age: (age - LAND_TIME) * .6 });
  }
  context.restore();
}

function drawGuide(context, type, { aim, power }) {
  const end = landing(aim, power);
  const rise = arcHeight(type, power);
  context.save();
  const shot = { origin: MUZZLE, type, power };
  const from = flightPosition(shot, end, 0);
  const to = flightPosition(shot, end, 1);
  context.save();
  clipToSand(context);
  context.beginPath();
  context.moveTo(from.x, from.groundY);
  context.lineTo(to.x, to.groundY);
  context.setLineDash([8, 5]);
  context.strokeStyle = '#603923a6';
  context.lineWidth = 3;
  context.stroke();
  context.beginPath();
  context.ellipse(to.x, to.groundY, 9, 3.5, 0, 0, Math.PI * 2);
  context.fillStyle = '#6a493e94';
  context.fill();
  context.restore();
  context.beginPath();
  context.moveTo(MUZZLE.x, MUZZLE.y);
  for (let step = 1; step <= 20; step++) {
    const t = step / 20;
    context.lineTo(MUZZLE.x + (end.x - MUZZLE.x) * t, MUZZLE.y + (end.y - MUZZLE.y) * t - Math.sin(Math.PI * t) * rise);
  }
  context.setLineDash([3, 8]);
  context.lineCap = 'round';
  context.lineWidth = 5;
  context.strokeStyle = '#493e32b3';
  context.stroke();
  context.lineWidth = 2.5;
  context.strokeStyle = '#fff2ad';
  context.stroke();
  context.setLineDash([]);
  const dx = end.x - MUZZLE.x, dy = end.y - MUZZLE.y;
  const edgeX = dx >= 0 ? WIDTH - 11 : 11;
  const edgeY = dy >= 0 ? HEIGHT - 11 : 11;
  const boundary = Math.min(1, dx ? (edgeX - MUZZLE.x) / dx : Infinity, dy ? (edgeY - MUZZLE.y) / dy : Infinity);
  context.translate(MUZZLE.x + dx * boundary, MUZZLE.y + dy * boundary);
  context.beginPath();
  if (boundary < 1) {
    context.rotate(Math.atan2(dy, dx));
    context.moveTo(9, 0);
    context.lineTo(-5, -7);
    context.lineTo(-5, 7);
  } else {
    context.moveTo(0, -9);
    context.lineTo(9, 0);
    context.lineTo(0, 9);
    context.lineTo(-9, 0);
  }
  context.closePath();
  context.lineWidth = 3;
  context.strokeStyle = '#463b31';
  context.fillStyle = '#ffe18c';
  context.stroke();
  context.fill();
  if (boundary === 1 && impactOffsets[type]) {
    context.beginPath();
    if (type === 'neck') context.ellipse(0, 0, 11, 10, 0, 0, Math.PI * 2);
    else { context.moveTo(-23, 0); context.lineTo(23, 0); }
    context.strokeStyle = '#fff2ad';
    context.lineWidth = 2;
    context.stroke();
  }
  context.restore();
}

function label(context, value, x, y, size, color, keepInside = false) {
  context.font = `850 ${size}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.strokeStyle = '#3c4133';
  context.lineWidth = 4;
  if (keepInside) {
    const inset = context.measureText(value).width / 2 + 6;
    x = clamp(x, inset, WIDTH - inset);
  }
  context.strokeText(value, x, y);
  context.fillStyle = color;
  context.fillText(value, x, y);
}

function dust(context, effect) {
  context.fillStyle = '#ffddb2';
  for (let index = 0; index < 7; index++) {
    const angle = index * Math.PI * 2 / 7;
    const spread = 5 + effect.age * (47 + index * 3);
    const x = effect.x + Math.cos(angle) * spread;
    const y = effect.y + 16 + Math.sin(angle) * spread * .79;
    context.beginPath();
    context.moveTo(x, y - 3);
    context.lineTo(x + 6, y);
    context.lineTo(x + 3, y + 5);
    context.lineTo(x - 4, y + 2);
    context.fill();
  }
}
