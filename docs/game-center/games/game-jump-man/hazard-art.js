import { drawPixels } from '../../common/stage.js';

const crowMarker = '#ead096';
const sprites = {
  crow: {
    frames: [
      ['..1.........', '..141...11..', '...441.12313', '....44411233', '1..4411111..', '11111111....', '..111.......'],
      ['.........1..', '.......12313', '1....4411233', '1144441111..', '..111111....', '....121.....', '.....11.....'],
    ],
    palette: { 1: '#383449', 2: '#a5a5bc', 3: '#f2deaa', 4: '#746e91' },
  },
  spikes: {
    frames: [['.2...2...2.', '.11..11..11', '121.121.121', '11111111111']],
    palette: { 1: '#ea756f', 2: '#fff2c1' },
  },
  drone: {
    frames: [['111....111', '..112211..', '.12333321.', '1233443321', '.12222221.', '..4....4..']],
    palette: { 1: '#383658', 2: '#b3bfea', 3: '#655ba2', 4: '#7ffff3' },
  },
  rock: {
    frames: [['..1111...', '.122221..', '12233221.', '123332221', '122322321', '121123321', '.1222221.', '..11111..']],
    palette: { 1: '#4e3040', 2: '#ad6a5f', 3: '#eda777' },
  },
  dragon: {
    frames: [
      ['...1.......1....', '..121.....121...', '..1231...122211.', '.122331..1292221', '.122333111222111', '..123222222211..', '1112222224441...', '.122222224441...', '..1112244441....', '....1221111.....', '....111..111....'],
      ['...1.......1....', '..121.....121...', '..1231...122211.', '.122331..1292221', '.122333111222111', '..123222222211..', '1112222224441...', '.122222224441...', '..1112244441....', '.....121121.....', '......11..11....'],
    ],
    palette: { 1: '#3a2539', 2: '#cc4d67', 3: '#f78b78', 4: '#edb169', 9: '#fff28c' },
  },
  spy: {
    frames: [
      ['..1111....', '.12221....', '1111111...', '..1331....', '..1391....', '..1111....', '.12212111.', '.12224441.', '.12221....', '.1111.....', '..11.1....', '.111.11...'],
      ['..1111....', '.12221....', '1111111...', '..1331....', '..1391....', '..1111....', '.12212111.', '.12224441.', '.12221....', '.1111.....', '..1.11....', '..11.11...'],
    ],
    palette: { 1: '#251d3c', 2: '#786ca4', 3: '#f9ad83', 4: '#b0b9d5', 9: '#fff2bd' },
  },
  crab: {
    frames: [
      ['11.........11', '121.......121', '1221.....1221', '.11.1...1.11.', '...1211121...', '...1232321...', '..112222211..', '.11.11.11.11.'],
      ['.11.......11.', '121.......121', '121.......121', '..11.1.1.11..', '...1211121...', '...1232321...', '..112222211..', '..11.1.1.11..'],
    ],
    palette: { 1: '#5a284a', 2: '#fb795e', 3: '#fff9d6' },
  },
};

for (const sprite of Object.values(sprites)) {
  sprite.mirrored = sprite.frames.map(frame => frame.map(row => [...row].reverse().join('')));
}

function drawWarning(rect, warning, scroll, vertical) {
  const y = Math.round(warning.y + scroll);
  if (vertical) {
    for (let offset = -warning.h / 2; offset < warning.h / 2; offset += 9) {
      rect(warning.x - 1, Math.round(y + offset), 2, 4, '#ffc563');
    }
    rect(warning.x - 8, Math.round(y + warning.h / 2) - 2, 16, 3, '#ffe990');
    return;
  }
  for (let offset = -warning.w / 2; offset < warning.w / 2; offset += 9) {
    rect(Math.round(warning.x + offset), y, 4, 2, '#ffc563');
  }
}

function drawAttack(rect, kind, attack, direction, scroll, phase) {
  const x = Math.round(attack.x - attack.w / 2);
  const y = Math.round(attack.y - attack.h / 2 + scroll);
  if (kind === 'spy') {
    rect(x, y + 1, attack.w, 3, '#ffa151');
    rect(x + (direction === 1 ? 5 : 0), y, 6, 5, '#fff1b1');
    return;
  }
  rect(x, y + 3, attack.w, attack.h - 6, '#ee653d');
  rect(x, y + 5, attack.w, 4, '#ffe371');
  for (let offset = 4; offset < attack.w - 6; offset += 10) {
    const rise = (offset + phase) % 5;
    rect(x + offset, y + rise, 6, attack.h - rise, '#f87940');
    rect(x + offset, y + 4 + rise, 4, 4, '#fff0a5');
  }
}

