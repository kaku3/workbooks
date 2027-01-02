import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, aimAssist, aimPower, animalPose, animalView, beginCharge, chargePower, collection, comboCount, createRun, displayedScore, herdFor, isOverSand, levelProgress, MUZZLE, PATROL_LEFT, priorCollectionFloor, priorLevelForScore, ROUND_TIME, SCORE_ARRIVAL, selectWeapon, shoot, weakPoint, WIDTH } from '../src/games/game-sheep-in-the-desert/rules.js';

function fireAt(kind, dx, dy, { dir = 1, missing = false, weapon = 'horn', compactAim = false, sampler } = {}) {
  const run = createRun({ total: 8500, weapon });
  const target = { kind, x: PATROL_LEFT + 35, y: 215, dir, scale: 1, gait: 0, speed: 0, stop: 0, missing };
  const aim = { x: target.x + dir * dx, y: target.y + dy };
  run.targets = [target];
  run.sampleTarget = sampler;
  const sounds = [];
  run.onSound = name => sounds.push(name);
  run.reduced = true;
  beginCharge(run, 0);
  shoot(run, aim, aimPower(aim) * run.chargeTime * 1000, { compactAim });
  advance(run, run.shots[0].duration);
  return { run, target, sounds };
}

test('horns hit visible extremities in either direction and miss empty gaps', () => {
  assert.equal(fireAt('sheep', -36, -2).target.contact.anchor, 'body');
  assert.equal(fireAt('sheep', -17, 31).target.contact.anchor, 0);
  assert.equal(fireAt('sheep', 18, 31, { dir: -1 }).target.contact.anchor, 3);
  assert.equal(fireAt('giraffe', 16, -68).target.contact.anchor, 'head');
  assert.equal(fireAt('giraffe', 19, -39).target.contact.anchor, 'body');
  assert.equal(fireAt('giraffe', -34, 48, { missing: true }).target.contact.anchor, 0);
  assert.equal(fireAt('elephant', 57, 7).target.contact.anchor, 'head');
  assert.equal(fireAt('elephant', -55, -2, { missing: true }).target.contact.anchor, 'body');
  assert.equal(fireAt('elephant', 57, 7, { missing: true }).run.score, 0);
  assert.equal(fireAt('sheep', 0, 31).run.score, 0);
  assert.equal(fireAt('sheep', 23, -11).run.score, 100);
});

test('a horn on a leg retains its local position as the happy animal runs', () => {
  const { run, target } = fireAt('elephant', 21, 29, { missing: true });
  assert.equal(target.part, 'horn');
  assert.equal(target.happy, true);
  assert.equal(target.contact.anchor, 3);
  const contact = { ...target.contact };
  const x = target.x;
  run.reduced = false;
  target.speed = 32;
  advance(run, .04);
  assert.equal(target.x, x);
  advance(run, .17);
  assert(target.x > x + 7);
  assert.notEqual(animalPose(target).legs[3].angle, 0);
  assert.deepEqual(target.contact, contact);
});

test('only a precise hit on the sheep head fits the horn naturally', () => {
  const precise = fireAt('sheep', 23, -11);
  assert.equal(precise.target.fittedHorn, true);
  assert(!precise.run.effects.some(effect => effect.type === 'ground'));
  assert.equal(fireAt('sheep', -17, 31).target.fittedHorn, false);
  assert.equal(fireAt('elephant', 23, -11).target.fittedHorn, false);
});

test('restoring a neck or trunk leaves later arrivals without those parts', () => {
  const herd = herdFor(8500);
  const giraffe = fireAt('giraffe', 23, -11, { missing: true, weapon: 'neck' });
  const elephant = fireAt('elephant', 23, -11, { missing: true, weapon: 'trunk' });
  assert.equal(giraffe.target.part, 'neck');
  assert.equal(animalPose(giraffe.target, true).restoredNeck, true);
  assert.equal(elephant.target.part, 'trunk');
  for (const { run, target } of [giraffe, elephant]) {
    const arrivals = [];
    let departing = target;
    for (let step = 0; step < herd.length; step++) {
      departing.hit = departing.happy = true;
      departing.entering = false;
      departing.x = WIDTH + 70;
      advance(run, .01);
      assert(!run.targets.includes(departing));
      departing = run.targets[0];
      arrivals.push(departing);
    }
    for (const kind of ['giraffe', 'elephant']) assert(arrivals.some(entry => entry.kind === kind));
    assert(arrivals.filter(entry => entry.kind !== 'sheep').every(entry => entry.missing && entry.part === null));
  }
});

