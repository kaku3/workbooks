const formations = [
  [['walker', -2.5, -3.6, 'lower', 0], ['walker', 0, -4.3, 'lower', 0, 'move', 'beam'], ['spitter', 2.1, -6.6, 'lower', 1],
    ['walker', 2.55, -7.3, 'lower', 0], ['walker', -.8, -8.75, 'lower', 3]],
  [['runner', -3.1, -5.4, 'lower', 0, 'speed', 'shotgun'], ['walker', -1.3, -3.6, 'lower', 3], ['walker', 1.4, -4.5, 'lower', 0],
    ['sniper', 2.6, -6.8, 'upper', 1, 'grenade', 'grenade'],
    ['walker', .4, -7.9, 'lower', 0], ['walker', -2.65, -8.15, 'lower', 0], ['walker', 1.9, -8.25, 'lower', 2],
    ['walker', .1, -9.15, 'lower', 3]],
  [['walker', -3.5, -4.9, 'lower', 0], ['runner', -2.1, -6, 'lower', 1], ['brute', 0, -4.9, 'lower', 0, null, 'grenade'],
    ['sniper', 2.1, -7.1, 'upper', 3], ['sniper', -2.1, -6.8, 'upper', 2],
    ['walker', 2.7, -7.2, 'lower', 0], ['walker', -2, -7.6, 'lower', 1]],
  [['walker', -2.1, -5.4, 'lower', 0], ['runner', 1.15, -5.8, 'lower', 0, 'move'],
    ['runner', -.8, -5.4, 'lower', 3, null, 'shotgun'], ['spitter', 2.2, -6.5, 'lower', 1],
    ['walker', 3.1, -7.3, 'lower', 0], ['walker', 1.6, -8.4, 'lower', 2]],
  [['runner', -2.6, -5.9, 'lower', 0], ['walker', 2.4, -5.4, 'lower', 0],
    ['sniper', 1.8, -6.8, 'upper', 0, 'speed', 'beam'], ['walker', -.8, -5.1, 'lower', 2],
    ['sniper', -1.45, -6.1, 'upper', 1], ['walker', -.7, -8.1, 'lower', 0],
    ['walker', -3.15, -8.1, 'lower', 0], ['walker', .9, -8.4, 'lower', 1], ['walker', 1.9, -7.9, 'lower', 3],
    ['runner', -.4, -9.2, 'lower', 2], ['walker', 2, -9.45, 'lower', 0]],
  [['brute', -.35, -5.9, 'lower', 0, null, 'grenade'], ['runner', 2.1, -5.9, 'lower', 0],
    ['spitter', -2.3, -6.6, 'lower', 3], ['walker', .95, -4.9, 'lower', 1],
    ['walker', -2.8, -6.9, 'lower', 0], ['walker', 2.8, -7.4, 'lower', 0],
    ['walker', 0, -8.15, 'lower', 0], ['walker', -1.7, -8.7, 'lower', 1]],
  [['walker', -2.55, -5.2, 'lower', 0], ['runner', 1.45, -6.3, 'lower', 0, 'move'],
    ['walker', .2, -7.8, 'lower', 0], ['spitter', -1.6, -6.5, 'lower', 1],
    ['walker', 2.85, -8.3, 'lower', 0], ['runner', 1, -6.7, 'lower', 3, null, 'shotgun'],
    ['walker', -1.4, -7.4, 'lower', 2]],
  [['spitter', .72, -6.9, 'lower', 0], ['runner', -2.1, -5.85, 'lower', 0],
    ['walker', 2.1, -7.1, 'lower', 0], ['sniper', 1.5, -7.6, 'upper', 0, 'speed'],
    ['walker', .6, -7.35, 'lower', 1], ['runner', -1.85, -7.45, 'lower', 2],
    ['walker', -.9, -8.1, 'lower', 3], ['walker', -2.85, -9.15, 'lower', 0], ['walker', 3.15, -8.85, 'lower', 0],
    ['walker', .6, -9.5, 'lower', 2], ['runner', -2.6, -9.6, 'lower', 1], ['walker', 1.95, -9.45, 'lower', 3]],
  [['brute', -.65, -6.45, 'lower', 0, null, 'grenade'], ['runner', 2.35, -6.1, 'lower', 0],
    ['walker', -2.5, -7.6, 'lower', 0], ['sniper', 2.8, -7.2, 'upper', 1], ['walker', .9, -8.95, 'lower', 0],
    ['spitter', -1.65, -7.35, 'lower', 3], ['walker', 1.75, -7.6, 'lower', 2],
    ['walker', -2.15, -8.4, 'lower', 1], ['walker', .35, -8.55, 'lower', 3]],
  // Freight yard, service tunnel, research wing, containment.
  [['runner', -1.7, -4.8, 'lower', 0, null, 'shotgun'], ['walker', 1.8, -5.9, 'lower', 0],
    ['walker', -.8, -6.4, 'lower', 1]],
  [['runner', 0, -3.1, 'lower', 0, null, 'shotgun'], ['walker', -2.1, -4.5, 'lower', 0],
    ['walker', 2.1, -5.1, 'lower', 0]],
  [['walker', -2.1, -5.5, 'lower', 0], ['sniper', 2.3, -7.2, 'upper', 0, null, 'beam'],
    ['runner', 1.3, -4.8, 'lower', 3]],
  [['brute', .2, -5.1, 'lower', 0, null, 'grenade'], ['runner', -2.3, -5.8, 'lower', 0],
    ['walker', 2.25, -6.1, 'lower', 0], ['walker', .9, -6.7, 'lower', 2]],
];
const approach = [
  [['runner', -1.65, -4.6, 'lower', 0, null, 'shotgun'], ['walker', 1.15, -3.6, 'lower', 2],
    ['walker', 2.35, -6.7, 'lower', 0], ['walker', -.65, -8.1, 'lower', 0]],
  [['walker', -1.85, -4.4, 'lower', 0], ['sniper', .95, -6.2, 'upper', 2],
    ['walker', 2.55, -6.8, 'lower', 0], ['runner', .55, -8.7, 'lower', 0]],
  [['brute', .4, -4.8, 'lower', 0, 'sidearm'], ['runner', -2.3, -4.3, 'lower', 2], ['walker', 2.1, -5.2, 'lower', 1],
    ['walker', -2.65, -6.7, 'lower', 0], ['walker', 2.65, -7.2, 'lower', 0], ['walker', .65, -7.9, 'lower', 3],
    ['runner', 2.5, -8.2, 'lower', 1], ['walker', -.55, -8.8, 'lower', 2], ['walker', -1.5, -9.1, 'lower', 0]],
  [['walker', -2.3, -5.7, 'lower', 0], ['sniper', 1.8, -6.4, 'upper', 0, 'beam'],
    ['runner', -1.8, -5.1, 'lower', 2], ['walker', 3, -7.55, 'lower', 0], ['walker', -.3, -8.1, 'lower', 0]],
  [['brute', -.3, -5.8, 'lower', 0, null, 'grenade'], ['runner', 2.4, -5.65, 'lower', 0], ['runner', -.6, -5.7, 'lower', 1],
    ['walker', -2.75, -7.3, 'lower', 0], ['walker', 1.1, -8, 'lower', 0], ['walker', -1.8, -7.9, 'lower', 2]],
  [['brute', 0, -6.25, 'lower', 0, 'shotgun'], ['runner', -2.5, -6, 'lower', 0],
    ['runner', 2.15, -5.8, 'lower', 0], ['sniper', 1.45, -6.3, 'upper', 2],
    ['walker', -1.2, -8.1, 'lower', 0], ['walker', 1.3, -8, 'lower', 0], ['walker', 0, -9.4, 'lower', 0],
    ['walker', -2.3, -7.8, 'lower', 1], ['walker', .55, -7.4, 'lower', 3],
    ['runner', -2.6, -8.45, 'lower', 3], ['walker', 2.45, -9.2, 'lower', 2], ['walker', 2.6, -9.4, 'lower', 1]],
  [['runner', -.9, -5.6, 'lower', 0], ['walker', -2.6, -7.3, 'lower', 0],
    ['walker', 2.5, -7.7, 'lower', 0], ['brute', .45, -7.8, 'lower', 0, null, 'grenade'],
    ['walker', .75, -7.9, 'lower', 1], ['runner', -1.45, -7.4, 'lower', 2]],
  [['spitter', -1.2, -6.8, 'lower', 0], ['runner', .6, -5.8, 'lower', 0], ['walker', 2.4, -8.1, 'lower', 0],
    ['sniper', -2.1, -7.6, 'upper', 0, 'beam'], ['walker', 1.35, -7.55, 'lower', 1],
    ['walker', -.5, -8.65, 'lower', 2], ['runner', 1.55, -7.1, 'lower', 3]],
  [['brute', .8, -6.2, 'lower', 0, 'grenade'], ['runner', -2.3, -5.8, 'lower', 0], ['runner', 2.65, -6.7, 'lower', 0],
    ['spitter', .15, -8.5, 'lower', 0], ['sniper', -1.8, -7.6, 'upper', 2], ['walker', 0, -9.5, 'lower', 0],
    ['walker', 1.6, -8.1, 'lower', 1], ['walker', -1.5, -8.65, 'lower', 2], ['walker', -.6, -8.2, 'lower', 3],
    ['walker', 2.6, -8.7, 'lower', 3], ['runner', 2.55, -9.6, 'lower', 2], ['walker', -.65, -9.4, 'lower', 1],
    ['walker', 2.65, -10, 'lower', 0], ['brute', .85, -9.5, 'lower', 1]],
  [['sniper', -2.4, -7.5, 'upper', 0, null, 'beam'], ['runner', 1.7, -4.7, 'lower', 0],
    ['walker', -1.2, -6.1, 'lower', 1], ['walker', 1.1, -5.8, 'lower', 3],
    ['walker', .25, -5.5, 'lower', 0], ['walker', 2.6, -5.8, 'lower', 0], ['runner', .9, -6.8, 'lower', 0]],
  [['brute', -.75, -5.25, 'lower', 0, null, 'grenade'], ['spitter', 1.8, -6.3, 'lower', 0, null, 'flame'],
    ['walker', -1.4, -5, 'lower', 2], ['runner', 1.4, -6.3, 'lower', 2],
    ['walker', .05, -5.8, 'lower', 2], ['runner', -2.5, -6.45, 'lower', 2], ['walker', 2.45, -7.1, 'lower', 2]],
  [['sniper', -2.2, -7.5, 'upper', 0, null, 'beam'], ['runner', .9, -3.8, 'lower', 3],
    ['walker', 1.9, -5.1, 'lower', 0], ['spitter', -1.5, -6.5, 'lower', 2, null, 'flame'],
    ['walker', -.65, -4.1, 'lower', 3], ['walker', 2.35, -4.85, 'lower', 3],
    ['walker', .4, -5.75, 'lower', 0], ['runner', 2.7, -6.3, 'lower', 0]],
  [['brute', -.9, -1.25, 'lower', 0, null, 'grenade'], ['runner', 2.3, .35, 'lower', 0],
    ['walker', -2.4, -.6, 'lower', 0], ['sniper', 2.8, -.2, 'upper', 0, null, 'beam'],
    ['spitter', -.6, -6.6, 'lower', 1, null, 'flame'], ['runner', 1.4, -5.5, 'lower', 3],
    ['walker', -.1, .45, 'lower', 0], ['walker', 1.1, -.85, 'lower', 0],
    ['walker', -2.3, -.15, 'lower', 1], ['runner', -.45, -1.45, 'lower', 1], ['walker', 1.7, -.95, 'lower', 1],
    ['runner', -1.45, -3.85, 'lower', 2], ['walker', .15, -4.55, 'lower', 2], ['walker', 1.85, -5.4, 'lower', 2],
    ['walker', -1.8, -.65, 'lower', 3], ['walker', .25, -1.55, 'lower', 3]],
];

