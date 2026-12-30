import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceRun, advanceVisuals, collectWaveLoot, completeStage, createRun, finishRoute, grenadeDazeDuration, isLab, isShip, labFloor, labLiftHeight, labLiftStage, labLiftZ,
  labStart, labWalk, playerDepth, routeDistance, stageOffset, stages, startNextStage, targetAt, upgradeValue,
} from '../src/games/game-zombie-city/rules.js';

test('the ship ends at a checkpoint and equipment carries into the lab', () => {
  const run = createRun(240, { shotgun: 3 }, ['shotgun'], labStart - 1);
  run.phase = 'collect';
  run.moved = true;
  run.enemies = [];
  run.weapon = 'shotgun';
  run.arsenal.shotgun.ammo = 1;
  run.reserves.shotgun = 4;
  run.levels.shotgun = 4;
  assert.equal(isShip(run.stage), true);
  assert.ok(completeStage(run));
  assert.equal(run.phase, 'exit');
  run.phase = 'checkpoint';
  assert.ok(startNextStage(run));
  assert.equal(run.stage, labStart);
  assert.equal(isShip(run.stage), false);
  assert.equal(isLab(run.stage), true);
  assert.equal(run.weapon, 'shotgun');
  assert.equal(run.arsenal.shotgun.ammo, 1);
  assert.equal(run.reserves.shotgun, 4);
  assert.equal(run.credits, 240);
  assert.equal(run.levels.shotgun, 4);
});

test('eight lab waves alternate with movement and only the final wave starts the ending', () => {
  const run = createRun(0, {}, [], labStart);
  const waveSizes = [3, 7, 3, 7, 3, 8, 4, 16];
  for (const [index, count] of waveSizes.entries()) {
    const lastWave = index === waveSizes.length - 1;
    assert.equal(run.enemies.length, count);
    if (lastWave) {
      const countsByView = [0, 1, 2, 3].map(view => run.enemies.filter(enemy => enemy.view === view).length);
      assert.deepEqual(countsByView, [6, 4, 3, 3]);
    }
    run.enemies = [];
    advanceRun(run, .01, { active: true });
    if (lastWave) {
      assert.equal(run.stage, stages.length - 1);
      assert.equal(run.phase, 'exit');
      assert.equal(startNextStage(run), false);
    } else if (index % 2 === 0) {
      assert.equal(run.phase, 'route');
      assert.ok(finishRoute(run));
    } else {
      assert.equal(run.phase, 'traverse');
      assert.ok(startNextStage(run));
    }
    const time = run.time;
    advanceRun(run, 1, { active: false });
    assert.equal(run.time, time);
  }
});

test('the last lab enemy must be defeated and fuel pickups can be collected', () => {
  const run = createRun(0, {}, ['flame'], labStart);
  run.enemies = [run.enemies[1]];
  advanceRun(run, .01, { active: true });
  assert.equal(run.phase, 'play');
  assert.equal(run.enemies.length, 1);

  run.phase = 'collect';
  run.pickups = [{ credits: 6, supply: 'flame' }];
  const reserve = run.reserves.flame;
  assert.ok(collectWaveLoot(run));
  assert.equal(run.reserves.flame, reserve + 2);
  assert.equal(run.credits, 6);
  assert.equal(completeStage(run), false);
  advanceVisuals(run, run.collected.remaining / 2);
  assert.equal(completeStage(run), false);
  advanceVisuals(run, run.collected.remaining);
  assert.equal(completeStage(run), true);
});

