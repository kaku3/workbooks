import catalogue from '../src/data/workbooks-town-jobs-2026-v3.json' with { type: 'json' };
import { acquireJob, readJobCollection } from '../src/scripts/job-collection.js';
import { changeGacha, initialGacha, qualifiesForZombieClear, readGacha, PRIZES, towerFirstRun } from '../src/scripts/gacha-state.js';
import { boards, boardById, scoreFor, withCharacterName } from './boards.js';
import { flushNotifications, notificationsEnabled, queueCardNotifications, queueRankingNotifications, updateNotificationSettings } from './notifications.js';
import { googleToken, randomToken, digest } from './google.js';
import { applicationTerms, galleryJstDay, measureTitle, pixelBytes, titleLimit } from '../src/shops/gallery/application-format.js';
import { archive, exhibition } from '../src/shops/gallery/exhibits.js';

const sampleWorkIds = [...exhibition, ...archive].map(work => work.id);
const sampleWorkSlots = sampleWorkIds.map(() => '?').join(', ');

const DAY = 86400_000;
const emptyCards = readJobCollection({ getItem: () => null });
const jobIds = new Set(catalogue.JOBS.map(job => job.id));
const prizeIds = new Set(PRIZES.map(prize => prize.id));
const runId = /^[a-zA-Z0-9_-]{16,80}$/;
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const walletActions = new Set(['visit', 'open', 'draw', 'reward', 'chapter-reward', 'problem-reward',
  'math-reward', 'jump-clear-reward', 'zombie-clear-reward', 'tower-start', 'tower-purchase', 'tower-finish']);
const JST_OFFSET = 9 * 3600_000;

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function input(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) fail(415, 'json_required');
  const limit = 250_000;
  if (Number(request.headers.get('Content-Length')) > limit) fail(413, 'payload_too_large');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'invalid_json');
  const decoder = new TextDecoder();
  let length = 0, body = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      fail(413, 'payload_too_large');
    }
    body += decoder.decode(value, { stream: true });
  }
  body += decoder.decode();
  try {
    const value = JSON.parse(body);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    fail(400, 'invalid_json');
  }
}

function sql(env, query, ...args) {
  return env.DB.prepare(query).bind(...args);
}

function jstClock(now) {
  return new Date(now + JST_OFFSET);
}

function snapshot(player) {
  return {
    revision: player.revision, cards: JSON.parse(player.card),
    wallet: JSON.parse(player.wallet), migrated: Boolean(player.migrated),
  };
}

async function session(env, token) {
  if (typeof token !== 'string' || !runId.test(token)) return null;
  const hash = await digest(token);
  const now = Date.now();
  const player = await sql(env, `SELECT p.*, s.digest, s.expires, i.subject FROM sessions s
    JOIN players p ON p.id = s.player_id LEFT JOIN identities i ON i.player_id = p.id
    WHERE s.digest = ? AND s.expires > ? AND p.merged_into IS NULL`, hash, now).first();
  if (player && player.expires - now < 30 * DAY) {
    await sql(env, 'UPDATE sessions SET expires = MAX(expires, ?) WHERE digest = ?', now + 90 * DAY, hash).run();
  }
  return player;
}

async function issueSession(env, id, statements = [], previous = null, revokePrevious = false) {
  const token = randomToken();
  const hash = await digest(token);
  const changes = [...statements, sql(env, 'INSERT INTO sessions VALUES (?, ?, ?)', hash, id, Date.now() + 90 * DAY)];
  if (previous && notificationsEnabled(env)) {
    changes.push(id === previous.id
      ? sql(env, 'UPDATE push_subscriptions SET session_digest = ? WHERE session_digest = ?', hash, previous.digest)
      : sql(env, 'DELETE FROM push_subscriptions WHERE session_digest = ?', previous.digest));
  }
  if (revokePrevious) changes.push(sql(env, 'DELETE FROM sessions WHERE digest = ?', previous.digest));
  await env.DB.batch(changes);
  return { token, id };
}

function newPlayer(env, id) {
  return sql(env, 'INSERT INTO players (id, card, wallet) VALUES (?, ?, ?)', id,
    JSON.stringify(emptyCards), JSON.stringify(initialGacha(jstClock(Date.now()))));
}

function profile(player) {
  return { id: player.id, linked: Boolean(player.subject), nickname: player.nickname, listed: Boolean(player.listed) };
}

function maxima(left = {}, right = {}) {
  const next = { ...left };
  for (const [key, value] of Object.entries(right)) {
    next[key] = Math.max(Object.hasOwn(next, key) ? next[key] : 0, value);
  }
  return next;
}

