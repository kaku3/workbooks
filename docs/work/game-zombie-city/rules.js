const formations = [
  [['walker', -2.5, -3.6, 'lower', 0], ['walker', 0, -4.3, 'lower', 0, 'move', 'beam'], ['spitter', 2.1, -6.6, 'lower', 1],
    ['walker', 2.55, -7.3, 'lower', 0], ['walker', -.8, -8.75, 'lower', 3]],
  [['runner', -3.1, -5.4, 'lower', 0, 'speed', 'shotgun'], ['walker', -1.3, -3.6, 'lower', 3], ['walker', 1.4, -4.5, 'lower', 0],
    ['sniper', 2.6, -6.8, 'upper', 1, 'power', 'grenade'],
    ['walker', .4, -7.9, 'lower', 0], ['walker', -2.65, -8.15, 'lower', 0], ['walker', 1.9, -8.25, 'lower', 2]],
  [['walker', -3.5, -4.9, 'lower', 0], ['runner', -2.1, -6, 'lower', 1], ['brute', 0, -4.9, 'lower', 0, null, 'grenade'],
    ['sniper', 2.1, -7.1, 'upper', 3], ['sniper', -2.1, -6.8, 'upper', 2],
    ['walker', 2.7, -7.2, 'lower', 0], ['walker', -2, -7.6, 'lower', 1], ['walker', 1.75, -8.1, 'lower', 3]],
  [['walker', -2.1, -5.4, 'lower', 0], ['runner', 1.15, -5.8, 'lower', 0, 'move'],
    ['runner', -.8, -5.4, 'lower', 3, null, 'shotgun'], ['spitter', 2.2, -6.5, 'lower', 1],
    ['walker', 3.1, -7.3, 'lower', 0], ['walker', -.1, -8.45, 'lower', 0],
    ['walker', -2.3, -7.3, 'lower', 1], ['walker', 1.6, -8.4, 'lower', 2]],
  [['runner', -2.6, -5.9, 'lower', 0], ['walker', 2.4, -5.4, 'lower', 0],
    ['sniper', 1.8, -6.8, 'upper', 0, 'speed', 'beam'], ['walker', -.8, -5.1, 'lower', 2],
    ['sniper', -1.45, -6.1, 'upper', 1], ['walker', -.7, -8.1, 'lower', 0],
    ['walker', -3.15, -8.1, 'lower', 0], ['walker', .9, -8.4, 'lower', 1], ['walker', 1.9, -7.9, 'lower', 3]],
  [['brute', -.35, -5.9, 'lower', 0, null, 'grenade'], ['runner', 2.1, -5.9, 'lower', 0],
    ['spitter', -2.3, -6.6, 'lower', 3], ['walker', .95, -4.9, 'lower', 1],
    ['walker', -2.8, -6.9, 'lower', 0], ['walker', 2.8, -7.4, 'lower', 0],
    ['walker', 0, -8.15, 'lower', 0], ['walker', -1.7, -8.7, 'lower', 1],
    ['walker', .2, -9.2, 'lower', 2], ['walker', 1.7, -7.85, 'lower', 3]],
  [['walker', -2.55, -5.2, 'lower', 0], ['runner', 1.45, -6.3, 'lower', 0, 'move'],
    ['walker', .2, -7.8, 'lower', 0], ['spitter', -1.6, -6.5, 'lower', 1],
    ['walker', 2.85, -8.3, 'lower', 0], ['runner', 1, -6.7, 'lower', 3, null, 'shotgun'],
    ['walker', -1.4, -7.4, 'lower', 2], ['walker', 2.2, -8.3, 'lower', 1]],
  [['spitter', .72, -6.9, 'lower', 0], ['runner', -2.1, -5.85, 'lower', 0],
    ['walker', 2.1, -7.1, 'lower', 0], ['sniper', 1.5, -7.6, 'upper', 0, 'speed'],
    ['walker', .6, -7.35, 'lower', 1], ['runner', -1.85, -7.45, 'lower', 2],
    ['walker', -.9, -8.1, 'lower', 3], ['walker', -2.85, -9.15, 'lower', 0], ['walker', 3.15, -8.85, 'lower', 0]],
  [['brute', -.65, -6.45, 'lower', 0, null, 'grenade'], ['runner', 2.35, -6.1, 'lower', 0],
    ['walker', -2.5, -7.6, 'lower', 0], ['sniper', 2.8, -7.2, 'upper', 1], ['walker', .9, -8.95, 'lower', 0],
    ['spitter', -1.65, -7.35, 'lower', 3], ['walker', 1.75, -7.6, 'lower', 2],
    ['walker', -2.15, -8.4, 'lower', 1], ['walker', .35, -8.55, 'lower', 3], ['walker', -1.9, -9.7, 'lower', 0]],
];
const approach = [
  [['runner', -1.65, -4.6, 'lower', 0, null, 'shotgun'], ['walker', 1.15, -3.6, 'lower', 2],
    ['walker', 2.35, -6.7, 'lower', 0], ['walker', -.65, -8.1, 'lower', 0]],
  [['walker', -1.85, -4.4, 'lower', 0], ['sniper', .95, -6.2, 'upper', 2],
    ['walker', 2.55, -6.8, 'lower', 0], ['walker', -1.7, -7.1, 'lower', 1], ['runner', .55, -8.7, 'lower', 0]],
  [['brute', .4, -4.8, 'lower', 0, 'power'], ['runner', -2.3, -4.3, 'lower', 2], ['walker', 2.1, -5.2, 'lower', 1],
    ['walker', -2.65, -6.7, 'lower', 0], ['walker', 2.65, -7.2, 'lower', 0], ['walker', .65, -7.9, 'lower', 3]],
  [['walker', -2.3, -5.7, 'lower', 0], ['sniper', 1.8, -6.4, 'upper', 0, 'power'],
    ['runner', -1.8, -5.1, 'lower', 2], ['walker', 3, -7.55, 'lower', 0],
    ['walker', -.3, -8.1, 'lower', 0], ['walker', .85, -7.5, 'lower', 3], ['walker', -2.4, -8, 'lower', 1]],
  [['brute', -.3, -5.8, 'lower', 0, null, 'grenade'], ['runner', 2.4, -5.65, 'lower', 0], ['runner', -.6, -5.7, 'lower', 1],
    ['walker', -2.75, -7.3, 'lower', 0], ['walker', 1.1, -8, 'lower', 0], ['walker', -.4, -8.6, 'lower', 0],
    ['walker', -1.8, -7.9, 'lower', 2], ['walker', 1.9, -7.6, 'lower', 3]],
  [['brute', 0, -6.25, 'lower', 0, 'power'], ['runner', -2.5, -6, 'lower', 0],
    ['runner', 2.15, -5.8, 'lower', 0], ['sniper', 1.45, -6.3, 'upper', 2],
    ['walker', -1.2, -8.1, 'lower', 0], ['walker', 1.3, -8, 'lower', 0], ['walker', 0, -9.4, 'lower', 0],
    ['walker', -2.3, -7.8, 'lower', 1], ['walker', .55, -7.4, 'lower', 3]],
  [['runner', -.9, -5.6, 'lower', 0], ['walker', -2.6, -7.3, 'lower', 0],
    ['walker', 2.5, -7.7, 'lower', 0], ['brute', .45, -7.8, 'lower', 0, null, 'grenade'],
    ['walker', .75, -7.9, 'lower', 1], ['runner', -1.45, -7.4, 'lower', 2],
    ['walker', 1.2, -8.1, 'lower', 3]],
  [['spitter', -1.2, -6.8, 'lower', 0], ['runner', .6, -5.8, 'lower', 0], ['walker', 2.4, -8.1, 'lower', 0],
    ['sniper', -2.1, -7.6, 'upper', 0, 'power'], ['walker', 1.35, -7.55, 'lower', 1],
    ['walker', -.5, -8.65, 'lower', 2], ['runner', 1.55, -7.1, 'lower', 3],
    ['walker', .3, -9.6, 'lower', 0]],
  [['brute', .8, -6.2, 'lower', 0, 'power'], ['runner', -2.3, -5.8, 'lower', 0], ['runner', 2.65, -6.7, 'lower', 0],
    ['spitter', .15, -8.5, 'lower', 0], ['sniper', -1.8, -7.6, 'upper', 2], ['walker', 0, -9.5, 'lower', 0],
    ['walker', 1.6, -8.1, 'lower', 1], ['walker', -1.5, -8.65, 'lower', 2], ['walker', -.6, -8.2, 'lower', 3]],
];