export const stages = [
  'CHECKOUT', 'FRESH AISLE', 'LOADING BAY', 'QUAYSIDE', 'CONTAINER YARD', 'BOARDING RAMP',
  'VEHICLE DECK', 'PASSENGER CORRIDOR', 'LIFEBOAT DECK',
  'FREIGHT YARD', 'SERVICE TUNNEL', 'RESEARCH WING', 'CONTAINMENT',
];
export const dockStart = 3;
export const shipStart = 6;
export const labStart = 9;
export const stageStarts = [0, dockStart, shipStart, labStart];
export const initialCredits = 30;
export const sectionSpacing = 17;
const labSpacing = 22;
export const labLiftHeight = 4.8;
export const playerDepth = 4.4;
export const isDock = stage => stage >= dockStart && stage < shipStart;
export const isShip = stage => stage >= shipStart && stage < labStart;
export const isLab = stage => stage >= labStart;
export const stageOffset = stage => isLab(stage) ? (stage - labStart) * labSpacing : isShip(stage) ? (stage - shipStart) * sectionSpacing
  : isDock(stage) ? (stage - dockStart) * sectionSpacing : 0;
export const labFloor = stage => stage >= labStart + 2 ? labLiftHeight : 0;
export const labLiftZ = playerDepth - stageOffset(labStart + 1) - 16;
export const headings = ['FRONT', 'RIGHT', 'REAR', 'LEFT'];
export const routeDistance = stage => isLab(stage) ? [9, 10, 10, 10][stage - labStart] : isShip(stage) ? 6.2 : isDock(stage) ? 6.8 : 3.6;
export const labLiftStage = labStart + 1;

export function labWalk(stage, traversing) {
  const start = playerDepth - stageOffset(stage) - (traversing ? routeDistance(stage) : 0);
  const end = playerDepth - (traversing ? stageOffset(stage + 1) : stageOffset(stage) + routeDistance(stage));
  const side = (stage - labStart) % 2 === Number(traversing) ? 1 : -1;
  return {
    duration: traversing ? 4.3 : 3.3,
    y: labFloor(stage),
    points: [[0, start], [0, start - 1.4], [side * 3.4, start - 3.4],
      [side * 3.4, end + 3], [0, end + 1.4], [0, end]],
  };
}
export const displayTables = [0, routeDistance(0)].flatMap(travel => [-2.75, 2.75].flatMap(offset =>
  [-2.75, 2.75].map(x => ({ x, z: playerDepth - travel + offset, width: 1.13, depth: 1.03, height: .795 }))));
