import { readFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(project, 'src');
const output = path.resolve(project, '../docs/clearer-explanation-drill');
const check = process.argv.includes('--check');
const data = JSON.parse(await readFile(path.join(source, 'data/reception.json'), 'utf8'));
const names = new Set(['index.html', 'dashboard.js', 'reception.js', 'reception.css', 'title.css', 'controls.css', 'data/reception.json']);
for (const name of await readdir(path.join(source, 'assets'))) {
  if (/\.(png|svg|ico)$/.test(name)) names.add(`assets/${name}`);
}
for (const question of data.problems) {
  if (!/^reports\/[a-z0-9-]+\.md$/.test(question.report)) throw new Error(`Unexpected report path: ${question.report}`);
  names.add(`data/${question.report}`);
}
const changed = [];
for (const name of names) {
  const from = path.join(source, name), to = path.join(output, name);
  if (check) {
    const expected = await readFile(from), actual = await readFile(to).catch(() => null);
    if (!actual?.equals(expected)) changed.push(name);
  } else {
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(from, to);
  }
}
if (changed.length) throw new Error(`Publication differs from source. Run node 28_clearer-explanation-drill/build.mjs. Files: ${changed.join(', ')}`);
console.log(`${check ? 'PASS: publication matches source' : 'Copied publication'}: ${names.size} files, ${data.problems.length} questions, assets/ogp.png.`);