function union(left = [], right = []) {
  return [...new Set([...left, ...right])];
}

function mergeCards(left, right, now) {
  const countsById = maxima(left.countsById, right.countsById);
  const completed = [left.completedAtMs, right.completedAtMs].filter(value => value !== null);
  return {
    schemaVersion: 1, countsById,
    lastPickupAtMs: Math.max(left.lastPickupAtMs ?? -1, right.lastPickupAtMs ?? -1) === -1
      ? null : Math.max(left.lastPickupAtMs ?? -1, right.lastPickupAtMs ?? -1),
    lastBonusDateJst: [left.lastBonusDateJst, right.lastBonusDateJst].filter(Boolean).sort().at(-1) ?? null,
    completedAtMs: completed.length ? Math.min(...completed) : catalogue.JOBS.every(job => countsById[job.id] > 0) ? now : null,
  };
}

function mergeWallet(left, right, coins) {
  const grants = { ...left.grants };
  for (const [day, incoming] of Object.entries(right.grants)) {
    const old = grants[day] ?? {};
    grants[day] = {
      workbooks: union(old.workbooks, incoming.workbooks),
      workbookCoins: maxima(old.workbookCoins, incoming.workbookCoins),
      mathModes: union(old.mathModes, incoming.mathModes),
      jumpStages: union(old.jumpStages, incoming.jumpStages),
      login: Boolean(old.login || incoming.login), towerClear: Boolean(old.towerClear || incoming.towerClear),
    };
    const firstRun = towerFirstRun(old) ?? towerFirstRun(incoming);
    if (firstRun) grants[day].towerFirstRun = firstRun;
    const purchase = old.towerPurchase ?? incoming.towerPurchase;
    if (purchase) grants[day].towerPurchase = {
      ...purchase, claimed: purchase.claimed || (incoming.towerPurchase?.runId === purchase.runId && incoming.towerPurchase.claimed),
    };
  }
  const chapterRewards = { ...left.chapterRewards };
  for (const [key, chapters] of Object.entries(right.chapterRewards ?? {})) chapterRewards[key] = union(chapterRewards[key], chapters);
  const owned = maxima(left.owned, right.owned);
  return {
    ...left, coins, owned, grants, chapterRewards, introSeen: Boolean(left.introSeen || right.introSeen),
    firstDay: [left.firstDay, right.firstDay].sort()[0],
    bonusLineDay: [left.bonusLineDay, right.bonusLineDay].filter(Boolean).sort().at(-1) ?? null,
    history: (left.history.length ? left.history : right.history).slice(0, 50),
    thinkLabRewards: union(left.thinkLabRewards, right.thinkLabRewards),
    jumpClears: union(left.jumpClears, right.jumpClears),
    zombieClears: union(left.zombieClears, right.zombieClears),
  };
}

function validation(callback) {
  try { return callback(); } catch { fail(400, 'invalid_legacy_save'); }
}

function legacyCards(value, now) {
  const cards = validation(() => readJobCollection({ getItem: () => JSON.stringify(value) }));
  if (Object.entries(cards.countsById).some(([id, count]) => !jobIds.has(id) || count > 10_000) ||
      cards.lastPickupAtMs > now + DAY || cards.completedAtMs > now + DAY) fail(400, 'invalid_legacy_save');
  return cards;
}

function legacyWallet(value) {
  const wallet = validation(() => readGacha({ getItem: () => JSON.stringify(value) }));
  if (!wallet || !wallet.owned || !wallet.grants || Object.entries(wallet.owned)
    .some(([id, count]) => !prizeIds.has(id) || count > 10_000)) fail(400, 'invalid_legacy_save');
  const safe = key => /^[\w-]{1,64}$/.test(key) && !Object.hasOwn(Object.prototype, key) && key !== 'prototype';
  const strings = value => Array.isArray(value) ? value.filter(key => typeof key === 'string' && safe(key)) : [];
  const grants = Object.fromEntries(Object.entries(wallet.grants).filter(([key]) => dayPattern.test(key)).map(([day, data]) => [day, {
    workbooks: strings(data?.workbooks),
    workbookCoins: Object.fromEntries(Object.entries(data?.workbookCoins ?? {}).filter(([key, amount]) => safe(key) && amount <= 20)),
    mathModes: strings(data?.mathModes), jumpStages: (data?.jumpStages ?? []).filter(stage => stage < 7),
    login: data?.login === true, towerClear: data?.towerClear === true,
  }]));
  return {
    ...initialGacha(), coins: wallet.coins, firstDay: wallet.firstDay, introSeen: wallet.introSeen === true,
    bonusLineDay: dayPattern.test(wallet.bonusLineDay) ? wallet.bonusLineDay : null,
    owned: wallet.owned, grants, history: wallet.history.filter(item => prizeIds.has(item?.id)).slice(0, 50)
      .map(({ id, at, rarity }) => ({ id, at, rarity })),
    chapterRewards: Object.fromEntries(Object.entries(wallet.chapterRewards ?? {}).filter(([key]) => safe(key))
      .map(([key, chapters]) => [key, strings(chapters)])),
    jumpClears: wallet.jumpClears ?? [], zombieClears: wallet.zombieClears ?? [], thinkLabRewards: strings(wallet.thinkLabRewards),
  };
}

