import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
import {createAdminServer} from '../src/shops/gallery/_admin/server.mjs';
import {applicationTerms, galleryJstDay, pixelBytes} from '../src/shops/gallery/application-format.js';

test('local moderation can reset an application day without altering artwork or the publication queue', async t => {
  const today = Date.parse('2026-12-31T03:00:00Z');
  t.mock.method(Date, 'now', () => today);
  const directory = await mkdtemp(path.join(tmpdir(), 'dotdo-admin-test-'));
  const root = pathToFileURL(directory + path.sep);
  const galleryRoot = new URL('gallery/', root);
  const localRoot = new URL('local/', root);
  const sqlite = new DatabaseSync(':memory:');
  const execute = async sql => sqlite.prepare(sql).all();
  const server = createAdminServer({execute, galleryRoot, localRoot});
  try {
    await mkdir(galleryRoot);
    const manifest = new URL('published.json', galleryRoot);
    await writeFile(manifest, JSON.stringify({version: 1, works: []}));
    const migrations = new URL('../cloud/migrations/', import.meta.url);
    for (const file of (await readdir(migrations)).sort()) sqlite.exec(await readFile(new URL(file, migrations), 'utf8'));
    sqlite.prepare("INSERT INTO players(id, card, wallet) VALUES ('private-player', '{}', '{}')").run();
    sqlite.prepare("INSERT INTO players(id, card, wallet, merged_into) VALUES ('linked-guest', '{}', '{}', 'private-player')").run();
    sqlite.prepare("INSERT INTO players(id, card, wallet) VALUES ('other-player', '{}', '{}')").run();
    const art = crypto.randomUUID(), other = crypto.randomUUID(), linked = crypto.randomUUID(), unrelated = crypto.randomUUID();
    const image = Buffer.alloc(pixelBytes);
    image.set([211, 17, 82, 255]);
    for (const [id, player, submitted] of [[art, 'private-player', today], [other, 'private-player', today - 86400_000],
      [linked, 'linked-guest', today], [unrelated, 'other-player', today]]) {
      sqlite.prepare(`INSERT INTO gallery_applications
        (id, player_id, work_id, fingerprint, title, display_name, rgba_base64, terms_version, submitted_at)
        VALUES (?, ?, ?, 'private-fingerprint', '作品', '匿名', ?, ?, ?)`)
        .run(id, player, crypto.randomUUID(), image.toString('base64'), applicationTerms, submitted);
    }
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const html = await (await fetch(origin)).text();
    const token = /name="admin-token" content="([\da-f]+)"/.exec(html)[1];
    const auth = {'X-Admin-Token': token};
    const post = (endpoint, body, sender = origin) => fetch(origin + '/api/' + endpoint, {
      method: 'POST',
      headers: {...auth, Origin: sender, 'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    });
    assert.equal((await fetch(origin + '/api/applications')).status, 403);
    assert.equal((await post('export', {}, 'https://other.example')).status, 403);
    assert.equal((await fetch(origin + '/.local/notes.json', {headers: auth})).status, 404);
    const applications = async () => (await (await fetch(origin + '/api/applications', {headers: auth})).json()).rows;
    assert.equal((await applications()).find(row => row.id === art).can_reset_today, 1);
    assert.equal((await applications()).find(row => row.id === other).can_reset_today, 0);
    assert.equal((await post('reset-today', {id: art}, 'https://other.example')).status, 403);
    assert.equal((await post('reset-today', {id: other})).status, 409);
    assert.equal((await post('reset-today', {id: art})).status, 200);
    assert.equal((await post('reset-today', {id: art})).status, 409);
    assert.deepEqual(sqlite.prepare('SELECT application_id AS id FROM gallery_daily_claims WHERE jst_day = ?')
      .all(galleryJstDay(today)).map(row => row.id), [unrelated]);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM gallery_applications').get().count, 4);
    assert.equal((await applications()).find(row => row.id === art).can_reset_today, 0);

    const status = (id, from, to) => post('status', {id, from, to});
    assert.equal((await status(art, 'pending', 'published')).status, 400);
    assert.equal((await status(other, 'pending', 'rejected')).status, 200);
    assert.equal((await status(art, 'pending', 'approved')).status, 200);
    assert.equal((await status(art, 'pending', 'approved')).status, 409);
    assert.equal((await status(art, 'approved', 'published')).status, 409);
    assert.equal((await post('notes', {id: art, note: 'private local memo'})).status, 200);
    assert.equal((await (await post('export', {})).json()).count, 1);

    const catalog = JSON.parse(await readFile(manifest, 'utf8'));
    assert.deepEqual(catalog.works.map(work => work.id), [art]);
    assert.deepEqual(Object.keys(catalog.works[0]), ['id', 'title', 'displayName', 'image', 'publishedAt']);
    const png = await readFile(new URL(catalog.works[0].image, galleryRoot));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [32, 32, 6]);
    const pixels = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
    assert.deepEqual([...pixels.subarray(0, 7)], [0, 211, 17, 82, 255, 0, 0]);
    assert.match(await readFile(new URL('notes.json', localRoot), 'utf8'), /private local memo/);
    assert.equal((await status(art, 'approved', 'published')).status, 200);
    assert.equal((await status(art, 'published', 'withdrawn')).status, 200);
    assert.equal((await (await post('export', {})).json()).count, 0);
    assert.deepEqual(JSON.parse(await readFile(manifest, 'utf8')).works, []);
    await assert.rejects(readFile(new URL(catalog.works[0].image, galleryRoot)), {code: 'ENOENT'});
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    sqlite.close();
    assert.equal(path.dirname(directory), path.resolve(tmpdir()));
    await rm(directory, {recursive: true, force: true, maxRetries: 3});
  }
});

test('daily claim migration keeps previous applications and backfills the latest claim per day', async () => {
  const sqlite = new DatabaseSync(':memory:');
  try {
    sqlite.exec('CREATE TABLE players(id TEXT PRIMARY KEY)');
    sqlite.exec("INSERT INTO players VALUES ('player')");
    const migrations = new URL('../cloud/migrations/', import.meta.url);
    sqlite.exec(await readFile(new URL('0004_gallery_applications.sql', migrations), 'utf8'));
    const first = Date.parse('2026-12-30T15:00:00Z');
    for (const [id, time] of [['before-midnight', first - 1], ['first', first], ['latest', first + 1]]) {
      sqlite.prepare(`INSERT INTO gallery_applications
        (id, player_id, work_id, fingerprint, title, display_name, rgba_base64, terms_version, submitted_at)
        VALUES (?, 'player', ?, 'fingerprint', '作品', '匿名', '', ?, ?)`).run(id, id, applicationTerms, time);
    }
    sqlite.exec(await readFile(new URL('0006_gallery_daily_claims.sql', migrations), 'utf8'));
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM gallery_applications').get().count, 3);
    assert.deepEqual(sqlite.prepare('SELECT application_id FROM gallery_daily_claims ORDER BY jst_day')
      .all().map(row => row.application_id), ['before-midnight', 'latest']);
  } finally {
    sqlite.close();
  }
});