test('loot converts each unowned weapon drop into two credits', () => {
  const run = createRun(30, { sidearm: 3 }, ['grenade']);
  run.phase = 'collect';
  run.pickups = [
    { credits: 6, supply: 'beam', upgrade: 'shotgun' },
    { credits: 7, supply: 'grenade', upgrade: 'grenade' },
    { credits: 8, supply: 'beam', upgrade: 'speed' },
    { credits: 9, supply: 'grenade', upgrade: 'sidearm' },
  ];
  const grenadeReserve = run.reserves.grenade;
  assert.ok(collectWaveLoot(run));
  assert.equal(run.earnedCredits, 38);
  assert.equal(run.credits, 68);
  assert.equal(run.reserves.beam, 0);
  assert.equal(run.reserves.grenade, grenadeReserve + 2);
  assert.equal(run.levels.shotgun, 0);
  assert.equal(run.levels.grenade, 1);
  assert.equal(run.levels.speed, 1);
  assert.equal(run.levels.sidearm, 3);
  assert.deepEqual(run.collected.gains.map(gain => gain.id), ['grenade', 'upgrade:grenade', 'upgrade:speed', 'credits']);
});

test('winding paths meet the combat positions and the lift joins two floors', () => {
  for (let stage = labStart; stage < stages.length; stage++) {
    for (const traversing of [false, true]) {
      if (traversing && stage === stages.length - 1) continue;
      const { duration, points, y } = labWalk(stage, traversing);
      const start = playerDepth - stageOffset(stage);
      const secondWave = start - routeDistance(stage);
      assert.deepEqual(points[0], [0, traversing ? secondWave : start]);
      assert.deepEqual(points.at(-1), [0, traversing ? playerDepth - stageOffset(stage + 1) : secondWave]);
      assert.ok(points.some(([x]) => Math.abs(x) >= 3));
      assert.ok(duration >= 3);
      assert.equal(y, labFloor(stage));
    }
  }
  const { points } = labWalk(labLiftStage, true);
  assert.ok(points[0][1] > labLiftZ && points.at(-1)[1] < labLiftZ);
  assert.equal(labFloor(labLiftStage + 1) - labFloor(labLiftStage), labLiftHeight);
});

test('incoming shots record their direction and the reaction ends in visual time', () => {
  const run = createRun();
  run.view = 2;
  run.sniperShots = [{ view: 3, x: 0, y: 1, z: playerDepth - .4, vx: 0, vy: 0, vz: 4, remaining: 1 }];
  advanceRun(run, .02, { active: true });
  assert.equal(run.life, 82);
  assert.equal(run.playerHit.view, 3);
  advanceVisuals(run, .4);
  assert.equal(run.playerHit, null);
  assert.equal(run.life, 82);
});

test('a confirmed punch to a grappler starts a short shake', () => {
  const run = createRun();
  const [enemy] = run.enemies;
  Object.assign(enemy, { view: 0, x: 0, z: playerDepth - .5, breached: true });
  run.enemies = [enemy];
  advanceRun(run, .02, { active: true });
  const grabbed = run.playerHit;
  assert.equal(grabbed.view, 0);
  advanceRun(run, .02, { active: true });
  assert.equal(run.playerHit, grabbed);
  const health = enemy.health;
  advanceRun(run, .02, { active: true, fight: true });
  assert.equal(enemy.health, health - 24);
  assert.ok(run.grappleShake > 0);
  advanceVisuals(run, .2);
  assert.equal(run.grappleShake, 0);
});

test('the containment sniper can be targeted from a perch in front of the partition', () => {
  const stage = stages.length - 1;
  const run = createRun(0, {}, [], stage);
  run.enemies = [];
  advanceRun(run, .01, { active: true });
  assert.ok(finishRoute(run));

  const sniper = run.enemies.find(enemy => enemy.type === 'sniper');
  const perchZ = sniper.z - run.travel - stageOffset(stage);
  const doorZ = -stageOffset(stage) - routeDistance(stage) - 2;
  assert.ok(perchZ > doorZ + .75);
  assert.ok(sniper.z < playerDepth);
  run.x = sniper.x;
  assert.equal(targetAt(run), sniper);
});

