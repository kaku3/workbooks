import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const files=['index.html','style.css','app.js','classification.js','navigation.js','howto.html','howto.js','data/problems.json','data/career.json','assets/ogp.png','assets/sorting-desk.svg'];
const check=process.argv.includes('--check');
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
