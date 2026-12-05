import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const shared=path.dirname(fileURLToPath(import.meta.url));
export async function syncHowtoIntro(root,check,nested=false){
 for(const extension of ['css','js']){
  const name=`howto-intro.${extension}`,target=path.join(root,'src',nested?extension:'',name),data=await readFile(path.join(shared,name));
  if(check){if(!data.equals(await readFile(target)))throw Error(`Shared guide intro differs: ${target}`);}else{await mkdir(path.dirname(target),{recursive:true});await writeFile(target,data);}
 }
}