export const stages = [
  'CHECKOUT', 'FRESH AISLE', 'LOADING BAY', 'QUAYSIDE', 'CONTAINER YARD', 'BOARDING RAMP',
  'VEHICLE DECK', 'PASSENGER CORRIDOR', 'LIFEBOAT DECK',
];
export const dockStart = 3;
export const shipStart = 6;
export const sectionSpacing = 17;
export const isDock = stage => stage >= dockStart && stage < shipStart;
export const isShip = stage => stage >= shipStart;
export const stageOffset = stage => isShip(stage) ? (stage - shipStart) * sectionSpacing
  : isDock(stage) ? (stage - dockStart) * sectionSpacing : 0;
export const headings = ['FRONT', 'RIGHT', 'REAR', 'LEFT'];
export const routeDistance = stage => isShip(stage) ? 6.2 : isDock(stage) ? 6.8 : 3.6;
export const exitDistance = stage => isShip(stage) ? 16.6 : isDock(stage) ? 14.6 : 10.8;
export const fallDuration = .64;
export const defeatedLifetime = 1.48;
export const hitDuration = .22;
export const impactDuration = .29;
export const punchDuration = .44;
export const punchStagger = .15;
export const maxBaseExperience = 15;
export const baseLevel = experience => Math.floor(experience / 3);
export const upgrades = {
  move: { name: 'MOVE', description: '足の速さ', color: '#a7e7bd' },
  speed: { name: 'SHOT SPEED', description: '弾の速さ', color: '#a4b2ff' },
  power: { name: 'POWER', description: '弾の強さ', color: '#ffd068' },
};
const maxLevel = 5;