export function drawHazards(rect, game, height, reducedMotion) {
  const scroll = game.scroll;
  for (const hazard of game.hazards) {
    if (hazard.floor + scroll < -35 || hazard.floor + scroll > height + 80) continue;
    const { kind, pose } = hazard;
    const { body, direction, attack, warning } = pose;
    if (warning) drawWarning(rect, warning, scroll, kind === 'rock');
    if (attack) drawAttack(rect, kind, attack, direction, scroll, reducedMotion ? 0 : Math.floor(hazard.age * 18));
    if (!body) continue;
    const sprite = sprites[kind];
    const frames = direction === 1 ? sprite.frames : sprite.mirrored;
    const frame = frames[reducedMotion ? 0 : Math.floor(hazard.age * 9) % frames.length];
    const x = Math.round(body.x - frame[0].length);
    const y = Math.round(body.y + body.h / 2 + scroll - frame.length * 2);
    drawPixels((px, py, w, h) => rect(px - .45, py, w + .9, h + .95, '#282635'), frame, x, y, 2, sprite.palette);
    drawPixels(rect, frame, x, y, 2, sprite.palette);
    if (kind === 'crow') {
      const middle = Math.round(body.x);
      rect(middle - 4, y - 10, 8, 3, '#282635');
      rect(middle - 2, y - 8, 4, 3, '#282635');
      rect(middle - 3, y - 10, 6, 1.5, crowMarker);
      rect(middle - 1, y - 8.5, 2, 2, crowMarker);
    }
    if (warning && kind !== 'rock') {
      rect(Math.round(warning.x - direction * warning.w / 2) - 2, Math.round(warning.y + scroll) - 2, 5, 5, '#fff4a2');
    }
  }
}

const abilityColors = {
  horn: '#e9d6aa', trap: '#a6e6c5', shot: '#f7d883', spell: '#c7bbff', slash: '#eaf1ff',
};

export function drawAbilityEffect(context, { ability, origin, x, y, progress }, scroll, dx, dy, reduced) {
  const style = ability.style;
  const color = abilityColors[style];
  const travel = reduced ? .32 : progress;
  const tx = x + dx;
  const ty = y + scroll + dy;
  const fromX = origin.x + dx;
  const fromY = origin.y + scroll + dy;
  const angle = Math.atan2(ty - fromY, tx - fromX);
  context.save();
  context.globalAlpha = (1 - progress) ** 1.7;
  context.strokeStyle = color;
  context.lineCap = 'round';
  context.shadowColor = color;
  context.shadowBlur = 7;
  context.lineWidth = 2;
  context.beginPath();
  if (style === 'shot') {
    context.moveTo(fromX, fromY);
    context.lineTo(tx, ty);
  } else if (style === 'horn') {
    const distance = Math.hypot(tx - fromX, ty - fromY);
    for (const offset of [.55, .83, 1.08]) {
      const radius = Math.max(2, distance * offset * (.85 + travel * .24));
      context.moveTo(fromX + radius * Math.cos(angle - .35), fromY + radius * Math.sin(angle - .35));
      context.arc(fromX, fromY, radius, angle - .35, angle + .35);
    }
  } else if (style === 'slash') {
    context.moveTo(tx - 15, ty + 9);
    context.quadraticCurveTo(tx + 1, ty + 2, tx + 15, ty - 12);
  } else {
    context.ellipse(tx, ty, 10 + travel * 14, 5 + travel * 6, -.26, 0, Math.PI * 2);
    if (style === 'spell') {
      const radius = 5 + travel * 5;
      context.moveTo(tx + radius, ty);
      context.arc(tx, ty, radius, 0, Math.PI * 2);
    }
  }
  context.stroke();
  context.beginPath();
  context.ellipse(tx, ty, 4 + travel * 11, 3 + travel * 7, 0, 0, Math.PI * 2);
  context.lineWidth = 1.2;
  context.stroke();
  context.restore();
}
