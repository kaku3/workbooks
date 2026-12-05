import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const folder=fileURLToPath(new URL('../docs/books/note/',import.meta.url));
const raw=path.join(folder,'raw');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const json=async file=>JSON.parse(await readFile(file,'utf8'));
const save=async(file,data)=>{await mkdir(path.dirname(file),{recursive:true});await writeFile(file,JSON.stringify(data,null,2)+'\n');};

export function decodeHTML(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(_,entity)=>{
    if(entity[0]==='#')return String.fromCodePoint(entity[1].toLowerCase()==='x'?parseInt(entity.slice(2),16):Number(entity.slice(1)));
    return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[entity.toLowerCase()];
  });
}
export function textContent(html) {
  return decodeHTML(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/(?:p|div|h[1-6]|li|blockquote|figcaption)>|<br\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,''))
    .replace(/[\t ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function extractBody(html) {
  const start=/<div\b[^>]*\bid="note-body"[^>]*>/i.exec(html);
  if(!start)throw Error('Public article body not found');
  const begin=start.index+start[0].length,tail=html.slice(begin);
  const tags=/<\/?div\b[^>]*>/gi;let depth=1,match;
  while((match=tags.exec(tail))) {
    depth+=/^<\//.test(match[0])?-1:1;
    if(depth===0)return tail.slice(0,match.index);
  }
  throw Error('Article body not closed');
}
export function parseArticle(html,listed,url) {
  const graphs=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(match=>{const x=JSON.parse(match[1]);return x['@graph']||[x];});
  const post=graphs.find(item=>item['@type']==='BlogPosting');
  if(!post)throw Error('BlogPosting metadata not found');
  const canonical=post.mainEntityOfPage;
  if(typeof canonical!=='string'||!/^https:\/\/note\.com\/[^/]+\/n\/n[a-f0-9]{12}$/.test(canonical)||!canonical.endsWith('/'+listed.id))throw Error('Article canonical ID mismatch');
  const body=extractBody(html);
  return {id:listed.id,title:post.headline,url:canonical,author:{name:post.author?.name||listed.author.name,url:post.author?.url||listed.author.url},
    createdAt:post.datePublished||null,updatedAt:post.dateModified||null,sourceTags:(post.keywords||'').split(',').map(tag=>tag.trim()).filter(Boolean),
    access:listed.access,description:post.description||'',bodyText:textContent(body),headings:[...body.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map(match=>textContent(match[1])),
    fetchedAt:new Date().toISOString(),fetchStatus:'ok',sourceUrl:url};
}
async function request(url,options={}) {
  let last;
  for(let attempt=0;attempt<3;attempt++) {
    try {
      const response=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});
      if(!response.ok){const error=Error(`HTTP ${response.status}: ${url}`);error.status=response.status;throw error;}
      return await response.text();
    } catch(error) {
      last=error;
      if(error.status===404||error.status===403)break;
      if(attempt<2)await pause(error.status===429?15000:1000*(attempt+1));
    }
  }
  throw last;
}
function listingNode(node) {
  if(!/^n[a-f0-9]{12}$/.test(node.key)||!node.common?.link?.absoluteUrl)throw Error('Unexpected note list item');
  return {id:node.key,title:node.openContents.title,url:node.common.link.absoluteUrl,author:{name:node.creator.displayName,url:node.creator.link.absoluteUrl},
    access:node.common.isLimited?'limited':node.common.hasPaywall||node.pricing?.hasNoPaidContent===false?'paid':'free'};
}
async function main() {
  const sources=await json(path.join(folder,'sources.json'));
  // Captured from the public magazine's "load more" request on 2026-12-05.
  // This is a website implementation detail, not a guaranteed public API.
  const operation=await json(new URL('./note-pagination.json',import.meta.url));
  const articles=new Map(),magazines=[];
  for(const source of sources) {
    const file=path.join(raw,'magazines',source.id+'.json');
    let magazine=process.argv.includes('--refresh')?null:await json(file).catch(()=>null);
    if(!magazine?.complete) {
      const members=new Map(),cursors=new Set();let after=null,complete=false,pages=0,error=null,description='';
      try {
        const html=await request(source.url);
        const actualTitle=textContent(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
        if(actualTitle!==source.title)throw Error(`Magazine title mismatch: ${actualTitle}`);
        description=decodeHTML(html.match(/<meta name="description" content="([^"]*)"/)?.[1]||'');
        while(pages<100) {
          const variables={magazineKey:source.id,publishedYearMonth:null,hashtagName:null,after};
          const body=JSON.stringify({...operation,variables});
          const response=JSON.parse(await request('https://graphql.note.com/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body}));
          if(response.errors?.length)throw Error(JSON.stringify(response.errors));
          const connection=response.data?.magazineTimelineByKey?.notesConnection;
          if(!Array.isArray(connection?.edges)||typeof connection.pageInfo?.hasNextPage!=='boolean')throw Error('Missing magazine connection');
          pages++;
          for(const edge of connection.edges){const article=listingNode(edge.node);if(!members.has(article.id))members.set(article.id,{...article,sourceOrder:members.size+1,membershipSourceUrl:source.url});}
          if(!connection.pageInfo.hasNextPage){complete=true;break;}
          after=connection.pageInfo.endCursor;
          if(!after||cursors.has(after))throw Error('Pagination cursor did not advance');
          cursors.add(after);await pause(250);
        }
        if(!complete)throw Error('Pagination limit exceeded');
      } catch(caught){error=caught.message;}
      magazine={...source,description,pages,complete,error,fetchedAt:new Date().toISOString(),members:[...members.values()]};
      await save(file,magazine);
    }
    magazines.push(magazine);
    for(const member of magazine.members)articles.set(member.id,member);
    console.log(`${source.id}: ${magazine.members.length} articles; ${magazine.pages} pages; complete=${magazine.complete}`);
    await pause(250);
  }
  for(const [id,listed] of articles) {
    const file=path.join(raw,'articles',id+'.json');
    if(!process.argv.includes('--refresh')&&(await json(file).catch(()=>null))?.fetchStatus==='ok')continue;
    try {
      const html=await request(listed.url);
      const article=parseArticle(html,listed,listed.url);
      if(!article.bodyText)throw Error('Empty article text');
      await save(file,article);console.log(`${id}: ${article.title} (${article.bodyText.length} chars)`);
    } catch(error){await save(file,{...listed,fetchStatus:'failed',error:error.message,fetchedAt:new Date().toISOString()});console.log(`${id}: FAILED ${error.message}`);}
    await pause(250);
  }
  const reports=[];
  for(const magazine of magazines) {
    const entries=await Promise.all(magazine.members.map(item=>json(path.join(raw,'articles',item.id+'.json'))));
    const failed=entries.filter(article=>article.fetchStatus!=='ok');
    reports.push({id:magazine.id,title:magazine.title,pages:magazine.pages,memberCount:magazine.members.length,bodyFetchedCount:entries.length-failed.length,
      complete:magazine.complete&&!failed.length,error:magazine.error,failed:failed.map(article=>({id:article.id,url:article.url,error:article.error}))});
  }
  await save(path.join(folder,'collection-report.json'),{fetchedAt:new Date().toISOString(),uniqueArticleCount:articles.size,complete:reports.every(report=>report.complete),magazines:reports});
  if(reports.some(report=>!report.complete))process.exitCode=1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