export const exitDistance = stage => isLab(stage) ? 7.4 : isShip(stage) ? 16.6 : isDock(stage) ? 14.6 : 10.8;
export const fallDuration = .64;
export const defeatedLifetime = 1.48;
export const hitDuration = .22;
export const impactDuration = .29;
export const punchDuration = .44;
export const punchStagger = .15;
export const playerHitDuration = .34;
export const grappleShakeDuration = .19;
export const grenadeDazeDuration = .8;
export const weapons = {
  sidearm: { name: 'HANDGUN', color: '#ffd068', capacity: 6 },
  shotgun: { name: 'SHOTGUN', color: '#ffac73', capacity: 2, supply: 'SHELL', drop: 1,
    price: 500, starterReserve: 0, ammoPack: { name: 'SHELL PACK', amount: 4, price: 70 } },
  beam: { name: 'LASER', color: '#76ffcf', capacity: 6, supply: 'ENERGY', drop: 2,
    requires: 'flame', starterReserve: 0, ammoPack: { name: 'ENERGY PACK', amount: 6, price: 90 } },
  grenade: { name: 'GRENADE', color: '#b9c6ff', capacity: 0, supply: 'GRENADE', drop: 1,
    price: 200, starterReserve: 2, ammoPack: { name: 'GRENADE PACK', amount: 2, price: 60 } },
  launcher: { name: 'LOCK-ON MISSILE', color: '#e2c9ff', capacity: 2, starterReserve: 2, ammoPack: { name: 'ROCKET PACK', amount: 3, price: 150 }, requires: 'shotgun' },
  flame: { name: 'FLAMETHROWER', color: '#ff895b', capacity: 8, supply: 'FUEL', drop: 2,
    price: 1000, starterReserve: 8, ammoPack: { name: 'FUEL PACK', amount: 8, price: 140 } },
};
const weaponOrder = Object.keys(weapons);
export const advancedUnlockLevel = 15;
const reloadUpgrades = { sidearm: 'handgunReload', shotgun: 'shotgunReload', beam: 'beamReload' };
const grenadeMinThrow = 2.5;
const grenadeMaxThrow = 9;
const grenadeChargeTime = .9;
const shotgunFireInterval = .5;
const flameBurnDuration = 1.6;
const flameStunDuration = 1.1;
const flameBurnDamageRatio = .24;
export const isBurnStunned = enemy => enemy.burnRemaining > flameBurnDuration - flameStunDuration;
export const upgradeBranches = {
  move: { name: 'MOVE', icon: 'move', keys: ['move'] },
  health: { name: 'HP', icon: 'health', keys: ['health'] },
  grenade: { ...weapons.grenade, icon: 'grenade', keys: ['grenade', 'grenadeRadius'] },
  sidearm: { ...weapons.sidearm, icon: 'sidearm', keys: ['sidearm', 'handgunRange', 'speed', reloadUpgrades.sidearm] },
  shotgun: { ...weapons.shotgun, icon: 'shotgun', keys: ['shotgun', 'shotgunRange', 'shotgunSpread', reloadUpgrades.shotgun] },
  flame: { ...weapons.flame, icon: 'flame', keys: ['flame', 'flameSweep', 'flameRange'] },
  launcher: { ...weapons.launcher, icon: 'launcher', keys: ['launcher', 'launcherRange', 'launcherLocks'] },
  beam: { ...weapons.beam, icon: 'beam', keys: ['beam', 'beamRange', 'beamSpeed', reloadUpgrades.beam] },
};
const upgradeOwners = new Map(weaponOrder.flatMap(weapon => upgradeBranches[weapon].keys.map(key => [key, weapon])));
export function branchLevel(purchasedLevels, branch) {
  return upgradeBranches[branch].keys.reduce((total, key) => total + purchasedLevels[key], 0);
}

const standardPrices = [12, 18, 26, 38, 52, 70, 92, 118, 148, 182];
const handgunPowerPrices = [18, 30, 46, 66, 90, 118, 150, 186, 226, 270];
const extraWeaponPowerPrices = [30, 48, 72, 100, 135, 175, 220, 270, 325, 385];
const power = (weapon, base, step, laterStep, precision = 0) => ({
  name: 'DAMAGE', description: '威力', icon: 'damage', color: weapons[weapon].color,
  base, step, laterStep, precision, max: handgunPowerPrices.length, fieldLimit: 3,
  prices: weapon === 'sidearm' ? handgunPowerPrices : extraWeaponPowerPrices,
});
const reloadUpgrade = (base, step) => ({
  name: 'RELOAD', description: 'リロード時間', icon: 'ammo', base, step, max: 10, precision: 2, suffix: 's',
});
export const upgrades = {
  move: { name: 'MOVE', description: '移動速度', icon: 'move', color: '#a7e7bd',
    base: 3.1, step: .56, laterStep: .07, max: 20, precision: 2 },
  health: { name: 'MAX HP', description: '最大体力', icon: 'health', color: '#ff8c8c', base: 100, step: 2, max: 50 },
  sidearm: power('sidearm', 20, 1, 2),
  handgunRange: { name: 'RANGE', description: '射程', icon: 'range', base: 16, step: 1, max: 10 },
  speed: { name: 'BULLET SPEED', description: '弾速', icon: 'speed', base: 7.5, step: 4.3, laterStep: 1, max: 10, precision: 1 },
  handgunReload: reloadUpgrade(.9, -.04),
  shotgun: power('shotgun', 60, 2, 3),
  shotgunRange: { name: 'RANGE', description: '射程', icon: 'range', base: 3.2, step: .2, max: 10, precision: 1 },
  shotgunSpread: { name: 'SPREAD', description: '散弾の横幅', icon: 'spread', base: 100, step: 5, max: 10, suffix: '%' },
  shotgunReload: reloadUpgrade(.8, -.03),
  beam: power('beam', 7, .5, .5, 1),
  beamRange: { name: 'RANGE', description: '射程', icon: 'range', base: 13, step: .25, max: 10, precision: 2 },
  beamSpeed: { name: 'PULSE RATE', description: '照射パルス速度', icon: 'speed', base: 8, step: .5, max: 10, precision: 1, suffix: '/s' },
  beamReload: reloadUpgrade(1.8, -.08),
  grenade: power('grenade', 66, 2, 3),
  grenadeRadius: { name: 'BLAST RADIUS', description: '爆発半径', icon: 'radius', base: 2, step: .15, max: 10, precision: 2 },
  launcher: power('launcher', 85, 2, 3),
  launcherRange: { name: 'LOCK RANGE', description: 'ロックオン範囲', icon: 'range', base: 8, step: .45, max: 10, precision: 1 },
  launcherLocks: { name: 'LOCK LIMIT', description: '同時ロックオン数', icon: 'radius', base: 2, step: 1, max: 3, prices: [55, 110, 180] },
  flame: power('flame', 100, 3, 4),
  flameSweep: { name: 'SWEEP', description: '左右の攻撃範囲', icon: 'radius', base: 34, step: 4, max: 10, suffix: '°' },
  flameRange: { name: 'RANGE', description: '攻撃距離', icon: 'range', base: 2.6, step: .14, max: 10, precision: 2 },
};
export function upgradeValue(key, level) {
  const { base, step, laterStep = step } = upgrades[key];
  return base + Math.min(5, level) * step + Math.max(0, level - 5) * laterStep;
}

const weaponRanges = { sidearm: 'handgunRange', shotgun: 'shotgunRange', beam: 'beamRange', launcher: 'launcherRange', flame: 'flameRange' };
const stat = (run, key) => upgradeValue(key, run.levels[key]);
const weaponRange = (run, weapon = run.weapon) => weapon === 'grenade' ? grenadeMaxThrow : stat(run, weaponRanges[weapon]);

const stockWeapon = weapon => ({ ammo: weapons[weapon].capacity, cooldown: 0 });
export const burstDuration = weapon => weapon === 'grenade' ? .88 : .34;
export const enemyFallDuration = enemy => enemy.blastFlight?.duration ?? fallDuration;
const blastProgress = (age, duration) => Math.min(1, age / duration);
const blastTravel = progress => 1 - (1 - progress) ** 2;
export const enemyBlastHeight = enemy => {
  if (!enemy.blastFlight) return 0;
  const { height, takeoff, age, duration } = enemy.blastFlight;
  const progress = blastProgress(enemy.fall ?? age, duration);
  return (takeoff ?? 0) * (1 - progress) + height * 4 * progress * (1 - progress);
};