function receipt(env, player, id, fingerprint, result, now) {
  return sql(env, 'INSERT INTO receipts VALUES (?, ?, ?, ?, ?, ?)',
    player.id, id, player.revision, fingerprint, JSON.stringify(result), now);
}

function writeSave(env, id, save) {
  return sql(env, 'UPDATE players SET revision = revision + 1, card = ?, wallet = ?, migrated = ? WHERE id = ?',
    JSON.stringify(save.cards), JSON.stringify(save.wallet), Number(save.migrated), id);
}

function walletEvent(env, id, operation, kind, before, after, now) {
  return sql(env, 'INSERT INTO wallet_events VALUES (?, ?, ?, ?, ?, ?)', id, operation, kind, after - before, after, now);
}

async function rateLimit(env, bucket, max, windowMs) {
  const window = Math.floor(Date.now() / windowMs) * windowMs;
  const row = await sql(env, `INSERT INTO request_limits VALUES (?, ?, 1)
    ON CONFLICT(bucket, window) DO UPDATE SET hits = hits + 1 WHERE hits < ? RETURNING hits`,
  bucket, window, max).first();
  if (!row) fail(429, 'rate_limited');
}

async function mutate(env, id, operation, fingerprint, apply) {
  if (!runId.test(operation ?? '')) fail(400, 'invalid_operation_id');
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await sql(env, 'SELECT fingerprint, result FROM receipts WHERE player_id = ? AND id = ?', id, operation).first();
    if (existing) {
      if (existing.fingerprint !== fingerprint) fail(409, 'operation_conflict');
      return JSON.parse(existing.result);
    }
    const player = await sql(env, 'SELECT * FROM players WHERE id = ? AND merged_into IS NULL', id).first();
    if (!player) fail(401, 'invalid_session');
    const save = snapshot(player);
    const now = Date.now();
    const { result, statements = [] } = apply(save, now);
    save.revision++;
    const response = { ...result, revision: save.revision };
    try {
      await env.DB.batch([receipt(env, player, operation, fingerprint, response, now), writeSave(env, id, save), ...statements]);
      return response;
    } catch (error) {
      if (!/stale_revision|UNIQUE constraint failed: receipts/.test(error.message)) throw error;
    }
  }
  fail(409, 'save_busy');
}

const bestConflict = `ON CONFLICT(player_id, board_id, record_class) DO UPDATE SET
  value = excluded.value, sort_value = excluded.sort_value, secondary = excluded.secondary,
  received = excluded.received, character_id = excluded.character_id
  WHERE (excluded.sort_value, excluded.secondary, -excluded.received) >
    (bests.sort_value, bests.secondary, -bests.received)`;
const bestColumns = '(player_id, board_id, record_class, value, sort_value, secondary, received, character_id)';

function record(env, id, board, kind, score, time) {
  return sql(env, `INSERT INTO bests ${bestColumns} VALUES (?, ?, ?, ?, ?, ?, ?, ?) ${bestConflict}`,
    id, board.id, kind, score.value, score.sortValue, score.secondary, time, score.characterId ?? null);
}

