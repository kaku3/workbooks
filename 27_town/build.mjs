import {readdir,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const project=path.dirname(fileURLToPath(import.meta.url));
const source=path.join(project,'src');
const output=path.resolve(project,'../docs/town');
const check=process.argv.includes('--check');
const excluded=new Set(['data/README.md','scripts/diagnostics.js','scripts/dev.css','scripts/audio/audio-debug.js']);
const sharedStyles=new Set(['scripts/rewards/coin-notice.css','assets/sounds/drills/credits.json']);
const galleryCatalog='shops/gallery/published.json';
const galleryFiles=new Set(['index.html','gallery.css','gallery.js','storage.js','exhibits.js','exhibition.js','showroom.js','drill-controls.css','application-format.js','indexed-palette.js','published.json'].map(name=>'shops/gallery/'+name));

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

const galleryControls=path.join(source,'shops/gallery/drill-controls.css');
const designControls=production(await readFile(path.join(project,'docs/drills/design-system/controls.css'),'utf8'),'controls.css');
const localGalleryControls=await readFile(galleryControls,'utf8').catch(error=>{
  if(error.code==='ENOENT')return '';
  throw error;
});
if(localGalleryControls.replace(/\r\n/g,'\n')!==designControls){
  if(check)throw new Error('Run node 27_town/build.mjs to sync the gallery design controls.');
  await writeFile(galleryControls,designControls);
}

// Explicit publication types keep notes, tests and helper scripts out of Pages.
const galleryManifest=JSON.parse(await readFile(path.join(source,galleryCatalog),'utf8'));
if(galleryManifest.version!==1||!Array.isArray(galleryManifest.works))throw new Error('Invalid gallery publication catalog');
for(const work of galleryManifest.works){
  if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(work.id)||work.image!==`published/${work.id}.png`)throw new Error('Invalid gallery artwork path');
  const name='shops/gallery/'+work.image;
  await readFile(path.join(source,name));
  galleryFiles.add(name);
}
const names=(await files(source)).filter(name=>!excluded.has(name)&&(galleryFiles.has(name)||
  sharedStyles.has(name)||['index.html','town.css','job-collection.css','manifest.webmanifest','sw.js','assets/ogp.png','assets/catalog-rooms.webp','assets/office-room.webp','assets/sounds/CREDITS.md'].includes(name)||/^icons\/[^/]+\.(svg|png)$/.test(name)||/^data\/[^/]+\.json$/.test(name)||/^help\/[^/]+\.(html|css|js|svg|png|webp)$/.test(name)||/^scripts\/.*\.js$/.test(name)||/^assets\/sounds\/.*\.(ogg|wav|mp3|m4a)$/.test(name)));
const expected=new Map();
for(const name of names)expected.set(name,/\.(png|webp|ogg|wav|mp3|m4a)$/.test(name)?await readFile(path.join(source,name)):production(await readFile(path.join(source,name),'utf8'),name));
// Older cached data modules expect this global before the module graph runs.
// Keep this publication-only path out of the direct Live Server layout.
expected.set('index.html',expected.get('index.html').replace('<script type="module" src="scripts/main.js"></script>',
  '<script src="../assets/content-data.js"></script>\n<script type="module" src="scripts/main.js"></script>'));
const hash=createHash('sha256');
for(const [name,contents] of expected)hash.update(name).update(contents);
hash.update(await readFile(path.resolve(output,'../assets/content-data.js')));
// Fetch the reading guide only when its book opens; cache it on first use.
const onDemand=new Set(['assets/ogp.png','assets/catalog-rooms.webp','assets/office-room.webp','data/qiita-education.json','scripts/qiita-reader.js','scripts/qiita-search.js','scripts/article-reader.js','scripts/note-reader.js',...names.filter(name=>name.startsWith('assets/sounds/')),...names.filter(name=>/^data\/note-.*\.json$/.test(name))]);
expected.set('sw.js',expected.get('sw.js').replace("const VERSION='development';",`const VERSION='${hash.digest('hex').slice(0,16)}';`)
  .replace(/const ASSETS=\[[^;]+;/,`const ASSETS=${JSON.stringify(['./',...names.filter(name=>name!=='sw.js'&&!onDemand.has(name)).map(name=>'./'+name),'../assets/content-data.js'])};`));
const existing=await files(output);
// Promo media is published separately from promo/ and must survive source builds.
const stale=existing.filter(name=>!expected.has(name)&&!name.startsWith('assets/'));
async function matches(target,contents){
  const actual=await readFile(target,Buffer.isBuffer(contents)?undefined:'utf8').catch(error=>{
    if(error.code==='ENOENT')return null;
    throw error;
  });
  return Buffer.isBuffer(contents)?Boolean(actual?.equals(contents)):actual?.replace(/\r\n/g,'\n')===contents;
}
if(check) {
  const changed=[];
  for(const [name,contents] of expected) {
    if(!await matches(path.join(output,name),contents))changed.push(name);
  }
  if(stale.length||changed.length)throw new Error(`Run node 27_town/build.mjs. Changed: ${changed.join(', ')}; extra: ${stale.join(', ')}`);
  console.log(`PASS: ${names.length} publication files match working sources; no development files.`);
} else {
  for(const [name,contents] of expected) {
    const target=path.join(output,name);
    if(await matches(target,contents))continue;
    await mkdir(path.dirname(target),{recursive:true});
    await writeFile(target,contents);
  }
  for(const name of stale) {
    const target=path.resolve(output,name);
    if(!target.startsWith(output+path.sep))throw new Error('Invalid output path');
    await rm(target);
  }
  console.log(`Published ${names.length} files to docs/town.`);
}
