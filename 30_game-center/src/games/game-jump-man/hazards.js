import { CARD_HEIGHT, CARD_WIDTH } from './cards.js';

export const hazardHints = [
  'カラスが低い空を横切る。',
  'トゲは足場の端にある。',
  'ドローンは上下に動く。',
  '落石の前に、落ちる場所が光る。',
  'ドラゴンは口が光った方へ火を吹く。',
  'スパイは照準を出してから横に弾を撃つ。',
  'カニや前の面の障害物が出てくる。',
];

const courses = [
  { first: 420, gap: 350, kinds: ['crow'] },
  { first: 330, gap: 310, kinds: ['spikes', 'spikes', 'crow'] },
  { first: 340, gap: 300, kinds: ['drone', 'spikes', 'drone', 'crow'] },
  { first: 380, gap: 350, kinds: ['rock', 'crow', 'rock', 'spikes'] },
  { first: 340, gap: 310, kinds: ['dragon', 'crow', 'dragon', 'spikes'] },
  { first: 360, gap: 340, kinds: ['spy', 'drone', 'spy', 'spikes'] },
  { first: 370, gap: 330, kinds: ['crab', 'dragon', 'crab', 'spy', 'rock', 'drone', 'spikes', 'crow'] },
];

const shapes = {
  crow: { w: 24, h: 14, lift: 35, speed: 48, patrol: 70 },
  spikes: { w: 21, h: 9 },
  drone: { w: 20, h: 12, lift: 37 },
  rock: { w: 18, h: 18, walk: 2.35, warn: .85, active: .62, rest: .7 },
  dragon: { w: 32, h: 25, speed: 25, patrol: 56, walk: 2.15, warn: .76, active: .42, rest: .85, range: 72 },
  spy: { w: 19, h: 24, speed: 30, patrol: 56, walk: 2.3, warn: .86, active: .9, rest: .72, range: 144 },
  crab: { w: 26, h: 15, speed: 57, patrol: 58 },
};

function crossesCardRow(hazard, row) {
  if (!row) return false;
  const { kind, center, floor, span } = hazard;
  const { w, h, lift = 0, range = 0 } = shapes[kind];
  const drift = kind === 'drone' ? 15 : 0;
  const top = kind === 'rock' ? floor - 78 - h / 2 : floor - lift - h - drift;
  const bottom = floor - lift + drift;
  // Reserve the card's falling path against the full patrol and attack range.
  const halfWidth = (w + span + CARD_WIDTH) / 2 + range + 6;
  const padding = CARD_HEIGHT / 2 + 10;
  return row.options.some(card => !card.taken && Math.abs(card.x - center) < halfWidth &&
    card.y - padding < bottom && row.y + padding > top);
}

export function addHazardRow(game, platforms, width) {
  const course = courses[game.stage];
  const height = -platforms[0].y;
  if (platforms.length < 2 || height < (game.nextHazardHeight ?? course.first) ||
      game.goalHeight - height < 190) return;
  const index = game.hazardCount;
  const kind = course.kinds[index % course.kinds.length];
  const shape = shapes[kind];
  const hosts = platforms.filter(platform => platform.w >= shape.w + 10);
  if (!hosts.length) return;
  for (let offset = 0; offset < hosts.length; offset++) {
    const host = hosts[(index + offset) % hosts.length];
    const middle = host.x + host.w / 2;
    const wallMargin = shape.w / 2 + 3;
    const edge = host.x + (middle < width / 2 ? wallMargin : host.w - wallMargin);
    const center = kind === 'spikes' ? edge : middle;
    const span = Math.min(shape.patrol ?? 0, host.w - wallMargin * 2);
    const hazard = {
      kind, center, span, floor: host.y, age: 0,
      side: middle < width / 2 ? 1 : -1,
      delay: index % 3 * .27,
    };
    if (crossesCardRow(hazard, game.cardRow)) continue;
    hazard.pose = hazardPose(hazard);
    game.hazards.push(hazard);
    game.hazardCount++;
    game.nextHazardHeight = height + course.gap;
    return;
  }
}

