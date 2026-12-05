import {createArticleReader} from './article-reader.js';

export async function createNoteReader(book) {
  const url=new URL(book.dataURL,new URL('../../',import.meta.url));
  const response=await fetch(url);
  if(!response.ok)throw new Error(`note catalog: ${response.status}`);
  const data=await response.json();
  if(data.id!==book.magazineId)throw new Error('Magazine ID mismatch');
  return createArticleReader(data);
}
