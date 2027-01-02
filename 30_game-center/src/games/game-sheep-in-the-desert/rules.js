export const WIDTH = 720;
export const HEIGHT = 480;
export const sandHorizon = [0, 174, 115, 147, 223, 172, 386, 150, 481, 164, WIDTH, 150];
export const ORIGIN = { x: 122, y: 386 };
export const MUZZLE = { x: ORIGIN.x + 62, y: ORIGIN.y - 33 };
export const ROUND_TIME = 30;
export const HIT_STOP = .08;
export const SCORE_ARRIVAL = .69;
export const fittedSocket = { anchor: 'head', x: -3, y: 6 };
export const temple = { anchor: 'head', x: -4, y: 4 };
const perfectStop = .16;
const focusHold = .035;
const focusRelease = .155;
const herdLimit = 3;
const animalSizeMultiplier = 1.5;
// Leave room for the elephant's outline on either side of its center.
const patrolMargin = 70 * animalSizeMultiplier;
export const PATROL_LEFT = WIDTH / 2 + patrolMargin;
const patrolRight = WIDTH - patrolMargin;
const exitDash = 380;
const entryDash = 420;
const assistStart = .65;
const assistRadius = 17;
const compactAssistRadius = 23;
export const attachedPartScale = { horn: .78, neck: 1.26, trunk: 1.2 };
export const restoredNeckLength = 59;
export const neckSocket = { anchor: 'body', x: 17, y: 15 };
// Sample the painted curl and rim, leaving its open center clear.
const hornContactPixels = [[0, 0], [3, -7], [-4, -13], [-13, -15], [-21, -11], [-25, -5], [-24, 2], [-20, 6], [-13, 8], [-7, 5], [-8, -3]];

export const weapons = {
  horn: { label: 'ツノ', icon: '◒', color: '#f5d38f', travel: .24 },
  neck: { label: '首', icon: '〽', color: '#f2b449', travel: .42 },
  trunk: { label: '鼻', icon: '∿', color: '#a6b1eb', travel: .34 },
};

const unlocks = { horn: 0, neck: 3200, trunk: 8500 };
const nativePart = { sheep: 'horn', giraffe: 'neck', elephant: 'trunk' };
const animalScoreScale = { sheep: 1, giraffe: 1.25, elephant: 1.5 };
const precisionThreshold = 80;

export const desertObjects = [
  { id: 'cactus', label: '花サボテン', threshold: 1000, previousThreshold: 400 },
  { id: 'windmill', label: '風車', threshold: unlocks.neck, previousThreshold: 1200 },
  { id: 'oasis', label: 'オアシス', threshold: 5700, previousThreshold: 2800, originalThreshold: 2500 },
  { id: 'arch', label: '砂岩のアーチ', threshold: unlocks.trunk, previousThreshold: 4000 },
  { id: 'door', label: '砂に埋もれた扉', threshold: 12000, previousThreshold: 6000, originalThreshold: 5500 },
  { id: 'lanterns', label: 'ランタンの列', threshold: 16500, previousThreshold: 8500, originalThreshold: 7000 },
  { id: 'floatingRock', label: '浮かぶ岩', threshold: 22000, previousThreshold: 12000, originalThreshold: 9000 },
  { id: 'chair', label: '巨大な椅子', threshold: 28500, previousThreshold: 17000, originalThreshold: 11500 },
  { id: 'moon', label: '三日月のオブジェ', threshold: 36000, previousThreshold: 24000, originalThreshold: 15000 },
];

export const collection = [
  { id: 'sheep', label: 'ヒツジ', threshold: 0 },
  { id: 'giraffe', label: 'キリン', threshold: unlocks.neck, unlockLabel: 'キリンと首の弾' },
  { id: 'elephant', label: 'ゾウ', threshold: unlocks.trunk, unlockLabel: 'ゾウと鼻の弾' },
  ...desertObjects,
];

