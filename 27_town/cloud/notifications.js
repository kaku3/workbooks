import { buildPushPayload } from '@block65/webcrypto-web-push';
import { PICKUP_INTERVAL } from '../src/scripts/job-collection.js';
import { boardById } from './boards.js';

const minute = 60_000;
const cardTime = `COALESCE(json_extract(p.card, '$.lastPickupAtMs') + ${PICKUP_INTERVAL}, 0)`;
const pushHost = /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/;
const jstClock = now => new Date(now + 9 * 60 * minute);

function query(env, text, ...parameters) {
  return env.DB.prepare(text).bind(...parameters);
}

export function notificationsEnabled(env) {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
}

function validEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2500) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash
      && pushHost.test(url.hostname) && url.pathname.length > 1;
  } catch {
    return false;
  }
}

function notificationError(status, message) {
  throw Object.assign(new Error(message), { status });
}

export async function updateNotificationSettings(env, player, action, body) {
  if (!notificationsEnabled(env)) notificationError(503, 'notifications_unconfigured');
  const { endpoint } = body;
  if (!validEndpoint(endpoint)) notificationError(400, 'invalid_push_endpoint');
  if (action === 'status') {
    const saved = await query(env, 'SELECT card, ranking FROM push_subscriptions WHERE endpoint = ? AND session_digest = ?',
      endpoint, player.digest).first();
    return { enabled: Boolean(saved), card: Boolean(saved?.card), ranking: Boolean(saved?.ranking) };
  }
  if (action === 'disable') {
    await query(env, 'DELETE FROM push_subscriptions WHERE endpoint = ? AND session_digest = ?', endpoint, player.digest).run();
    return { enabled: false };
  }

  const { keys, card, ranking } = body;
  if (typeof card !== 'boolean' || typeof ranking !== 'boolean' || (!card && !ranking)
      || !/^[A-Za-z0-9_-]{87}$/.test(keys?.p256dh ?? '') || !/^[A-Za-z0-9_-]{22}$/.test(keys?.auth ?? '')) {
    notificationError(400, 'invalid_push_preferences');
  }
  await env.DB.batch([
    query(env, `DELETE FROM push_outbox WHERE endpoint = ? AND (
      NOT EXISTS (SELECT 1 FROM push_subscriptions WHERE endpoint = ? AND session_digest = ?)
      OR (kind IN ('card', 'bonus') AND ? = 0) OR (kind = 'ranking' AND ? = 0))`,
    endpoint, endpoint, player.digest, Number(card), Number(ranking)),
    query(env, `INSERT INTO push_subscriptions (endpoint, session_digest, keys_json, card, ranking)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET
        card_notified_at = CASE WHEN push_subscriptions.session_digest = excluded.session_digest
          THEN push_subscriptions.card_notified_at ELSE NULL END,
        bonus_notified_day = CASE WHEN push_subscriptions.session_digest = excluded.session_digest
          THEN push_subscriptions.bonus_notified_day ELSE NULL END,
        session_digest = excluded.session_digest, keys_json = excluded.keys_json,
        card = excluded.card, ranking = excluded.ranking`,
    endpoint, player.digest, JSON.stringify({ p256dh: keys.p256dh, auth: keys.auth }), Number(card), Number(ranking)),
  ]);
  return { enabled: true, card, ranking };
}

export function queueRankingNotifications(env, runId, owner, boardId, score, received) {
  return query(env, `INSERT OR IGNORE INTO push_outbox (endpoint, event_id, kind, board_id, created, due_at)
    SELECT n.endpoint, ?, 'ranking', ?, ?, ? FROM push_subscriptions n
    JOIN sessions s ON s.digest = n.session_digest
    JOIN players recipient ON recipient.id = s.player_id
    JOIN bests own ON own.player_id = recipient.id AND own.board_id = ? AND own.record_class = 'personal'
    WHERE n.ranking = 1 AND s.expires > ? AND recipient.id <> ? AND recipient.merged_into IS NULL
      AND (own.sort_value, own.secondary) < (?, ?)
      AND EXISTS (SELECT 1 FROM bests b JOIN players p ON p.id = b.player_id JOIN runs r ON r.id = ?
        WHERE r.received = ? AND b.player_id = ? AND b.board_id = ? AND b.record_class = 'online'
          AND b.received = r.received AND b.sort_value = ? AND b.secondary = ? AND p.listed = 1)`,
  runId, boardId, received, received, boardId, received, owner, score.sortValue, score.secondary,
  runId, received, owner, boardId, score.sortValue, score.secondary);
}