export const weapons = {
  sidearm: { name: 'SIDEARM', color: '#ffd068', capacity: 6, reloadTime: 1 },
  shotgun: { name: 'SHOTGUN', color: '#ffac73', capacity: 2, reloadTime: 1.15, supply: 'SHELL', drop: 1 },
  beam: { name: 'BEAM LANCE', color: '#76ffcf', capacity: 6, reloadTime: 1.25, supply: 'ENERGY', drop: 2 },
  grenade: { name: 'GRENADE', color: '#b9c6ff', capacity: 0, supply: 'GRENADE', drop: 1 },
};
const weaponOrder = Object.keys(weapons);
const stockWeapon = weapon => ({ ammo: weapons[weapon].capacity, cooldown: 0 });
export const burstDuration = weapon => weapon === 'grenade' ? .54 : .34;

export const monsters = {
  walker: { health: 4, speed: .72, reach: 1.75, warning: 1.2, shirt: 0xc47b52, skin: 0xc4d88a, scale: 1 },
  runner: { health: 3, speed: 1.4, reach: 2.15, warning: .9, shirt: 0xc94d58, skin: 0xe8bd78, scale: .9 },
  spitter: { health: 4, speed: .58, reach: -4.4, warning: 1.4, ranged: true, shirt: 0x9765bf, skin: 0xbadf8d, scale: 1 },
  sniper: { health: 4, speed: 0, warning: .68, ranged: true, shirt: 0x7775c3, skin: 0xe2d18d, scale: 1 },
  brute: { health: 7, speed: .59, reach: 1.4, warning: 1.5, shirt: 0xc69540, skin: 0xe7c67c, scale: 1.28 },
};

export const playerDepth = 4.4;
export const elevation = { lower: 0, upper: 2.25 };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function spawnStage(index, moved = false) {
  return (moved ? approach : formations)[index].map(([type, x, z, row, view, drop, weapon], id) => {
    const enemyId = index * 20 + (moved ? 10 : 0) + id;
    const difficulty = isShip(index) ? 1.34 + (index - shipStart) * .18
      : isDock(index) ? .94 + (index - dockStart) * .18 : index * .32;
    const maxHealth = Math.ceil(monsters[type].health * (1 + difficulty));
    return {
      id: enemyId, type, lane: x, x: x + Math.sin(enemyId) * .56, z, row, view, drop, age: 0, attack: null,
      weaponDrop: weapon ?? (type === 'sniper' ? 'beam' : null),
      health: maxHealth, maxHealth, recovery: id * .2, hit: 0,
    };
  });
}

export function createRun(baseExperience = 0) {
  return {
    weapon: 'sidearm', arsenal: { sidearm: stockWeapon('sidearm') },
    reserves: { sidearm: Infinity, beam: 0, shotgun: 0, grenade: 0 }, fallen: [], bursts: [], impacts: [],
    phase: 'play', stage: 0, enemies: spawnStage(0), time: 0, credits: 0,
    baseExperience, kills: 0, levels: { move: 0, speed: 0, power: 0 }, pickups: [], collected: null,
    x: 0, depth: 0, view: 0, cameraX: 0, travel: 0, moved: false, incoming: [],
    moving: false, melee: 0, stride: 0, gait: 0, recoil: 0,
    life: 100, hurt: 0, score: 0, combo: 0, comboTime: 0,
    reload: 0, heat: 0, overheated: false, shots: [], sniperShots: [], beam: null,
  };
}

