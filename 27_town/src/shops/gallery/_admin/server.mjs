import {randomBytes} from 'node:crypto';
import {mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {makeD1Executor} from './d1.mjs';
import {exportCatalog, readCatalog, validId, writeAtomically} from './publication.mjs';
import {galleryJstDay} from '../application-format.js';

const statuses = new Set(['pending', 'approved', 'rejected', 'published', 'withdrawn']);
const transitions = {
  pending: ['approved', 'rejected'],
  approved: ['pending', 'published'],
  rejected: ['pending'],
  published: ['withdrawn'],
  withdrawn: ['approved'],
};
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/admin.css', ['admin.css', 'text/css; charset=utf-8']],
  ['/admin.js', ['admin.js', 'text/javascript; charset=utf-8']],
]);
const pageSize = 12;

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

async function requestBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) fail(415, 'JSON を送信してください。');
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 8192) fail(413, '入力が長すぎます。');
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    fail(400, '入力を読み取れませんでした。');
  }
  if (!data || Array.isArray(data) || typeof data !== 'object') fail(400, '入力を読み取れませんでした。');
  return data;
}

export function createAdminServer({
  remote = false,
  execute = makeD1Executor(remote),
  galleryRoot = new URL('../', import.meta.url),
  localRoot = new URL('.local/', import.meta.url),
} = {}) {
  const token = randomBytes(24).toString('hex');
  const notesPath = new URL('notes.json', localRoot);
  let lastMutation = Promise.resolve();

  function mutate(action) {
    const result = lastMutation.then(action);
    lastMutation = result.catch(() => {});
    return result;
  }

  async function readNotes() {
    try {
      return JSON.parse(await readFile(notesPath, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw error;
    }
  }

  async function applications(url) {
    const status = url.searchParams.get('status') ?? 'pending';
    const page = Number(url.searchParams.get('page') || 0);
    if (!statuses.has(status) || !Number.isSafeInteger(page) || page < 0 || page > 10000) fail(400, '一覧の指定が不正です。');
    const rows = await execute(`SELECT id, title, display_name, rgba_base64, terms_version, submitted_at, status,
      EXISTS (SELECT 1 FROM gallery_daily_claims
        WHERE application_id = a.id AND jst_day = ${galleryJstDay()}) AS can_reset_today
      FROM gallery_applications a WHERE status = '${status}'
      ORDER BY submitted_at ${status === 'pending' ? 'ASC' : 'DESC'}, id LIMIT ${pageSize + 1} OFFSET ${page * pageSize};`);
    const [notes, exported] = await Promise.all([readNotes(), readCatalog(galleryRoot)]);
    const exportedIds = new Set(exported.map(row => row.id));
    return {
      rows: rows.slice(0, pageSize).map(row => ({...row, note: notes[row.id] ?? '', exported: exportedIds.has(row.id)})),
      hasMore: rows.length > pageSize,
    };
  }

  async function updateStatus({id, from, to}) {
    if (!validId(id) || !statuses.has(from) || !transitions[from].includes(to)) fail(400, '操作の指定が不正です。');
    if (to === 'published' && !(await readCatalog(galleryRoot)).some(work => work.id === id)) {
      fail(409, '先に公開データを書き出してください。');
    }
    const rows = await execute(`UPDATE gallery_applications SET status = '${to}'
      WHERE id = '${id}' AND status = '${from}' RETURNING id;`);
    if (!rows.length) fail(409, '作品の状態が変わりました。再読み込みしてください。');
    return {saved: true};
  }

  async function saveNote({id, note}) {
    if (!validId(id) || typeof note !== 'string' || note.length > 1000) fail(400, '審査メモは1000文字までです。');
    const notes = await readNotes();
    if (note.trim()) notes[id] = note;
    else delete notes[id];
    await mkdir(localRoot, {recursive: true});
    await writeAtomically(notesPath, JSON.stringify(notes, null, 2) + '\n');
    return {saved: true};
  }

  async function resetToday({id}) {
    if (!validId(id)) fail(400, '受付番号が不正です。');
    const day = galleryJstDay();
    const rows = await execute(`WITH owner AS MATERIALIZED (
      SELECT COALESCE(p.merged_into, p.id) AS id FROM gallery_daily_claims c
      JOIN players p ON p.id = c.player_id
      WHERE c.application_id = '${id}' AND c.jst_day = ${day}
    )
    DELETE FROM gallery_daily_claims
    WHERE jst_day = ${day} AND player_id IN (
      SELECT p.id FROM players p JOIN owner o ON p.id = o.id OR p.merged_into = o.id
    )
    RETURNING application_id;`);
    if (!rows.length) fail(409, 'この応募は今日の応募枠を使用していません。一覧を再読み込みしてください。');
    return {reset: true};
  }

  async function exportWorks() {
    const rows = await execute(`SELECT id, title, display_name, rgba_base64 FROM gallery_applications
      WHERE status IN ('approved','published') ORDER BY submitted_at DESC, id;`);
    return {count: await exportCatalog(galleryRoot, rows)};
  }

  function json(response, status, data) {
    response.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'}).end(JSON.stringify(data));
  }

  const server = createServer(async (request, response) => {
    const address = server.address();
    const host = `127.0.0.1:${address.port}`;
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    try {
      if (request.headers.host !== host) fail(403, 'ローカルの管理画面から開いてください。');
      const url = new URL(request.url, `http://${host}`);
      const file = staticFiles.get(url.pathname);
      if (file && request.method === 'GET') {
        const [name, mime] = file;
        let content = await readFile(new URL(name, import.meta.url), 'utf8');
        if (name === 'index.html') content = content.replaceAll('__ADMIN_TOKEN__', token).replaceAll('__ADMIN_TARGET__', remote ? '本番 D1' : 'ローカル D1');
        response.writeHead(200, {'Content-Type': mime}).end(content);
        return;
      }
      if (request.headers['x-admin-token'] !== token) fail(403, '管理画面を再読み込みしてください。');
      if (request.method === 'GET' && url.pathname === '/api/applications') {
        json(response, 200, await applications(url));
        return;
      }
      if (request.method === 'POST') {
        if (request.headers.origin !== `http://${host}`) fail(403, 'ローカルの管理画面から操作してください。');
        const body = await requestBody(request);
        if (url.pathname === '/api/status') {
          json(response, 200, await mutate(() => updateStatus(body)));
          return;
        }
        if (url.pathname === '/api/notes') {
          json(response, 200, await mutate(() => saveNote(body)));
          return;
        }
        if (url.pathname === '/api/reset-today') {
          json(response, 200, await mutate(() => resetToday(body)));
          return;
        }
        if (url.pathname === '/api/export') {
          json(response, 200, await mutate(exportWorks));
          return;
        }
      }
      fail(404, 'ページが見つかりません。');
    } catch (error) {
      json(response, error.status ?? 500, {error: error.message});
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && !['--local', '--remote'].includes(args[0]))) {
    console.error('Usage: node server.mjs [--local|--remote]');
    process.exitCode = 1;
  } else {
    createAdminServer({remote: args[0] === '--remote'}).listen(4174, '127.0.0.1', () => {
      console.log('ドット堂 作品管理 · http://127.0.0.1:4174/');
    });
  }
}
