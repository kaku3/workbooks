import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {buildMagazine,noteBook} from '../scripts/build-note.mjs';
import {parseArticle,extractBody,textContent} from '../scripts/collect-note.mjs';
import {filterArticles} from '../src/scripts/qiita-search.js';
const base=new URL('../docs/books/note/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,base),'utf8'));
const sources=read('sources.json'),selection=read('selection.json'),edits=read('article-edits.json');
const originals=new Map(),catalogs=[];
for(const source of sources){const raw=read(`raw/magazines/${source.id}.json`);for(const member of raw.members)originals.set(member.id,read(`raw/articles/${member.id}.json`));catalogs.push(buildMagazine(source,raw,selection.magazines.find(m=>m.id===source.id),edits,originals,selection.formats,selection.reviewedAt));}

test('all six magazines are complete, 140 memberships resolve to 137 exported articles',()=>{
  assert.equal(catalogs.length,6);assert.equal(catalogs.reduce((n,c)=>n+c.articles.length,0),140);assert.equal(originals.size,137);
  assert.equal(read('collection-report.json').complete,true);
  const report=read('export-report.json');assert.equal(report.exportArticleCount,160);assert.equal(report.importedCount,137);assert.deepEqual(report.missingIds,[]);assert.deepEqual(report.titleMismatches,[]);
  for(const article of originals.values()){assert.equal(article.bodySource.type,'user-export');assert.equal(article.access,'free');assert(article.bodyText);}
});
test('public catalogs preserve article facts, source order, routes, and publish no bodies',()=>{
  for(const catalog of catalogs){
    assert(Buffer.byteLength(JSON.stringify(catalog))<=50*1024);
    assert.equal(new Set(catalog.articles.map(a=>a.id)).size,catalog.articles.length);
    for(const article of catalog.articles){const original=originals.get(article.id);assert.equal(article.title,original.title);assert.equal(article.url,original.url);assert.deepEqual(article.sourceTags,original.sourceTags);assert.equal('bodyText' in article,false);assert.equal('bodySource' in article,false);}
    assert.deepEqual(catalog.articles.map(a=>a.order),catalog.articles.map((a,i)=>i+1));
    const book=noteBook(catalog);assert.equal(book.pages.length,catalog.chapters.length+1);assert.equal(book.magazineId,catalog.id);
  }
});
test('generation rejects incomplete collection, foreign IDs and missing edits',()=>{
  const source=sources[0],raw=read(`raw/magazines/${source.id}.json`),edit=selection.magazines[0];
  assert.throws(()=>buildMagazine(source,{...raw,complete:false},edit,edits,originals,selection.formats,selection.reviewedAt),/Incomplete/);
  const wrong=structuredClone(edit);wrong.chapters[0].articleIds.push('n000000000000');
  assert.throws(()=>buildMagazine(source,raw,wrong,edits,originals,selection.formats,selection.reviewedAt),/foreign/);
  const missing={...edits};delete missing[raw.members[0].id];assert.throws(()=>buildMagazine(source,raw,edit,missing,originals,selection.formats,selection.reviewedAt),/Missing/);
});
test('note themes and article types combine with AND search',()=>{
  const catalog=catalogs[2],article=catalog.articles.find(a=>a.features.includes('体験記'));
  const result=filterArticles(catalog.articles,{query:article.title,topic:article.topics[0],feature:'体験記'});assert.deepEqual(result.map(a=>a.id),[article.id]);
  assert.equal(filterArticles(catalog.articles,{query:article.title,feature:'物語'}).length,0);
});
test('body extraction respects nested divs and canonical validation',()=>{
  assert.equal(textContent(extractBody('<div id="note-body"><p>A &amp; B</p><div><p>C</p></div></div><p>outside</p>')),'A & B\nC');
  assert.throws(()=>extractBody('<div>not a body</div>'),/not found/);
  const html='<script type="application/ld+json">'+JSON.stringify({'@type':'BlogPosting',mainEntityOfPage:'https://example.org/',headline:'bad'})+'</script>';
  assert.throws(()=>parseArticle(html,{id:'n000000000000'},'https://example.org/'),/canonical/);
});
test('normal home page texts are retained separately and all seven books exist',()=>{
  const context={window:{}};runInNewContext(readFileSync(new URL('../../docs/assets/content-data.js',import.meta.url),'utf8'),context);
  const content=context.window.workbooksContent;assert.equal(content.readings.length,7);assert.equal(content.readings[0].kind,'qiita');assert(content.readings.slice(1).every(book=>book.kind==='note'));
  assert.deepEqual(Array.from(content.siteReadings.flatMap(book=>book.pages.map(page=>page.id))),['story-main','story-side','usage','closing']);
});