test('a neckless giraffe has no face to hit and reveals it when the neck is restored', () => {
  const miss = fireAt('giraffe', 39, -12, { missing: true });
  assert.equal(miss.run.score, 0);
  assert.equal(animalPose(miss.target, true).headVisible, false);
  const wrongPart = fireAt('giraffe', 17, -15, { missing: true });
  assert.equal(wrongPart.target.contact.anchor, 'body');
  assert.equal(animalPose(wrongPart.target, true).headVisible, false);
  const restored = fireAt('giraffe', 17, -15, { missing: true, weapon: 'neck' });
  assert.equal(restored.run.perfectHits, 1);
  assert.equal(animalPose(restored.target, true).headVisible, true);
});

test('a miss finishes its descent and leaves a temporary grounded horn', () => {
  const { run, sounds } = fireAt('sheep', 0, 31);
  assert.equal(run.shots.length, 0);
  const ground = run.effects.find(effect => effect.type === 'ground');
  assert(ground.groundY > ground.y);
  assert.equal(ground.landsOnSand, true);
  assert.equal(ground.age, 0);
  assert.deepEqual(sounds, []);
  advance(run, .6);
  assert(run.effects.includes(ground));
  advance(run, .4);
  assert(!run.effects.includes(ground));
  assert.deepEqual(sounds, ['sand']);
});

test('shots beyond the visible ridge fade quickly without a sand landing', () => {
  assert.equal(isOverSand(115, 146), false);
  assert.equal(isOverSand(115, 147), true);
  assert.equal(isOverSand(0, 170), false);
  assert.equal(isOverSand(360, 290), true);

  const run = createRun();
  run.targets = [];
  const sounds = [];
  run.onSound = name => sounds.push(name);
  const aim = { x: 430, y: 55 };
  beginCharge(run, 0);
  shoot(run, aim, aimPower(aim) * run.chargeTime * 1000);
  advance(run, .5);
  const fallout = run.effects.find(effect => effect.type === 'ground');
  assert.equal(fallout.landsOnSand, false);
  assert(fallout.duration < .4);
  advance(run, .4);
  assert.deepEqual(sounds, []);
});

test('the round can end while a shot is visible, but it can no longer score', () => {
  const run = createRun();
  run.elapsed = ROUND_TIME - .02;
  const aim = { x: 410, y: 215 };
  beginCharge(run, 0);
  shoot(run, aim, aimPower(aim) * run.chargeTime * 1000);
  advance(run, .03);
  assert.equal(run.done, true);
  assert.equal(run.shots.length, 1);
  advance(run, .4);
  assert.equal(run.shots.length, 0);
  assert.equal(run.score, 0);
  assert(run.effects.some(effect => effect.type === 'ground'));
});

test('impact quality changes the effect at the contact point and the perfect hit stop', () => {
  const perfect = fireAt('sheep', 23, -11);
  const hoof = fireAt('sheep', -17, 31);
  assert.deepEqual(perfect.sounds, ['perfect']);
  assert.deepEqual(hoof.sounds, ['hoof']);
  assert.deepEqual(fireAt('sheep', -36, -2).sounds, ['body']);
  const perfectImpact = perfect.run.effects.find(effect => effect.type === 'impact');
  const hoofImpact = hoof.run.effects.find(effect => effect.type === 'impact');
  assert.equal(perfectImpact.quality, 'perfect');
  assert.equal(perfectImpact.anchor, 'head');
  assert(perfect.target.stop > hoof.target.stop);
  assert.equal(hoofImpact.quality, 'graze');
  assert.equal(hoofImpact.anchor, 0);
  assert(Math.abs(hoofImpact.y - 246) < 1);
});

