const pathname=globalThis.location?.pathname||'';
const supported=pathname.includes('/26_report-drill/src/')||pathname.includes('/report-drill/');
const town=supported?import(new URL(pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',import.meta.url)).catch(()=>null):Promise.resolve(null);
const requested=new Set();
export function rewardClearedChapters(chapters){
  for(const chapter of chapters){
    if(requested.has(chapter))continue;requested.add(chapter);
    town.then(module=>module?.rewardChapter('report-drill',chapter)).catch(()=>requested.delete(chapter));
  }
}
