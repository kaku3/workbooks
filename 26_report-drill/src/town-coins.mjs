const pathname=globalThis.location?.pathname||'';
const supported=pathname.includes('/26_report-drill/src/')||pathname.includes('/report-drill/');
const town=supported?import(new URL(pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',import.meta.url)).then(module=>{
  module.configureCoinNotice({workbookId:'report-drill',townURL:new URL(pathname.includes('/src/')?'../../27_town/src/':'../town/',import.meta.url)});return module;
}).catch(()=>null):Promise.resolve(null);
const requested=new Set();
export function rewardClearedChapters(chapters,{notify=false,currentChapter}={}){
  for(const chapter of chapters){
    if(requested.has(chapter))continue;requested.add(chapter);
    town.then(module=>module?.rewardChapter('report-drill',chapter,{notify:notify&&chapter===currentChapter})).catch(()=>requested.delete(chapter));
  }
}
