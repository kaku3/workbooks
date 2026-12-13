// No DOM or CSS dependency: configuring a notice cannot block wallet operations.
let configuration=null;
export function configureCoinNotice({workbookId,townURL,mount,bottomOffset}={}){
  const url=new URL(townURL,globalThis.location.href);
  if(url.origin!==globalThis.location.origin||!['http:','https:'].includes(url.protocol))throw new Error('TOWN must use the same origin.');
  if(typeof workbookId!=='string'||!workbookId)throw new Error('A workbook ID is required.');
  url.searchParams.set('from',workbookId);
  configuration={workbookId,townURL:url.href,mount,bottomOffset};
}
export function coinNoticeConfiguration(){return configuration;}