async function submitRun(env, player, game, id, body) {
  const run = await sql(env, 'SELECT * FROM runs WHERE id = ? AND player_id = ?', id, player.id).first();
  const board = boardById.get(run?.board_id);
  if (board?.game !== game || !board) fail(404, 'run_missing');
  const score = scoreFor(board, body);
  if (!score) fail(400, 'invalid_score');
  const result = JSON.stringify(score);
  const now = Date.now();
  if (run.result !== null && run.result !== result) fail(409, 'result_conflict');
  if (run.result === null && (now - run.started > 2 * DAY ||
      (board.count && score.value > now - run.started + 120_000))) fail(422, 'invalid_run_time');
  const changes = [
    sql(env, 'UPDATE runs SET result = ?, received = ? WHERE id = ? AND result IS NULL', result, now, id),
    sql(env, 'SELECT result, received FROM runs WHERE id = ?', id),
    ...['online', 'personal'].map(kind => sql(env, `INSERT INTO bests ${bestColumns}
      SELECT player_id, board_id, ?, ?, ?, ?, received, ? FROM runs WHERE id = ? AND result = ?
      AND EXISTS (SELECT 1 FROM players WHERE id = runs.player_id AND merged_into IS NULL) ${bestConflict}`,
    kind, score.value, score.sortValue, score.secondary, score.characterId ?? null, id, result)),
  ];
  if (run.result === null && notificationsEnabled(env)) {
    changes.push(queueRankingNotifications(env, id, player.id, board.id, score, now));
  }
  const [, saved] = await env.DB.batch(changes);
  if (saved.results[0]?.result !== result) fail(409, 'result_conflict');
  return { saved: true };
}

async function mergeAccounts(env, player, body) {
  const guest = await session(env, body.guestToken);
  if (!player.subject || !guest || guest.subject || player.id === guest.id) fail(409, 'merge_unavailable');
  if (body.targetRevision !== player.revision || body.guestRevision !== guest.revision) fail(409, 'stale_preview');
  const now = Date.now();
  const save = snapshot(player);
  const source = snapshot(guest);
  const oldBalance = save.wallet.coins;
  save.cards = mergeCards(save.cards, source.cards, now);
  save.wallet = mergeWallet(save.wallet, source.wallet, Math.max(save.wallet.coins, source.wallet.coins));
  save.migrated ||= source.migrated;
  const id = randomToken();
  await env.DB.batch([
    receipt(env, player, id, 'merge', {}, now), receipt(env, guest, id, 'merge', {}, now),
    writeSave(env, player.id, save),
    walletEvent(env, player.id, id, 'merge', oldBalance, save.wallet.coins, now),
    sql(env, `INSERT INTO bests ${bestColumns} SELECT ?, board_id, record_class, value, sort_value, secondary, received, character_id
      FROM bests WHERE player_id = ? ${bestConflict}`, player.id, guest.id),
    sql(env, 'UPDATE runs SET player_id = ? WHERE player_id = ?', player.id, guest.id),
    sql(env, `INSERT OR IGNORE INTO gallery_likes (work_id, player_id)
      SELECT work_id, ? FROM gallery_likes WHERE player_id = ?`, player.id, guest.id),
    sql(env, 'DELETE FROM gallery_likes WHERE player_id = ?', guest.id),
    sql(env, 'DELETE FROM bests WHERE player_id = ?', guest.id),
    sql(env, 'DELETE FROM sessions WHERE player_id = ?', guest.id),
    sql(env, 'UPDATE players SET merged_into = ?, revision = revision + 1 WHERE id = ?', player.id, guest.id),
  ]);
  return { ...save, revision: save.revision + 1, mergedFrom: guest.id };
}

