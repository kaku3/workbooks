// Share the town's persisted balance and daily reward lock in both Vite and publication builds.
// @ts-expect-error The shared town module is maintained as vanilla JavaScript.
import {rewardWorkbook} from '../../../../27_town/src/scripts/gacha-state.js';

export function rewardTownCoin(correct:number,count:number){
  Promise.resolve().then(()=>rewardWorkbook('think-lab-from-buggy-code',{correct,count},new Date())).catch(()=>{});
}
