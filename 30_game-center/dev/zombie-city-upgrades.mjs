import {
  advancedUnlockLevel, advanceVisuals, buyUpgrade, buyWeapon, canBuyUpgrade, collectWaveLoot, completeStage, createRun, enemyCredits, enemySupply, finishRoute, initialCredits,
  isLab, monsters, priceOf, stages, startNextStage, upgradeBranches, upgradeValue, upgrades, weapons,
} from '../src/games/game-zombie-city/rules.js';

function playWaves(run, waveLimit, random, leaveOneBehind = true) {
  for (let wave = 1; wave <= waveLimit; wave++) {
    const defeated = [...run.enemies];
    if (!run.moved && !isLab(run.stage) && leaveOneBehind) {
      const survivor = defeated.findIndex(enemy => !enemy.drop && !enemy.supplyDrop && enemy.type === 'walker');
      if (survivor >= 0) defeated.splice(survivor, 1);
    }
    run.pickups = defeated.map(enemy => ({
      credits: enemyCredits(enemy, random),
      supply: enemySupply(enemy),
      upgrade: enemy.drop,
    }));
    run.enemies = [];
    run.phase = 'collect';
    collectWaveLoot(run);
    if (wave === waveLimit) break;
    if (run.collected) advanceVisuals(run, run.collected.remaining);
    if (!completeStage(run)) throw new Error(`Unable to finish wave ${wave}`);
    if (finishRoute(run)) continue;
    if (run.phase === 'exit') run.phase = 'checkpoint';
    if (!startNextStage(run)) throw new Error(`Unable to start after wave ${wave}`);
  }
  return run.earnedCredits;
}

const routes = [
  ['Two waves', 2], ['Supermarket', 6], ['Through the port', 12], ['Through the ship', 18], ['Full clear', stages.length * 2],
];
const trials = 128;
function sample(measure) {
  return Array.from({ length: trials }, (_, trial) => {
    let state = trial + 1;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    return measure(random);
  }).sort((a, b) => a - b);
}

const percentile = (values, fraction) => values[Math.ceil(fraction * values.length) - 1];
const incomeRange = (waves, leaveOneBehind) => {
  const values = sample(random => playWaves(createRun(), waves, random, leaveOneBehind));
  return `${percentile(values, .1)}-${percentile(values, .9)}`;
};

console.table(routes.map(([route, waves]) => ({
  route, waves, 'CR P10-P90 with escapes': incomeRange(waves, true),
  'CR P10-P90 without escapes': incomeRange(waves, false),
})));

const pricingRun = createRun();
console.table(Array.from({ length: upgrades.sidearm.max + 1 }, (_, level) => {
  const damage = upgradeValue('sidearm', level);
  if (level) pricingRun.purchasedLevels.sidearm = level - 1;
  return {
    level, damage,
    'Walker shots': Math.ceil(monsters.walker.health / damage),
    'Runner shots': Math.ceil(monsters.runner.health / damage),
    'Price CR': level ? priceOf(pricingRun, 'sidearm') : 0,
  };
}));

function totalPrice(key, level) {
  const run = createRun();
  let total = 0;
  while (run.purchasedLevels[key] < level) {
    total += priceOf(run, key);
    run.purchasedLevels[key]++;
  }
  return total;
}

function unlockLevels(weapon) {
  const run = createRun();
  const keys = [...upgradeBranches[weapon].keys];
  for (let level = 0; level < advancedUnlockLevel; level++) {
    const available = keys.filter(key => priceOf(run, key) !== null);
    available.sort((a, b) => priceOf(run, a) - priceOf(run, b));
    run.purchasedLevels[available[0]]++;
  }
  return Object.fromEntries(keys.map(key => [key, run.purchasedLevels[key]]));
}

