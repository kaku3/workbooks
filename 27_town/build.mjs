import {readdir,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const project=path.dirname(fileURLToPath(import.meta.url));
const source=path.join(project,'src');
const output=path.resolve(project,'../docs/town');
const check=process.argv.includes('--check');
const excluded=new Set(['data/README.md','scripts/diagnostics.js','scripts/dev.css']);

async function files(root,prefix='') {
  const result=[];
  for(const entry of await readdir(path.join(root,prefix),{withFileTypes:true})) {
    const name=prefix+entry.name;
    if(entry.isDirectory())result.push(...await files(root,name+'/'));
    else result.push(name);
  }
  return result;
}
function production(text,name) {
  let development=false;
  const lines=[];
  for(const line of text.split(/\r?\n/)) {
    if(line.trim()==='// @development-start') {
      if(development)throw new Error(`Nested development block: ${name}`);
      development=true;
    } else if(line.trim()==='// @development-end') {
      if(!development)throw new Error(`Unmatched development block: ${name}`);
      development=false;
    } else if(!development)lines.push(line);
  }
  if(development)throw new Error(`Unclosed development block: ${name}`);
  return lines.join('\n');
}

// Explicit publication types keep notes, tests and helper scripts out of Pages.
const names=(await files(source)).filter(name=>!excluded.has(name)&&
  (['index.html','town.css'].includes(name)||/^data\/[^/]+\.json$/.test(name)||/^scripts\/.*\.js$/.test(name)));
const expected=new Map();
for(const name of names)expected.set(name,production(await readFile(path.join(source,name),'utf8'),name));
const existing=await files(output);
const stale=existing.filter(name=>!expected.has(name));
if(check) {
  const changed=[];
  for(const [name,contents] of expected) {
    const actual=await readFile(path.join(output,name),'utf8').catch(()=>null);
    if(actual?.replace(/\r\n/g,'\n')!==contents)changed.push(name);
  }
  if(stale.length||changed.length)throw new Error(`Run node 27_town/build.mjs. Changed: ${changed.join(', ')}; extra: ${stale.join(', ')}`);
  console.log(`PASS: ${names.length} publication files match working sources; no development files.`);
} else {
  for(const [name,contents] of expected) {
    await mkdir(path.dirname(path.join(output,name)),{recursive:true});
    await writeFile(path.join(output,name),contents);
  }
  for(const name of stale) {
    const target=path.resolve(output,name);
    if(!target.startsWith(output+path.sep))throw new Error('Invalid output path');
    await rm(target);
  }
  console.log(`Published ${names.length} files to docs/town.`);
}
