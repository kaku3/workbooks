import { CLOUD_API_ORIGIN } from './cloud-config.js';

export const cloudEnabled = Boolean(CLOUD_API_ORIGIN);
const dbName = 'workbooks-town-cloud-v1';
let database;
let guestRequest;
let syncRequest;
let saveCache;
const listeners = new Set();
const channel = cloudEnabled && typeof window !== 'undefined' && typeof BroadcastChannel === 'function'
  ? new BroadcastChannel(dbName) : null;

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('data');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { database = undefined; throw error; });
  return database;
}

async function data(method, key, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('data', method === 'get' ? 'readonly' : 'readwrite');
    const store = transaction.objectStore('data');
    const request = method === 'put' ? store.put(value, key) : store[method](key);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

const get = key => data('get', key);
const put = (key, value) => data('put', key, value);
const remove = key => data('delete', key);
const lock = (key, run) => globalThis.navigator?.locks?.request(`${dbName}:${key}`, run) ?? run();

if (channel) channel.onmessage = ({ data: message }) => {
  if (message === 'session') {
    saveCache = undefined;
    void refreshCloudSave().catch(() => notify());
  } else if (message === 'save') {
    void refreshCloudSave().catch(() => {});
  }
};

function notify() {
  for (const listener of listeners) {
    try { listener(saveCache?.save); }
    catch (error) { console.error('Cloud save view failed', error); }
  }
}

export function subscribeCloudSave(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function cloudSave() {
  return saveCache?.save;
}

function acceptSave(id, update, announce = false) {
  if (saveCache?.id !== id) saveCache = { id, save: {} };
  if (update.revision < (saveCache.save.revision ?? -1)) return;
  saveCache.save = { ...saveCache.save, ...update };
  if (update.wallet) {
    const key = `wallet-view:${id}`;
    void lock(key, async () => {
      if ((await getCloudSession())?.id !== id) return;
      const previous = await get(key);
      if (!previous || update.revision >= previous.revision) {
        await put(key, { revision: update.revision, wallet: update.wallet });
      }
    }).catch(() => {});
  }
  notify();
  if (announce) channel?.postMessage('save');
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(new URL(`/api/v1${path}`, CLOUD_API_ORIGIN), {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'omit', signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error ?? 'cloud_error'), { status: response.status });
  return result;
}

export function getCloudSession() {
  return cloudEnabled ? get('session') : Promise.resolve(null);
}

export async function readCachedCloudWallet() {
  const session = await getCloudSession();
  if (!session) return null;
  const cached = await get(`wallet-view:${session.id}`);
  return (await getCloudSession())?.token === session.token ? cached?.wallet ?? null : null;
}

export async function ensureCloudSession() {
  if (!cloudEnabled) return null;
  guestRequest ??= lock('session', async () => {
    const current = await getCloudSession();
    if (current) return current;
    const created = await request('/session/guest', { method: 'POST', body: {} });
    await put('session', created);
    channel?.postMessage('session');
    return created;
  }).finally(() => { guestRequest = undefined; });
  return guestRequest;
}

export async function cloudRequest(path, options = {}) {
  const session = options.public ? null : await getCloudSession();
  return request(path, { ...options, token: session?.token });
}

export async function refreshCloudSave() {
  const session = await getCloudSession();
  if (!session) {
    saveCache = undefined;
    notify();
    return;
  }
  const save = await request('/me/save', { token: session.token });
  if ((await getCloudSession())?.token === session.token) acceptSave(session.id, save);
  return save;
}

async function operation(path, payload, alreadyApplied) {
  const session = await ensureCloudSession();
  const key = `pending:${session.id}:${path}:${JSON.stringify(payload)}`;
  return lock(key, async () => {
    let operationId = await get(key);
    if (!operationId) {
      const save = saveCache?.id === session.id ? saveCache.save : null;
      if (save?.wallet && alreadyApplied?.(save.wallet)) {
        return { session, cached: true, result: { state: save.wallet, result: null, reward: null, revision: save.revision } };
      }
      operationId = crypto.randomUUID();
      await put(key, operationId);
    }
    try {
      const result = await request(path, { method: 'POST', body: { ...payload, operationId }, token: session.token });
      await remove(key);
      return { session, result };
    } catch (error) {
      if (error.status >= 400 && error.status < 500 && ![409, 429].includes(error.status)) await remove(key);
      throw error;
    }
  });
}

export async function claimCloudCard(kind) {
  const { session, result } = await operation('/collections/job-card/claims', { kind });
  if ((await getCloudSession())?.token === session.token) {
    acceptSave(session.id, { cards: result.state, revision: result.revision }, true);
  }
  return result;
}

export async function changeCloudWallet(action) {
  const draw = action.type === 'draw';
  const { session, result, cached } = await operation(
    draw ? '/collections/gacha-prize/draws' : '/rewards/claims', draw ? {} : { action },
    wallet => gameRewardAlreadyClaimed(wallet, action),
  );
  if (!cached && (await getCloudSession())?.token === session.token) {
    acceptSave(session.id, { wallet: result.state, revision: result.revision }, true);
  }
  return result;
}

function gameRewardAlreadyClaimed(wallet, action) {
  if (action.type === 'zombie-clear-reward') return wallet.zombieClears?.includes(action.stage);
  // The Worker resets daily rewards at midnight in Japan.
  const day = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const grants = wallet.grants[day];
  if (action.type === 'math-reward') return grants?.mathModes?.includes(action.mode);
  if (action.type === 'jump-clear-reward') {
    return grants?.jumpStages?.includes(action.stage) && wallet.jumpClears?.includes(`${action.stage}:${action.character}`);
  }
  return false;
}

async function sha256(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function startGoogle(purpose) {
  const session = purpose === 'link' ? await ensureCloudSession() : await getCloudSession();
  const verifier = crypto.randomUUID() + crypto.randomUUID();
  sessionStorage.setItem('town-auth-verifier', verifier);
  const body = { purpose, challenge: await sha256(verifier) };
  let result;
  try { result = await request('/auth/google/start', { method: 'POST', body, token: session?.token }); }
  catch (error) {
    if (purpose !== 'login' || error.status !== 401) throw error;
    result = await request('/auth/google/start', { method: 'POST', body });
    await remove('session');
  }
  location.assign(result.url);
}

export async function completeGoogle() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('townAuth') && !params.has('townAuthError')) return false;
  history.replaceState(null, '', location.pathname + location.search);
  const verifier = sessionStorage.getItem('town-auth-verifier');
  sessionStorage.removeItem('town-auth-verifier');
  if (!verifier || !params.has('townAuth')) throw new Error('google_cancelled');
  const previous = await getCloudSession();
  const result = await request('/auth/google/complete', { method: 'POST',
    body: { code: params.get('townAuth'), verifier }, token: previous?.token });
  if (result.mergeAvailable) await put('guest', previous);
  await put('session', { id: result.id, token: result.token });
  saveCache = undefined;
  channel?.postMessage('session');
  await refreshCloudSave();
  return true;
}

export async function mergeCloudGuest(confirmMerge) {
  const guest = await get('guest');
  const account = await getCloudSession();
  if (!guest || !account) return false;
  const [source, target] = await Promise.all([
    request('/me/save', { token: guest.token }), request('/me/save', { token: account.token }),
  ]);
  if (!confirmMerge) return { source, target };
  const save = await request('/account/merge', { method: 'POST', token: account.token,
    body: { guestToken: guest.token, guestRevision: confirmMerge.source.revision, targetRevision: confirmMerge.target.revision } });
  await lock(`scores:${guest.id}`, async () => {
    await put(`merged:${guest.id}`, account.id);
    const pending = (await get(`scores:${guest.id}`)) ?? [];
    for (const entry of pending) await enqueueScore(account.id, entry);
    await remove(`scores:${guest.id}`);
  });
  await remove('guest');
  acceptSave(account.id, save, true);
  void syncScores().catch(() => {});
  return true;
}

export async function endCloudSession(deleting = false) {
  const session = await getCloudSession();
  if (!session) return;
  await request(deleting ? '/me' : '/session/logout', { token: session.token, method: deleting ? 'DELETE' : 'POST', body: {} });
  if (deleting) await remove(`scores:${session.id}`);
  await remove('session');
  saveCache = undefined;
  const walletKey = `wallet-view:${session.id}`;
  void lock(walletKey, () => remove(walletKey)).catch(() => {});
  notify();
  channel?.postMessage('session');
}

export async function replaceExpiredCloudSession() {
  const session = await getCloudSession();
  if (session) {
    try { await request('/me', { token: session.token }); return; }
    catch (error) { if (error.status !== 401) throw error; }
    if ((await getCloudSession())?.token === session.token) await remove('session');
  }
  await ensureCloudSession();
  await refreshCloudSave();
}

export async function restoreCloudGuest() {
  const guest = await get('guest');
  if (!guest || await getCloudSession()) return false;
  await put('session', guest);
  await remove('guest');
  channel?.postMessage('session');
  await refreshCloudSave();
  return true;
}

export function hasCloudGuest() {
  return get('guest').then(Boolean);
}

function readLegacy(key) {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  return JSON.parse(raw);
}

export async function legacyCloudSave() {
  const cards = readLegacy('workbooks-town:job-collection-v1');
  const wallet = readLegacy('workbooks-town:gacha-v1');
  const saved = readLegacy('workbooks-game-center:v1:maze:best');
  const records = [];
  const add = (boardId, value, extra = {}) => {
    if (Number.isFinite(value)) records.push({ boardId, value: Math.round(value), ...extra });
  };
  for (let stage = 0; stage < 7; stage++) add(`jump-man:${stage}:1`, readLegacy(`workbooks-game-center:v1:jump:stage:${stage}`));
  add('tower-20:main:1', saved?.earnedCoins ?? saved?.coin, { floor: saved?.floor });
  const prefix = 'workbooks-game-center:v1:math:';
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const mode = key.slice(prefix.length);
    if (!/^(?:modeSingle|(?:mode|minus|mul99|mul1x|mul9x|mix)(?:Endress|Sprint-(?:10|30)))$/.test(mode)) continue;
    const correct = Number(mode.split('Sprint-')[1]) || undefined;
    add(`math:${mode}:1`, readLegacy(key)?.best, { correct });
  }
  return { cards, wallet, records };
}

