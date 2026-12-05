import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const shared=path.dirname(fileURLToPath(import.meta.url));
export async function publishGuide(projectURL,slug){
  const root=path.dirname(fileURLToPath(projectURL)),source=path.join(root,'src'),target=path.resolve(root,'../docs',slug),check=process.argv.includes('--check');
  for(const file of ['controls.css','guide.css','guide-navigation.js','guide-howto.js']){
    const data=await readFile(path.join(shared,file)),local=path.join(source,file);
    if(check){if(!data.equals(await readFile(local)))throw Error(`Shared file differs: ${local}`);}else await writeFile(local,data);
  }
  let count=0;
  async function copy(dir=''){
    for(const item of await readdir(path.join(source,dir),{withFileTypes:true})){
      const relative=path.join(dir,item.name);
      if(item.isDirectory()){await copy(relative);continue;}
      if(item.name.endsWith('.md'))continue;
      const data=await readFile(path.join(source,relative)),destination=path.join(target,relative);
      if(check){if(!data.equals(await readFile(destination)))throw Error(`Publication differs: ${relative}`);}else{await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,data);}
      count++;
    }
  }
  await copy();console.log(`${check?'PASS: source and publication match':'Published'} ${count} files for ${slug}.`);
}
