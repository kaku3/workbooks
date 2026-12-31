import {randomUUID} from 'node:crypto';
import {mkdir, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {crc32, deflateSync} from 'node:zlib';
import {pixelBytes} from '../application-format.js';

export const validId = id => typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

export async function writeAtomically(destination, data) {
  const temp = new URL(`.${randomUUID()}.tmp`, destination);
  try {
    await writeFile(temp, data, {flag: 'wx'});
    await rename(temp, destination);
  } finally {
    await rm(temp, {force: true});
  }
}

function pngChunk(name, data) {
  const type = Buffer.from(name, 'ascii');
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([size, type, data, checksum]);
}

export function pngFromPixels(base64) {
  const pixels = Buffer.from(base64, 'base64');
  if (pixels.length !== pixelBytes || pixels.toString('base64') !== base64) throw new Error('作品のピクセルデータが壊れています。');
  const header = Buffer.alloc(13);
  header.writeUInt32BE(32, 0);
  header.writeUInt32BE(32, 4);
  header[8] = 8;
  header[9] = 6; // RGBA
  const stride = 32 * 4;
  const scanlines = Buffer.alloc((stride + 1) * 32);
  for (let y = 0; y < 32; y++) pixels.copy(scanlines, (stride + 1) * y + 1, stride * y, stride * (y + 1));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function readCatalog(root) {
  const catalog = JSON.parse(await readFile(new URL('published.json', root), 'utf8'));
  if (catalog.version !== 1 || !Array.isArray(catalog.works)) throw new Error('公開カタログの形式を確認してください。');
  return catalog.works;
}

export async function exportCatalog(root, rows, now = new Date()) {
  const existing = new Map((await readCatalog(root)).map(entry => [entry.id, entry.publishedAt]));
  const output = new URL('published/', root);
  await mkdir(output, {recursive: true});
  const prepared = rows.map(row => {
    if (!validId(row.id)) throw new Error('作品の受付番号が不正です。');
    return {
      entry: {
        id: row.id,
        title: row.title,
        displayName: row.display_name,
        image: `published/${row.id}.png`,
        publishedAt: existing.get(row.id) ?? now.toISOString(),
      },
      png: pngFromPixels(row.rgba_base64),
    };
  });
  for (const {entry, png} of prepared) await writeAtomically(new URL(entry.image, root), png);
  const works = prepared.map(({entry}) => entry).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  await writeAtomically(new URL('published.json', root), JSON.stringify({version: 1, works}, null, 2) + '\n');
  const active = new Set(works.map(entry => `${entry.id}.png`));
  for (const file of await readdir(output, {withFileTypes: true})) {
    if (file.isFile() && file.name.endsWith('.png') && validId(file.name.slice(0, -4)) && !active.has(file.name)) {
      await rm(new URL(file.name, output));
    }
  }
  return works.length;
}
