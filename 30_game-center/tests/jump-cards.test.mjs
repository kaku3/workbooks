import assert from 'node:assert/strict';
import test from 'node:test';
import { cards, CARD_HEIGHT, CARD_WIDTH, itemBookCards, stepCards } from '../src/games/game-jump-man/cards.js';
import { HEIGHT, hasFloorBarrier, newJump, jumpChargeHeight, jumpChargeLevel, releaseCharge, startCharge, stepJump } from '../src/games/game-jump-man/rules.js';

function prepare(seed = 12) {
  const game = newJump(0, 0, seed);
  game.y = -370;
  game.scroll = 600;
  stepCards(game, 0, { x: game.x, y: game.y, air: false }, HEIGHT);
  return game;
}

function pass(game, entry, toY = entry.y + 33) {
  game.x = entry.x;
  game.y = toY;
  stepCards(game, 0, { x: entry.x, y: entry.y + 75, air: true }, HEIGHT);
}

test('three different cards descend to one row, with useful cards in the first draw', () => {
  const game = prepare();
  const row = game.cardRow;
  const start = row.options.map(card => card.y);
  assert.equal(new Set(start).size, 3);
  assert(new Set(row.options.map(entry => entry.card)).size === 3);
  assert(row.options.filter(entry => entry.card.kind === '+').length >= 2);
  stepCards(game, 1, { x: game.x, y: game.y, air: false }, HEIGHT);
  assert(row.options.every(entry => entry.y === row.y));
  for (const entry of row.options) {
    assert(game.platforms.some(platform => platform.y === row.y + CARD_HEIGHT / 2 + 5 && platform.x <= entry.x &&
      entry.x <= platform.x + platform.w));
  }
  assert.deepEqual(prepare(9).platforms, game.platforms);
});

test('each stage has a smaller pool with common support cards and one stage card in each row', () => {
  const common = ['charge', 'shield', 'heart', 'net'];
  const poolSizes = [11, 14, 13, 13, 13, 11, 14];
  const allDrawn = new Set();
  const stagePools = poolSizes.map((size, stage) => {
    const drawn = new Set();
    for (let seed = 1; seed <= 64; seed++) {
      const game = newJump(stage, 0, seed);
      while (game.nextCardHeight + 120 < game.goalHeight) {
        const height = game.nextCardHeight;
        game.cardRow = null;
        game.y = 150 - height;
        game.scroll = height + 50;
        stepCards(game, 0, game, HEIGHT);
        const lineup = game.cardRow.options.map(entry => entry.card);
        assert.equal(new Set(lineup).size, 3);
        assert.ok(!common.includes(lineup[0].icon));
        if (height === 512) assert.ok(lineup.slice(0, 2).every(card => card.kind === '+'));
        if (stage === 0) assert.ok(lineup.every(card => card.kind === '+'));
        for (const card of lineup) {
          drawn.add(card.icon);
          allDrawn.add(card);
        }
      }
    }
    assert.equal(drawn.size, size);
    assert.ok(common.every(icon => drawn.has(icon)));
    return drawn;
  });
  assert.equal(new Set(stagePools.map(pool => [...pool].sort().join(','))).size, 7);
  assert.deepEqual(allDrawn, new Set(cards));
  const [coast, ...earlierStages] = stagePools.toReversed();
  const beforeCoast = new Set(earlierStages.flatMap(pool => [...pool]));
  assert.equal(beforeCoast.size, 33);
  assert.deepEqual([...coast].filter(icon => !beforeCoast.has(icon)).sort(), ['collector', 'excellent', 'roll', 'wetBoot']);
  const beforeStageFive = new Set(stagePools.slice(0, 4).flatMap(pool => [...pool]));
  assert.equal(beforeStageFive.size, 30);
});

test('the item book cannot count older discoveries of exclusive cards before reaching COAST', () => {
  const previouslyDiscovered = new Set(cards);
  const visible = coastReached => itemBookCards(coastReached).filter(card => previouslyDiscovered.has(card));
  assert.equal(visible(false).length, 33);
  assert.equal(visible(true).length, 37);
  assert.equal(previouslyDiscovered.size, 37);
});

test('untaken cards stay after climbing past them until the whole card scrolls offscreen', () => {
  const straight = prepare();
  stepCards(straight, 1, { x: straight.x, y: straight.y, air: false }, HEIGHT);
  const row = straight.cardRow;
  pass(straight, row.options[0], row.y - 100);
  assert.equal(straight.collected.size, 1);
  assert.equal(straight.cardRow, row);
  straight.scroll = HEIGHT - row.y + CARD_HEIGHT / 2 - 1;
  const wait = () => stepCards(straight, 0, { x: straight.x, y: straight.y, air: false }, HEIGHT);
  wait();
  assert.equal(straight.cardRow, row);
  straight.scroll++;
  wait();
  assert.equal(straight.cardRow, null);
});