export async function importCloudSave(payload) {
  const { session, result } = await operation('/me/imports', payload);
  if ((await getCloudSession())?.token === session.token) {
    acceptSave(session.id, { cards: result.cards, wallet: result.wallet, revision: result.revision }, true);
  }
  return result;
}

export async function openScoreRun(game, mode) {
  if (!cloudEnabled) return null;
  const session = await ensureCloudSession();
  const boardId = `${game}:${mode}:1`;
  try {
    const { id } = await request(`/games/${game}/runs`, { method: 'POST', body: { boardId }, token: session.token });
    return { id, owner: session.id, game, boardId };
  } catch (error) {
    if (error.status === 401) return null;
    return { owner: session.id, game, boardId };
  }
}

async function enqueueScore(id, entry, followMerge = false) {
  const key = `scores:${id}`;
  await lock(key, async () => {
    const target = followMerge ? await get(`merged:${id}`) : null;
    if (target && target !== id) return enqueueScore(target, entry);
    const queue = (await get(key)) ?? [];
    if (!queue.some(item => item.operationId === entry.operationId)) await put(key, [...queue, entry]);
  });
}

export async function finishScoreRun(run, value, details = {}) {
  const entry = { ...run, value: Math.round(value), ...details, operationId: run.id ?? crypto.randomUUID() };
  await enqueueScore(run.owner, entry, true);
  await syncScores();
}