export function priceOf(run, key) {
  return run.levels[key] < maxLevel ? 4 + run.levels[key] * 2 : null;
}

export function buyUpgrade(run, key) {
  const price = priceOf(run, key);
  if (run.phase !== 'shop' || price === null || run.credits < price) return false;
  run.credits -= price;
  run.levels[key]++;
  return true;
}

export function completeStage(run) {
  if (run.phase !== 'collect' || run.pickups.length || run.reload || run.fallen.some(enemy => enemy.fall < fallDuration)) return false;
  if (!run.moved) {
    beginRoute(run);
    return true;
  }
  const next = run.stage + 1;
  if (next === stages.length) run.phase = 'exit';
  else if (next === dockStart || next === shipStart) run.phase = 'shop';
  else if (run.stage < dockStart) run.phase = 'next-section';
  else {
    run.phase = 'traverse';
    run.incoming = spawnStage(next);
  }
  return true;
}

export function advanceVisuals(run, dt) {
  for (const enemy of run.fallen) enemy.fall += dt;
  run.fallen = run.fallen.filter(enemy => enemy.fall < defeatedLifetime);
  for (const burst of run.bursts) burst.age += dt;
  run.bursts = run.bursts.filter(burst => burst.age < burstDuration(burst.weapon));
  for (const impact of run.impacts) impact.age += dt;
  run.impacts = run.impacts.filter(impact => impact.age < impactDuration);
}

export function startNextStage(run) {
  if (!['next-section', 'traverse', 'checkpoint'].includes(run.phase) || run.stage + 1 >= stages.length) return false;
  const stage = run.stage + 1;
  Object.assign(run, createRun(run.baseExperience), {
    stage, enemies: run.phase === 'traverse' ? run.incoming : spawnStage(stage),
    levels: run.levels, credits: run.credits, score: run.score, kills: run.kills,
    weapon: run.weapon, arsenal: run.arsenal, reserves: run.reserves, collected: run.collected,
  });
  return true;
}

function beginRoute(run) {
  run.phase = 'route';
  run.shots = [];
  run.sniperShots = [];
  run.beam = null;
  run.bursts = [];
  run.impacts = [];
  run.incoming = spawnStage(run.stage, true);
}

export function finishRoute(run) {
  if (run.phase !== 'route') return false;
  run.phase = 'play';
  run.travel = routeDistance(run.stage);
  run.moved = true;
  run.enemies = run.incoming;
  run.incoming = [];
  run.x = run.depth = run.cameraX = 0;
  run.view = 0;
  run.moving = false;
  run.gait = run.recoil = 0;
  run.melee = 0;
  return true;
}

export function turnView(run, direction) {
  const x = run.x;
  run.x = direction * run.depth;
  run.depth = -direction * x;
  run.view = (run.view + direction + headings.length) % headings.length;
  run.cameraX = run.x * .15;
  run.gait = 0;
  run.beam = null;
}

function lateralPosition(run, view) {
  const difference = (view - run.view + headings.length) % headings.length;
  return [run.x, run.depth, -run.x, -run.depth][difference];
}

function depthPosition(run, view) {
  const difference = (view - run.view + headings.length) % headings.length;
  return playerDepth + [run.depth, -run.x, -run.depth, run.x][difference];
}

export function radarPosition(run, enemy) {
  const side = (enemy.view - run.view + headings.length) % headings.length;
  return { side, x: enemy.x - lateralPosition(run, enemy.view), depth: depthPosition(run, enemy.view) - enemy.z };
}

export function approachingSides(run) {
  const sides = new Set();
  for (const enemy of run.enemies) {
    const side = (enemy.view - run.view + headings.length) % headings.length;
    if (side && (enemy.breached || enemy.attack || depthPosition(run, enemy.view) - enemy.z <= 5.7)) sides.add(side);
  }
  for (const shot of run.sniperShots) {
    const side = (shot.view - run.view + headings.length) % headings.length;
    if (side && depthPosition(run, shot.view) - shot.z < 4.5) sides.add(side);
  }
  return sides;
}

export function targetAt(run) {
  if (underBreach(run)) return null;
  let target = null;
  const depth = playerDepth + run.depth;
  const reach = run.weapon === 'shotgun' ? depth - 4.4 : -Infinity;
  for (const enemy of run.enemies) {
    if (enemy.view === run.view && enemy.z >= reach && enemy.z < depth - .45
      && enemy.health > 0 && Math.abs(enemy.x - run.x) <= .74
      && (!target || enemy.z > target.z)) target = enemy;
  }
  return target;
}