export function priorCollectionFloor(total, previousFloor) {
  const unlockedScore = Math.max(total, previousFloor ?? 0);
  return desertObjects.findLast(entry => {
    const threshold = previousFloor === undefined ? entry.originalThreshold ?? entry.previousThreshold : entry.previousThreshold;
    return threshold <= unlockedScore;
  })?.threshold ?? 0;
}

// Cumulative score, full charge time, and minimum power for range assist.
const levels = [
  [0, .85, 1], [1200, .70, 1], [3000, .56, 1], [5200, .45, 1], [8000, .36, 1],
  [11000, .34, .80], [14500, .32, .72], [18500, .30, .64], [23500, .28, .56], [30000, .26, .48],
];
const priorLevelThresholds = [0, 300, 650, 1050, 1550, 2400, 3700, 5500, 8200, 12000];

export function priorLevelForScore(total) {
  return priorLevelThresholds.findLastIndex(threshold => threshold <= total) + 1;
}

export function levelForScore(total) {
  return levels.findLastIndex(([threshold]) => threshold <= total) + 1;
}

export function levelProgress(score, levelFloor = 1) {
  const level = Math.max(levelForScore(score), levelFloor);
  const index = level - 1;
  const current = level === levelFloor ? priorLevelThresholds[index] : levels[index][0];
  const next = levels[index + 1]?.[0];
  return next === undefined
    ? { value: 1, max: 1, remaining: null, goal: current }
    : { value: score - current, max: next - current, remaining: next - score, goal: next };
}

const minRange = 20;
const maxRange = 680;
const lanes = [183, 226, 276, 316];
export const legHips = [-17, -12, 12, 18];
const giraffeHips = [-34, -27, 12, 18];
const elephantHips = [-41, -35, 14, 21];
export const giraffeBody = { x: -9, y: 2, width: 46, height: 22, depth: 17 };
const elephantBody = { x: -12, y: 8, width: 47, height: 28 };

export function legLength(kind) {
  return kind === 'giraffe' ? 39 : kind === 'elephant' ? 27 : 21;
}

export function sheepScale(lane) {
  return (.76 + lane * .13) * 1.2 * animalSizeMultiplier;
}

export function clamp(number, low, high) {
  return Math.min(high, Math.max(low, number));
}

export function weaponUnlocked(total, weapon) {
  return Object.hasOwn(unlocks, weapon) && total >= unlocks[weapon];
}

export function herdFor(total) {
  const herd = [{ kind: 'sheep' }, { kind: 'sheep' }];
  if (weaponUnlocked(total, 'neck')) {
    herd.splice(1, 0, { kind: 'giraffe', missing: true });
  }
  if (weaponUnlocked(total, 'trunk')) {
    herd.splice(2, 0, { kind: 'elephant', missing: true });
    herd.push({ kind: 'elephant', missing: true });
  }
  return herd;
}

export function createRun({ total = 0, collectionFloor = 0, levelFloor = 1, weapon = 'horn', random = Math.random } = {}) {
  const collectionScore = Math.max(total, collectionFloor);
  weapon = weaponUnlocked(collectionScore, weapon) ? weapon : 'horn';
  const level = Math.max(levelForScore(total), levelFloor);
  const run = {
    total, collectionScore, random, elapsed: 0, done: false, score: 0, perfectHits: 0, level, hitStreak: 0, maxCombo: 0, reduced: false,
    chargeStarted: null, chargeTime: levels[level - 1][1], weapon,
    herd: herdFor(collectionScore), targets: [], replacements: [], shots: [], effects: [], serial: 0,
  };
  spawn(run, PATROL_LEFT + 35, 0, -1);
  spawn(run, 576, 2, -1);
  spawn(run, PATROL_LEFT + 75, 1, 1);
  return run;
}

function spawn(run, x, lane, dir, entering = false) {
  const speed = (24 + run.random() * 13 + Math.min(run.elapsed, 30) * .33) * (lane < 2 ? .91 : 1.13);
  const animal = run.herd[run.serial % run.herd.length];
  run.targets.push({ ...animal, id: ++run.serial, x, y: lanes[lane], lane, scale: sheepScale(lane), dir, speed, gait: run.random() * 6, stop: 0, hit: false, happy: false, part: null, entering });
}

