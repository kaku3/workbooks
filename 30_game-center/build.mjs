import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('./src/', import.meta.url));
const output = fileURLToPath(new URL('../docs/game-center/', import.meta.url));
const check = process.argv.includes('--check');
// The promotional videos are published directly, outside the game source tree.
const publishedVideos = new Set(['jump-man.mp4', 'math.mp4', 'sheep-in-the-desert.mp4', 'tower20.mp4', 'zombie-city.mp4']);

async function files(directory, prefix = '') {
  const entries = await readdir(join(directory, prefix), { withFileTypes: true });
  const paths = [];
  for (const entry of entries) {
    const name = join(prefix, entry.name);
    if (entry.isDirectory()) paths.push(...await files(directory, name));
    else if (entry.isFile()) paths.push(name);
  }
  return paths;
}

const sourceFiles = new Set(await files(source));
const publishedFiles = await files(output).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const staleFiles = publishedFiles.filter(name => !sourceFiles.has(name) && !publishedVideos.has(name));
const differences = check ? [...staleFiles] : [];

for (const name of sourceFiles) {
  let contents = await readFile(join(source, name));
  if (name === 'index.html') {
    contents = Buffer.from(contents.toString('utf8').replace('href="../../27_town/src/"', 'href="../town/"'));
  }
  const target = join(output, name);
  const existing = await readFile(target).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (existing?.equals(contents)) continue;
  if (check) differences.push(name);
  else {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
}

if (!check) {
  for (const name of staleFiles) await unlink(join(output, name));
}

if (differences.length) {
  console.error('Publication differs from source:', differences.join(', '));
  process.exitCode = 1;
} else {
  console.log(`${sourceFiles.size} game-center files ${check ? 'verified' : 'published'}`);
}
