import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {syncHowtoIntro} from '../27_town/docs/drills/design-system/sync-howto-intro.mjs';
import {buildEveryday} from './scripts/build-everyday.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const files=['css/controls.css','css/howto-intro.css','js/howto-intro.js','js/adaptive.js','data/everyday.json','index.html','howto.html','css/style.css','css/drill.css','css/records.css','js/app.js','js/order-board.js','js/navigation.js','js/howto.js','data/problems.json','data/career.json','assets/ogp.png','assets/order-desk.svg',...Array.from({length:10},(_,index)=>`assets/career/${String(index+1).padStart(2,'0')}.png`)];
const check=process.argv.includes('--check');
await buildEveryday(check);
await syncHowtoIntro(root,check,true);
const shared=await readFile(path.resolve(root,'../27_town/docs/drills/design-system/controls.css'));
const localControls=path.join(root,'src','css/controls.css');
if(check){if(!shared.equals(await readFile(localControls)))throw new Error('Shared controls differ from the design system');}
else await writeFile(localControls,shared);

for(const file of files){const data=await readFile(path.join(root,'src',file)),target=path.resolve(root,'../docs/jyunban-drill',file);if(check){if(!data.equals(await readFile(target)))throw new Error(`Publication differs: ${file}`);}else{await mkdir(path.dirname(target),{recursive:true});await writeFile(target,data);}}
console.log(`${check?'PASS: source and publication match':'Published'} ${files.length} files for jyunban-drill.`);
