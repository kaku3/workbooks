import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {parseArticles,makeCatalog,makeBook} from '../scripts/build-qiita.mjs';
import {filterArticles} from '../src/scripts/qiita-search.js';

const root=new URL('../../',import.meta.url);
const sourceFolder=readdirSync(root).find(name=>name.startsWith('09_'));
const source=parseArticles(readFileSync(new URL(`${sourceFolder}/10_src/templates/data/articles.js`,root),'utf8'));
const selection=JSON.parse(readFileSync(new URL('../docs/books/qiita/selection.json',import.meta.url),'utf8'));
const catalog=makeCatalog(source,selection);

test('original JS wrapper is parsed as JSON without executing statements',()=>{
  assert.deepEqual(parseArticles('const ARTICLES = [];\n'),[]);
  assert.deepEqual(parseArticles('const ARTICLES = []\n'),[]);
  assert.throws(()=>parseArticles('const ARTICLES = []; globalThis.sideEffect = true;'));
});

test('curation keeps provenance, has four populated chapters and no article body',()=>{
  assert.equal(catalog.articles.length,13);
  assert.equal(catalog.chapters.length,4);
  for(const chapter of catalog.chapters)assert(catalog.articles.some(article=>article.chapter===chapter.id));
  for(const article of catalog.articles) {
    const original=source.find(item=>item.id===article.id);
    assert.equal(article.title,original.title);assert.equal(article.url,original.url);
    assert.deepEqual(article.sourceTags,original.tags.map(tag=>tag.name));
    assert.equal(article.updatedAt,original.updated_at);
    assert.equal('body' in article,false);assert.equal('rendered_body' in article,false);
    assert(article.summary.length>=60&&article.summary.length<=110);
  }
  assert(Buffer.byteLength(JSON.stringify(catalog))<50*1024);
  assert.equal(makeBook(catalog).pages.length,5);
});

test('invalid editorial IDs, vocabulary and URLs stop generation',()=>{
  const change=callback=>{const copy=structuredClone(selection);callback(copy);return copy;};
  assert.throws(()=>makeCatalog(source,change(copy=>copy.articles.push(copy.articles[0]))),/Duplicate/);
  assert.throws(()=>makeCatalog(source,change(copy=>copy.articles[0].id='missing')),/missing/);
  assert.throws(()=>makeCatalog(source,change(copy=>copy.articles[0].topics=['unknown'])),/topics/);
  assert.throws(()=>makeCatalog(source,change(copy=>copy.articles[0].order=2)),/order/);
  const bad=structuredClone(source);bad.find(article=>article.id===catalog.articles[0].id).url='https://example.org/';
  assert.throws(()=>makeCatalog(bad,selection),/URL/);
});

test('search handles blank, NFKC, uppercase, whitespace, AND words and both filters',()=>{
  assert.equal(filterArticles(catalog.articles,{query:'　 '}).length,13);
  const ascii=filterArticles(catalog.articles,{query:'ai レビュー'}).map(article=>article.id);
  assert(ascii.includes('1d681bc16d7c09c55cab'));
  assert.deepEqual(filterArticles(catalog.articles,{query:'　ＡＩ\tレビュー　'}).map(article=>article.id),ascii);
  assert.equal(filterArticles(catalog.articles,{query:'AI レビュー 存在しない語'}).length,0);
  const both=filterArticles(catalog.articles,{query:'AI',audience:'教える人',topic:'育成・対話'});
  assert.deepEqual(both.map(article=>article.id),['1d681bc16d7c09c55cab']);
  assert.equal(filterArticles(catalog.articles,{audience:'学ぶ人',topic:'育成・対話'}).length,2);
  assert.equal(filterArticles(catalog.articles,{query:'新人Web系'}).length,1);
  assert.equal(filterArticles(catalog.articles,{query:'<script>alert(1)</script>'}).length,0);
});

test('static shared introduction has every Qiita link and escapes metadata',()=>{
  const book=makeBook(catalog);
  for(const article of catalog.articles)assert(book.pages[0].html.includes(article.url));
  const altered=structuredClone(catalog);altered.title='<script>bad</script>';
  assert(!makeBook(altered).pages[0].html.includes('<script>'));
});