console.table(Object.entries(weapons).map(([key, weapon]) => {
  const upgradesTotal = upgradeBranches[key].keys.reduce((sum, stat) => sum + totalPrice(stat, upgrades[stat].max), 0);
  const purchasePrice = weapon.price ?? 0;
  const requirements = weapon.requires ? unlockLevels(weapon.requires) : {};
  const unlockCost = Object.entries(requirements).reduce((sum, [stat, level]) => sum + totalPrice(stat, level), 0)
    + (weapon.requires ? weapons[weapon.requires].price ?? 0 : 0);
  return {
    weapon: weapon.name,
    'Upgrade CR': upgradesTotal,
    'Purchase CR': purchasePrice,
    'Prerequisite CR': unlockCost,
    'Max from new game CR': upgradesTotal + purchasePrice + unlockCost,
  };
}));

const laserUnlock = unlockLevels('flame');
const goals = [
  ['MOVE 20', { move: 20 }],
  ['HP 50', { health: 50 }],
  ['HANDGUN 40', Object.fromEntries(upgradeBranches.sidearm.keys.map(key => [key, upgrades[key].max]))],
  ['MISSILE UNLOCK', unlockLevels('shotgun')],
  ['LASER UNLOCK', laserUnlock],
  ['LASER DAMAGE 10', { ...laserUnlock, beam: 10 }],
  ['All upgrades', Object.fromEntries(Object.entries(upgrades).map(([key, upgrade]) => [key, upgrade.max]))],
];
const unlocksFor = levels => Object.keys(weapons).filter(key => weapons[key].price
  && upgradeBranches[key].keys.some(stat => Object.hasOwn(levels, stat)));
console.table(goals.map(([goal, levels]) => ({
  goal, 'Total CR incl. unlocks': Object.entries(levels).reduce((total, [key, level]) => total + totalPrice(key, level), 0)
    + unlocksFor(levels).reduce((total, key) => total + weapons[key].price, 0),
})));

function simulate(waves, levels, random, roundLimit = 80) {
  let run = createRun(initialCredits);
  const keys = Object.keys(levels);
  const requiredWeapons = unlocksFor(levels);
  for (let runNumber = 1; runNumber <= roundLimit; runNumber++) {
    run.phase = 'prep';
    for (const key of requiredWeapons) buyWeapon(run, key);
    while (requiredWeapons.every(key => run.ownedWeapons.has(key))) {
      const candidates = keys.filter(key => canBuyUpgrade(run, key) && run.purchasedLevels[key] < levels[key]
        && priceOf(run, key) <= run.credits);
      if (!candidates.length) break;
      candidates.sort((a, b) => run.purchasedLevels[a] / levels[a] - run.purchasedLevels[b] / levels[b]
        || priceOf(run, a) - priceOf(run, b));
      if (!buyUpgrade(run, candidates[0])) throw new Error('Upgrade unexpectedly unavailable');
    }
    if (keys.every(key => run.purchasedLevels[key] === levels[key])) return runNumber;
    playWaves(run, waves, random);
    run = createRun(run.credits, run.purchasedLevels, [...run.ownedWeapons]);
  }
  return Infinity;
}
console.table(routes.map(([route, waves]) => ({
  route,
  ...Object.fromEntries(goals.map(([goal, levels]) => {
    const results = sample(random => simulate(waves, levels, random));
    const median = percentile(results, .5);
    return [goal, Number.isFinite(median) ? median : 'Not reached in 80'];
  })),
})));

function affordAfter(waves, price, random) {
  let credits = initialCredits;
  let clears = 0;
  while (credits < price) {
    credits = playWaves(createRun(credits), waves, random) + credits;
    clears++;
  }
  return clears;
}

const purchasable = Object.entries(weapons).filter(([, weapon]) => weapon.price);
console.table(routes.slice(0, 3).map(([route, waves]) => ({
  route,
  ...Object.fromEntries(purchasable.map(([, weapon]) => [
    weapon.name, percentile(sample(random => affordAfter(waves, weapon.price, random)), .5),
  ])),
})));
