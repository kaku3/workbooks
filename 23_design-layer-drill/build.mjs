import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {syncHowtoIntro} from '../27_town/docs/drills/design-system/sync-howto-intro.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const files=['controls.css','howto-intro.css','howto-intro.js','index.html','style.css','records.css','app.js','classification.js','navigation.js','howto.html','howto.js','data/problems.json','data/career.json','assets/ogp.png','assets/sorting-desk.svg'];
const check=process.argv.includes('--check');
await syncHowtoIntro(root,check);
const shared=await readFile(path.resolve(root,'../27_town/docs/drills/design-system/controls.css'));
const localControls=path.join(root,'src','controls.css');
if(check){if(!shared.equals(await readFile(localControls)))throw new Error('Shared controls differ from the design system');}
else await writeFile(localControls,shared);

for(const file of files){
  const source=await readFile(path.join(root,'src',file));
  const target=path.resolve(root,'../docs/design-layer-drill',file);
  if(check){
    const published=await readFile(target);
    if(!source.equals(published))throw new Error(`Publication differs: ${file}`);
  }else{
    await mkdir(path.dirname(target),{recursive:true});await writeFile(target,source);
  }
}
console.log(`${check?'PASS: source and publication match':'Published'} ${files.length} files for design-layer-drill.`);