export async function queueCardNotifications(env, now) {
  // Record the placement and enqueue delivery together so each pickup window is notified once.
  const due = `FROM push_subscriptions n JOIN sessions s ON s.digest = n.session_digest
    JOIN players p ON p.id = s.player_id WHERE n.card = 1 AND s.expires > ?
    AND p.merged_into IS NULL AND ${cardTime} <= ? AND n.card_notified_at IS NOT ${cardTime}`;
  const statements = [
    query(env, `INSERT OR IGNORE INTO push_outbox (endpoint, event_id, kind, card_at, created, due_at)
      SELECT n.endpoint, 'card:' || ${cardTime}, 'card', ${cardTime}, ?, ? ${due}`, now, now, now, now),
    query(env, `UPDATE push_subscriptions SET card_notified_at = ready.at
      FROM (SELECT n.endpoint, ${cardTime} AS at ${due}) ready WHERE push_subscriptions.endpoint = ready.endpoint`, now, now),
  ];
  const date = jstClock(now);
  if (date.getUTCDay() === 0) {
    const day = date.toISOString().slice(0, 10);
    const sunday = `FROM push_subscriptions n JOIN sessions s ON s.digest = n.session_digest
      JOIN players p ON p.id = s.player_id WHERE n.card = 1 AND s.expires > ? AND p.merged_into IS NULL
      AND n.bonus_notified_day IS NOT ? AND json_extract(p.card, '$.lastBonusDateJst') IS NOT ?`;
    statements.push(
      query(env, `INSERT OR IGNORE INTO push_outbox (endpoint, event_id, kind, created, due_at)
        SELECT n.endpoint, ?, 'bonus', ?, ? ${sunday}`, `bonus:${day}`, now, now, now, day, day),
      query(env, `UPDATE push_subscriptions SET bonus_notified_day = ?
        WHERE endpoint IN (SELECT n.endpoint ${sunday})`, day, now, day, day),
    );
  }
  await env.DB.batch(statements);
}

async function deliver(env, queued, now, send) {
  const { endpoint, event_id: eventId, attempts } = queued;
  const remove = () => query(env, 'DELETE FROM push_outbox WHERE endpoint = ? AND event_id = ?', endpoint, eventId).run();
  const day = jstClock(now).toISOString().slice(0, 10);
  const row = await query(env, `SELECT o.kind, o.board_id, n.keys_json FROM push_outbox o
    JOIN push_subscriptions n ON n.endpoint = o.endpoint
    JOIN sessions s ON s.digest = n.session_digest JOIN players p ON p.id = s.player_id
    LEFT JOIN runs r ON r.id = o.event_id
    LEFT JOIN players source ON source.id = r.player_id
    LEFT JOIN bests own ON own.player_id = p.id AND own.board_id = o.board_id AND own.record_class = 'personal'
    WHERE o.endpoint = ? AND o.event_id = ? AND s.expires > ? AND p.merged_into IS NULL
      AND ((o.kind = 'card' AND n.card = 1 AND o.card_at = ${cardTime})
        OR (o.kind = 'bonus' AND n.card = 1 AND o.event_id = ? AND json_extract(p.card, '$.lastBonusDateJst') IS NOT ?)
        OR (o.kind = 'ranking' AND n.ranking = 1 AND source.listed = 1 AND p.id <> source.id
          AND (own.sort_value, own.secondary) < (json_extract(r.result, '$.sortValue'), json_extract(r.result, '$.secondary'))))`,
  endpoint, eventId, now, `bonus:${day}`, day).first();
  if (!row || !validEndpoint(endpoint)) return remove();
  const board = boardById.get(row.board_id);
  if (row.kind === 'ranking' && !board) return remove();
  const notice = board
    ? { title: 'ランキングに新しい記録', body: `${board.label}で自己ベストを上回る記録が登録されました。`, boardId: board.id, tag: `ranking-${board.id}` }
    : row.kind === 'bonus'
      ? { title: '公園に日曜のカードが届きました', body: '公園だよりを開くと日曜のカードを受け取れます。', park: true, tag: 'park-bonus' }
      : { title: '公園にカードが置かれました', body: '公園だよりを開くと職業カードを受け取れます。', park: true, tag: 'park-card' };
  try {
    const response = await send(endpoint, JSON.parse(row.keys_json), notice, env);
    if (response.ok) return remove();
    if (response.status === 404 || response.status === 410) {
      return query(env, 'DELETE FROM push_subscriptions WHERE endpoint = ?', endpoint).run();
    }
    if (response.status < 500 && response.status !== 429) return remove();
  } catch {
    // Keep the delivery pending when the push provider is unavailable.
  }
  return query(env, 'UPDATE push_outbox SET due_at = ? WHERE endpoint = ? AND event_id = ?',
    now + Math.min(60, 5 * 2 ** (attempts - 1)) * minute, endpoint, eventId).run();
}

async function sendPush(endpoint, keys, notice, env) {
  const payload = await buildPushPayload({ data: JSON.stringify(notice), options: { ttl: 3600 } },
    { endpoint, expirationTime: null, keys },
    { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY });
  return fetch(endpoint, { ...payload, redirect: 'error', signal: AbortSignal.timeout(8000) });
}

export async function flushNotifications(env, now, send = sendPush) {
  await query(env, 'DELETE FROM push_outbox WHERE created < ? OR (attempts >= 5 AND due_at <= ?)',
    now - 24 * 60 * minute, now).run();
  const { results } = await query(env, `UPDATE push_outbox SET due_at = ?, attempts = attempts + 1
    WHERE (endpoint, event_id) IN (
      SELECT endpoint, event_id FROM push_outbox WHERE due_at <= ? AND attempts < 5 ORDER BY due_at LIMIT 15
    ) RETURNING endpoint, event_id, attempts`, now + 5 * minute, now).all();
  await Promise.all(results.map(job => deliver(env, job, now, send)));
}