test('shotgun damage increases with pellet hits and reaches twice its base at point blank', () => {
  function fire(distance) {
    const run = createRun(0, {}, ['shotgun'], labStart);
    run.weapon = 'shotgun';
    const [enemy] = run.enemies;
    Object.assign(enemy, { type: 'sniper', row: 'lower', x: 0, view: 0, z: playerDepth - distance, health: 300 });
    run.enemies = [enemy];
    advanceRun(run, .01, { active: true, fire: true });
    assert.equal(run.arsenal.shotgun.ammo, 1);
    const [{ pellets }] = run.bursts;
    assert.equal(pellets.length, 9);
    return { damage: 300 - enemy.health, hits: pellets.filter(pellet => pellet.distance < 3.2).length };
  }

  const close = fire(.05);
  const far = fire(3.1);
  assert.equal(close.hits, 9);
  assert.ok(Math.abs(close.damage - 2 * upgradeValue('shotgun', 0) * (1 - .05 * .07)) < 1e-9);
  assert.ok(far.hits > 0 && far.hits < close.hits);
  assert.ok(far.damage > 0 && far.damage < close.damage);
  assert.deepEqual(fire(3.3), { damage: 0, hits: 0 });
});

test('a grenade survivor is dazed after landing and resumes movement after the daze', () => {
  const run = createRun(0, {}, ['grenade'], labStart);
  const [survivor, defeated] = run.enemies;
  const z = playerDepth - 3;
  Object.assign(survivor, { x: -.6, lane: -.6, z, view: 0, health: 120 });
  Object.assign(defeated, { x: .6, lane: .6, z, view: 0, health: 50 });
  run.enemies = [survivor, defeated];
  advanceRun(run, .01, { active: true, grenadeLanding: { x: 0, z, row: 'lower', view: 0, radius: 2 } });
  assert.ok(survivor.blastFlight);
  assert.equal(survivor.dizzyRemaining, 0);
  assert.deepEqual(run.enemies, [survivor]);
  advanceVisuals(run, .72);
  assert.equal(survivor.blastFlight, null);
  assert.equal(survivor.dizzyRemaining, grenadeDazeDuration);
  assert.equal(defeated.dizzyRemaining, 0);
  const landedZ = survivor.z;
  advanceVisuals(run, .1);
  assert.equal(survivor.dizzyRemaining, grenadeDazeDuration);
  advanceRun(run, grenadeDazeDuration, { active: true });
  assert.equal(survivor.z, landedZ);
  assert.equal(survivor.dizzyRemaining, 0);
  advanceRun(run, .05, { active: true });
  assert.ok(survivor.z > landedZ);
});

test('burning pauses with combat and keeps dealing damage after the enemy can move again', () => {
  const run = createRun(0, {}, ['flame'], labStart);
  run.weapon = 'flame';
  const [enemy] = run.enemies;
  Object.assign(enemy, { x: 0, lane: 0, z: playerDepth - 2, view: 0 });
  advanceRun(run, .02, { active: true, fire: true });
  const { health, burnRemaining, z } = enemy;
  assert.equal(burnRemaining, 1.6);
  advanceVisuals(run, .25);
  assert.equal(enemy.burnRemaining, burnRemaining);
  assert.equal(enemy.health, health);
  advanceRun(run, .25, { active: true });
  assert.equal(enemy.health, health - 6);
  assert.equal(enemy.z, z);
  advanceRun(run, .84, { active: true });
  assert.equal(enemy.z, z);
  advanceRun(run, .02, { active: true });
  advanceRun(run, .04, { active: true });
  assert.ok(enemy.z > z);
  assert.ok(enemy.burnRemaining > 0);
  assert.ok(Math.abs(enemy.health - (health - 24 * 1.15)) < 1e-9);
  advanceRun(run, .5, { active: true });
  assert.equal(enemy.burnRemaining, 0);
  assert.ok(Math.abs(enemy.health - (health - 24 * 1.6)) < 1e-9);
});
