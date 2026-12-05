import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {runInNewContext} from 'node:vm';

const project=fileURLToPath(new URL('../',import.meta.url));
const base=new URL('../docs/books/note/',import.meta.url);
const json=async name=>JSON.parse(await readFile(new URL(name,base),'utf8'));
const escapeHTML=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function buildMagazine(source,raw,selection,edits,originals,formats,reviewedAt) {
  if(!raw.complete||raw.id!==source.id)throw Error(`Incomplete magazine: ${source.id}`);
  const membership=new Map(raw.members.map(member=>[member.id,member]));
  if(membership.size!==raw.members.length)throw Error('Duplicate source membership');
  const assigned=new Map();
  for(const chapter of selection.chapters) {
    if(!chapter.articleIds.length)throw Error(`Empty chapter: ${chapter.id}`);
    for(const id of chapter.articleIds){if(assigned.has(id)||!membership.has(id))throw Error(`Duplicate or foreign article ID: ${id}`);assigned.set(id,chapter.id);}
  }
  if(assigned.size!==membership.size)throw Error('Unassigned magazine articles');
  const articles=raw.members.map(member=>{
    const original=originals.get(member.id),edit=edits[member.id];
    if(!original||original.fetchStatus!=='ok'||!original.bodyText||original.bodySource?.type!=='user-export'||!edit?.[0]||!formats.includes(edit[1]))throw Error(`Missing article or edit: ${member.id}`);
    if(!/^https:\/\/note\.com\/[^/]+\/n\/n[a-f0-9]{12}$/.test(original.url)||!original.url.endsWith('/'+member.id))throw Error(`Invalid canonical URL: ${member.id}`);
    if(original.access!=='free')throw Error(`Restricted article requires explicit review: ${member.id}`);
    const chapter=selection.chapters.find(chapter=>chapter.id===assigned.get(member.id));
    const attribution=original.bodyText.split('\n').find(line=>/AIによる創作|この文章は.*生成|この記事は.*生成|AIが導き出した/.test(line))||null;
    return {id:original.id,title:original.title,url:original.url,author:original.author,summary:edit[0],chapter:chapter.id,order:member.sourceOrder,
      audiences:[],topics:[chapter.title],features:[edit[1]],sourceTags:original.sourceTags,createdAt:original.createdAt,updatedAt:original.updatedAt,access:original.access,attribution};
  });
  for(const route of selection.routes)if(!route.ids.length||route.ids.some(id=>!membership.has(id)))throw Error(`Invalid route: ${route.title}`);
  return {id:source.id,title:source.title,subtitle:raw.description,sourceLabel:'note',sourceURL:source.url,reviewedAt,
    mapTitle:selection.mapTitle,mapLabel:'テーマの地図',menuTitle:'テーマから',mapLabels:selection.chapters.map(chapter=>chapter.mapLabel),tabNames:['テーマ',...selection.routes.map(route=>route.tabTitle)],
    chapters:selection.chapters.map(({articleIds,mapLabel,...chapter})=>chapter),routes:selection.routes,
    filters:[['topic','テーマ',selection.chapters.map(chapter=>chapter.title)],['feature','記事の種類',formats.filter(format=>articles.some(article=>article.features.includes(format)))]],
    vocabulary:{audiences:[],topics:selection.chapters.map(chapter=>chapter.title),features:formats},articles};
}
export function noteBook(catalog) {
  const spineTitles={me60ab39e4af4:'実践プロンプト集',m71154b009fe9:'成長とキャリア',m94489d8bd44d:'SES業界の観測ログ'};
  return {id:'note-'+catalog.id,kind:'note',magazineId:catalog.id,title:catalog.title,spineTitle:spineTitles[catalog.id]||catalog.title,subtitle:catalog.subtitle,dataURL:`town/data/note-${catalog.id}.json`,
    pages:[{id:`note-${catalog.id}-map`,html:`<h2>${escapeHTML(catalog.mapTitle)}</h2>`},...catalog.chapters.map(chapter=>({id:`note-${catalog.id}-${chapter.id}`,html:`<h2>${escapeHTML(chapter.title)}</h2>`}))]};
}
async function main() {
  const [sources,selection,edits,report,exportReport]=await Promise.all(['sources.json','selection.json','article-edits.json','collection-report.json','export-report.json'].map(json));
  if(!report.complete||exportReport.missingIds.length||exportReport.titleMismatches.length)throw Error('Collection or export reconciliation is incomplete');
  const outputs=new Map(),catalogs=[],originals=new Map();
  for(const source of sources) {
    const raw=await json('raw/magazines/'+source.id+'.json');
    for(const member of raw.members)if(!originals.has(member.id))originals.set(member.id,await json('raw/articles/'+member.id+'.json'));
    const editorial=selection.magazines.find(magazine=>magazine.id===source.id);
    if(!editorial)throw Error(`Missing magazine selection: ${source.id}`);
    const catalog=buildMagazine(source,raw,editorial,edits,originals,selection.formats,selection.reviewedAt);
    const serialized=JSON.stringify(catalog)+'\n';
    if(Buffer.byteLength(serialized)>50*1024)throw Error(`Magazine exceeds 50 KiB: ${source.id}`);
    outputs.set(path.join(project,'src/data',`note-${source.id}.json`),serialized);catalogs.push(catalog);
    console.log(`${source.id}: ${catalog.articles.length} articles, ${Buffer.byteLength(serialized)} bytes`);
  }
  if(Object.keys(edits).some(id=>!originals.has(id)))throw Error('Editorial article is outside specified magazines');
  const catalogIndex=catalogs.map(catalog=>({id:catalog.id,title:catalog.title,url:catalog.sourceURL,count:catalog.articles.length,dataURL:`town/data/note-${catalog.id}.json`}));
  outputs.set(path.join(project,'src/data/note-magazines.json'),JSON.stringify(catalogIndex,null,2)+'\n');
  const contentPath=path.join(project,'../docs/assets/content-data.js'),source=await readFile(contentPath,'utf8');
  const context={window:{}};runInNewContext(source,context);const content=context.window.workbooksContent;
  const prior=content.readings.filter(book=>['thinking','usage'].includes(book.id));
  if(prior.length)content.siteReadings=prior;
  if(content.siteReadings?.length!==2)throw Error('Normal home page readings missing');
  const qiita=content.readings.find(book=>book.id==='qiita-education');if(!qiita)throw Error('Qiita book missing');
  content.readings=[qiita,...catalogs.map(noteBook)];
  const prefix=source.slice(0,source.indexOf('window.workbooksContent = '));
  outputs.set(contentPath,prefix+'window.workbooksContent = '+JSON.stringify(content,null,2)+';\n');
  for(const [file,text] of outputs) {
    if(process.argv.includes('--check')) {
      const actual=await readFile(file,'utf8').catch(()=>null);
      if(actual?.replace(/\r\n/g,'\n')!==text.replace(/\r\n/g,'\n'))throw Error(`Run node 27_town/scripts/build-note.mjs: ${file}`);
    } else {await mkdir(path.dirname(file),{recursive:true});await writeFile(file,text);}
  }
  console.log(`PASS: ${catalogs.length} magazines; ${originals.size} unique articles; ${content.readings.length} books; normal-page readings preserved.`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