test('three animals patrol into the last seconds and each departure makes room for one entrant', () => {
  const run = createRun({ random: () => .5 });
  const original = run.targets.map(target => target.id);
  for (let frame = 0; frame < 870; frame++) {
    advance(run, 1 / 30);
    assert.equal(run.targets.length, 3);
  }
  assert.deepEqual(run.targets.map(target => target.id), original);
  const target = run.targets[0];
  target.hit = target.happy = true;
  target.dir = 1;
  target.x = WIDTH + 60;
  advance(run, .01);
  assert.deepEqual(run.targets.map(animal => animal.id), original);
  advance(run, .12);
  assert.equal(run.targets.length, 3);
  assert(run.targets[2].entering);
  assert.notEqual(run.targets[2].id, original[0]);
});

test('full charge stops at a nearby target and dragging snaps the aim without changing partial power', () => {
  for (const [kind, weapon] of [['sheep', 'horn'], ['giraffe', 'neck'], ['elephant', 'trunk']]) {
    const run = createRun({ total: 8500, weapon });
    const target = { kind, x: 500, y: 220, dir: 1, scale: 1, gait: 0, speed: 28, stop: 0, missing: true };
    run.targets = [target];
    run.reduced = true;
    const temple = weakPoint(target, animalPose(target, true));
    const near = { x: temple.x + 10, y: temple.y + 10 };
    const far = { x: temple.x, y: temple.y - 100 };
    assert.equal(aimAssist(run, near, .4).aim, near);
    assert.deepEqual(aimAssist(run, near, .4, { dragging: true }), { aim: temple, power: .4, target });
    assert.deepEqual(aimAssist(run, far, 1), { aim: far, power: 1 });
    beginCharge(run, 0);
    shoot(run, near, 1000);
    assert(run.shots[0].power < 1);
    advance(run, .5);
    assert.equal(target.part, weapon);
    assert.equal(run.perfectHits, 1);
  }
});

test('a 1500-point first round earns one level and one new collection entry', () => {
  assert.equal(createRun({ total: 1500 }).level, 2);
  assert.deepEqual(collection.filter(entry => entry.threshold <= 1500).map(entry => entry.id), ['sheep', 'cactus']);
  assert(!herdFor(3199).some(animal => animal.kind === 'giraffe'));
  assert(herdFor(3200).some(animal => animal.kind === 'giraffe'));
});

test('saved levels, scenery and animal weapons retain their unlocks after the thresholds increase', () => {
  assert.equal(priorCollectionFloor(2500), 5700);
  assert.equal(priorCollectionFloor(11500), 28500);
  assert.equal(priorCollectionFloor(15000), 36000);
  assert.equal(priorCollectionFloor(2500, 0), 3200);
  assert.equal(priorCollectionFloor(11500, 17000), 28500);
  const total = 4000;
  const collectionFloor = priorCollectionFloor(total, 0);
  const levelFloor = priorLevelForScore(total);
  const run = createRun({ total, collectionFloor, levelFloor, weapon: 'trunk' });
  assert.equal(run.level, 7);
  assert.equal(run.weapon, 'trunk');
  assert(run.herd.some(animal => animal.kind === 'elephant'));
  assert(selectWeapon(run, 'neck'));
  assert.equal(run.total, total);
  assert.deepEqual(levelProgress(total, levelFloor), { value: 300, max: 14800, remaining: 14500, goal: 18500 });
});

test('higher levels widen the lock and guide shots before full charge', () => {
  const experienced = createRun({ total: 30000 });
  const beginner = createRun();
  const target = { kind: 'sheep', x: 500, y: 220, dir: 1, scale: 1, gait: 0, speed: 25, stop: 0 };
  for (const run of [experienced, beginner]) {
    run.targets = [target];
    run.reduced = true;
  }
  const temple = weakPoint(target, animalPose(target, true));
  const aim = { x: temple.x, y: temple.y - 62 };
  assert.equal(aimAssist(beginner, aim, 1).target, undefined);
  assert.equal(aimAssist(experienced, aim, .47).target, undefined);
  assert.equal(aimAssist(experienced, aim, .52).target, target);
  target.x = 655;
  assert.equal(aimAssist(experienced, { x: 654, y: 203 }, .52).target, undefined);
  target.x = 500;
  const bodyAim = { x: target.x, y: target.y };
  experienced.sampleTarget = () => () => ({ anchor: 'body' });
  assert.deepEqual(aimAssist(experienced, bodyAim, 1), { aim: bodyAim, power: aimPower(bodyAim) });
  experienced.sampleTarget = undefined;
  beginCharge(experienced, 0);
  shoot(experienced, aim, .52 * experienced.chargeTime * 1000);
  assert.equal(experienced.shots[0].assistTarget, target);
  advance(experienced, .45);
  assert.equal(experienced.score, 100);
});

