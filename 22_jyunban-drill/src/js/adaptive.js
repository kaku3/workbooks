/* Pure selection and adaptation; storage and rewards belong to the caller. */
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JunbanAdaptive=api;})(typeof globalThis==='object'?globalThis:this,()=>{
 const config=Object.freeze({upAfter:3,downAfter:2,minLevel:1,maxLevel:3,recentLimit:20,eventLimit:500});
 const level=value=>Number.isInteger(value)&&value>=1&&value<=3?value:1;
 function normalize(value){
  const result={version:1,preferredCollection:value?.preferredCollection==='work'?'work':'everyday',collections:{}};
  for(const key of ['everyday','work']){
   const source=value?.collections?.[key];
   result.collections[key]={targetLevel:level(source?.targetLevel),correctStreak:Number.isInteger(source?.correctStreak)&&source.correctStreak>=0&&source.correctStreak<config.upAfter?source.correctStreak:0,wrongStreak:Number.isInteger(source?.wrongStreak)&&source.wrongStreak>=0&&source.wrongStreak<config.downAfter?source.wrongStreak:0,recent:Array.isArray(source?.recent)?source.recent.filter(id=>typeof id==='string').slice(-config.recentLimit):[],lastScene:typeof source?.lastScene==='string'?source.lastScene:'',processed:Array.isArray(source?.processed)?source.processed.filter(id=>typeof id==='string').slice(-config.eventLimit):[]};
  }
  return result;
 }
 function applyAnswer(profile,collection,{eventId,correct,hintUsed=false}){
  const next=normalize(profile),state=next.collections[collection];
  if(!state||typeof eventId!=='string'||!eventId||state.processed.includes(eventId))return next;
  state.processed.push(eventId);state.processed=state.processed.slice(-config.eventLimit);
  if(correct&&hintUsed){state.correctStreak=0;state.wrongStreak=0;return next;}
  if(correct){state.correctStreak++;state.wrongStreak=0;}else{state.wrongStreak++;state.correctStreak=0;}
  if(state.correctStreak>=config.upAfter){state.targetLevel=Math.min(config.maxLevel,state.targetLevel+1);state.correctStreak=0;state.wrongStreak=0;}
  if(state.wrongStreak>=config.downAfter){state.targetLevel=Math.max(config.minLevel,state.targetLevel-1);state.correctStreak=0;state.wrongStreak=0;}
  return next;
 }
 function pick(pool,profile,collection,used=[],random=Math.random){
  const state=normalize(profile).collections[collection];if(!state)return null;
  const available=pool.filter(question=>!used.includes(question.id));if(!available.length)return null;
  const levels=[1,2,3].sort((a,b)=>Math.abs(a-state.targetLevel)-Math.abs(b-state.targetLevel)||a-b);
  let candidates=[];
  for(const candidateLevel of levels){candidates=available.filter(question=>(question.difficulty||2)===candidateLevel);if(candidates.length)break;}
  if(!candidates.length)candidates=available;
  let recent=[...state.recent],fresh=candidates.filter(question=>!recent.includes(question.id));
  while(!fresh.length&&recent.length){recent.shift();fresh=candidates.filter(question=>!recent.includes(question.id));}
  if(fresh.length)candidates=fresh;
  const differentScene=candidates.filter(question=>!question.scene||question.scene!==state.lastScene);
  if(differentScene.length)candidates=differentScene;
  return candidates[Math.min(candidates.length-1,Math.max(0,Math.floor(random()*candidates.length)))];
 }
 function noteQuestion(profile,collection,question){
  const next=normalize(profile),state=next.collections[collection];if(!state)return next;
  state.recent=[...state.recent,question.id].slice(-config.recentLimit);state.lastScene=question.scene||'';return next;
 }
 return {config,normalize,applyAnswer,pick,noteQuestion};
});
