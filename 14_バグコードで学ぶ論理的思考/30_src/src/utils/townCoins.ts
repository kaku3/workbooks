// Load the same shared module as other workbooks. Do not bundle a second copy
// of the town audio engine or its music assets into the game.
export const townURL=new URL(import.meta.env.DEV?'/27_town/src/':'../town/',location.href);
townURL.searchParams.set('from','think-lab-from-buggy-code');
const moduleURL=new URL('scripts/gacha-state.js',townURL);
const town=import(/* @vite-ignore */ moduleURL.href).then(module=>{
  module.configureCoinNotice({workbookId:'think-lab-from-buggy-code',townURL,bottomOffset:()=>`${document.querySelector('.status-bar')?.getBoundingClientRect().height??0}px`});
  return module;
});
// Keep the lesson usable if the shared files are temporarily unavailable.
void town.catch(()=>{});

const requested=new Set<string>();
export function rewardTownCoin(problemId:string,{notify=true}={}){
  if(requested.has(problemId))return;requested.add(problemId);
  town.then(module=>module.rewardThinkLabProblem(problemId,{notify})).catch(()=>requested.delete(problemId));
}