test('only the three animal parts are selectable and legacy removed weapons fall back to horns', () => {
  const run = createRun({ total: 8500, weapon: 'laser' });
  assert.equal(run.weapon, 'horn');
  assert.equal(selectWeapon(run, 'neck'), true);
  assert.equal(selectWeapon(run, 'trunk'), true);
  assert.equal(selectWeapon(run, 'shotgun'), false);
  assert.equal(selectWeapon(run, 'laser'), false);
  assert.equal(run.weapon, 'trunk');
});

test('horns snap from farther away on a compact display and keep direct hits elsewhere', () => {
  const corrected = fireAt('sheep', 32, -17);
  assert.equal(corrected.run.score, 100);
  assert.equal(corrected.target.fittedHorn, true);
  assert.equal(corrected.target.contact.anchor, 'head');
  assert.equal(fireAt('sheep', 34, -14).run.score, 100);
  const sampler = target => ({ x, y }) => Math.hypot(x - target.x - 19, y - 200) <= 5 ? { anchor: 'head', depth: 1 } : null;
  assert.equal(fireAt('sheep', 19, -31, { sampler }).run.perfectHits, 1);
  assert.equal(fireAt('sheep', 19, -35, { sampler }).run.score, 0);
  assert.equal(fireAt('sheep', 19, -35, { sampler, compactAim: true }).run.perfectHits, 1);
  assert.equal(fireAt('sheep', 19, -56, { sampler, compactAim: true }).run.score, 0);
  assert.equal(fireAt('sheep', 18, 31).target.contact.anchor, 3);
});

test('a perfect hit only stops the target while the rest of the round and the next charge continue', () => {
  const { run, target } = fireAt('sheep', 23, -11);
  const other = createRun().targets[0];
  run.targets.push(other);
  const origin = target.x;
  const otherOrigin = other.x;
  const elapsed = run.elapsed;
  beginCharge(run, 1000);
  advance(run, .1);
  assert.equal(target.x, origin);
  assert.notEqual(other.x, otherOrigin);
  assert(run.elapsed > elapsed);
  assert(chargePower(run, 1100) > 0);
  advance(run, .16);
  assert(target.x - origin >= 37);
});

test('a replacement dashes into view before resuming its ordinary walk', () => {
  const run = createRun();
  const exiting = run.targets[0];
  exiting.hit = exiting.happy = true;
  exiting.x = WIDTH + 65;
  advance(run, .02);
  const entrant = run.targets.at(-1);
  const start = entrant.x;
  assert(entrant.entering);
  assert(start > WIDTH);
  advance(run, .15);
  assert(start - entrant.x > 55);
  advance(run, .2);
  assert.equal(entrant.entering, false);
  const walkingStart = entrant.x;
  advance(run, .1);
  assert(walkingStart - entrant.x < 6);
});

test('targets turn before passing the launcher and hit animals all exit on the right', () => {
  const run = createRun();
  assert(run.targets.every(target => target.x >= PATROL_LEFT));
  const [first, second] = run.targets;
  first.x = PATROL_LEFT + 1;
  first.dir = -1;
  second.x = PATROL_LEFT + 1;
  second.dir = -1;
  second.hit = second.happy = true;
  second.stop = .08;
  advance(run, .05);
  assert.equal(first.x, PATROL_LEFT);
  assert.equal(first.dir, 1);
  assert.equal(second.x, PATROL_LEFT + 1);
  assert.equal(second.dir, -1);
  advance(run, .05);
  assert.equal(second.dir, 1);
  assert(second.x > PATROL_LEFT + 1);
});

test('points enter the visible counter only when their effects arrive', () => {
  const { run } = fireAt('sheep', 23, -11);
  assert.equal(run.score, 100);
  assert.equal(displayedScore(run), 0);
  advance(run, SCORE_ARRIVAL - .01);
  assert.equal(displayedScore(run), 0);
  advance(run, .02);
  assert.equal(displayedScore(run), 100);
  advance(run, .2);
  assert.equal(displayedScore(run), 100);
});

