import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {syncHowtoIntro} from '../27_town/docs/drills/design-system/sync-howto-intro.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),check=process.argv.includes('--check');
await syncHowtoIntro(root,check);
const shared=new Map([['controls.css','../27_town/docs/drills/design-system/controls.css'],['records.css','../23_design-layer-drill/src/records.css']]);
for(const [name,origin] of shared){const data=await readFile(path.resolve(root,origin)),target=path.join(root,'src',name);if(check){if(!data.equals(await readFile(target)))throw new Error(`Shared stylesheet differs: ${name}`);}else await writeFile(target,data);}
const files=['index.html','howto-intro.css','howto-intro.js','style.css','drill.css','controls.css','records.css','app.js','diagram-practice.js','navigation.js','howto.html','howto.js','data/problems.json','data/career.json','assets/ogp.png','assets/diagram-desk.svg'];
for(const file of files){const data=await readFile(path.join(root,'src',file)),target=path.resolve(root,'../docs/organize-drill',file);if(check){if(!data.equals(await readFile(target)))throw new Error(`Publication differs: ${file}`);}else{await mkdir(path.dirname(target),{recursive:true});await writeFile(target,data);}}
console.log(`${check?'PASS: source and publication match':'Published'} ${files.length} files for organize-drill.`);
