export const normalizeQuery=value=>String(value).normalize('NFKC').toLowerCase().trim();

export function filterArticles(articles,{query='',audience='',topic='',feature=''}={}) {
  const words=normalizeQuery(query).split(/\s+/).filter(Boolean);
  return articles.filter(article=>{
    if(audience&&!article.audiences.includes(audience))return false;
    if(topic&&!article.topics.includes(topic))return false;
    if(feature&&!article.features.includes(feature))return false;
    const text=normalizeQuery([article.title,article.summary,...article.audiences,...article.topics,...article.features,...article.sourceTags].join(' '));
    return words.every(word=>text.includes(word));
  });
}