test('returning to a row allows several unique pickups', () => {
  const looping = prepare();
  stepCards(looping, 1, { x: looping.x, y: looping.y, air: false }, HEIGHT);
  const loop = looping.cardRow;
  pass(looping, loop.options[0]);
  pass(looping, loop.options[0]);
  assert.equal(looping.collected.size, 1);
  pass(looping, loop.options[1]);
  pass(looping, loop.options[2]);
  assert.equal(looping.collected.size, 3);
  assert.equal(looping.cardRow, null);
  assert.equal(newJump(0, 0).collected.size, 0);
});

test('walking into a settled card collects it at the edge of the visible card', () => {
  const game = prepare();
  stepCards(game, 1, game, HEIGHT);
  const [entry] = game.cardRow.options;
  game.y = entry.y + CARD_HEIGHT / 2 + 5;
  game.scroll = 240 - game.y;
  game.x = entry.x - CARD_WIDTH / 2 - 10;
  game.hazards = [];

  stepJump(game, .02);
  assert.equal(entry.taken, false);
  stepJump(game, .02);
  assert.equal(game.phase, 'walk');
  assert.equal(entry.taken, true);
  assert.equal(game.collected.get(entry.card), 1);
  assert.equal(game.cardEffects.barrier, 5);
  stepJump(game, .02);
  assert.equal(game.collected.get(entry.card), 1);
});

test('TOWN cards use a retained platform row when a nearby row was removed', () => {
  const game = newJump(1, 0, 12);
  game.nextCardHeight = 1152;
  game.y = -1002;
  game.scroll = 890;
  game.platforms = game.platforms.filter(platform => platform.y < 0);
  game.platforms.push({ x: 0, y: -993, w: 100, h: 18 });

  stepCards(game, 0, game, HEIGHT);
  assert.equal(game.cardRow.y + CARD_HEIGHT / 2 + 5, -993);
  assert(game.platforms.every(platform => platform.y >= -993));
});

test('card effects use the same charge model as the actual jump and a shield consumes one hit', () => {
  assert.equal(cards.length, 37);
  const game = newJump(0, 0);
  startCharge(game);
  game.charge = 465;
  game.cardEffects.max = .2;
  game.cardEffects.shield = 1;
  assert.equal(jumpChargeLevel(game), 1);
  assert.equal(jumpChargeHeight(game), 288);
  releaseCharge(game);
  assert.equal(game.velocity, 480);
  game.y = HEIGHT + 100 - game.scroll;
  assert.equal(stepJump(game, .02), 'hit');
  assert.equal(game.lives, 1);
  assert.equal(game.cardEffects.shield, 0);
});

test('the floor barrier extends every platform row above the pickup for five seconds', () => {
  const game = prepare();
  const entry = game.cardRow.options[0];
  assert.equal(entry.card.icon, 'floorBarrier');
  pass(game, entry);
  assert.equal(game.cardEffects.barrier, 5);
  assert.equal(game.barrierBaseY, game.y);
  game.cardRow = null;
  game.nextCardHeight = Infinity;
  const rows = [16, -48, -96, -144].map(offset => ({ x: 120, y: game.y + offset - .5, w: 52, h: 18 }));
  game.platforms = rows;
  assert.deepEqual(rows.map(row => hasFloorBarrier(game, row)), [false, true, true, true]);

  for (const { y } of rows.slice(1)) {
    game.phase = 'air';
    game.x = 8;
    game.direction = 1;
    game.y = game.airborneTop = y - 3;
    game.scroll = 200 - y;
    game.velocity = -400;
    assert.equal(stepJump(game, .02), 'land');
    assert.equal(game.y, y);
    assert.ok(game.x < 30);
  }

  startCharge(game);
  for (let frame = 0; frame < 240; frame++) stepJump(game, .02);
  assert.equal(game.phase, 'charge');
  assert.equal(game.y, rows.at(-1).y);
  for (let frame = 0; frame < 8; frame++) stepJump(game, .02);
  assert.equal(game.barrierBaseY, null);
  assert.ok(rows.every(row => !hasFloorBarrier(game, row)));
  assert.equal(game.phase, 'air');
  assert.equal(game.lives, 1);
});

test('pickups stay in order and each notice expires independently', () => {
  const game = prepare();
  const wait = seconds => stepCards(game, seconds, { x: game.x, y: game.y, air: false }, HEIGHT);
  wait(1);
  const [first, second] = game.cardRow.options;
  pass(game, first);
  wait(1);
  pass(game, second);
  assert.deepEqual(game.cardNotices.map(notice => notice.card), [first.card, second.card]);
  wait(3);
  assert.deepEqual(game.cardNotices.map(notice => notice.card), [second.card]);
  wait(1);
  assert.deepEqual(game.cardNotices, []);
  assert.equal(game.collected.size, 2);
});
