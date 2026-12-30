import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../src/games/game-zombie-city/', import.meta.url);
const output = new URL('../../docs/work/game-zombie-city/', import.meta.url);
const publishedCommon = new URL('../../docs/game-center/common/', import.meta.url);
const names = ['index.html', 'game.js', 'audio.js', 'rules.js', 'scene.js', 'style.css'];
const dependencyNames = ['LilitaOne-Regular.ttf', 'arcade-room-backdrop.webp', 'audio.js', 'storage.js', 'three.module.min.js'];
const check = process.argv.includes('--check');

async function readText(url) {
  return (await readFile(url, 'utf8')).replaceAll('\r\n', '\n');
}

const files = await Promise.all(names.map(async name => [name, await readText(new URL(name, source))]));
const dependencies = await Promise.all(dependencyNames.map(name => {
  const url = new URL(name, publishedCommon);
  return name.endsWith('.js') ? readText(url) : readFile(url);
}));
const hash = createHash('sha256');
for (const [name, contents] of files) hash.update(name).update('\0').update(contents);
for (const contents of dependencies) hash.update(contents);
const version = hash.digest('hex').slice(0, 12);

if (!check) await mkdir(output, { recursive: true });
const differences = [];
for (const [name, original] of files) {
  let contents = original.replaceAll('../../common/', '../../game-center/common/');
  if (name === 'index.html') {
    contents = contents.replaceAll('href="../../"', 'href="../../game-center/"')
      .replaceAll(/((?:href|src)=")(style\.css|game\.js)"/g, `$1$2?v=${version}"`);
  } else if (name.endsWith('.js')) {
    contents = contents.replaceAll(/(\bfrom\s+['"])(\.{1,2}\/[^'"]+\.js)(['"])/g, `$1$2?v=${version}$3`);
  } else if (name === 'style.css') {
    contents = contents.replaceAll(/(url\()([^)'"]+\.ttf)(\))/g, `$1$2?v=${version}$3`);
  }
  const target = new URL(name, output);
  const existing = await readText(target).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (existing === contents) continue;
  if (check) differences.push(name);
  else await writeFile(target, contents);
}

if (differences.length) {
  console.error('Zombie City preview differs from source:', differences.join(', '));
  process.exitCode = 1;
} else {
  console.log(`Zombie City preview ${check ? 'verified' : 'updated'} (?v=${version})`);
}