export function syncScores() {
  if (!cloudEnabled) return Promise.resolve();
  if (syncRequest) return syncRequest;
  syncRequest = (async () => {
    const session = await getCloudSession();
    if (!session) return;
    const key = `scores:${session.id}`;
    await lock(key, async () => {
      let queue = (await get(key)) ?? [];
      for (const entry of queue) {
        if ((await getCloudSession())?.token !== session.token) break;
        const { id, game, boardId, operationId, value, correct, floor, characterId } = entry;
        const result = { value, correct, floor, characterId };
        try {
          if (id) {
            try {
              await request(`/games/${game}/runs/${id}/result`, { method: 'POST', token: session.token, body: result });
            } catch (error) {
              if (![404, 422].includes(error.status)) throw error;
              await request('/me/personal-records', { method: 'POST', token: session.token,
                body: { ...result, boardId, operationId } });
            }
          } else {
            await request('/me/personal-records', { method: 'POST', token: session.token,
              body: { ...result, boardId, operationId } });
          }
        } catch (error) {
          if (![400, 409].includes(error.status) || error.message === 'save_busy') break;
        }
        queue = queue.filter(item => item.operationId !== operationId);
        await put(key, queue);
      }
    });
  })().finally(() => { syncRequest = undefined; });
  return syncRequest;
}

if (cloudEnabled && typeof window !== 'undefined') {
  window.addEventListener('online', () => void syncScores().catch(() => {}));
  window.addEventListener('pageshow', () => void syncScores().catch(() => {}));
}