export const underBreach = run => run.enemies.some(enemy => enemy.breached && enemy.health > 0);

export function grapplerAt(run, includeStaggered = false) {
  let nearest = null;
  let distance = Infinity;
  for (const enemy of run.enemies) {
    if (!enemy.breached || enemy.health <= 0 || (!includeStaggered && enemy.stagger > 0)) continue;
    const dx = enemy.x - lateralPosition(run, enemy.view);
    const dz = enemy.z - depthPosition(run, enemy.view);
    const gap = Math.hypot(dx, dz);
    if (Math.abs(dx) < 1.22 && Math.abs(dz) < 1.32 && gap < distance) {
      nearest = enemy;
      distance = gap;
    }
  }
  return nearest;
}

export function hasWeapon(run, weapon) {
  return Boolean(run.arsenal[weapon]) && (weapon !== 'grenade' || run.reserves.grenade > 0);
}

export function nextWeapon(run) {
  const current = weaponOrder.indexOf(run.weapon);
  for (let offset = 1; offset < weaponOrder.length; offset++) {
    const next = weaponOrder[(current + offset) % weaponOrder.length];
    if (hasWeapon(run, next)) return next;
  }
}

export function switchWeapon(run, weapon = nextWeapon(run)) {
  if (!hasWeapon(run, weapon) || run.phase !== 'play' || run.reload > 0 || underBreach(run)) return false;
  run.weapon = weapon;
  run.beam = null;
  return true;
}

export function canReload(run) {
  const { ammo } = run.arsenal[run.weapon];
  return run.phase === 'play' && !grapplerAt(run) && run.reload === 0
    && run.reserves[run.weapon] > 0 && ammo < weapons[run.weapon].capacity;
}

export function requestReload(run) {
  if (!canReload(run)) return false;
  run.reload = weapons[run.weapon].reloadTime;
  return true;
}

export function earnedBaseExperience(run) {
  const cleared = run.phase === 'clear' ? stages.length : run.phase === 'checkpoint' ? run.stage + 1 : run.stage;
  return cleared + Math.floor(run.kills / 3);
}

function movePlayer(run, dt, input) {
  const speed = 3.8 + run.levels.move * .56;
  const before = run.x;
  if (input.direction && !grapplerAt(run)) {
    run.x = clamp(run.x + input.direction * speed * (run.melee ? .6 : 1) * dt, -4.2, 4.2);
  }
  const stride = run.x - before;
  run.moving = stride !== 0;
  const blend = 1 - Math.exp(-dt * 12);
  run.stride += Math.abs(stride) * 4.8;
  run.gait += ((stride ? 1 : 0) - run.gait) * blend;
  run.cameraX += (run.x * .15 - run.cameraX) * (1 - Math.exp(-dt / .2));
}

const shotPower = run => 1 + run.levels.power * .65 + baseLevel(run.baseExperience) * .15;

function damage(run, enemy, amount, push = 0, point = null) {
  if (!enemy || enemy.health <= 0) return;
  enemy.health -= amount;
  if (enemy.hit === 0 || push || enemy.health <= 0) {
    const position = point ?? { x: enemy.x, y: elevation[enemy.row] + monsters[enemy.type].scale * 1.07, z: enemy.z + .18 };
    run.impacts.push({ ...position, view: enemy.view, age: 0, angle: enemy.id * 2.4 + run.time * 9 });
    if (run.impacts.length > 24) run.impacts.shift();
  }
  if (enemy.hit === 0 || push) {
    enemy.hit = hitDuration;
    enemy.z -= (.22 + push) / monsters[enemy.type].scale;
  }
  if (enemy.health <= 0) {
    run.fallen.push({ ...enemy, fall: 0, travel: run.travel });
    run.kills++;
    run.combo++;
    run.comboTime = 2.25;
    const supply = enemy.weaponDrop ?? (enemy.type === 'runner' ? 'shotgun' : enemy.type === 'brute' ? 'grenade' : 'beam');
    run.pickups.push({
      x: clamp(enemy.x, -4, 4), z: depthPosition(run, enemy.view), view: enemy.view,
      credits: enemy.type === 'brute' ? 3 : 2, supply, upgrade: enemy.drop,
      weapon: enemy.weaponDrop && !run.arsenal[enemy.weaponDrop] ? enemy.weaponDrop : null,
    });
    run.score += 100 + 25 * (run.combo - 1) + (enemy.attack ? 25 : 0);
  }
}

