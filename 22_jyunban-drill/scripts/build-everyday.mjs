import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scenes=['店・買い物','家','家','家','学校','店・買い物','本','学校','学校','家','外出','外出','家','学校','遊び','家','移動','写真','外出','動物','本','学校','家','学校','写真','本','学校','遊び','家','遊び','自然','遊び','移動','外出','友達','家','移動','写真','学校','遊び','学校','移動','家','本','家','遊び','家','家','学校','家'];
export async function buildEveryday(check=false){
 const document=(await readFile(path.join(root,'docs/problems-easy.md'),'utf8')).replace(/\r\n/g,'\n');
 const matches=[...document.matchAll(/^#### (E\d{3})[ \t　]+([^\n]+)\n\n((?:[1-4]\. [^\n]+\n){4})\n解説：([^\n]+)/gm)];
 if(matches.length!==50)throw Error(`Expected 50 everyday problems, got ${matches.length}`);
 const problems=matches.map((match,index)=>{
  const [,id,title,body,explanation]=match;
  if(id!==`E${String(index+1).padStart(3,'0')}`)throw Error(`Unexpected problem ID: ${id}`);
  const difficulty=index<20?1:index<40?2:3;
  const sentences=body.trimEnd().split('\n').map((line,i)=>{
   if(!line.startsWith(`${i+1}. `))throw Error(`Invalid sentence in ${id}`);
   return {id:`${id}-${i+1}`,text:line.slice(3)};
  });
  return {id,category:'日常の小話',collection:'everyday',scene:scenes[index],title,sentences,explanation,difficulty,difficultyVersion:1,mechanism:['','動作と結果','指示語と理由','人物と確認'][difficulty]};
 });
 const data=JSON.stringify({version:1,collection:'everyday',problems},null,2)+'\n',target=path.join(root,'src/data/everyday.json');
 if(check){if(await readFile(target,'utf8')!==data)throw Error('Everyday data differs from problems-easy.md');}
 else{await mkdir(path.dirname(target),{recursive:true});await writeFile(target,data,'utf8');}
 return problems;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await buildEveryday(process.argv.includes('--check'));console.log('PASS: 50 everyday problems, four sentences each, levels 20/20/10.');
}