export const monsters = {
  walker: { health: 100, speed: .72, reach: 1.75, warning: 1.2, credits: [6, 12], shirt: 0xc47b52, skin: 0xc4d88a, scale: 1 },
  runner: { health: 66, speed: 1.4, reach: 2.15, warning: .9, credits: [10, 16], shirt: 0xc94d58, skin: 0xe8bd78, scale: .9, aim: .56, top: 1.1,
    aimWidth: .9, grapple: { line: .62, x: .74, depth: .8, settle: .5 } },
  spitter: { health: 110, speed: .58, reach: -4.4, warning: 1.4, ranged: true, credits: [14, 22], shirt: 0x9765bf, skin: 0xbadf8d, scale: 1 },
  sniper: { health: 115, speed: 0, warning: .68, ranged: true, credits: [20, 28], shirt: 0x7775c3, skin: 0xe2d18d, scale: 1 },
  brute: { health: 165, speed: .59, reach: 1.4, warning: 1.5, credits: [24, 36], shirt: 0xc69540, skin: 0xe7c67c, scale: 1.28, aim: 1.67, top: 2.95, hitWidth: .82 },
};

export const elevation = { lower: 0, upper: 2.25 };
export const enemyAimHeight = enemy => elevation[enemy.row] + (monsters[enemy.type]?.aim ?? 1.03)
  + (enemy.tableLift ?? 0) + enemyBlastHeight(enemy);
const standardGrapple = { line: .65, x: .82, depth: .85, settle: .51 };
const grappleProfile = enemy => monsters[enemy.type].grapple ?? standardGrapple;
function withinGrapple(enemy, dx, dz) {
  const limits = grappleProfile(enemy);
  return Math.abs(dx) <= limits.x && Math.abs(dz) <= limits.depth;
}
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const tableLanes = [0, routeDistance(0)].map(travel => headings.map((_, view) => displayTables.map(table => {
  const dz = table.z - playerDepth + travel;
  const x = [table.x, dz, -table.x, -dz][view];
  const z = playerDepth + [dz, -table.x, -dz, table.x][view];
  const halfWidth = (view % 2 ? table.depth : table.width) / 2;
  const halfDepth = (view % 2 ? table.width : table.depth) / 2;
  return { x, halfWidth, back: z - halfDepth, front: z + halfDepth, height: table.height };
})));

const tablesFor = (stage, moved, view) => stage < dockStart ? tableLanes[Number(moved)][view] : [];

function spawnStage(index, moved = false) {
  const areaStart = isLab(index) ? labStart : isShip(index) ? shipStart : isDock(index) ? dockStart : 0;
  const areaHealth = isLab(index) ? 185 : isShip(index) ? 175 : isDock(index) ? 135 : 100;
  const healthPercent = areaHealth + (index - areaStart) * 4;
  const creditPercent = isLab(index) ? 290 : isShip(index) ? 240 : isDock(index) ? 160 : 100;
  return (moved ? approach : formations)[index].map(([type, x, z, row, view, drop, supplyDrop], id) => {
    const enemyId = index * 40 + (moved ? 20 : 0) + id;
    const maxHealth = Math.ceil(monsters[type].health * healthPercent / 100);
    const spawnX = x + Math.sin(enemyId) * .56;
    const table = row === 'lower' && tablesFor(index, moved, view).find(table =>
      z > table.back - .16 && z < table.front + .16 && Math.abs(spawnX - table.x) < table.halfWidth + .25);
    const safeX = table ? table.x + (spawnX < table.x ? -1 : 1) * (table.halfWidth + .4) : spawnX;
    return {
      id: enemyId, type, lane: table ? safeX : x, x: safeX, z, row, view, drop, age: 0, attack: null,
      supplyDrop,
      health: maxHealth, maxHealth, creditPercent, recovery: id * .2, hit: 0,
    };
  });
}

export function createRun(credits = 0, savedLevels = {}, savedWeapons = [], stage = 0) {
  // Refund retired FIRE INTERVAL purchases at their original prices.
  const retiredShotgunLevel = savedLevels?.shotgunSpeed;
  if (Number.isInteger(retiredShotgunLevel)) {
    for (let level = 0; level < Math.min(retiredShotgunLevel, 10); level++) credits += 12 + level * 6;
  }
  const purchasedLevels = Object.fromEntries(Object.keys(upgrades).map(key => {
    const level = savedLevels?.[key];
    return [key, Number.isInteger(level) ? clamp(level, 0, upgrades[key].max) : 0];
  }));
  const ownedWeapons = new Set(['sidearm', ...weaponOrder.filter(key => Array.isArray(savedWeapons) && savedWeapons.includes(key))]);
  for (const key of weaponOrder) {
    const parent = weapons[key].requires;
    if (parent && ownedWeapons.has(parent) && branchLevel(purchasedLevels, parent) >= advancedUnlockLevel) ownedWeapons.add(key);
  }
  const arsenal = Object.fromEntries([...ownedWeapons].map(key => [key, stockWeapon(key)]));
  const reserves = Object.fromEntries(weaponOrder.map(key => [
    key, key === 'sidearm' ? Infinity : ownedWeapons.has(key) ? weapons[key].starterReserve ?? 0 : 0,
  ]));
  return {
    weapon: 'sidearm', ownedWeapons, arsenal,
    reserves,
    fallen: [], bursts: [], impacts: [],
    phase: 'play', stage, enemies: spawnStage(stage), time: 0, credits, earnedCredits: 0,
    purchasedLevels, levels: { ...purchasedLevels }, pickups: [], collected: null,
    x: 0, depth: 0, view: 0, cameraX: 0, travel: 0, moved: false, incoming: [],
    moving: false, melee: 0, stride: 0, gait: 0, recoil: 0,
    life: upgradeValue('health', purchasedLevels.health), hurt: 0, combo: 0, comboTime: 0,
    playerHit: null, grabSource: null, grappleShake: 0,
    reload: 0, heat: 0, overheated: false, shots: [], sniperShots: [], beam: null, missiles: [], flame: null,
  };
}

export function priceOf(run, key) {
  const level = run.purchasedLevels[key];
  const upgrade = upgrades[key];
  if (!upgrade || level >= upgrade.max) return null;
  if (key === 'health') return 12 + 10 * Math.floor(level / 5);
  if (key === 'move' && level >= 5) return 36 + 12 * Math.ceil((level - 4) / 3);
  if (key === 'move') return 12 + level * 6;
  return (upgrade.prices ?? standardPrices)[level];
}

const inShop = run => run.phase === 'prep';
export const canBuyUpgrade = (run, key) => !upgradeOwners.has(key) || run.ownedWeapons.has(upgradeOwners.get(key));

export function buyUpgrade(run, key) {
  const price = priceOf(run, key);
  if (!inShop(run) || !canBuyUpgrade(run, key) || price === null || run.credits < price) return false;
  run.credits -= price;
  run.purchasedLevels[key]++;
  run.levels[key] = Math.min(upgrades[key].max, run.levels[key] + 1);
  if (key === 'health') run.life += upgrades.health.step;
  const parent = upgradeOwners.get(key);
  for (const advanced of weaponOrder) {
    const weapon = weapons[advanced];
    if (parent && weapon.requires === parent && !run.ownedWeapons.has(advanced) &&
      branchLevel(run.purchasedLevels, parent) >= advancedUnlockLevel) {
      run.ownedWeapons.add(advanced);
      run.arsenal[advanced] = stockWeapon(advanced);
      run.reserves[advanced] = weapon.starterReserve;
    }
  }
  return true;
}