export function collectWaveLoot(run) {
  if (run.phase !== 'collect' || !run.pickups.length) return false;
  const gains = new Map();
  const unlocked = [];
  let totalCredits = 0;
  const add = (id, label, amount) => gains.set(id, { id, label, amount: (gains.get(id)?.amount ?? 0) + amount });
  for (const pickup of run.pickups) {
    if (pickup.weapon && !run.arsenal[pickup.weapon]) {
      run.arsenal[pickup.weapon] = stockWeapon(pickup.weapon);
      unlocked.push(pickup.weapon);
    }
    const supply = weapons[pickup.supply];
    run.reserves[pickup.supply] += supply.drop;
    add(pickup.supply, supply.supply, supply.drop);
    let credits = pickup.credits;
    if (pickup.upgrade) {
      if (run.levels[pickup.upgrade] === maxLevel) credits += 2;
      else {
        run.levels[pickup.upgrade]++;
        add(pickup.upgrade, upgrades[pickup.upgrade].name, 1);
      }
    }
    totalCredits += credits;
  }
  run.credits += totalCredits;
  add('credits', 'CR', totalCredits);
  run.pickups = [];
  const amounts = Array.from(gains.values());
  run.collected = {
    items: [...unlocked.map(weapon => weapons[weapon].name), ...amounts.map(({ label, amount }) => `${label} +${amount}`)],
    gains: amounts,
    unlocked,
    remaining: 2.6,
  };
  return true;
}

function fireProjectile(run, enemy) {
  const aim = enemy ?? { x: run.x, z: playerDepth + run.depth - 10, y: 1.1, row: 'lower' };
  const speed = 9 + run.levels.speed * 5;
  const shot = {
    x: run.x, y: 1.2, z: playerDepth + run.depth - .4, row: aim.row, view: enemy?.view ?? run.view,
    speed, power: shotPower(run), time: Math.max(1.6, 22.4 / speed),
  };
  aimProjectile(shot, aim);
  run.shots.push(shot);
  run.arsenal[run.weapon].ammo--;
  run.recoil = .18;
}

function aimProjectile(shot, enemy) {
  const x = enemy.x - shot.x;
  const y = (enemy.y ?? elevation[enemy.row] + monsters[enemy.type].scale * 1.03) - shot.y;
  const z = enemy.z - shot.z;
  const length = Math.hypot(x, y, z) || 1;
  shot.vx = x / length * shot.speed;
  shot.vy = y / length * shot.speed;
  shot.vz = z / length * shot.speed;
}

function advanceProjectiles(run, dt) {
  run.shots = run.shots.filter(shot => {
    shot.time -= dt;
    if (shot.time <= 0) return false;
    const nextZ = shot.z + shot.vz * dt;
    let hit;
    let hitTime = 0;
    for (const enemy of run.enemies) {
      if (enemy.health <= 0 || enemy.breached || enemy.view !== shot.view || enemy.row !== shot.row) continue;
      const before = shot.z - enemy.previousZ;
      const after = nextZ - enemy.z;
      if (before < 0 || after > 0) continue;
      const fraction = before === after ? 0 : before / (before - after);
      const xAtEnemy = shot.x + shot.vx * dt * fraction;
      const enemyX = enemy.previousX + (enemy.x - enemy.previousX) * fraction;
      if (Math.abs(xAtEnemy - enemyX) <= .5 * monsters[enemy.type].scale && (!hit || enemy.z > hit.z)) {
        hit = enemy;
        hitTime = dt * fraction;
      }
    }
    if (hit) {
      damage(run, hit, shot.power, 0, {
        x: shot.x + shot.vx * hitTime, y: shot.y + shot.vy * hitTime, z: shot.z + shot.vz * hitTime,
      });
      return false;
    }
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.z = nextZ;
    return true;
  });
}

function closeFight(run) {
  run.melee = punchDuration;
  const grappler = grapplerAt(run);
  const damagePerPunch = 1.2 + run.levels.power * .14 + baseLevel(run.baseExperience) * .08;
  for (const enemy of run.enemies) {
    if (!enemy.breached || (enemy !== grappler && (enemy.view !== run.view || Math.abs(enemy.x - run.x) > .82
      || Math.abs(enemy.z - depthPosition(run, enemy.view)) > 1.35))) continue;
    enemy.stagger = punchStagger;
    damage(run, enemy, damagePerPunch);
  }
}