test('ordinary hits start at one combo on the second hit and a miss clears it', () => {
  const { run } = fireAt('sheep', -17, 31);
  assert.equal(comboCount(run), 0);
  const target = { kind: 'sheep', x: 410, y: 215, dir: 1, scale: 1, gait: 0, speed: 0, stop: 0 };
  const aim = { x: 428, y: 246 };
  for (const [time, expected] of [[1000, 1], [2000, 2]]) {
    run.targets = [{ ...target }];
    beginCharge(run, time);
    shoot(run, aim, time + aimPower(aim) * run.chargeTime * 1000);
    advance(run, .43);
    assert.equal(comboCount(run), expected);
    assert.equal(run.maxCombo, expected);
    assert.equal(run.effects.findLast(effect => effect.type === 'score').quality, 'graze');
  }
  beginCharge(run, 3000);
  shoot(run, { x: 480, y: 425 }, 3400);
  advance(run, .44);
  assert.equal(comboCount(run), 0);
  assert.equal(run.maxCombo, 2);
  assert.equal(run.perfectHits, 0);
});

test('each weapon hits only the front animal when two overlap', () => {
  const sampleTarget = target => point => Math.abs(point.x - 463) < 15 && Math.abs(point.y - 221) < 12
    ? { anchor: 'body', depth: target.y } : null;
  for (const sampler of [sampleTarget, undefined]) {
    for (const [kind, weapon] of [['sheep', 'horn'], ['giraffe', 'neck'], ['elephant', 'trunk']]) {
      const run = createRun({ total: 8500, weapon });
      const rear = { kind, x: 465, y: 215, dir: 1, scale: 1, gait: 0, speed: 0, stop: 0, missing: true };
      const front = { ...rear, y: 222 };
      run.targets = [rear, front];
      run.reduced = true;
      run.sampleTarget = sampler;
      const aim = { x: 463, y: 221 };
      beginCharge(run, 0);
      shoot(run, aim, aimPower(aim) * run.chargeTime * 1000);
      advance(run, .5);
      assert.equal(front.part, weapon);
      assert.equal(rear.hit, undefined);
      assert.equal(run.effects.filter(effect => effect.type === 'score').length, 1);
      assert.equal(comboCount(run), 0);
    }
  }
});

test('animal bonuses multiply the points without changing the hit grade', () => {
  const { run } = fireAt('giraffe', 23, -11, { missing: true, weapon: 'neck' });
  assert(run.score >= 100 && run.score < 121);
  assert.equal(run.effects.find(effect => effect.type === 'score').quality, 'perfect');
  assert.equal(run.perfectHits, 1);
  const elephant = fireAt('elephant', 19, -15, { missing: true, weapon: 'trunk' }).run;
  assert.equal(elephant.score, 150);
  assert.equal(elephant.perfectHits, 1);
});

test('level progress reports the remaining points until the cap', () => {
  assert.equal(levelProgress(0).remaining, 1200);
  assert.equal(levelProgress(1199).remaining, 1);
  assert.equal(levelProgress(1200).remaining, 1800);
  assert.deepEqual(levelProgress(1500), { value: 300, max: 1800, remaining: 1500, goal: 3000 });
  assert.deepEqual(levelProgress(3000), { value: 0, max: 2200, remaining: 2200, goal: 5200 });
  assert.equal(levelProgress(29999).remaining, 1);
  assert.deepEqual(levelProgress(30000), { value: 1, max: 1, remaining: null, goal: 30000 });
});

test('a hit enlarges only that animal around its contact point and returns it to normal after the stop', () => {
  const { run, target } = fireAt('sheep', 18, 31);
  const other = createRun().targets[0];
  run.targets.push(other);
  run.reduced = false;
  const view = animalView(target, false);
  const hit = run.effects.find(effect => effect.type === 'impact');
  assert(view.zoom > 1.35);
  assert.equal(animalView(other, false).zoom, 1);
  assert(Math.abs(view.x + target.focus.dx * view.zoom - hit.x) < 1e-8);
  assert(Math.abs(view.y + target.focus.dy * view.zoom - hit.y) < 1e-8);
  assert(animalView(target, true).zoom < view.zoom);
  const otherX = other.x;
  advance(run, .04);
  assert.notEqual(other.x, otherX);
  advance(run, .09);
  assert(animalView(target, false).zoom < view.zoom);
  advance(run, .1);
  assert(animalView(target, false).zoom > 1);
  advance(run, .06);
  assert.equal(animalView(target, false).zoom, 1);
});