export function buyWeapon(run, key) {
  const weapon = weapons[key];
  if (!inShop(run) || !weapon?.price || run.ownedWeapons.has(key) || run.credits < weapon.price) return false;
  run.credits -= weapon.price;
  run.ownedWeapons.add(key);
  run.arsenal[key] = stockWeapon(key);
  run.reserves[key] += weapon.starterReserve;
  return true;
}

export function buyAmmo(run, key) {
  const pack = weapons[key]?.ammoPack;
  if (!inShop(run) || !pack || !run.ownedWeapons.has(key) || run.credits < pack.price) return false;
  run.credits -= pack.price;
  run.reserves[key] += pack.amount;
  return true;
}

export function completeStage(run) {
  if (run.phase !== 'collect' || run.pickups.length || run.collected || run.reload
    || run.fallen.some(enemy => enemy.fall < enemyFallDuration(enemy))) return false;
  if (!run.moved) {
    beginRoute(run);
    return true;
  }
  const next = run.stage + 1;
  if (next === stages.length || stageStarts.includes(next)) run.phase = 'exit';
  else if (run.stage < dockStart) run.phase = 'next-section';
  else {
    run.phase = 'traverse';
    run.incoming = spawnStage(next);
  }
  return true;
}

export function advanceVisuals(run, dt) {
  if (run.playerHit) {
    run.playerHit.remaining -= dt;
    if (run.playerHit.remaining <= 0) run.playerHit = null;
  }
  run.grappleShake = Math.max(0, run.grappleShake - dt);
  if (run.collected) {
    run.collected.remaining -= dt;
    if (run.collected.remaining <= 0) run.collected = null;
  }
  for (const enemy of run.enemies) {
    const blast = enemy.blastFlight;
    if (!blast) continue;
    const previous = blastTravel(blastProgress(blast.age, blast.duration));
    blast.age += dt;
    const progress = blastProgress(blast.age, blast.duration);
    const travel = blastTravel(progress) - previous;
    enemy.x += blast.dx * travel;
    enemy.z += blast.dz * travel;
    if (progress === 1) {
      enemy.blastFlight = null;
      if (enemy.health > 0) enemy.dizzyRemaining = grenadeDazeDuration;
    }
  }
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
  Object.assign(run, createRun(run.credits, run.purchasedLevels, [...run.ownedWeapons]), {
    stage, enemies: run.phase === 'traverse' ? run.incoming : spawnStage(stage),
    levels: run.levels, earnedCredits: run.earnedCredits,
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

function positionInView({ x, z, view }, facing) {
  const difference = (facing - view + headings.length) % headings.length;
  const depth = z - playerDepth;
  switch (difference) {
    case 1: return { x: depth, z: playerDepth - x };
    case 2: return { x: -x, z: playerDepth - depth };
    case 3: return { x: -depth, z: playerDepth + x };
    default: return { x, z };
  }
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

export function targetAt(run, weapon = run.weapon, visibleIds) {
  if (canPunch(run)) return null;
  let target = null;
  let targetZ = -Infinity;
  let sniper = null;
  let sniperDistance = Infinity;
  const depth = playerDepth + run.depth;
  const range = weaponRange(run, weapon);
  const widthScale = weapon === 'shotgun' ? shotgunWidthScale(run) : 1;
  for (const enemy of run.enemies) {
    if (enemy.health <= 0) continue;
    const monster = monsters[enemy.type];
    const { x, z } = positionInView(enemy, run.view);
    const gap = depth - z;
    if (gap <= 0 || gap > range) continue;
    if (weapon === 'beam' && enemy.type === 'sniper') {
      if (!visibleIds?.has(enemy.id)) continue;
      const distance = Math.hypot(x - run.x, gap);
      if (distance <= range && (distance < sniperDistance || (distance === sniperDistance && enemy.id < sniper.id))) {
        sniper = enemy;
        sniperDistance = distance;
      }
      continue;
    }
    const aimWidth = weapon === 'shotgun' ? shotgunHalfWidth(depth - z, widthScale) : monster.aimWidth ?? monster.hitWidth ?? .74;
    if (Math.abs(x - run.x) <= aimWidth
      && (z > targetZ || (z === targetZ && enemy.id < target.id))) {
      target = enemy;
      targetZ = z;
    }
  }
  return sniper ?? target;
}

const shotgunWidthScale = run => stat(run, 'shotgunSpread') / 100;
const shotgunHalfWidth = (distance, widthScale) => (.68 + distance * .27) * widthScale;

export function shotgunSpread(run, target) {
  const { x, view } = run;
  const z = depthPosition(run, view);
  const point = target && positionInView(target, view);
  const slope = point ? clamp((point.x - x) / Math.max(.95, z - point.z), -.75, .75) : 0;
  return { x, z, view, slope, widthScale: shotgunWidthScale(run), range: weaponRange(run, 'shotgun'), row: target?.row ?? 'lower',
    aimHeight: target ? enemyAimHeight(target) : .95 };
}

export function shotgunCrossSection(spread, distance) {
  return { x: spread.x + spread.slope * distance, z: spread.z - distance, halfWidth: shotgunHalfWidth(distance, spread.widthScale) };
}

export function grenadeLanding(run, heldSeconds) {
  const progress = clamp(heldSeconds / grenadeChargeTime, 0, 1);
  const z = depthPosition(run, run.view) - (grenadeMinThrow + (grenadeMaxThrow - grenadeMinThrow) * progress);
  const radius = stat(run, 'grenadeRadius');
  const closest = targetAt(run, 'grenade');
  const point = closest && positionInView(closest, run.view);
  const row = point && Math.hypot(point.x - run.x, point.z - z) <= radius ? closest.row : 'lower';
  return { x: run.x, z, row, view: run.view, radius };
}

export function grapplerAt(run, includeStaggered = false) {
  let nearest = null;
  let distance = Infinity;
  for (const enemy of run.enemies) {
    if (!enemy.breached || enemy.health <= 0 || enemy.blastFlight || isBurnStunned(enemy) || enemy.dizzyRemaining > 0 ||
      (!includeStaggered && enemy.stagger > 0)) continue;
    const dx = enemy.x - lateralPosition(run, enemy.view);
    const dz = enemy.z - depthPosition(run, enemy.view);
    const gap = Math.hypot(dx, dz);
    if (withinGrapple(enemy, dx, dz) && gap < distance) {
      nearest = enemy;
      distance = gap;
    }
  }
  return nearest;
}

function isInPunchRange(run, enemy) {
  if (!enemy.breached || enemy.health <= 0 || enemy.blastFlight || isBurnStunned(enemy) || enemy.dizzyRemaining > 0 || enemy.view !== run.view) return false;
  return withinGrapple(enemy, enemy.x - run.x, enemy.z - depthPosition(run, enemy.view));
}

export const canPunch = run => Boolean(grapplerAt(run)) || run.enemies.some(enemy => isInPunchRange(run, enemy));

export function shotAmmo(run) {
  return run.weapon === 'grenade' ? run.reserves.grenade : run.arsenal[run.weapon].ammo;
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
  if (!hasWeapon(run, weapon) || run.phase !== 'play' || run.reload > 0 || canPunch(run)) return false;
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
  run.reload = reloadTime(run);
  return true;
}

export function reloadTime(run) {
  const key = reloadUpgrades[run.weapon];
  return key ? stat(run, key) : ({ launcher: 1.9, flame: .9 })[run.weapon] ?? 0;
}

function movePlayer(run, dt, input) {
  const speed = stat(run, 'move');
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

export function enemyCredits(enemy, random = Math.random) {
  const [min, max] = monsters[enemy.type].credits;
  const base = min + Math.floor(random() * (max - min + 1));
  return Math.round(base * (enemy.creditPercent ?? 100) / 100);
}

export const enemySupply = enemy => enemy.supplyDrop
  ?? ({ runner: 'shotgun', brute: 'grenade' }[enemy.type] ?? 'beam');
const convertedDropCredits = 2;

export function canCollectUpgrade(run, key) {
  const upgrade = upgrades[key];
  return Boolean(upgrade && canBuyUpgrade(run, key) && run.levels[key] < (upgrade.fieldLimit ?? upgrade.max));
}

function damage(run, enemy, amount, push = 0, point = null, blast = null) {
  if (!enemy || enemy.health <= 0) return;
  enemy.health -= amount;
  if (enemy.hit === 0 || push || enemy.health <= 0) {
    const position = point ?? { x: enemy.x, y: enemyAimHeight(enemy), z: enemy.z + .18 };
    run.impacts.push({ ...position, view: enemy.view, age: 0, angle: enemy.id * 2.4 + run.time * 9 });
    if (run.impacts.length > 24) run.impacts.shift();
  }
  if (blast) {
    enemy.dizzyRemaining = 0;
    const { x, z } = positionInView(blast, enemy.view);
    const ahead = positionInView({ ...blast, z: blast.z - 1 }, enemy.view);
    const direct = Math.hypot(enemy.x - x, enemy.z - z) < .08;
    const dx = direct ? ahead.x - x : enemy.x - x;
    const dz = direct ? ahead.z - z : enemy.z - z;
    const length = Math.hypot(dx, dz);
    const dead = enemy.health <= 0;
    const distance = (dead ? 5.15 : 2.75) / Math.sqrt(monsters[enemy.type].scale);
    const launchX = dx / length * distance;
    const launchZ = dz / length * distance;
    enemy.blastFlight = {
      dx: dead ? launchX : clamp(enemy.x + launchX, Math.min(-4.5, enemy.x), Math.max(4.5, enemy.x)) - enemy.x,
      dz: dead ? launchZ : Math.min(launchZ, Math.max(0, depthPosition(run, enemy.view) - .7 - enemy.z)),
      height: dead ? 2.85 : 1.8,
      takeoff: (enemy.tableLift ?? 0) + enemyBlastHeight(enemy),
      duration: dead ? .94 : .72,
      age: 0,
    };
    enemy.hit = hitDuration;
    enemy.tableAction = null;
    enemy.tableLift = 0;
  } else if (enemy.hit === 0 || push) {
    enemy.hit = hitDuration;
    let pushedZ = enemy.z - (.22 + push) / monsters[enemy.type].scale;
    if (enemy.health > 0 && !enemy.breached) {
      for (const behind of run.enemies) {
        if (behind.health > 0 && !behind.breached && behind.view === enemy.view && behind.row === enemy.row
          && behind.z < enemy.z && Math.abs(behind.x - enemy.x) <= .52) {
          pushedZ = Math.max(pushedZ, Math.min(enemy.z, behind.z + .05));
        }
      }
    }
    enemy.z = pushedZ;
  }
  if (enemy.health <= 0) {
    const fall = { ...enemy, fall: 0, travel: run.travel };
    if (!blast && enemy.blastFlight) {
      fall.tableLift = (fall.tableLift ?? 0) + enemyBlastHeight(enemy);
      fall.blastFlight = null;
    }
    run.fallen.push(fall);
    run.combo++;
    run.comboTime = 2.25;
    run.pickups.push({
      x: clamp(enemy.x, -4, 4), z: depthPosition(run, enemy.view), view: enemy.view,
      credits: enemyCredits(enemy), supply: enemySupply(enemy), upgrade: enemy.drop,
    });
  }
}

export function collectWaveLoot(run) {
  if (run.phase !== 'collect' || !run.pickups.length) return false;
  const gains = new Map();
  let totalCredits = 0;
  const add = (id, label, amount) => gains.set(id, { id, label, amount: (gains.get(id)?.amount ?? 0) + amount });
  for (const pickup of run.pickups) {
    let credits = pickup.credits;
    if (run.ownedWeapons.has(pickup.supply)) {
      const supply = weapons[pickup.supply];
      run.reserves[pickup.supply] += supply.drop;
      add(pickup.supply, supply.supply, supply.drop);
    } else credits += convertedDropCredits;
    if (pickup.upgrade) {
      const upgrade = upgrades[pickup.upgrade];
      if (!canCollectUpgrade(run, pickup.upgrade)) credits += convertedDropCredits;
      else {
        run.levels[pickup.upgrade]++;
        const weapon = weapons[pickup.upgrade];
        const label = weapon ? `${weapon.name} ${upgrade.name}` : upgrade.name;
        add(`upgrade:${pickup.upgrade}`, label, 1);
      }
    }
    totalCredits += credits;
  }
  run.credits += totalCredits;
  run.earnedCredits += totalCredits;
  add('credits', 'CR', totalCredits);
  run.pickups = [];
  const amounts = Array.from(gains.values());
  run.collected = {
    gains: amounts,
    remaining: 2.2,
  };
  return true;
}

function fireProjectile(run, enemy) {
  const depth = playerDepth + run.depth;
  const aim = enemy ? { ...positionInView(enemy, run.view), y: enemyAimHeight(enemy) } : { x: run.x, z: depth - 10, y: 1.1 };
  const muzzleOffset = Math.min(.4, (depth - aim.z) / 2);
  const speed = stat(run, 'speed');
  const shot = {
    x: run.x, y: 1.2, z: depth - muzzleOffset, row: enemy?.row ?? 'lower', view: run.view,
    speed, power: stat(run, 'sidearm'), age: 0, time: (weaponRange(run) - muzzleOffset) / speed,
  };
  aimProjectile(shot, aim);
  run.shots.push(shot);
  run.arsenal[run.weapon].ammo--;
  run.recoil = .18;
}

function aimProjectile(shot, enemy) {
  const x = enemy.x - shot.x;
  const y = enemy.y - shot.y;
  const z = enemy.z - shot.z;
  const length = Math.hypot(x, y, z) || 1;
  shot.vx = x / length * shot.speed;
  shot.vy = y / length * shot.speed;
  shot.vz = z / length * shot.speed;
}

function advanceProjectiles(run, dt) {
  run.shots = run.shots.filter(shot => {
    const step = Math.min(shot.time, dt);
    shot.time -= dt;
    const nextZ = shot.z + shot.vz * step;
    let hit;
    let hitTime = 0;
    for (const enemy of run.enemies) {
      if (enemy.health <= 0 || enemy.row !== shot.row) continue;
      const current = positionInView(enemy, shot.view);
      const previous = positionInView({ x: enemy.previousX, z: enemy.previousZ, view: enemy.view }, shot.view);
      const before = shot.z - previous.z;
      const after = nextZ - current.z;
      if (before < 0 || after > 0) continue;
      const fraction = before === after ? 0 : before / (before - after);
      const hitFraction = fraction * step / dt;
      const xAtEnemy = shot.x + shot.vx * step * fraction;
      const enemyX = previous.x + (current.x - previous.x) * hitFraction;
      const monster = monsters[enemy.type];
      const contactTime = step * fraction;
      if (Math.abs(xAtEnemy - enemyX) <= (monster.hitWidth ?? .5 * monster.scale)
        && (!hit || contactTime < hitTime || (contactTime === hitTime && enemy.id < hit.id))) {
        hit = enemy;
        hitTime = contactTime;
      }
    }
    if (hit) {
      const impact = positionInView({ x: shot.x + shot.vx * hitTime, z: shot.z + shot.vz * hitTime, view: shot.view }, hit.view);
      damage(run, hit, shot.power, 0, { ...impact, y: shot.y + shot.vy * hitTime });
      return false;
    }
    shot.x += shot.vx * step;
    shot.y += shot.vy * step;
    shot.z = nextZ;
    shot.age += step;
    return shot.time > 0;
  });
}

function closeFight(run) {
  run.melee = punchDuration;
  const grappler = grapplerAt(run);
  const damagePerPunch = 24;
  for (const enemy of run.enemies) {
    if (enemy !== grappler && !isInPunchRange(run, enemy)) continue;
    enemy.stagger = punchStagger;
    damage(run, enemy, damagePerPunch);
    if (enemy === grappler) run.grappleShake = grappleShakeDuration;
  }
}

function beamFire(run, firing, enemy, dt) {
  if (!firing || run.overheated) {
    run.heat = Math.max(0, run.heat - dt * .63);
    if (run.heat === 0) run.overheated = false;
    return;
  }
  run.beam = enemy ?? { x: run.x, z: playerDepth + run.depth - weaponRange(run), row: 'lower', view: run.view };
  const beam = run.arsenal.beam;
  beam.ammo = Math.max(0, beam.ammo - dt * 2.5);
  const close = enemy && depthPosition(run, run.view) - positionInView(enemy, run.view).z < 4;
  if (!beam.cooldown) {
    damage(run, enemy, stat(run, 'beam'), close && !enemy.hit ? .42 : 0);
    beam.cooldown = 1 / stat(run, 'beamSpeed');
  }
  run.heat = Math.min(1, run.heat + dt * .67);
  if (run.heat === 1) run.overheated = true;
}

function fireShotgun(run, target) {
  const spread = shotgunSpread(run, target);
  const candidates = [];
  for (const enemy of run.enemies) {
    if (enemy.health <= 0 || enemy.row !== spread.row) continue;
    const position = positionInView(enemy, spread.view);
    const distance = spread.z - position.z;
    if (distance <= 0 || distance > spread.range) continue;
    const section = shotgunCrossSection(spread, distance);
    const monster = monsters[enemy.type];
    candidates.push({
      enemy, distance,
      offset: (position.x - section.x) / section.halfWidth,
      halfWidth: (monster.hitWidth ?? .7 * monster.scale) / section.halfWidth,
    });
  }
  candidates.sort((a, b) => a.distance - b.distance || a.enemy.id - b.enemy.id);

  const pelletCount = 9;
  const hits = new Map();
  const pellets = Array.from({ length: pelletCount }, (_, index) => {
    const center = 2 * index / (pelletCount - 1) - 1;
    const fraction = center === 0 ? 0 : clamp(center + (Math.random() - .5) * .16, -1, 1);
    const hit = candidates.find(candidate => Math.abs(fraction - candidate.offset) <= candidate.halfWidth);
    if (hit) hits.set(hit, (hits.get(hit) ?? 0) + 1);
    return { fraction, distance: hit?.distance ?? spread.range };
  });
  const powerPerPellet = 2 * stat(run, 'shotgun') / pelletCount;
  for (const [{ enemy, distance }, count] of hits) {
    enemy.attack = null;
    enemy.stagger = .62;
    damage(run, enemy, powerPerPellet * count * (1 - distance * .07), 1.15);
  }

  run.bursts.push({ weapon: 'shotgun', view: spread.view, age: 0, spread, pellets });
  run.arsenal.shotgun.ammo--;
  run.arsenal.shotgun.cooldown = shotgunFireInterval;
  run.recoil = .18;
}

function throwGrenade(run, landing) {
  const { view } = run;
  const { row, x, z, radius } = landing;
  run.bursts.push({ weapon: 'grenade', view, row, x, z, radius, age: 0 });
  run.reserves.grenade--;
  run.arsenal.grenade.cooldown = .95;
  run.recoil = .18;
  const power = stat(run, 'grenade');
  for (const enemy of run.enemies) {
    if (enemy.health <= 0 || enemy.row !== row) continue;
    const position = positionInView(enemy, view);
    if (Math.hypot(position.x - x, position.z - z) > radius) continue;
    enemy.attack = null;
    damage(run, enemy, power, 0, null, landing);
  }
  if (run.reserves.grenade === 0) run.weapon = 'sidearm';
}

export function launcherTargets(run, visibleIds) {
  const depth = playerDepth + run.depth;
  const range = stat(run, 'launcherRange');
  return run.enemies.filter(enemy => enemy.health > 0 && visibleIds?.has(enemy.id))
    .map(enemy => {
      const position = positionInView(enemy, run.view);
      return { enemy, gap: depth - position.z, distance: Math.hypot(position.x - run.x, depth - position.z) };
    })
    .filter(({ gap, distance }) => gap > 0 && distance <= range)
    .sort((a, b) => a.distance - b.distance || a.enemy.id - b.enemy.id)
    .slice(0, stat(run, 'launcherLocks')).map(({ enemy }) => enemy);
}

function fireLauncher(run, visibleIds) {
  const targets = launcherTargets(run, visibleIds);
  if (!targets.length) return;
  run.arsenal.launcher.ammo--;
  run.arsenal.launcher.cooldown = .7;
  run.recoil = .18;
  for (const enemy of targets) {
    run.missiles.push({ id: enemy.id, enemy, x: run.x, z: playerDepth + run.depth - .45, view: run.view,
      age: 0, duration: .36, power: stat(run, 'launcher') });
  }
}

function advanceMissiles(run, dt) {
  run.missiles = run.missiles.filter(missile => {
    missile.age += dt;
    if (missile.age < missile.duration) return true;
    damage(run, missile.enemy, missile.power, .75);
    return false;
  });
}

function flameFire(run, firing, dt) {
  if (!firing) return;
  const angle = Math.sin(run.time * 9) * stat(run, 'flameSweep') * Math.PI / 360;
  const range = stat(run, 'flameRange');
  const depth = playerDepth + run.depth;
  const stock = run.arsenal.flame;
  const burnTime = Math.min(dt, stock.ammo / 3.5);
  const power = stat(run, 'flame');
  stock.ammo = Math.max(0, stock.ammo - burnTime * 3.5);
  run.flame = { angle, range };
  for (const enemy of run.enemies) {
    if (enemy.health <= 0 || enemy.row !== 'lower') continue;
    const point = positionInView(enemy, run.view);
    const dx = point.x - run.x, dz = depth - point.z;
    if (dz > 0 && Math.hypot(dx, dz) <= range && Math.abs(Math.atan2(dx, dz) - angle) <= .42) {
      damage(run, enemy, power * burnTime);
      enemy.burnRemaining = flameBurnDuration;
      enemy.burnDamagePerSecond = power * flameBurnDamageRatio;
      enemy.attack = null;
    }
  }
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
      if (!run.hurt) hurtPlayer(run, 18, shot.view);
      return false;
    }
    return shot.remaining > 0;
  });
}

function hurtPlayer(run, amount, view, grab = false) {
  run.life -= amount;
  run.hurt = Math.max(run.hurt, grab ? .68 : .85);
  run.combo = 0;
  if (view !== undefined) run.playerHit = { view, remaining: playerHitDuration };
}

function navigateTable(run, enemy, goalX, nextZ, reach, dt) {
  if (enemy.row !== 'lower' || run.stage >= dockStart) return false;
  if (!enemy.tableAction && nextZ > enemy.z) {
    const table = tablesFor(run.stage, run.moved, enemy.view).find(table => reach > table.back
      && nextZ >= table.back - .68 && enemy.z < table.front + .24
      && Math.min(Math.abs(enemy.x - table.x), Math.abs(goalX - table.x)) < table.halfWidth + .25);
    if (table) {
      const vault = (enemy.type === 'walker' || enemy.type === 'runner') && reach >= table.front + .45
        && enemy.z < table.back && Math.abs(enemy.x - table.x) <= table.halfWidth + .1;
      const side = enemy.x < table.x ? -1 : 1;
      enemy.tableAction = {
        vault, table, start: enemy.z, sideX: table.x + side * (table.halfWidth + .44),
        end: table.front + (vault ? .45 : .3),
      };
    }
  }
  const action = enemy.tableAction;
  if (!action) return false;
  if (action.vault) {
    enemy.z = Math.min(nextZ, action.end);
    const ascent = clamp((enemy.z - action.start) / Math.max(.08, action.table.back - action.start), 0, 1);
    const descent = clamp((action.end - enemy.z) / (action.end - action.table.front), 0, 1);
    const progress = clamp((enemy.z - action.start) / (action.end - action.start), 0, 1);
    enemy.tableLift = action.table.height * Math.min(ascent, descent)
      + Math.sin(progress * Math.PI) * (enemy.type === 'runner' ? .19 : .045);
    if (enemy.z >= action.end) {
      enemy.tableAction = null;
      enemy.tableLift = 0;
    }
  } else {
    enemy.x += clamp(action.sideX - enemy.x, -dt * 2, dt * 2);
    if (Math.abs(enemy.x - action.sideX) < .05) {
      enemy.z = nextZ;
      if (enemy.z >= action.end || enemy.z >= reach) {
        if (enemy.z < action.end) enemy.lane = action.sideX;
        enemy.tableAction = null;
      }
    }
  }
  return true;
}

function updateEnemies(run, dt) {
  let warnings = run.enemies.filter(enemy => enemy.attack).length;
  let grabPressure = 0;
  let grabber = null;
  for (const enemy of run.enemies) {
    const type = monsters[enemy.type];
    enemy.previousX = enemy.x;
    enemy.previousZ = enemy.z;
    enemy.age += dt;
    enemy.hit = Math.max(0, enemy.hit - dt);
    enemy.stagger = Math.max(0, (enemy.stagger ?? 0) - dt);
    const dazed = enemy.dizzyRemaining > 0;
    if (dazed) enemy.dizzyRemaining = Math.max(0, enemy.dizzyRemaining - dt);
    const burnStunned = isBurnStunned(enemy);
    if (enemy.burnRemaining > 0) {
      const elapsed = Math.min(dt, enemy.burnRemaining);
      enemy.burnRemaining -= elapsed;
      const loss = enemy.burnDamagePerSecond * elapsed;
      if (loss >= enemy.health) {
        damage(run, enemy, loss);
        continue;
      }
      enemy.health -= loss;
    }
    if (enemy.blastFlight || dazed || burnStunned) continue;
    if (enemy.breached) {
      const limits = grappleProfile(enemy);
      const playerX = lateralPosition(run, enemy.view);
      const gap = depthPosition(run, enemy.view) - enemy.z;
      if (!enemy.stagger) {
        enemy.x += clamp(playerX - enemy.x, -dt * 1.65, dt * 1.65);
        enemy.z += clamp(gap - limits.settle, -dt * 1.4, dt * 1.4);
      } else enemy.z -= dt * 1.05;
      if (!enemy.stagger && withinGrapple(enemy, playerX - enemy.x, gap)) {
        const pressure = enemy.type === 'brute' ? 19 : 13;
        if (pressure > grabPressure) {
          grabPressure = pressure;
          grabber = enemy;
        }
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
        hurtPlayer(run, 25, enemy.view);
      }
      enemy.attack = null;
      enemy.recovery = sniper ? .95 : 1.25;
      continue;
    }
    const playerZ = depthPosition(run, enemy.view);
    const reach = type.ranged ? type.reach ?? enemy.z : playerZ - grappleProfile(enemy).line;
    if (type.speed) {
      const goalX = enemy.lane + Math.sin(enemy.age * (enemy.type === 'runner' ? 2.1 : 1.15) + enemy.id) * .56;
      const nextZ = enemy.z < reach ? Math.min(reach, enemy.z + type.speed * (1 + run.stage * .08) * dt) : enemy.z;
      if (!navigateTable(run, enemy, goalX, nextZ, reach, dt)) {
        enemy.x += clamp(goalX - enemy.x, -dt * 1.6, dt * 1.6);
        enemy.z = nextZ;
      }
    }
    enemy.recovery = Math.max(0, enemy.recovery - dt);
    if (!type.ranged && !enemy.tableAction && enemy.z >= reach) enemy.breached = true;
    if (type.ranged && (enemy.view === run.view || enemy.type === 'sniper') && enemy.z >= reach && !enemy.recovery && warnings < 2) {
      enemy.attack = { x: lateralPosition(run, enemy.view), z: depthPosition(run, enemy.view), remaining: type.warning };
      warnings++;
    }
  }
  if (grabber) hurtPlayer(run, dt * grabPressure, run.grabSource === grabber.id ? undefined : grabber.view, true);
  run.grabSource = grabber?.id ?? null;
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
  run.flame = null;

  if (run.phase === 'collect') {
    if (!run.pickups.length) completeStage(run);
    return;
  }
  if (reloading) {
    run.moving = false;
    run.gait = 0;
  } else movePlayer(run, dt, input);

  if (input.fight && !run.melee && canPunch(run)) closeFight(run);
  run.enemies = run.enemies.filter(enemy => enemy.health > 0);
  advanceSniperShots(run, dt);
  updateEnemies(run, dt);
  advanceProjectiles(run, dt);
  advanceMissiles(run, dt);
  const firing = input.fire && shotAmmo(run) > 0 && !reloading && !run.melee && !canPunch(run);
  const enemy = firing ? targetAt(run, run.weapon, input.visibleIds) : null;
  beamFire(run, run.weapon === 'beam' && firing, enemy, dt);
  if (run.weapon === 'sidearm' && firing && !stock.cooldown) {
    fireProjectile(run, enemy);
    stock.cooldown = .31;
  } else if (firing && !stock.cooldown && run.weapon === 'shotgun') {
    fireShotgun(run, enemy);
  } else if (firing && !stock.cooldown && run.weapon === 'launcher' && input.attackPressed) {
    fireLauncher(run, input.visibleIds);
  }
  flameFire(run, firing && run.weapon === 'flame', dt);
  if (input.grenadeLanding && run.reserves.grenade > 0 && !run.arsenal.grenade.cooldown && !reloading && !run.melee && !canPunch(run)) {
    throwGrenade(run, input.grenadeLanding);
  }

  run.enemies = run.enemies.filter(enemy => enemy.health > 0);
  if (run.life <= 0) run.phase = 'over';
  else if (run.enemies.length === 0 || (!isLab(run.stage) && !run.moved && run.enemies.length === 1
    && !run.enemies[0].attack && !run.enemies[0].breached && !run.enemies[0].drop
    && !(run.enemies[0].burnRemaining > 0)
    && !(run.enemies[0].dizzyRemaining > 0) && !run.enemies[0].blastFlight
    && !run.enemies[0].supplyDrop
    && run.enemies[0].type !== 'sniper' && !run.reload)) {
    run.shots = [];
    run.missiles = [];
    run.sniperShots = [];
    run.phase = 'collect';
    if (!run.pickups.length) completeStage(run);
  }
}