function beamFire(run, firing, enemy, dt) {
  if (!firing || run.overheated) {
    run.heat = Math.max(0, run.heat - dt * .63);
    if (run.heat === 0) run.overheated = false;
    return;
  }
  run.beam = enemy ?? { x: run.x, z: playerDepth + run.depth - 10, row: 'lower', view: run.view };
  const beam = run.arsenal.beam;
  beam.ammo = Math.max(0, beam.ammo - dt * 2.5);
  const close = enemy && depthPosition(run, run.view) - enemy.z < 4;
  damage(run, enemy, dt * 3.4 * shotPower(run), close && !enemy.hit ? .42 : 0);
  run.heat = Math.min(1, run.heat + dt * .67);
  if (run.heat === 1) run.overheated = true;
}

function fireEmergencyWeapon(run, target) {
  const { weapon, view, x } = run;
  const row = target?.row ?? 'lower';
  const depth = depthPosition(run, view);
  const grenade = weapon === 'grenade';
  const burstZ = grenade ? target?.z ?? depth - 5.5 : depth - 4.4;
  run.bursts.push({ weapon, view, row, x: grenade ? target?.x ?? x : x, z: burstZ, age: 0, originX: x, originZ: depth });
  if (grenade) run.reserves.grenade--;
  else run.arsenal.shotgun.ammo--;
  run.arsenal[weapon].cooldown = grenade ? .95 : .65;
  run.recoil = .18;
  for (const enemy of run.enemies) {
    if (enemy.health <= 0 || enemy.breached || enemy.view !== view || enemy.row !== row) continue;
    const gap = depth - enemy.z;
    const distance = grenade ? Math.hypot(enemy.x - (target?.x ?? x), enemy.z - burstZ) : gap;
    const reached = grenade ? distance <= 2.85 : gap > .35 && gap <= 4.4 && Math.abs(enemy.x - x) <= .62 + gap * .27;
    if (!reached) continue;
    enemy.attack = null;
    enemy.stagger = grenade ? 1.05 : .62;
    damage(run, enemy, (grenade ? 2.7 : 3.55 - gap * .33) * shotPower(run), grenade ? .8 : 1.15);
  }
  if (grenade && run.reserves.grenade === 0) run.weapon = 'sidearm';
}

function launchSniperShot(run, enemy) {
  const x = enemy.x;
  const y = elevation[enemy.row] + 1.38;
  const z = enemy.z;
  const dx = enemy.attack.x - x;
  const dy = .97 - y;
  const dz = enemy.attack.z - z;
  const duration = Math.max(.7, Math.hypot(dx, dz) / 6.2);
  run.sniperShots.push({ view: enemy.view, x, y, z, vx: dx / duration, vy: dy / duration, vz: dz / duration, remaining: duration });
}

function advanceSniperShots(run, dt) {
  run.sniperShots = run.sniperShots.filter(shot => {
    const step = Math.min(dt, shot.remaining);
    shot.x += shot.vx * step;
    shot.y += shot.vy * step;
    shot.z += shot.vz * step;
    shot.remaining -= step;
    const x = lateralPosition(run, shot.view);
    const z = depthPosition(run, shot.view);
    if (shot.y < 1.7 && Math.hypot(shot.x - x, shot.z - z) < .64) {
      if (!run.hurt) {
        run.life -= 18;
        run.hurt = .85;
        run.combo = 0;
      }
      return false;
    }
    return shot.remaining > 0;
  });
}

