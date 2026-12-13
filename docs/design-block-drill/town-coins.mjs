// Optional town integration; standalone and PLiCy games continue without it.
const pathname=globalThis.location?.pathname||'';
const supported=pathname.includes('/25_desgin-block-drill/src/')||pathname.includes('/design-block-drill/');
const town=supported?import(new URL(pathname.includes('/src/')?'../../27_town/src/scripts/gacha-state.js':'../town/scripts/gacha-state.js',import.meta.url)).then(module=>{
  module.configureCoinNotice({workbookId:'design-block-drill',townURL:new URL(pathname.includes('/src/')?'../../27_town/src/':'../town/',import.meta.url)});return module;
}).catch(()=>null):Promise.resolve(null);
const requested=new Set();
export function rewardCompletedChapters(progress,stages,{notify=false,currentChapter}={}){
  for(const chapter of new Set(stages.map(stage=>stage.chapter))){
    if(requested.has(chapter)||!stages.filter(stage=>stage.chapter===chapter).every(stage=>progress.completedStages.includes(stage.id)))continue;
    requested.add(chapter);
    town.then(module=>module?.rewardChapter('design-block-drill',chapter,{notify:notify&&chapter===currentChapter})).catch(()=>requested.delete(chapter));
  }
}
