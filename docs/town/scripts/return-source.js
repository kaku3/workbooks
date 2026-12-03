import {workbookId} from './progress-adapters.js';

export function returningShop(shops) {
  const url=new URL(location.href);
  let source=url.searchParams.get('from');
  if(!source&&document.referrer) {
    const referrer=new URL(document.referrer);
    const base=new URL('../../',import.meta.url);
    if(referrer.origin===base.origin&&referrer.pathname.startsWith(base.pathname))source=workbookId(referrer.pathname.slice(base.pathname.length).replace(/index\.html$/,''));
  }
  const index=source?shops.findIndex(shop=>shop.items.some(item=>item.kind!=='book'&&workbookId(item.href)===source)):-1;
  if(url.searchParams.has('from')) {
    url.searchParams.delete('from');
    history.replaceState(history.state,'',url);
  }
  return index;
}
