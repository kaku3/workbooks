export const PLAYLIST_KEY='workbooks-town:drill-playlist-v1';
let fallbackSeed=Date.now()|0;
function musicRandom(){
 if(globalThis.crypto?.getRandomValues){const value=new Uint32Array(1);crypto.getRandomValues(value);return value[0]/4294967296;}
 fallbackSeed^=fallbackSeed<<13;fallbackSeed^=fallbackSeed>>>17;fallbackSeed^=fallbackSeed<<5;return (fallbackSeed>>>0)/4294967296;
}
export function createDrillPlaylist({storage,random=musicRandom}={}){
 let state={};try{state=JSON.parse(storage?.getItem(PLAYLIST_KEY)||'{}');if(!state||typeof state!=='object'||Array.isArray(state))state={};}catch{}
 return {next(profile,available){
  const ids=[...new Set(available)];if(!ids.length)return null;
  const saved=state[profile]??{},last=saved.last;
  let bag=Array.isArray(saved.bag)?saved.bag.filter((id,i,a)=>ids.includes(id)&&a.indexOf(id)===i):[];
  if(!bag.length){bag=[...ids];for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
   if(bag.length>1&&bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];
  }
  const id=bag.shift();state[profile]={last:id,bag};try{storage?.setItem(PLAYLIST_KEY,JSON.stringify(state));}catch{}return id;
 },snapshot:()=>structuredClone(state)};
}