export function aimPoint(x, y, bounds, offset) {
  return {
    x: clamp((x - bounds.left) * WIDTH / bounds.width, 0, WIDTH),
    y: clamp((y - bounds.top - offset) * HEIGHT / bounds.height, 0, HEIGHT),
  };
}

export function selectWeapon(run, name) {
  if (run.done || !weaponUnlocked(run.collectionScore, name)) return false;
  run.weapon = name;
  return true;
}

export function beginCharge(run, time) {
  if (run.done || run.chargeStarted !== null) return;
  run.chargeStarted = time;
  run.chargeTime = levels[run.level - 1][1];
}

export function chargePower(run, time) {
  return run.chargeStarted === null ? 0 : clamp((time - run.chargeStarted) / (run.chargeTime * 1000), 0, 1);
}

export function landing(aim, power) {
  const dx = aim.x - MUZZLE.x, dy = aim.y - MUZZLE.y;
  const heading = Math.abs(dx) + Math.abs(dy) ? Math.atan2(dy, dx) : 0;
  const distance = minRange + clamp(power, 0, 1) * (maxRange - minRange);
  return { x: MUZZLE.x + Math.cos(heading) * distance, y: MUZZLE.y + Math.sin(heading) * distance };
}

export function aimPower(aim) {
  return clamp((Math.hypot(aim.x - MUZZLE.x, aim.y - MUZZLE.y) - minRange) / (maxRange - minRange), 0, 1);
}

export function arcHeight(type, power) {
  const arc = { horn: 33, neck: 95, trunk: 57 }[type];
  return arc * (.35 + .65 * power);
}

export function aimAssist(run, aim, power, { compactAim = false, dragging = false } = {}) {
  const canGuide = power >= levels[run.level - 1][2];
  if (!canGuide && !dragging) return { aim, power };
  const levelBonus = (run.level - 1) * 3;
  const lockRadius = (compactAim ? 53 : 43) + levelBonus;
  const dragRadius = (compactAim ? 28 : 22) + levelBonus;
  let closest = Infinity;
  let assisted = { aim, power };
  for (const animal of run.targets) {
    if (animal.hit || animal.x > WIDTH) continue;
    const surface = Math.hypot(animal.x - aim.x, animal.y - aim.y) <= 76 * animal.scale
      && run.sampleTarget?.(animal, run.reduced)(aim);
    if (surface && surface.anchor !== 'head') {
      const directPower = aimPower(aim);
      return { aim, power: canGuide && directPower <= power + .075 ? directPower : power };
    }
    const temple = weakPoint(animal, animalPose(animal, run.reduced));
    const distance = Math.hypot(temple.x - aim.x, temple.y - aim.y);
    const requiredPower = aimPower(temple);
    const guided = canGuide && requiredPower <= power + .075;
    if (!guided && !dragging) continue;
    if (distance >= Math.min(closest, guided ? lockRadius : dragRadius)) continue;
    closest = distance;
    assisted = guided
      ? { aim: temple, power: requiredPower, target: animal, guided: true }
      : { aim: temple, power, target: animal };
  }
  return assisted;
}

export function shoot(run, aim, time, { compactAim = false, dragging = false } = {}) {
  if (run.done || run.chargeStarted === null) return null;
  const type = run.weapon;
  const chargedPower = chargePower(run, time);
  const assisted = aimAssist(run, aim, chargedPower, { compactAim, dragging });
  const power = assisted.power;
  const shot = {
    type, origin: MUZZLE, aim: landing(assisted.aim, power), power, age: 0,
    duration: weapons[type].travel * (.6 + power * .85),
    scale: attachedPartScale[type] * (assisted.target?.scale ?? sheepScale(1)),
    assistRadius: compactAim ? compactAssistRadius : assistRadius,
  };
  if (assisted.guided) {
    shot.assistTarget = assisted.target;
    shot.assistPoint = assisted.aim;
  }
  run.chargeStarted = null;
  run.effects.push({ type: 'muzzle', weapon: type, age: 0, duration: .17 });
  run.shots.push(shot);
  return type;
}

