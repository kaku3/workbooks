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
  const result = await call(boardPath);
  assert.deepEqual(result.data.entries.map(row => row.value), [15_000, 24_000]);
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
  assert.deepEqual([...new Set(supported.map(board => board.game))], ['math', 'jump-man', 'tower-20']);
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
      assert.equal(destination.href, new URL('game-tower-20/', gamesURL).href);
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
  const save = await call('/me/save', { token: loggedIn.token });
  const merge = await call('/account/merge', { token: loggedIn.token, body: {
    guestToken: second.token, guestRevision: card.data.revision, targetRevision: save.data.revision,
  } });
  assert.equal(merge.status, 200);
  assert.deepEqual(merge.data.cards.countsById, card.data.state.countsById);
  assert.equal((await call('/me', { token: second.token })).status, 401);
  assert.equal((await call('/me', { token: loggedIn.token, method: 'DELETE' })).status, 200);
  assert.equal((await call('/me', { token: linked.token })).status, 401);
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
