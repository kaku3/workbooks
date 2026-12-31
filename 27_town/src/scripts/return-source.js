import {workbookId} from './progress-adapters.js';
import {contentBase} from './content-base.js';

export function returningWorkbook() {
  const url=new URL(location.href);
  let source=url.searchParams.get('from');
  if(!source&&document.referrer) {
    const referrer=new URL(document.referrer);
    const base=contentBase;
    if(referrer.origin===base.origin&&referrer.pathname.startsWith(base.pathname))source=workbookId(referrer.pathname.slice(base.pathname.length).replace(/index\.html$/,''));
  }
  if(url.searchParams.has('from')) {
    url.searchParams.delete('from');
    history.replaceState(history.state,'',url);
  }
  return source;
}

export function returningShop(shops,source=returningWorkbook()) {
  return source?shops.findIndex(shop=>shop.returnId===source||shop.items.some(item=>item.kind!=='book'&&workbookId(item.href)===source)):-1;
}
