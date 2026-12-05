import {createArticleReader} from './article-reader.js';

export async function createQiitaReader(){
  const response=await fetch(new URL('../data/qiita-education.json',import.meta.url));
  if(!response.ok)throw new Error(`Qiita catalog: ${response.status}`);
  return createArticleReader(await response.json());
}