async function authRoute(env, path, request, player) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) fail(503, 'google_unconfigured');
  const callback = new URL('/api/v1/auth/google/callback', env.API_ORIGIN || request.url).href;
  const now = Date.now();
  if (path.endsWith('/start') && request.method === 'POST') {
    const { challenge, purpose } = await input(request);
    if (!/^[a-f\d]{64}$/.test(challenge ?? '') || !['link', 'login'].includes(purpose)) fail(400, 'invalid_auth');
    if (purpose === 'link' && (!player || player.subject)) fail(409, 'link_unavailable');
    const state = randomToken(), nonce = randomToken();
    await sql(env, `INSERT INTO auth_attempts (state, nonce, challenge, player_id, session_digest, purpose, expires)
      VALUES (?, ?, ?, ?, ?, ?, ?)`, state, nonce, challenge, player?.id ?? null, player?.digest ?? null, purpose, now + 600_000).run();
    const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authorize.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callback,
      response_type: 'code', scope: 'openid', state, nonce, prompt: 'select_account' });
    return { url: authorize.href };
  }
  if (path.endsWith('/callback') && request.method === 'GET') {
    const parameters = new URL(request.url).searchParams;
    const state = parameters.get('state');
    const target = new URL(env.TOWN_PATH, env.SITE_ORIGIN);
    try {
      if (!state || !parameters.has('code')) fail(400, 'google_cancelled');
      const attempt = await sql(env, 'SELECT * FROM auth_attempts WHERE state = ? AND expires > ? AND code_digest IS NULL', state, now).first();
      if (!attempt) fail(400, 'invalid_auth');
      const subject = await googleToken(env, callback, parameters.get('code'), attempt.nonce);
      const code = randomToken();
      const { meta } = await sql(env, `UPDATE auth_attempts SET code_digest = ?, subject = ?, expires = ?
        WHERE state = ? AND code_digest IS NULL AND expires > ?`, await digest(code), subject, now + 120_000, state, Date.now()).run();
      if (!meta.changes) fail(409, 'invalid_auth');
      target.hash = new URLSearchParams({ townAuth: code });
    } catch {
      target.hash = 'townAuthError=1';
    }
    return new Response(null, { status: 303, headers: { Location: target.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  }
  if (path.endsWith('/complete') && request.method === 'POST') {
    const { code, verifier } = await input(request);
    if (!runId.test(code ?? '') || !runId.test(verifier ?? '')) fail(400, 'invalid_auth');
    const attempt = await sql(env, `DELETE FROM auth_attempts WHERE code_digest = ? AND challenge = ?
      AND expires > ? RETURNING *`, await digest(code), await digest(verifier), now).first();
    if (!attempt || (attempt.player_id && attempt.session_digest !== player?.digest)) fail(400, 'invalid_auth');
    const identity = await sql(env, 'SELECT player_id FROM identities WHERE subject = ?', attempt.subject).first();
    if (identity) {
      const updated = await issueSession(env, identity.player_id, [], player);
      return { ...updated, mergeAvailable: Boolean(player && !player.subject && player.id !== updated.id) };
    }
    const id = attempt.purpose === 'link' ? player.id : crypto.randomUUID();
    const statements = attempt.purpose === 'link' ? [] : [newPlayer(env, id)];
    statements.push(sql(env, 'INSERT INTO identities VALUES (?, ?)', attempt.subject, id));
    const updated = await issueSession(env, id, statements, player, attempt.purpose === 'link');
    return { ...updated, mergeAvailable: Boolean(player && !player.subject && player.id !== id) };
  }
  fail(404, 'not_found');
}

async function scores(env, player, path, method, request) {
  if (path === '/leaderboards' && method === 'GET') return { boards };
  const match = /^\/(me\/)?leaderboards\/([^/]+)$/.exec(path);
  if (match && method === 'GET') {
    const board = boardById.get(decodeURIComponent(match[2]));
    if (!board) fail(404, 'board_missing');
    const ordering = 'b.sort_value DESC, b.secondary DESC, b.received, b.player_id';
    const publicRows = `FROM bests b JOIN players p ON p.id = b.player_id
      WHERE b.board_id = ? AND b.record_class = 'online' AND p.listed = 1 AND p.merged_into IS NULL`;
    if (!match[1]) {
      const { results } = await sql(env, `SELECT p.nickname, b.value, b.secondary, b.character_id ${publicRows}
        ORDER BY ${ordering} LIMIT 20`, board.id).all();
      return { board, entries: results.map((row, index) => ({ ...withCharacterName(row), rank: index + 1 })) };
    }
    if (!player) fail(401, 'invalid_session');
    const personal = await sql(env, `SELECT value, secondary, character_id FROM bests
      WHERE player_id = ? AND board_id = ? AND record_class = 'personal'`, player.id, board.id).first();
    const published = await sql(env, `SELECT rank, value, secondary, character_id FROM (
      SELECT b.player_id, b.value, b.secondary, b.character_id, ROW_NUMBER() OVER (ORDER BY ${ordering}) AS rank ${publicRows}
    ) WHERE player_id = ?`, board.id, player.id).first();
    return { personal: withCharacterName(personal), published: withCharacterName(published) };
  }
  return null;
}

async function submitGalleryApplication(env, player, body) {
  const workId = body?.workId;
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const name = typeof body?.displayName === 'string' ? body.displayName.trim() : '';
  const pixels = body?.pixels;
  if (typeof workId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(workId) ||
      !title || title.length > 512 || measureTitle(title, titleLimit).text !== title ||
      (body.displayName !== undefined && typeof body.displayName !== 'string') ||
      name.length > 24 || /\p{Cc}/u.test(title + name) ||
      body.accepted !== true || body.termsVersion !== applicationTerms ||
      typeof pixels !== 'string' || pixels.length !== Math.ceil(pixelBytes / 3) * 4) {
    fail(400, 'invalid_gallery_application');
  }
  let rgba;
  try {
    rgba = atob(pixels);
  } catch {
    fail(400, 'invalid_gallery_application');
  }
  if (rgba.length !== pixelBytes || btoa(rgba) !== pixels) fail(400, 'invalid_gallery_application');
  await rateLimit(env, `gallery:${player.id}`, 12, 60_000);
  const fingerprint = await digest(JSON.stringify([title, name, pixels, applicationTerms]));
  const now = Date.now();
  const day = galleryJstDay(now);
  const applicantIds = 'SELECT ? UNION ALL SELECT id FROM players WHERE merged_into = ?';
  // The insert trigger claims the day in the same statement as the new application.
  await sql(env, `INSERT INTO gallery_applications
      (id, player_id, work_id, fingerprint, title, display_name, rgba_base64, terms_version, submitted_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM gallery_daily_claims
      WHERE player_id IN (${applicantIds}) AND jst_day = ?
    ) AND NOT EXISTS (
      SELECT 1 FROM gallery_applications
      WHERE player_id IN (${applicantIds}) AND work_id = ? AND fingerprint = ?
    ) ON CONFLICT(player_id, work_id, fingerprint) DO NOTHING`,
    crypto.randomUUID(), player.id, workId, fingerprint, title, name || '匿名', pixels, applicationTerms, now,
    player.id, player.id, day, player.id, player.id, workId, fingerprint).run();
  const receipt = await sql(env, `SELECT id, status FROM gallery_applications
    WHERE player_id IN (${applicantIds}) AND work_id = ? AND fingerprint = ?
    ORDER BY submitted_at, id LIMIT 1`, player.id, player.id, workId, fingerprint).first();
  if (!receipt) fail(429, 'gallery_daily_limit');
  return receipt;
}

async function publishedGalleryIds(env) {
  const url = new URL('shops/gallery/published.json', new URL(env.TOWN_PATH, env.SITE_ORIGIN));
  const catalog = await fetch(url, { cf: { cacheTtl: 30 } }).then(async response => {
    if (response.ok) return response.json();
  }).catch(() => null);
  if (catalog?.version !== 1 || !Array.isArray(catalog.works)) fail(503, 'gallery_catalog_unavailable');
  return new Set(catalog.works.map(work => work.id));
}

async function galleryLikes(env, player) {
  const { results } = await sql(env, `SELECT l.work_id AS id, COUNT(*) AS count, MAX(l.player_id = ?) AS liked, a.status
    FROM gallery_likes l LEFT JOIN gallery_applications a ON a.id = l.work_id
    WHERE a.status IN ('approved', 'published') OR l.work_id IN (${sampleWorkSlots})
    GROUP BY l.work_id`, player?.id ?? '', ...sampleWorkIds).all();
  const catalog = results.some(row => row.status === 'approved') ? await publishedGalleryIds(env) : null;
  return { likes: results
    .filter(row => row.status !== 'approved' || catalog.has(row.id))
    .map(({ id, count, liked }) => ({ id, count, liked: Boolean(liked) })) };
}

async function setGalleryLike(env, player, id, body) {
  if (typeof body?.liked !== 'boolean') fail(400, 'invalid_gallery_like');
  if (!sampleWorkIds.includes(id)) {
    const work = await sql(env, 'SELECT status FROM gallery_applications WHERE id = ?', id).first();
    const available = work?.status === 'published' || (work?.status === 'approved' && (await publishedGalleryIds(env)).has(id));
    if (!available) fail(404, 'gallery_work_missing');
  }
  const change = body.liked
    ? sql(env, `INSERT OR IGNORE INTO gallery_likes (work_id, player_id)
        SELECT ?, id FROM players WHERE id = ? AND merged_into IS NULL`, id, player.id)
    : sql(env, 'DELETE FROM gallery_likes WHERE work_id = ? AND player_id = ?', id, player.id);
  const [, { results: [row] }] = await env.DB.batch([change, sql(env,
    'SELECT COUNT(*) AS count, MAX(player_id = ?) AS liked FROM gallery_likes WHERE work_id = ?', player.id, id)]);
  return { id, count: row.count, liked: Boolean(row.liked) };
}

async function route(env, path, request) {
  const method = request.method;
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  const player = token ? await session(env, token) : null;
  if (token && !player) fail(401, 'invalid_session');
  if (method !== 'GET') {
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) await rateLimit(env, `ip:${await digest(ip)}`, 360, 60_000);
    if (player) await rateLimit(env, `player:${player.id}`, 90, 60_000);
    if (ip && path === '/session/guest') await rateLimit(env, `guest:${await digest(ip)}`, 25, 60_000);
  }
  if (path.startsWith('/auth/google/')) return authRoute(env, path, request, player);
  if (path === '/notifications/config' && method === 'GET') {
    return { publicKey: notificationsEnabled(env) ? env.VAPID_PUBLIC_KEY : null };
  }
  const leaderboard = await scores(env, player, path, method, request);
  if (leaderboard) return leaderboard;
  if (path === '/gallery/likes' && method === 'GET') return galleryLikes(env, player);
  if (path === '/session/guest' && method === 'POST') {
    await input(request);
    const id = crypto.randomUUID();
    return issueSession(env, id, [newPlayer(env, id)]);
  }
  if (!player) fail(401, 'invalid_session');
  const galleryLike = /^\/gallery\/likes\/([a-z\d-]{1,36})$/.exec(path);
  if (galleryLike && method === 'POST') return setGalleryLike(env, player, galleryLike[1], await input(request));
  if (path === '/gallery/applications' && method === 'POST') {
    return submitGalleryApplication(env, player, await input(request));
  }
  const notificationAction = /^\/me\/notifications\/(status|save|disable)$/.exec(path);
  if (notificationAction && method === 'POST') {
    return updateNotificationSettings(env, player, notificationAction[1], await input(request));
  }
  if (path === '/me' && method === 'GET') return profile(player);
  if (path === '/me/save' && method === 'GET') return snapshot(player);
  if (path === '/session/logout' && method === 'POST') {
    await sql(env, 'DELETE FROM sessions WHERE digest = ?', player.digest).run();
    return { saved: true };
  }
  if (path === '/me' && method === 'DELETE') {
    await env.DB.batch([
      sql(env, 'DELETE FROM runs WHERE player_id IN (SELECT id FROM players WHERE merged_into = ?)', player.id),
      sql(env, 'DELETE FROM players WHERE id = ? OR merged_into = ?', player.id, player.id),
    ]);
    return { saved: true };
  }
  if (path === '/me/profile' && method === 'PATCH') {
    const body = await input(request);
    const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : '';
    if (!player.subject || typeof body.listed !== 'boolean' || [...nickname].length > 24 ||
        (body.listed && !nickname) || /[\p{Cc}\p{Cf}]/u.test(nickname)) fail(400, 'invalid_profile');
    await sql(env, 'UPDATE players SET nickname = ?, listed = ? WHERE id = ?', nickname, Number(body.listed), player.id).run();
    return { ...profile(player), nickname, listed: body.listed };
  }
  if (path === '/account/merge' && method === 'POST') return mergeAccounts(env, player, await input(request));
  const start = /^\/games\/([^/]+)\/runs$/.exec(path);
  if (start && method === 'POST') {
    const { boardId } = await input(request);
    if (boardById.get(boardId)?.game !== start[1]) fail(400, 'board_missing');
    const id = crypto.randomUUID();
    await sql(env, 'INSERT INTO runs (id, player_id, board_id, started) VALUES (?, ?, ?, ?)', id, player.id, boardId, Date.now()).run();
    return { id };
  }
  const finish = /^\/games\/([^/]+)\/runs\/([^/]+)\/result$/.exec(path);
  if (finish && method === 'POST') return submitRun(env, player, finish[1], finish[2], await input(request));
  if (path === '/me/personal-records' && method === 'POST') {
    const body = await input(request);
    const board = boardById.get(body.boardId);
    const score = board && scoreFor(board, body);
    if (!score) fail(400, 'invalid_score');
    return mutate(env, player.id, body.operationId, await digest(JSON.stringify(body)), (_save, now) => ({
      result: { saved: true }, statements: [record(env, player.id, board, 'personal', score, now)],
    }));
  }
  if (method !== 'POST' || !['/me/imports', '/collections/job-card/claims', '/collections/gacha-prize/draws', '/rewards/claims'].includes(path)) fail(404, 'not_found');
  const body = await input(request);
  return mutate(env, player.id, body.operationId, await digest(path + JSON.stringify(body)), (save, now) => {
    if (path === '/me/imports') {
      const oldBalance = save.wallet.coins;
      if (body.cards) save.cards = mergeCards(save.cards, legacyCards(body.cards, now), now);
      let walletCredit = 'none';
      if (body.wallet) {
        const old = legacyWallet(body.wallet);
        const cap = Number(env.LEGACY_COIN_LIMIT || 100);
        const credit = !save.migrated && old.coins <= cap;
        walletCredit = credit ? 'applied' : save.migrated ? 'already_applied' : 'over_limit';
        save.wallet = mergeWallet(save.wallet, old, credit ? Math.max(save.wallet.coins, old.coins) : save.wallet.coins);
        save.migrated ||= credit;
      }
      const statements = [];
      if (body.records !== undefined && (!Array.isArray(body.records) || body.records.length > boards.length)) fail(400, 'invalid_legacy_save');
      for (const item of body.records ?? []) {
        const board = boardById.get(item?.boardId);
        const score = board && scoreFor(board, item);
        if (score) statements.push(record(env, player.id, board, 'personal', score, now));
      }
      if (save.wallet.coins !== oldBalance) {
        statements.push(walletEvent(env, player.id, body.operationId, 'import', oldBalance, save.wallet.coins, now));
      }
      return { result: { cards: save.cards, wallet: save.wallet, walletCredit }, statements };
    }
    if (path === '/collections/job-card/claims') {
      if (!['pickup', 'bonus'].includes(body.kind)) fail(400, 'invalid_claim');
      const acquired = acquireJob(catalogue.JOBS, save.cards, body.kind, now, Math.random);
      if (acquired) save.cards = acquired.state;
      return { result: { state: save.cards, acquired: acquired ? {
        jobId: acquired.job.id, copies: acquired.copies, completed: acquired.completed,
      } : null } };
    }
    const action = path.endsWith('/draws') ? { type: 'draw' } : body.action;
    if (!action || !walletActions.has(action.type) || (action.type === 'draw' && !path.endsWith('/draws')) ||
        (action.type === 'jump-clear-reward' && (action.stage > 6 || action.character > 23)) ||
        (action.type === 'zombie-clear-reward' && !qualifiesForZombieClear(action)) ||
        (['tower-start', 'tower-purchase'].includes(action.type) &&
          (typeof action.runId !== 'string' || !action.runId.length || action.runId.length > 80 || !dayPattern.test(action.day))) ||
        (action.type === 'tower-finish' && (!Array.isArray(action.purchaseDays) ||
          action.purchaseDays.some(day => typeof day !== 'string' || !dayPattern.test(day)) ||
          new Set(action.purchaseDays).size > 366))) fail(400, 'invalid_reward');
    if (action.type === 'draw' && save.wallet.coins < 3) fail(409, 'insufficient_coins');
    const before = save.wallet.coins;
    const changed = changeGacha(save.wallet, action, jstClock(now), Math.random);
    if (action.type === 'draw') changed.result.at = new Date(now).toISOString();
    changed.state.history = changed.state.history.slice(0, 50);
    save.wallet = changed.state;
    const amount = save.wallet.coins - before;
    const eligible = !['visit', 'open', 'draw', 'tower-start', 'tower-purchase'].includes(action.type);
    return { result: { ...changed, reward: eligible && amount > 0 ? {
      eventId: body.operationId, workbookId: action.id, amount, balanceAfter: save.wallet.coins, kind: action.type,
    } : null }, statements: amount ? [walletEvent(env, player.id, body.operationId, action.type, before, save.wallet.coins, now)] : [] };
  });
}

export default {
  async scheduled(controller, env) {
    const now = Date.now();
    if (controller.cron === '*/5 * * * *') {
      if (notificationsEnabled(env)) {
        await queueCardNotifications(env, now);
        await flushNotifications(env, now);
      }
      return;
    }
    await env.DB.batch([
      sql(env, 'DELETE FROM request_limits WHERE window < ?', now - DAY),
      sql(env, 'DELETE FROM auth_attempts WHERE expires < ?', now),
      sql(env, 'DELETE FROM sessions WHERE expires < ?', now),
      sql(env, 'DELETE FROM runs WHERE result IS NULL AND started < ?', now - 2 * DAY),
    ]);
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/v1(?=\/)/, '');
    if (path === url.pathname) return new Response(null, { status: 404 });
    const origin = request.headers.get('Origin');
    const allowed = origin === env.SITE_ORIGIN;
    const callback = path === '/auth/google/callback' && request.method === 'GET';
    const publicRead = request.method === 'GET' && (path === '/gallery/likes' || /^\/leaderboards(?:\/[^/]+)?$/.test(path));
    const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' });
    if (allowed) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers });
    if (!allowed && !callback && !(publicRead && !origin)) return Response.json({ error: 'origin_denied' }, { status: 403, headers });
    try {
      const result = await route(env, path, request);
      return result instanceof Response ? result : Response.json(result, { headers });
    } catch (error) {
      if (!error.status) console.error('Workbooks API request failed', path, error.message);
      return Response.json({ error: error.status ? error.message : 'server_error' }, { status: error.status || 500, headers });
    }
  },
};
