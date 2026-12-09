// Share the town's persisted balance and daily reward lock in both Vite and publication builds.
// @ts-expect-error The shared town module is maintained as vanilla JavaScript.
import {rewardThinkLabProblem} from '../../../../27_town/src/scripts/gacha-state.js';

const requested=new Set<string>();
export function rewardTownCoin(problemId:string){
  if(requested.has(problemId))return;requested.add(problemId);
  Promise.resolve().then(()=>rewardThinkLabProblem(problemId)).catch(()=>requested.delete(problemId));
}