test('a perfect hit applies a larger close-up than a graze', () => {
  const perfect = fireAt('sheep', 23, -11);
  const graze = fireAt('sheep', 18, 31);
  assert(animalView(perfect.target, false).zoom > animalView(graze.target, false).zoom);
});

test('an exiting animal kicks up sand after the hit stop and the dust outlasts it', () => {
  const { run, target } = fireAt('sheep', 23, -11);
  run.reduced = false;
  target.x = WIDTH + 60;
  advance(run, .05);
  assert(!run.effects.some(effect => effect.type === 'escapeDust'));
  advance(run, .15);
  assert(!run.targets.includes(target));
  const dust = run.effects.find(effect => effect.type === 'escapeDust');
  assert(dust && dust.x < target.x);
  assert.equal(dust.laneY, target.y);
  advance(run, .22);
  assert(run.effects.includes(dust));
  advance(run, .46);
  assert(!run.effects.includes(dust));
});

test('a perfectly aimed mismatched part earns CRAZY with a lower score', () => {
  const crazy = fireAt('elephant', 23, -11, { missing: true });
  const perfect = fireAt('sheep', 23, -11);
  assert.equal(crazy.run.score, Math.round(150 * .55));
  assert.equal(crazy.run.perfectHits, 0);
  assert.equal(crazy.target.part, 'horn');
  assert.equal(crazy.run.effects.find(effect => effect.type === 'impact').quality, 'crazy');
  assert.equal(crazy.run.effects.find(effect => effect.type === 'score').quality, 'crazy');
  assert(crazy.target.stop < perfect.target.stop);
  assert.equal(fireAt('giraffe', 19, -15, { missing: true, weapon: 'neck' }).run.effects.find(effect => effect.type === 'score').quality, 'perfect');
});

test('a descending horn can hit with its rim while its center is outside the target', () => {
  const run = createRun();
  const target = { kind: 'sheep', x: 410, y: 222, dir: 1, scale: 1, gait: 0, speed: 0, stop: 0 };
  run.targets = [target];
  run.reduced = true;
  run.sampleTarget = () => point => Math.abs(point.x - 414) < 6 && Math.abs(point.y - 240) < 13 ? { anchor: 'body', depth: 1 } : null;
  const aim = { x: 436, y: 241 };
  assert.equal(run.sampleTarget()(aim), null);
  beginCharge(run, 0);
  shoot(run, aim, 850 * aimPower(aim));
  for (let step = 0; step < 45; step++) advance(run, .01);
  assert.equal(target.part, 'horn');
  assert(run.score > 0);
});

test('animals stay to the right of center throughout the round', () => {
  const run = createRun({ total: 8500, random: () => .5 });
  assert(PATROL_LEFT > WIDTH / 2);
  let reachedLeft = false;
  for (let step = 0; step < 1_700; step++) {
    advance(run, 1 / 60);
    assert(run.targets.every(target => target.x >= PATROL_LEFT));
    reachedLeft ||= run.targets.some(target => target.x === PATROL_LEFT);
  }
  assert(reachedLeft);
});

test('points from a previous round count toward leveling up and shortening the next charge', () => {
  const run = createRun({ total: 1150 });
  const target = { kind: 'sheep', x: 410, y: 215, dir: 1, scale: 1, gait: 0, speed: 0, stop: 0 };
  run.targets = [target];
  run.reduced = true;
  const aim = { x: 433, y: 204 };
  assert.equal(run.level, 1);
  beginCharge(run, 0);
  assert.equal(run.chargeTime, .85);
  shoot(run, aim, 850 * aimPower(aim));
  advance(run, .43);
  assert.equal(run.score, 100);
  assert.equal(run.level, 2);
  assert.equal(levelProgress(run.total + run.score).remaining, 1750);
  beginCharge(run, 1000);
  assert.equal(run.chargeTime, .70);
  const nextRun = createRun({ total: run.total + run.score });
  assert.equal(nextRun.score, 0);
  assert.equal(nextRun.level, 2);
  assert.equal(nextRun.chargeTime, .70);
});
