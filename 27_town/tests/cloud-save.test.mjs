import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../cloud/worker.js';
import { digest, googleToken } from '../cloud/google.js';
import { initialGacha, PRIZES } from '../src/scripts/gacha-state.js';
import { stageNames } from '../../30_game-center/src/games/game-jump-man/rules.js';
import { mathGames } from '../../30_game-center/src/common/math-games.js';
import { rankingGameURL } from '../src/scripts/ranking-boards.js';
import { flushNotifications, queueCardNotifications } from '../cloud/notifications.js';
import { PICKUP_INTERVAL } from '../src/scripts/job-collection.js';
import { applicationTerms, galleryJstDay, pixelBytes } from '../src/shops/gallery/application-format.js';

const site = 'https://kaku3.github.io';
const migrationDir = new URL('../cloud/migrations/', import.meta.url);
const migrations = readdirSync(migrationDir).filter(file => file.endsWith('.sql')).sort()
  .map(file => readFileSync(new URL(file, migrationDir), 'utf8'));

function setup() {
  const sqlite = new DatabaseSync(':memory:');
  for (const migration of migrations) sqlite.exec(migration);
  const db = {
    prepare(query) {
      return {
        bind(...args) {
          const statement = sqlite.prepare(query);
          return {
            first: async () => statement.get(...args) ?? null,
            all: async () => ({ results: statement.all(...args) }),
            run: async () => ({ meta: statement.run(...args) }),
            execute: () => statement.columns().length ? { results: statement.all(...args) } : { meta: statement.run(...args) },
          };
        },
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result = statements.map(statement => statement.execute());
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const env = { DB: db, SITE_ORIGIN: site, TOWN_PATH: '/workbooks/town/' };
  async function call(path, { token, body, method = body ? 'POST' : 'GET', origin = site } = {}) {
    const headers = { Origin: origin };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await worker.fetch(new Request(`https://api.example/api/v1${path}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
    }), env);
    return { status: response.status, data: response.status === 204 ? null : await response.json(), headers: response.headers };
  }
  async function guest() {
    const response = await call('/session/guest', { body: {} });
    assert.equal(response.status, 200);
    return response.data;
  }
  return { call, guest, sqlite, env };
}

test('GitHub Pages can fetch the API; foreign origins and unauthenticated writes are rejected', async () => {
  const { call } = setup();
  const preflight = await call('/me/save', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), site);
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Authorization/);
  assert.equal((await call('/session/guest', { body: {}, origin: 'https://other.example' })).status, 403);
  assert.equal((await call('/collections/job-card/claims', { body: { kind: 'pickup' } })).status, 401);
});

test('gallery applications are private, require consent, and accept one new entry per JST day', async t => {
  let now = Date.parse('2026-12-31T14:59:59.500Z');
  t.mock.method(Date, 'now', () => now);
  const { call, guest, sqlite } = setup();
  const { token } = await guest();
  const body = {
    workId: crypto.randomUUID(),
    title: '夕暮れ',
    displayName: '',
    accepted: true,
    termsVersion: applicationTerms,
    pixels: Buffer.alloc(pixelBytes, 255).toString('base64'),
  };
  const send = (overrides = {}) => call('/gallery/applications', { token, body: { ...body, ...overrides } });
  assert.equal((await call('/gallery/applications', { body })).status, 401);
  assert.equal((await send({ accepted: false })).status, 400);
  assert.equal((await send({ termsVersion: 'old' })).status, 400);
  assert.equal((await send({ title: '夕'.repeat(21) })).status, 400);
  assert.equal((await send({ pixels: 'AX==' })).status, 400);
  const [first, repeat] = await Promise.all([send(), send()]);
  assert.equal(first.status, 200);
  assert.deepEqual(repeat, first);
  assert.equal(first.data.status, 'pending');
  const row = sqlite.prepare('SELECT title, display_name, rgba_base64 FROM gallery_applications').get();
  assert.equal(row.title, body.title);
  assert.equal(row.display_name, '匿名');
  assert.equal(row.rgba_base64, body.pixels);
  const onSameDay = await send({ title: '夜明け' });
  assert.equal(onSameDay.status, 429);
  assert.equal(onSameDay.data.error, 'gallery_daily_limit');
  assert.equal(sqlite.prepare('DELETE FROM gallery_daily_claims WHERE application_id = ? AND jst_day = ?')
    .run(first.data.id, galleryJstDay(now)).changes, 1);
  assert.deepEqual((await send()).data, first.data, 'retrying the original works without consuming the restored slot');
  const restoredDay = await Promise.all([send({ title: '夜明け' }), send({ workId: crypto.randomUUID() })]);
  assert.deepEqual(restoredDay.map(entry => entry.status).sort(), [200, 429]);
  assert.equal(sqlite.prepare('SELECT status FROM gallery_applications WHERE id = ?').get(first.data.id).status, 'pending');

  now += 1_000;
  assert.deepEqual((await send()).data, first.data, 'retrying across midnight does not use the new day');
  const nextDay = await Promise.all([send({ title: '星空' }), send({ workId: crypto.randomUUID() })]);
  assert.deepEqual(nextDay.map(entry => entry.status).sort(), [200, 429]);
  assert.notEqual(nextDay.find(entry => entry.status === 200).data.id, first.data.id);
  assert.equal((await call('/gallery/applications', { token })).status, 404);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM gallery_applications').get().count, 3);
});

test('gallery likes are combined across visitors and can only be removed by their owners', async t => {
  const { call, guest, sqlite } = setup();
  const first = await guest(), second = await guest();
  const application = await call('/gallery/applications', { token: first.token, body: {
    workId: crypto.randomUUID(), title: '夕暮れ', displayName: '', accepted: true,
    termsVersion: applicationTerms, pixels: Buffer.alloc(pixelBytes, 255).toString('base64'),
  } });
  assert.equal(application.status, 200);
  const id = application.data.id;
  const path = `/gallery/likes/${id}`;
  const like = (account, liked = true) => call(path, { token: account.token, body: { liked } });
  assert.equal((await like(first)).status, 404);
  sqlite.prepare("UPDATE gallery_applications SET status = 'approved' WHERE id = ?").run(id);
  let publicWorks = [];
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), `${site}/workbooks/town/shops/gallery/published.json`);
    return Response.json({ version: 1, works: publicWorks });
  });
  assert.equal((await like(first)).status, 404);
  publicWorks = [{ id }];
  assert.equal((await call(path, { body: { liked: true } })).status, 401);
  assert.equal((await like(first, 1)).status, 400);
  const votes = await Promise.all([like(first), like(second), like(first)]);
  assert(votes.every(vote => vote.status === 200 && vote.data.liked));
  assert.deepEqual((await call('/gallery/likes', { origin: '' })).data.likes, [{ id, count: 2, liked: false }]);
  assert.deepEqual((await call('/gallery/likes', { token: second.token })).data.likes, [{ id, count: 2, liked: true }]);
  publicWorks = [];
  assert.deepEqual((await call('/gallery/likes')).data.likes, []);
  sqlite.prepare("UPDATE gallery_applications SET status = 'published' WHERE id = ?").run(id);
  assert.deepEqual((await like(first, false)).data, { id, count: 1, liked: false });
  assert.deepEqual((await like(first, false)).data, { id, count: 1, liked: false });
  sqlite.prepare("UPDATE gallery_applications SET status = 'withdrawn' WHERE id = ?").run(id);
  assert.deepEqual((await call('/gallery/likes')).data.likes, []);
  assert.equal((await like(first)).status, 404);
  assert.equal((await call('/gallery/likes/morning', { token: first.token, body: { liked: true } })).data.count, 1);
});

test('card claims and drawings commit exactly once even with concurrent submits and repeat requests', async () => {
  const { call, guest, sqlite } = setup();
  const { token } = await guest();
  const claim = () => ({ token, body: { kind: 'pickup', operationId: crypto.randomUUID() } });
  const original = claim();
  const claims = await Promise.all([call('/collections/job-card/claims', original), call('/collections/job-card/claims', claim())]);
  assert.deepEqual(claims.map(result => result.status), [200, 200]);
  assert.equal(claims.filter(result => result.data.acquired).length, 1);
  assert.deepEqual((await call('/collections/job-card/claims', original)).data, claims[0].data);
  const reward = { token, body: { operationId: crypto.randomUUID(), action: {
    type: 'math-reward', id: 'brain-number-game', mode: 'modeSprint-10', correct: 10, value: 10_000,
  } } };
  assert.equal((await call('/rewards/claims', reward)).data.state.coins, 3);
  const draw = { token, body: { operationId: crypto.randomUUID() } };
  const first = await call('/collections/gacha-prize/draws', draw);
  assert.equal(first.data.state.coins, 0);
  assert.deepEqual((await call('/collections/gacha-prize/draws', draw)).data, first.data);
  assert.equal((await call('/collections/gacha-prize/draws', { token, body: { operationId: crypto.randomUUID() } })).status, 409);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM wallet_events').get().total, 2);
});

test('tower wallet limits purchases to the first play and settles multiple confirmed purchases', async () => {
  const { call, guest } = setup();
  const { token } = await guest();
  const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const claim = async action => {
    const response = await call('/rewards/claims', { token, body: { operationId: crypto.randomUUID(), action } });
    assert.equal(response.status, 200);
    return response.data;
  };
  await claim({ type: 'tower-start', runId: 'first-play', day });
  await claim({ type: 'tower-start', runId: 'second-play', day });
  const purchase = { type: 'tower-purchase', runId: 'first-play', day, floor: 1, index: 0 };
  const denied = await claim({ ...purchase, runId: 'second-play' });
  assert.equal(denied.state.grants[day].towerPurchase, undefined);
  await claim(purchase);
  const second = await claim({ ...purchase, floor: 2, index: 1 });
  assert.deepEqual(second.state.grants[day].towerPurchase.floors, [1, 2]);
  const finish = { type: 'tower-finish', id: 'tower-of-20', runId: 'first-play', purchaseDays: [day, day] };
  assert.equal((await claim(finish)).reward.amount, 2);
  assert.equal((await claim(finish)).reward, null);
});

test('Zombie City rewards each chapter once through the cloud wallet', async () => {
  const { call, guest } = setup();
  const { token } = await guest();
  const action = { type: 'zombie-clear-reward', id: 'zombie-city', stage: 0, completed: true };
  const claim = overrides => call('/rewards/claims', { token, body: { operationId: crypto.randomUUID(), action: { ...action, ...overrides } } });
  assert.equal((await claim({ stage: 4 })).status, 400);
  assert.equal((await claim({ completed: false })).status, 400);
  const simultaneous = await Promise.all([claim(), claim()]);
  assert.deepEqual(simultaneous.map(result => result.status), [200, 200]);
  assert.deepEqual(simultaneous.map(result => result.data.reward?.amount ?? 0).sort(), [0, 10]);
  assert.equal((await claim({ stage: 3 })).data.reward.amount, 10);
  const { data } = await call('/me/save', { token });
  assert.deepEqual(data.wallet.zombieClears, [0, 3]);
  assert.equal(data.wallet.coins, 22);
});

test('Zombie City rewards each chapter once through the cloud wallet', async () => {
  const { call, guest } = setup();
  const { token } = await guest();
  const action = { type: 'zombie-clear-reward', id: 'zombie-city', stage: 0, completed: true };
  const claim = overrides => call('/rewards/claims', { token, body: { operationId: crypto.randomUUID(), action: { ...action, ...overrides } } });
  assert.equal((await claim({ stage: 4 })).status, 400);
  assert.equal((await claim({ completed: false })).status, 400);
  const simultaneous = await Promise.all([claim(), claim()]);
  assert.deepEqual(simultaneous.map(result => result.status), [200, 200]);
  assert.deepEqual(simultaneous.map(result => result.data.reward?.amount ?? 0).sort(), [0, 10]);
  assert.equal((await claim({ stage: 3 })).data.reward.amount, 10);
  const { data } = await call('/me/save', { token });
  assert.deepEqual(data.wallet.zombieClears, [0, 3]);
  assert.equal(data.wallet.coins, 22);
});

test('math times are ascending, imported records are private, and the owner can withdraw publication', async () => {
  const { call, guest, sqlite } = setup();
  const boardId = 'math:modeSprint-10:1';
  const first = await guest(), second = await guest();
  const addIdentity = sqlite.prepare('INSERT INTO identities VALUES (?, ?)');
  addIdentity.run('subject-first', first.id);
  addIdentity.run('subject-second', second.id);
  const publish = (player, nickname, listed = true) => call('/me/profile', {
    method: 'PATCH', token: player.token, body: { nickname, listed },
  });
  await publish(first, '初回');
  await publish(second, '二人目');
  async function play(player, value) {
    const start = await call('/games/math/runs', { token: player.token, body: { boardId } });
    assert.equal(start.status, 200);
    const path = `/games/math/runs/${start.data.id}/result`;
    const body = { value, correct: 10 };
    assert.equal((await call(path, { token: player.token, body: { ...body, correct: 9 } })).status, 400);
    assert.equal((await call(path, { token: player.token, body })).status, 200);
    assert.equal((await call(path, { token: player.token, body })).status, 200);
    assert.equal((await call(path, { token: player.token, body: { ...body, value: value + 100 } })).status, 409);
  }
  await play(first, 24_000);
  await play(second, 15_000);
  const boardPath = `/leaderboards/${encodeURIComponent(boardId)}`;
  await play(second, 30_000);
  const result = await call(boardPath);
  assert.deepEqual(result.data.entries.map(row => row.value), [15_000, 24_000]);
  assert.deepEqual((await call(`/me${boardPath}`, { token: second.token })).data.published,
    { rank: 1, value: 15_000, secondary: 0 });
  const imported = await call('/me/imports', { token: first.token, body: {
    operationId: crypto.randomUUID(), records: [{ boardId, value: 8_000, correct: 10 }],
  } });
  assert.equal(imported.status, 200);
  const self = (await call(`/me${boardPath}`, { token: first.token })).data;
  assert.equal(self.personal.value, 8_000);
  assert.equal(self.published.value, 24_000);
  await publish(second, '二人目', false);
  assert.deepEqual((await call(boardPath)).data.entries.map(row => row.nickname), ['初回']);
  const supported = (await call('/leaderboards')).data.boards;
  assert.deepEqual([...new Set(supported.map(board => board.game))], ['math', 'jump-man', 'tower-20', 'sheep-in-the-desert']);
  assert.deepEqual([...new Set(supported.filter(board => board.game === 'math').map(board => board.categoryLabel))],
    Object.values(mathGames).map(game => game.title));
  assert.deepEqual(supported.filter(board => board.game === 'jump-man').map(({ mode, label }) => [mode, label]),
    stageNames.map((name, index) => [String(index), `JUMP MAN / ${name}`]));
  const gamesURL = new URL('https://kaku3.github.io/workbooks/game-center/games/');
  for (const board of supported) {
    const destination = rankingGameURL(board, gamesURL);
    if (board.game === 'math') {
      const [game] = Object.entries(mathGames).find(([, details]) => details.mode === board.category);
      assert.equal(destination.pathname, gamesURL.pathname + 'math/');
      assert.equal(destination.searchParams.get('game'), game);
      assert.equal(destination.searchParams.get('count'), String(board.count ?? 0));
    } else if (board.game === 'jump-man') {
      assert.equal(destination.pathname, gamesURL.pathname + 'game-jump-man/');
      assert.equal(destination.searchParams.get('stage'), board.mode);
    } else {
      assert.equal(destination.href, new URL(`game-${board.game}/`, gamesURL).href);
    }
  }
});

test('JUMP MAN keeps the character of the best run without guessing for older scores', async () => {
  const { call, guest, sqlite } = setup();
  const player = await guest();
  const previous = await guest();
  const boardId = 'jump-man:0:1';
  for (const [account, nickname] of [[player, 'New player'], [previous, 'Previous player']]) {
    sqlite.prepare('INSERT INTO identities VALUES (?, ?)').run(nickname, account.id);
    const profile = await call('/me/profile', { token: account.token, method: 'PATCH', body: { nickname, listed: true } });
    assert.equal(profile.status, 200);
  }
  async function play(account, body) {
    const start = await call('/games/jump-man/runs', { token: account.token, body: { boardId } });
    assert.equal(start.status, 200);
    return call(`/games/jump-man/runs/${start.data.id}/result`, { token: account.token, body });
  }
  assert.equal((await play(player, { value: 950, characterId: 0 })).status, 200);
  assert.equal((await play(player, { value: 800, characterId: 1 })).status, 200);
  assert.equal((await play(player, { value: 1200, characterId: 999 })).status, 400);
  assert.equal((await play(previous, { value: 850 })).status, 200);
  const path = `/leaderboards/${encodeURIComponent(boardId)}`;
  assert.deepEqual((await call(path)).data.entries.map(row => [row.value, row.character]), [[950, 'FORK'], [850, undefined]]);
  assert.equal((await call(`/me${path}`, { token: player.token })).data.personal.character, 'FORK');
});

test('TOWER 20 keeps the most coins and breaks ties by highest floor', async () => {
  const { call, guest, sqlite } = setup();
  const { id, token } = await guest();
  const boardId = 'tower-20:main:1';
  sqlite.prepare('INSERT INTO identities VALUES (?, ?)').run('tower-player', id);
  assert.equal((await call('/me/profile', {
    token, method: 'PATCH', body: { nickname: 'Tower player', listed: true },
  })).status, 200);
  for (const [value, floor] of [[12, 3], [12, 5], [12, 4], [11, 8]]) {
    const start = await call('/games/tower-20/runs', { token, body: { boardId } });
    assert.equal(start.status, 200);
    const result = await call(`/games/tower-20/runs/${start.data.id}/result`, { token, body: { value, floor } });
    assert.equal(result.status, 200);
  }
  const path = `/leaderboards/${encodeURIComponent(boardId)}`;
  assert.deepEqual((await call(path)).data.entries, [
    { rank: 1, nickname: 'Tower player', value: 12, secondary: 5 },
  ]);
});

test('The Sheep in the Desert ranks the best score from a completed round', async () => {
  const { call, guest, sqlite } = setup();
  const game = 'sheep-in-the-desert';
  const boardId = `${game}:main:1`;
  const path = `/leaderboards/${encodeURIComponent(boardId)}`;
  for (const [nickname, scores] of [['羊飼い', [500, 450]], ['ツノ使い', [650]]]) {
    const { id, token } = await guest();
    sqlite.prepare('INSERT INTO identities VALUES (?, ?)').run(nickname, id);
    const profile = await call('/me/profile', { token, method: 'PATCH', body: { nickname, listed: true } });
    assert.equal(profile.status, 200);
    for (const value of scores) {
      const start = await call(`/games/${game}/runs`, { token, body: { boardId } });
      assert.equal(start.status, 200);
      const result = await call(`/games/${game}/runs/${start.data.id}/result`, { token, body: { value } });
      assert.equal(result.status, 200);
    }
  }
  assert.deepEqual((await call(path)).data.entries, [
    { rank: 1, nickname: 'ツノ使い', value: 650, secondary: 0 },
    { rank: 2, nickname: '羊飼い', value: 500, secondary: 0 },
  ]);
});

test('legacy cards, prizes, and coins are recovered on a new cloud save without duplicating them on retry', async () => {
  const { call, guest } = setup();
  const { token } = await guest();
  const { data: claim } = await call('/collections/job-card/claims', {
    token, body: { kind: 'pickup', operationId: crypto.randomUUID() },
  });
  const cardId = claim.acquired.jobId;
  const prizeId = PRIZES[0].id;
  const legacy = {
    cards: { ...claim.state, countsById: { [cardId]: 4 } },
    wallet: { ...initialGacha(), coins: 12, owned: { [prizeId]: 3 } },
  };
  const importSave = () => call('/me/imports', { token, body: { ...legacy, operationId: crypto.randomUUID() } });
  const first = await importSave();
  assert.equal(first.status, 200);
  assert.equal(first.data.walletCredit, 'applied');
  assert.equal(first.data.wallet.coins, 12);
  assert.equal(first.data.wallet.owned[prizeId], 3);
  assert.equal(first.data.cards.countsById[cardId], 4);

  const draw = await call('/collections/gacha-prize/draws', { token, body: { operationId: crypto.randomUUID() } });
  assert.equal(draw.data.state.coins, 9);
  const second = await importSave();
  assert.equal(second.status, 200);
  assert.equal(second.data.walletCredit, 'already_applied');
  assert.equal(second.data.wallet.coins, 9);
  assert.equal(second.data.wallet.owned[prizeId], 4);
  assert.equal(second.data.cards.countsById[cardId], 4);
});

test('link completion consumes a one-time verified code; a second-device guest can be merged', async () => {
  const { call, guest, sqlite, env } = setup();
  env.GOOGLE_CLIENT_ID = 'test-client';
  env.GOOGLE_CLIENT_SECRET = 'test-secret';
  const first = await guest(), second = await guest();
  async function complete(player, purpose) {
    const verifier = crypto.randomUUID(), code = crypto.randomUUID();
    const started = await call('/auth/google/start', { token: player.token, body: { purpose, challenge: await digest(verifier) } });
    assert.equal(started.status, 200);
    const state = new URL(started.data.url).searchParams.get('state');
    sqlite.prepare('UPDATE auth_attempts SET code_digest = ?, subject = ? WHERE state = ?')
      .run(await digest(code), 'same-google-user', state);
    const args = { token: player.token, body: { code, verifier } };
    const result = await call('/auth/google/complete', args);
    assert.equal(result.status, 200);
    assert.equal((await call('/auth/google/complete', args)).status >= 400, true);
    return result.data;
  }
  const linked = await complete(first, 'link');
  assert.equal(linked.id, first.id);
  assert.equal((await call('/me', { token: first.token })).status, 401);
  const card = await call('/collections/job-card/claims', { token: second.token, body: {
    kind: 'pickup', operationId: crypto.randomUUID(),
  } });
  const loggedIn = await complete(second, 'login');
  assert.equal(loggedIn.id, first.id);
  assert.equal(loggedIn.mergeAvailable, true);
  for (const token of [loggedIn.token, second.token]) {
    assert.equal((await call('/gallery/likes/morning', { token, body: { liked: true } })).status, 200);
  }
  assert.equal((await call('/gallery/likes/cat', { token: second.token, body: { liked: true } })).status, 200);
  const save = await call('/me/save', { token: loggedIn.token });
  const merge = await call('/account/merge', { token: loggedIn.token, body: {
    guestToken: second.token, guestRevision: card.data.revision, targetRevision: save.data.revision,
  } });
  assert.equal(merge.status, 200);
  assert.deepEqual(merge.data.cards.countsById, card.data.state.countsById);
  const { likes } = (await call('/gallery/likes', { token: loggedIn.token })).data;
  assert.deepEqual(likes.map(row => [row.id, row.count, row.liked]).sort(), [['cat', 1, true], ['morning', 1, true]]);
  assert.equal((await call('/me', { token: second.token })).status, 401);
  assert.equal((await call('/me', { token: loggedIn.token, method: 'DELETE' })).status, 200);
  assert.deepEqual((await call('/gallery/likes')).data.likes, []);
  assert.equal((await call('/me', { token: linked.token })).status, 401);
});

test('card placement notifies once per pickup window and stops when disabled', async () => {
  const { call, guest, env } = setup();
  Object.assign(env, { VAPID_PUBLIC_KEY: 'test', VAPID_PRIVATE_KEY: 'test', VAPID_SUBJECT: 'mailto:test@example.com' });
  const { token } = await guest();
  const endpoint = 'https://fcm.googleapis.com/fcm/send/test-card';
  const body = { endpoint, keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) }, card: true, ranking: false };
  assert.equal((await call('/me/notifications/save', { token, body: { ...body, endpoint: 'https://example.com/push' } })).status, 400);
  assert.equal((await call('/me/notifications/save', { token, body })).status, 200);
  assert.equal((await call('/me/notifications/status', { token, body: { endpoint } })).data.card, true);
  const sent = [];
  const send = async (_endpoint, _keys, notice) => { sent.push(notice); return { ok: true }; };
  const cardNotices = () => sent.filter(notice => notice.tag === 'park-card');
  const now = Date.now();
  await queueCardNotifications(env, now);
  await queueCardNotifications(env, now);
  await flushNotifications(env, now, send);
  assert.equal(cardNotices().length, 1);
  assert.equal(cardNotices()[0].park, true);
  await queueCardNotifications(env, now + 1);
  await flushNotifications(env, now + 1, send);
  assert.equal(cardNotices().length, 1);

  const card = await call('/collections/job-card/claims', { token, body: { operationId: crypto.randomUUID(), kind: 'pickup' } });
  const next = card.data.state.lastPickupAtMs + PICKUP_INTERVAL;
  await queueCardNotifications(env, next - 1);
  await flushNotifications(env, next - 1, send);
  assert.equal(cardNotices().length, 1);
  await queueCardNotifications(env, next);
  await flushNotifications(env, next, send);
  assert.equal(cardNotices().length, 2);
  const jst = new Date(now + 9 * 3600_000);
  const sunday = now + (7 - jst.getUTCDay()) * 24 * 3600_000;
  const priorBonuses = sent.filter(notice => notice.tag === 'park-bonus').length;
  await queueCardNotifications(env, sunday);
  await queueCardNotifications(env, sunday);
  await flushNotifications(env, sunday, send);
  assert.equal(sent.filter(notice => notice.tag === 'park-bonus').length, priorBonuses + 1);
  await call('/me/notifications/disable', { token, body: { endpoint } });
  assert.equal((await call('/me/notifications/status', { token, body: { endpoint } })).data.enabled, false);
});

test('a new faster public time notifies the recipient once on the relevant board', async () => {
  const { call, guest, env, sqlite } = setup();
  Object.assign(env, { VAPID_PUBLIC_KEY: 'test', VAPID_PRIVATE_KEY: 'test', VAPID_SUBJECT: 'mailto:test@example.com' });
  const local = await guest();
  const rival = await guest();
  const boardId = 'math:modeSprint-10:1';
  const endpoint = 'https://fcm.googleapis.com/fcm/send/test-rank';
  sqlite.prepare('INSERT INTO identities VALUES (?, ?)').run('rival', rival.id);
  const publish = listed => call('/me/profile', { token: rival.token, method: 'PATCH', body: { nickname: 'Rival', listed } });
  const preferences = { endpoint, keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) }, card: false, ranking: true };
  assert.equal((await call('/me/notifications/save', { token: local.token, body: preferences })).status, 200);
  const mine = await call('/me/personal-records', { token: local.token, body: {
    operationId: crypto.randomUUID(), boardId, value: 20_000, correct: 10,
  } });
  assert.equal(mine.status, 200);
  async function rivalRun(value, board = boardId, correct = 10) {
    const start = await call('/games/math/runs', { token: rival.token, body: { boardId: board } });
    assert.equal(start.status, 200);
    const path = `/games/math/runs/${start.data.id}/result`;
    const body = { value, correct };
    assert.equal((await call(path, { token: rival.token, body })).status, 200);
    assert.equal((await call(path, { token: rival.token, body })).status, 200);
  }
  await rivalRun(19_000);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM push_outbox').get().n, 0);
  await publish(true);
  await rivalRun(21_000);
  await rivalRun(10_000, 'math:minusSprint-10:1');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM push_outbox').get().n, 0);
  await rivalRun(18_000);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM push_outbox').get().n, 1);
  const sent = [];
  await flushNotifications(env, Date.now(), async (target, _keys, notice) => {
    sent.push([target, notice.boardId]);
    return { ok: true };
  });
  assert.deepEqual(sent, [[endpoint, boardId]]);
});

test('Google ID tokens require the expected issuer, audience, nonce and valid signature', async t => {
  const { publicKey, privateKey } = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048,
    publicExponent: Uint8Array.of(1, 0, 1),
  }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', publicKey), kid: 'test-key', alg: 'RS256' };
  const env = { GOOGLE_CLIENT_ID: 'workbooks-client', GOOGLE_CLIENT_SECRET: 'test-secret' };
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://accounts.google.com', aud: env.GOOGLE_CLIENT_ID, iat: now, exp: now + 60, nonce: 'started', sub: 'google-subject' };
  const base64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  async function tokenFor(payload) {
    const signed = `${base64({ alg: 'RS256', kid: jwk.kid })}.${base64(payload)}`;
    const result = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(signed));
    return `${signed}.${Buffer.from(result).toString('base64url')}`;
  }
  let token = await tokenFor(claims);
  t.mock.method(globalThis, 'fetch', async url => Response.json(String(url).endsWith('/certs') ? { keys: [jwk] } : { id_token: token }));
  const callback = 'https://example.com/api/v1/auth/google/callback';
  assert.equal(await googleToken(env, callback, 'code', 'started'), claims.sub);
  await assert.rejects(googleToken(env, callback, 'code', 'wrong'));
  for (const invalid of [{ aud: 'other-client' }, { iss: 'https://example.com' }, { exp: now - 1 }]) {
    token = await tokenFor({ ...claims, ...invalid });
    await assert.rejects(googleToken(env, callback, 'code', 'started'));
  }
  const [header, , signature] = (await tokenFor(claims)).split('.');
  token = `${header}.${base64({ ...claims, sub: 'changed-subject' })}.${signature}`;
  await assert.rejects(googleToken(env, callback, 'code', 'started'));
});