export function shotPoint(shot) {
  if (shot.assistPoint) {
    const t = clamp((shot.age / shot.duration - assistStart) / (1 - assistStart), 0, 1);
    const blend = t * t * (3 - 2 * t);
    return { x: shot.aim.x + (shot.assistPoint.x - shot.aim.x) * blend, y: shot.aim.y + (shot.assistPoint.y - shot.aim.y) * blend };
  }
  return shot.aim;
}

export function displayedScore(run) {
  let score = run.score;
  for (const effect of run.effects) {
    if (effect.type === 'score' && effect.age < SCORE_ARRIVAL) score -= effect.score;
  }
  return score;
}

export function comboCount(run) {
  return Math.max(0, run.hitStreak - 1);
}

export function flightPosition(shot, point, progress) {
  const x = shot.origin.x + (point.x - shot.origin.x) * progress;
  const baseline = shot.origin.y + (point.y - shot.origin.y) * progress;
  const y = baseline - Math.sin(Math.PI * progress) * arcHeight(shot.type, shot.power);
  const landingGround = Math.max(point.y, Math.min(HEIGHT - 5, point.y + 22 + clamp(point.y, 0, HEIGHT) / 45));
  const groundY = ORIGIN.y + 37 + (landingGround - ORIGIN.y - 37) * progress;
  const angle = Math.atan2(point.y - shot.origin.y, point.x - shot.origin.x) + .65 + progress * 3.2;
  return { x, y, groundY, angle };
}

export function isOverSand(x, y) {
  if (x < 0 || x > WIDTH || y > HEIGHT) return false;
  for (let index = 2; index < sandHorizon.length; index += 2) {
    const right = sandHorizon[index];
    if (x > right) continue;
    const left = sandHorizon[index - 2];
    const top = sandHorizon[index - 1];
    return y >= top + (sandHorizon[index + 1] - top) * (x - left) / (right - left);
  }
  return false;
}

function hornSamples(position, scale, reduced) {
  const angle = reduced ? -.2 : position.angle;
  return hornContactPixels.map(([x, y]) => {
    const offset = rotate(x * scale, y * scale, angle);
    return { x: position.x + offset.x, y: position.y + offset.y };
  });
}

export function headHeight({ kind, missing }) {
  return kind === 'giraffe' && !missing ? 53 : 11;
}

export function animalPose(target, reduced) {
  const swing = reduced ? 0 : Math.sin(target.gait ?? 0);
  const cheerful = Boolean(target.happy || target.entering);
  const stride = cheerful ? .7 : .43;
  const restoredNeck = target.kind === 'giraffe' && target.missing && target.part === 'neck';
  const headVisible = target.kind !== 'giraffe' || !target.missing || restoredNeck;
  const hips = target.kind === 'giraffe' ? giraffeHips : target.kind === 'elephant' ? elephantHips : legHips;
  return {
    bounce: Math.abs(swing) * (cheerful ? 11 : 2.2),
    tilt: !reduced && target.stop ? .13 : swing * .055,
    swing, restoredNeck, headVisible, cheerful,
    head: { x: 23, y: restoredNeck ? 53 : headHeight(target), angle: -swing * .09 + (cheerful ? .13 : 0) },
    legs: hips.map((x, index) => ({
      x, y: -10, angle: swing * (index % 2 ? -stride : stride),
    })),
  };
}