function updateEnemies(run, dt) {
  let warnings = run.enemies.filter(enemy => enemy.attack).length;
  let grabPressure = 0;
  for (const enemy of run.enemies) {
    const type = monsters[enemy.type];
    enemy.previousX = enemy.x;
    enemy.previousZ = enemy.z;
    enemy.age += dt;
    enemy.hit = Math.max(0, enemy.hit - dt);
    enemy.stagger = Math.max(0, (enemy.stagger ?? 0) - dt);
    if (enemy.breached) {
      const playerX = lateralPosition(run, enemy.view);
      const gap = depthPosition(run, enemy.view) - enemy.z;
      if (!enemy.stagger) {
        enemy.x += clamp(playerX - enemy.x, -dt * 1.65, dt * 1.65);
        enemy.z += clamp(gap - .78, -dt * 1.4, dt * 1.4);
      } else enemy.z -= dt * 1.05;
      if (!enemy.stagger && Math.abs(playerX - enemy.x) < 1.22 && Math.abs(gap) < 1.32) {
        const pressure = enemy.type === 'brute' ? 19 : 13;
        grabPressure = Math.max(grabPressure, pressure);
      }
      continue;
    }
    if (enemy.stagger || enemy.hit > hitDuration / 2) continue;
    if (enemy.attack) {
      enemy.attack.remaining -= dt;
      if (enemy.attack.remaining > 0) continue;
      const sniper = enemy.type === 'sniper';
      if (sniper) launchSniperShot(run, enemy);
      else if (Math.abs(lateralPosition(run, enemy.view) - enemy.attack.x) < .8 && !run.hurt) {
        run.life -= 25;
        run.hurt = .85;
        run.combo = 0;
      }
      enemy.attack = null;
      enemy.recovery = sniper ? .95 : 1.25;
      continue;
    }
    if (type.speed) {
      const goalX = enemy.lane + Math.sin(enemy.age * (enemy.type === 'runner' ? 2.1 : 1.15) + enemy.id) * .56;
      enemy.x += clamp(goalX - enemy.x, -dt * 1.6, dt * 1.6);
    }
    const playerZ = depthPosition(run, enemy.view);
    const reach = type.ranged ? type.reach ?? enemy.z : playerZ - 1;
    if (enemy.z < reach) enemy.z = Math.min(reach, enemy.z + type.speed * (1 + run.stage * .08) * dt);
    enemy.recovery = Math.max(0, enemy.recovery - dt);
    if (!type.ranged && enemy.z >= reach) enemy.breached = true;
    if (type.ranged && enemy.view === run.view && enemy.z >= reach && !enemy.recovery && warnings < 2) {
      enemy.attack = { x: run.x, z: playerDepth + run.depth, remaining: type.warning };
      warnings++;
    }
  }
  if (grabPressure) {
    run.life -= dt * grabPressure;
    run.hurt = Math.max(run.hurt, .68);
    run.combo = 0;
  }
}

export function advanceRun(run, dt, input) {
  if ((run.phase !== 'play' && run.phase !== 'collect') || !input.active || dt <= 0) return;
  run.time += dt;
  run.melee = Math.max(0, run.melee - dt);
  run.hurt = Math.max(0, run.hurt - dt);
  run.recoil = Math.max(0, run.recoil - dt);
  for (const stock of Object.values(run.arsenal)) stock.cooldown = Math.max(0, stock.cooldown - dt);
  const reloading = run.reload > 0;
  const stock = run.arsenal[run.weapon];
  if (reloading) {
    run.reload = Math.max(0, run.reload - dt);
    if (!run.reload) {
      const amount = Math.min(run.reserves[run.weapon], weapons[run.weapon].capacity - stock.ammo);
      stock.ammo += amount;
      run.reserves[run.weapon] -= amount;
    }
  }
  run.comboTime = Math.max(0, run.comboTime - dt);
  if (!run.comboTime) run.combo = 0;
  run.beam = null;

  if (run.phase === 'collect') {
    if (!run.pickups.length) completeStage(run);
    return;
  }
  if (reloading) {
    run.moving = false;
    run.gait = 0;
  } else movePlayer(run, dt, input);

  if (input.fight && !run.melee && underBreach(run)) closeFight(run);
  run.enemies = run.enemies.filter(enemy => enemy.health > 0);
  advanceSniperShots(run, dt);
  updateEnemies(run, dt);
  advanceProjectiles(run, dt);
  const available = run.weapon === 'grenade' ? run.reserves.grenade : stock.ammo;
  const firing = input.fire && available > 0 && !reloading && !run.melee && !underBreach(run);
  const enemy = firing ? targetAt(run) : null;
  beamFire(run, run.weapon === 'beam' && firing, enemy, dt);
  if (run.weapon === 'sidearm' && firing && !stock.cooldown) {
    fireProjectile(run, enemy);
    stock.cooldown = .31;
  } else if (firing && !stock.cooldown && (run.weapon === 'shotgun' || (run.weapon === 'grenade' && input.attackPressed))) {
    fireEmergencyWeapon(run, enemy);
  }

  run.enemies = run.enemies.filter(enemy => enemy.health > 0);
  if (run.life <= 0) run.phase = 'over';
  else if (run.enemies.length === 0 || (!run.moved && run.enemies.length === 1
    && !run.enemies[0].attack && !run.enemies[0].breached && !run.enemies[0].drop
    && !(run.enemies[0].weaponDrop && !run.arsenal[run.enemies[0].weaponDrop])
    && run.enemies[0].type !== 'sniper' && !run.reload)) {
    run.shots = [];
    run.sniperShots = [];
    run.phase = 'collect';
    if (!run.pickups.length) completeStage(run);
  }
}
