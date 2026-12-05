import {readFile, writeFile, readdir, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const root=path.dirname(project);
const selectionPath=path.join(project,'docs/books/qiita/selection.json');
const publicPath=path.join(project,'src/data/qiita-education.json');
const sharedPath=path.join(root,'docs/assets/content-data.js');
const decisionsPath=path.join(project,'docs/books/qiita/decisions.json');

export function parseArticles(source) {
  const match=source.match(/^\s*const ARTICLES\s*=\s*([\s\S]*?)\s*;?\s*$/);
  if(!match)throw new Error('Expected const ARTICLES = JSON');
  const articles=JSON.parse(match[1]);
  if(!Array.isArray(articles))throw new Error('Expected article array');
  return articles;
}

export function makeCatalog(source,selection) {
  const byId=new Map();
  for(const article of source) {
    if(byId.has(article.id))throw new Error(`Duplicate source ID: ${article.id}`);
    byId.set(article.id,article);
  }
  const seen=new Set(), orders=new Set();
  const chapters=new Set(selection.chapters.map(chapter=>chapter.id));
  const articles=[];
  for(const edit of selection.articles) {
    if(seen.has(edit.id)||!byId.has(edit.id))throw new Error(`Duplicate or missing selection ID: ${edit.id}`);
    seen.add(edit.id);
    if(!['include','hold','exclude'].includes(edit.status)||!edit.reason?.trim())throw new Error(`Invalid decision: ${edit.id}`);
    if(edit.status!=='include')continue;
    const original=byId.get(edit.id);
    if(original.private!==false||original.url!==`https://qiita.com/kaku3/items/${edit.id}`)throw new Error(`Invalid public URL: ${edit.id}`);
    if(!chapters.has(edit.chapter)||!Number.isInteger(edit.order)||orders.has(edit.order)||!edit.summary?.trim())throw new Error(`Invalid chapter, order or summary: ${edit.id}`);
    orders.add(edit.order);
    for(const field of ['audiences','topics','features']) {
      if(!Array.isArray(edit[field])||(!edit[field].length&&field!=='features')||new Set(edit[field]).size!==edit[field].length||edit[field].some(tag=>!selection.vocabulary[field].includes(tag)))throw new Error(`Invalid ${field}: ${edit.id}`);
    }
    articles.push({id:original.id,title:original.title,url:original.url,summary:edit.summary,chapter:edit.chapter,order:edit.order,
      audiences:edit.audiences,topics:edit.topics,features:edit.features,sourceTags:original.tags.map(tag=>tag.name),createdAt:original.created_at,updatedAt:original.updated_at});
  }
  articles.sort((a,b)=>a.order-b.order);
  const included=new Set(articles.map(article=>article.id));
  for(const route of selection.routes)if(!route.ids.length||route.ids.some(id=>!included.has(id)))throw new Error(`Invalid reading route: ${route.title}`);
  return {reviewedAt:selection.reviewedAt,title:selection.title,subtitle:selection.subtitle,chapters:selection.chapters,vocabulary:selection.vocabulary,routes:selection.routes,articles};
}

const escapeHTML=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function makeBook(catalog) {
  // Only the compact introduction is shared with the normal home page.
  // Article summaries and the search index stay in the lazily loaded JSON.
  const links=catalog.articles.map(article=>`<li><a href="${escapeHTML(article.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(article.title)}</a></li>`).join('');
  const html=`<h2><small>QIITA READING GUIDE</small><span class="type-target">${escapeHTML(catalog.title)}</span></h2><p>学び方、伝え方、教え方。仕事の中で「もう少し練習できたら」と思ったときに読む、${catalog.articles.length}本の記事を集めました。</p><p>気になる記事を一つだけ。先輩や後輩と一緒に読むのもおすすめです。本文はQiitaで開きます。</p><details><summary>収録記事をすべて見る（Qiita）</summary><ul>${links}</ul></details>`;
  return {id:'qiita-education',kind:'qiita',title:catalog.title,subtitle:catalog.subtitle,pages:[
    {id:'about',html},
    ...catalog.chapters.map(chapter=>({id:`qiita-${chapter.id}`,html:`<h2>${escapeHTML(chapter.title)}</h2><p>${escapeHTML(chapter.description)}</p>`}))
  ]};
}

async function main() {
  const sourceDir=(await readdir(root)).find(name=>name.startsWith('09_'));
  if(!sourceDir)throw new Error('Qiita source directory missing');
  const source=parseArticles(await readFile(path.join(root,sourceDir,'10_src/templates/data/articles.js'),'utf8'));
  const selection=JSON.parse(await readFile(selectionPath,'utf8'));
  const catalog=makeCatalog(source,selection);
  const publicJSON=JSON.stringify(catalog,null,2)+'\n';
  if(Buffer.byteLength(publicJSON)>50*1024)throw new Error('Qiita catalog exceeds 50 KiB');
  const edits=new Map(selection.articles.map(edit=>[edit.id,edit]));
  const decisions=source.map(article=>{
    const edit=edits.get(article.id)||selection.otherArticles;
    return {id:article.id,title:article.title,status:edit.status,reason:edit.reason};
  });
  const sharedSource=await readFile(sharedPath,'utf8');
  const context={window:{}};
  runInNewContext(sharedSource,context);
  const content=context.window.workbooksContent;
  const index=content.readings.findIndex(book=>['together','qiita-education'].includes(book.id));
  if(index<0)throw new Error('Book to replace missing');
  content.readings[index]=makeBook(catalog);
  const start=sharedSource.indexOf('window.workbooksContent = ');
  if(start<0)throw new Error('Shared content assignment missing');
  const nextShared=sharedSource.slice(0,start)+'window.workbooksContent = '+JSON.stringify(content,null,2)+';\n';
  const outputs=new Map([[publicPath,publicJSON],[decisionsPath,JSON.stringify({reviewedAt:selection.reviewedAt,articles:decisions},null,2)+'\n'],[sharedPath,nextShared]]);
  for(const [file,expected] of outputs) {
    if(process.argv.includes('--check')) {
      const actual=await readFile(file,'utf8').catch(()=>null);
      if(actual?.replace(/\r\n/g,'\n')!==expected.replace(/\r\n/g,'\n'))throw new Error(`Run node 27_town/scripts/build-qiita.mjs: ${file}`);
    } else {
      await mkdir(path.dirname(file),{recursive:true});
      await writeFile(file,expected);
    }
  }
  console.log(`PASS: ${source.length} decisions; ${catalog.articles.length} included; catalog ${Buffer.byteLength(publicJSON)} bytes; ${content.readings.length} books.`);
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