function rotate(x, y, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

export function weakPoint(target, pose = animalPose(target)) {
  return projectedContact(target, pose.headVisible ? temple : neckSocket, pose);
}

function projectedContact(target, contact, pose) {
  const frame = contact.anchor === 'head' ? pose.head : pose.legs[contact.anchor];
  const local = frame ? rotate(contact.x, contact.y, frame.angle) : contact;
  const position = rotate((frame?.x ?? 0) + local.x, (frame?.y ?? 0) + local.y, pose.tilt);
  return { x: target.x + position.x * target.dir * target.scale, y: target.y - (position.y + pose.bounce) * target.scale };
}

export function attachmentPoint(target) {
  if (target.fittedHorn) return fittedSocket;
  if (target.kind === 'elephant' && target.missing && target.part === 'trunk') return { anchor: 'head', x: 11, y: -4 };
  return target.contact ?? { anchor: 'head', x: -8, y: 11 };
}

export function animalView(target, reduced) {
  const { x, y, scale, focus } = target;
  if (!focus) return { x, y, scale, zoom: 1 };
  const strength = reduced ? (target.stop > 0 ? .1 : 0) : focus.amount * Math.min(1, focus.remaining / focusRelease) ** 2;
  const zoom = 1 + strength;
  return { x: x - focus.dx * target.dir * focus.dir * strength, y: y - focus.dy * strength, scale: scale * zoom, zoom };
}

const sharedParts = [['head', 1, 0, 18, 16]];
const silhouettes = {
  sheep: [['body', -3, 3, 31, 22], ['body', -32, 2, 8, 7], ['head', -12, 3, 13, 5], ['head', 10, 7, 9, 5]],
  giraffe: [['body', giraffeBody.x, giraffeBody.y, giraffeBody.width, giraffeBody.height], ['head', -7, 12, 3, 5], ['head', 2, 12, 3, 5]],
  elephant: [['body', elephantBody.x, elephantBody.y, elephantBody.width, elephantBody.height], ['head', -12, 1, 15, 17]],
};
const neckParts = [['body', 16, 19, 9, 17], ['body', 19, 42, 9, 19]];
const trunkParts = [['head', 17, -8, 10, 9], ['head', 28, -16, 10, 7], ['head', 35, -19, 5, 5]];
const legParts = legHips.flatMap((_, index) => [[index, 0, -10, 4, 12], [index, 1, -19, 5, 4]]);
const giraffeLeg = legLength('giraffe');
const longLegParts = legHips.flatMap((_, index) => [[index, 0, -giraffeLeg / 2, 4, giraffeLeg / 2 + 1], [index, 1, 2 - giraffeLeg, 5, 4]]);
const elephantLeg = legLength('elephant');
const elephantLegParts = legHips.flatMap((_, index) => [[index, 0, -elephantLeg / 2, 5, elephantLeg / 2 + 1], [index, 1, 2 - elephantLeg, 6, 4]]);

function contactAt(target, pose, anchor, point) {
  const mirror = target.dir * target.scale;
  const body = rotate((point.x - target.x) / mirror, (target.y - point.y) / target.scale - pose.bounce, -pose.tilt);
  const frame = anchor === 'head' ? pose.head : pose.legs[anchor];
  const local = frame ? rotate(body.x - frame.x, body.y - frame.y, -frame.angle) : body;
  return { anchor, ...local };
}

export const impactOffsets = {
  neck: [[0, 0], [-10, 0], [10, 0], [0, -9], [0, 9], [-8, -6], [8, -6], [-8, 6], [8, 6]],
  trunk: [[0, 0], [-8, 0], [8, 0], [-17, 0], [17, 0], [-23, 0], [23, 0]],
};

function findRenderedHit(target, shot, point, reduced, sampler) {
  const pose = animalPose(target, reduced);
  const weak = weakPoint(target, pose);
  const radius = 78 * target.scale + 24;
  const nearby = point => Math.abs(point.x - target.x) <= radius && Math.abs(point.y - target.y) <= radius;
  const scoreAt = point => Math.max(20, Math.round(100 - Math.hypot(point.x - weak.x, point.y - weak.y) / target.scale * 2.15));
  let sample;
  const contact = point => nearby(point) ? (sample ??= sampler(target, reduced))(point) : null;
  let best = null;
  for (const [dx, dy] of impactOffsets[shot.type]) {
    const impact = { x: point.x + dx, y: point.y + dy };
    const surface = contact(impact);
    if (!surface) continue;
    const score = scoreAt(impact);
    if (!best || score > best.score) {
      best = { score, weak, impact, ...surface, contact: contactAt(target, pose, surface.anchor, impact) };
    }
  }
  return best;
}

function findHornHit(run, shot, progress) {
  const point = shotPoint(shot);
  const position = flightPosition(shot, point, progress);
  if (progress < 1 && Math.hypot(position.x - point.x, position.y - point.y) > 34) return null;
  const samples = hornSamples(position, shot.scale, run.reduced);
  let nearest = null;
  for (const target of run.targets) {
    const radius = 78 * target.scale + 34;
    if (target.hit || Math.abs(position.x - target.x) > radius || Math.abs(position.y - target.y) > radius) continue;
    const sample = run.sampleTarget(target, run.reduced);
    for (const impact of samples) {
      const surface = sample(impact);
      if (!surface) continue;
      if (!nearest || surface.depth > nearest.hit.depth) {
        const pose = animalPose(target, run.reduced);
        const weak = weakPoint(target, pose);
        const score = Math.max(20, Math.round(100 - Math.hypot(impact.x - weak.x, impact.y - weak.y) / target.scale * 2.15));
        nearest = { target, hit: { ...surface, score, weak, impact, contact: contactAt(target, pose, surface.anchor, impact) } };
      }
      break;
    }
  }
  return nearest;
}

function findHit(target, shot, point, reduced) {
  const pose = animalPose(target, reduced);
  const weak = weakPoint(target, pose);
  const legs = target.kind === 'giraffe' ? longLegParts : target.kind === 'elephant' ? elephantLegParts : legParts;
  let zones = [...sharedParts, ...silhouettes[target.kind ?? 'sheep'], ...legs];
  if (!pose.headVisible) {
    zones = zones.filter(([anchor]) => anchor !== 'head');
    zones.push(['body', neckSocket.x, neckSocket.y, 7, 5]);
  } else if (target.kind === 'giraffe') {
    zones.push(...neckParts);
  }
  if (!target.missing && target.kind === 'elephant') zones.push(...trunkParts);
  const origin = { x: 0, y: 0, angle: 0 };
  const worldScale = target.scale;
  const mirror = target.dir * worldScale;
  const width = shot.type === 'trunk' ? 23 : shot.type === 'neck' ? 12 : 2;
  const height = shot.type === 'neck' ? 10 : 2;
  let best = null;
  for (const [anchor, x, y, rx, ry] of zones) {
    const frame = anchor === 'head' ? pose.head : anchor === 'body' ? origin : pose.legs[anchor];
    const body = rotate((point.x - target.x) / mirror, (target.y - point.y) / worldScale - pose.bounce, -pose.tilt);
    const local = rotate(body.x - frame.x, body.y - frame.y, -frame.angle);
    const dx = local.x - x, dy = local.y - y;
    const overlap = Math.hypot(dx / (rx + width), dy / (ry + height));
    if (overlap > 1) continue;
    const score = Math.max(20, Math.round(100 - Math.hypot(point.x - weak.x, point.y - weak.y) / worldScale * 2.15));
    if (best && (score < best.score || (score === best.score && overlap >= best.overlap))) continue;
    const edge = Math.max(1, Math.hypot(dx / rx, dy / ry));
    const contact = { anchor, x: x + dx / edge, y: y + dy / edge };
    best = { score, overlap, weak, contact, anchor, impact: projectedContact(target, contact, pose) };
  }
  return best;
}

export const LAND_TIME = .17;

function dropProjectile(run, shot, point) {
  const { x, y, groundY, angle } = flightPosition(shot, point, 1);
  const landsOnSand = isOverSand(x, groundY);
  run.effects.push({
    type: 'ground', weapon: shot.type, scale: shot.scale, x, y, groundY, angle, direction: Math.sign(x - shot.origin.x),
    landsOnSand, age: 0, duration: landsOnSand ? .98 : .29,
  });
}

function resolveShot(run, shot, earlyHit) {
  const point = shotPoint(shot);
  let didHit = false;
  const preferred = shot.assistTarget;
  const frontToBack = [...run.targets].sort((a, b) => b.y - a.y);
  const targets = preferred ? [preferred, ...frontToBack.filter(target => target !== preferred)] : frontToBack;
  const renderedHorn = shot.type === 'horn' && run.sampleTarget;
  const hornHit = renderedHorn ? earlyHit ?? findHornHit(run, shot, 1) : null;
  for (const target of targets) {
    if (target.hit) continue;
    const hit = renderedHorn
      ? (hornHit?.target === target ? hornHit.hit : null)
      : run.sampleTarget
        ? findRenderedHit(target, shot, point, run.reduced, run.sampleTarget)
        : findHit(target, shot, point, run.reduced);
    if (!hit) continue;
    const { score: accuracy, contact, weak, impact, anchor } = hit;
    const part = shot.type;
    const kind = target.kind ?? 'sheep';
    const crazy = part !== nativePart[kind];
    const accurate = accuracy >= precisionThreshold;
    const score = Math.round(accuracy * animalScoreScale[kind] * (crazy ? .55 : 1));
    const quality = crazy ? 'crazy' : accurate ? 'perfect' : accuracy >= 45 ? 'solid' : 'graze';
    target.hit = true;
    target.stop = quality === 'perfect' ? perfectStop : HIT_STOP;
    target.part = part;
    target.contact = contact;
    target.fittedHorn = target.kind === 'sheep' && target.part === 'horn' && contact?.anchor === 'head' && accurate;
    target.happy = true;
    target.entering = false;
    const focus = contact ? projectedContact(target, attachmentPoint(target), animalPose(target, run.reduced)) : impact;
    target.focus = { dx: focus.x - target.x, dy: focus.y - target.y, dir: target.dir, amount: quality === 'perfect' ? .75 : .53, remaining: target.stop + focusHold + focusRelease };
    run.score += score;
    if (quality === 'perfect') run.perfectHits++;
    didHit = true;
    run.effects.push({ type: 'impact', ...focus, anchor, quality, direction: target.dir, age: 0, duration: quality === 'perfect' ? .39 : crazy ? .32 : .26 });
    run.effects.push({ type: 'score', x: weak.x, y: weak.y, score, quality, fitted: target.fittedHorn, age: 0, duration: .81 });
    const hitSound = quality === 'perfect' ? 'perfect' : anchor === 'head' ? 'head' : anchor === 'body' ? 'body' : 'hoof';
    const pitch = quality === 'crazy' ? .83 : quality === 'graze' ? 1.13 : 1;
    run.onSound?.(hitSound, pitch);
    break;
  }
  if (didHit) {
    run.hitStreak++;
    run.maxCombo = Math.max(run.maxCombo, comboCount(run));
  } else {
    run.hitStreak = 0;
    dropProjectile(run, shot, point);
  }
  const level = levelForScore(run.total + run.score);
  if (level > run.level) {
    run.level = level;
    run.effects.push({ type: 'level', x: shot.aim.x, y: shot.aim.y, level, age: 0, duration: .8 });
  }
}

export function advance(run, dt) {
  if (run.done) {
    for (const target of run.targets) releaseFocus(target, dt);
    advanceProjectiles(run, dt);
    return;
  }
  run.elapsed += dt;
  if (run.elapsed >= ROUND_TIME) {
    run.elapsed = ROUND_TIME;
    run.done = true;
    run.chargeStarted = null;
    advanceProjectiles(run, dt);
    return;
  }
  for (const target of run.targets) {
    const moving = Math.max(0, dt - target.stop);
    target.stop = Math.max(0, target.stop - dt);
    releaseFocus(target, dt);
    if (moving && target.hit) target.dir = 1;
    const pace = target.happy ? exitDash : target.entering ? entryDash : target.speed;
    target.x += target.dir * pace * moving;
    target.gait += moving * (2.8 + target.speed / 14) * (target.happy || target.entering ? 2.8 : 1);
    if (target.happy && moving > 0 && !run.reduced) {
      target.dustCooldown = Math.max(0, (target.dustCooldown ?? 0) - moving);
      if (target.dustCooldown === 0) {
        target.dustCooldown = .055;
        run.effects.push({
          type: 'escapeDust', x: target.x - target.dir * 32 * target.scale, y: target.y + (legLength(target.kind) + 7) * target.scale,
          laneY: target.y, direction: target.dir, scale: target.scale, age: 0, duration: .65,
        });
      }
    }
    const inset = target.kind === 'elephant' ? Math.max(0, 62 * target.scale - patrolMargin) : 0;
    const left = PATROL_LEFT + inset;
    const right = patrolRight - inset;
    if (target.entering && target.x <= right) {
      target.entering = false;
      run.effects.push({ type: 'arrival', x: target.x, y: target.y - headHeight(target) * target.scale - 13, age: 0, duration: .65 });
    }
    if (!target.hit && !target.entering) {
      if (target.dir < 0 && target.x <= left) {
        target.x = left;
        target.dir = 1;
      }
      if (target.dir > 0 && target.x >= right) {
        target.x = right;
        target.dir = -1;
      }
    }
  }
  advanceHerd(run);
  advanceProjectiles(run, dt);
}

function releaseFocus(target, dt) {
  if (target.focus && (target.focus.remaining -= dt) <= 0) target.focus = null;
}

function advanceHerd(run) {
  run.targets = run.targets.filter(target => {
    const tail = target.kind === 'elephant' ? 62 : 52;
    if (target.x < WIDTH + Math.max(66, tail * target.scale)) return true;
    run.replacements.push(target.lane);
    return false;
  });
  if (run.replacements.length && run.targets.length < herdLimit) {
    spawn(run, WIDTH + 35, run.replacements.shift(), -1, true);
  }
}

function advanceProjectiles(run, dt) {
  for (const effect of run.effects) {
    if (effect.landsOnSand && effect.age < LAND_TIME && effect.age + dt >= LAND_TIME) run.onSound?.('sand');
    effect.age += dt;
  }
  run.effects = run.effects.filter(effect => effect.age < effect.duration);
  const flying = [];
  for (const shot of run.shots) {
    shot.age += dt;
    if (!run.done && (shot.type === 'horn' || shot.assistTarget) && shot.age >= shot.duration * assistStart) guideShot(run, shot);
    const descending = !run.done && run.sampleTarget && shot.type === 'horn' && !shot.assistTarget
      && shot.age >= shot.duration * .8 && shot.age < shot.duration;
    const earlyHit = descending ? findHornHit(run, shot, shot.age / shot.duration) : null;
    if (earlyHit) resolveShot(run, shot, earlyHit);
    else if (shot.age < shot.duration) flying.push(shot);
    else if (run.done) dropProjectile(run, shot, shotPoint(shot));
    else resolveShot(run, shot);
  }
  run.shots = flying;
}

function guideShot(run, shot) {
  if (shot.assistTarget && (shot.assistTarget.hit || !run.targets.includes(shot.assistTarget))) {
    shot.assistTarget = null;
    shot.assistPoint = null;
  }
  if (!shot.assistTarget && shot.type === 'horn') {
    let closest = Infinity;
    for (const target of run.targets) {
      if (target.hit) continue;
      const temple = weakPoint(target, animalPose(target, run.reduced));
      const distance = Math.hypot(temple.x - shot.aim.x, temple.y - shot.aim.y);
      if (distance <= shot.assistRadius * target.scale && distance < closest) {
        const surface = run.sampleTarget
          ? run.sampleTarget(target, run.reduced)(shot.aim)
          : findHit(target, shot, shot.aim, run.reduced);
        if (surface && surface.anchor !== 'head') continue;
        closest = distance;
        shot.assistTarget = target;
      }
    }
  }
  if (shot.assistTarget) shot.assistPoint = weakPoint(shot.assistTarget, animalPose(shot.assistTarget, run.reduced));
}
