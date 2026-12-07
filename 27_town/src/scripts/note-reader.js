import {createArticleReader} from './article-reader.js';
import {contentBase} from './content-base.js';

export async function createNoteReader(book) {
  const url=new URL(book.dataURL,contentBase);
  const response=await fetch(url);
  if(!response.ok)throw new Error(`note catalog: ${response.status}`);
  const data=await response.json();
  if(data.id!==book.magazineId)throw new Error('Magazine ID mismatch');
  return createArticleReader(data);
}