function hazardPose(hazard) {
  const { kind, age, center, floor, side, span } = hazard;
  const { w, h, lift = 0, speed = 0, walk, warn, active, rest, range = 0 } = shapes[kind];
  const period = walk === undefined ? 0 : walk + warn + active + rest;
  const elapsed = age + hazard.delay;
  const cycle = period ? elapsed % period : 0;
  const walkTime = period ? Math.floor(elapsed / period) * walk + Math.min(cycle, walk) : age;
  const offset = span ? (walkTime * speed + span * .35) % (span * 2) : 0;
  const direction = offset <= span ? side : -side;
  const x = center + side * (Math.min(offset, span * 2 - offset) - span / 2);
  let y = floor - lift - h / 2;
  if (kind === 'drone') y -= Math.sin(elapsed * 2.9) * 15;
  const attackTime = cycle - (walk ?? 0) - (warn ?? 0);
  const warning = period > 0 && cycle >= walk && attackTime < 0;
  const firing = period > 0 && attackTime >= 0 && attackTime < active;
  const body = { x, y, w, h };
  if (kind === 'rock') {
    const top = floor - 78;
    body.y = top + (floor - h / 2 - top) * (Math.max(0, attackTime) / active) ** 2;
    return { body: firing ? body : null, direction,
      warning: warning ? { x, y: (top + floor) / 2, w: 14, h: floor - top } : null };
  }
  const nose = x + direction * (w / 2 - 2);
  const attackY = y + (kind === 'dragon' ? -5 : -1);
  const lane = { x: nose + direction * range / 2, y: attackY, w: range, h: kind === 'dragon' ? 14 : 5 };
  let attack = null;
  if (firing) {
    attack = kind === 'dragon' ? lane
      : { x: nose + direction * range * attackTime / active, y: attackY, w: 11, h: 5 };
  }
  return { body, direction, attack, warning: warning ? lane : null };
}

// Sweep both centers, keeping the collision smaller than the player's sprite.
function touches(previous, game, before, after) {
  if (!after) return false;
  const start = before ?? after;
  let enter = 0;
  let leave = 1;
  const axes = [
    [previous.x - start.x, game.x - after.x, after.w / 2 + 7],
    [previous.y - 13 - start.y, game.y - 13 - after.y, after.h / 2 + 11],
  ];
  for (const [from, to, radius] of axes) {
    const travel = to - from;
    if (!travel) {
      if (Math.abs(from) >= radius) return false;
      continue;
    }
    const a = (-radius - from) / travel;
    const b = (radius - from) / travel;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter > leave) return false;
  }
  return true;
}

export function stepHazards(game, seconds, previous, screenHeight) {
  game.hazardGrace = Math.max(0, game.hazardGrace - seconds);
  game.abilityCooldown = Math.max(0, game.abilityCooldown - seconds);
  game.hazards = game.hazards.filter(hazard => hazard.floor + game.scroll < screenHeight + 85 &&
    !crossesCardRow(hazard, game.cardRow));
  const active = [];
  for (const hazard of game.hazards) {
    if (hazard.floor + game.scroll < -40) continue;
    const before = hazard.pose;
    hazard.age += seconds;
    hazard.pose = hazardPose(hazard);
    active.push({ hazard, before });
  }
  if (game.phase === 'clear') return false;
  const removed = useAbility(game, active, screenHeight);
  if (game.hazardGrace) return false;
  return active.some(({ hazard, before }) => hazard !== removed &&
    (touches(previous, game, before.body, hazard.pose.body) ||
      touches(previous, game, before.attack, hazard.pose.attack)));
}

function useAbility(game, active, screenHeight) {
  const ability = game.character.ability;
  if (!ability || game.abilityCooldown > 0) return null;
  const origin = { x: game.x, y: game.y - 13 };
  let nearest = null;
  let distance = Infinity;
  for (const { hazard } of active) {
    if (!ability.targets.includes(hazard.kind)) continue;
    const target = hazard.pose.body ?? (hazard.kind === 'rock' ? hazard.pose.warning : null);
    if (!target || target.y + game.scroll < 0 || target.y + game.scroll > screenHeight) continue;
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const reach = (dx / ability.reach) ** 2 + (dy / ability.lift) ** 2;
    if (reach <= 1 && reach < distance) {
      nearest = { hazard, target };
      distance = reach;
    }
  }
  if (!nearest) return null;
  const { hazard, target } = nearest;
  game.hazards = game.hazards.filter(candidate => candidate !== hazard);
  game.abilityCooldown = ability.cooldown;
  game.abilityEffect = { ability, origin, x: target.x, y: target.y, progress: 0 };
  return hazard;
}
