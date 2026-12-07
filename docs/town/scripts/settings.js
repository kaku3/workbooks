import {browserStorage} from './visit-state.js';
export const QUALITY_KEY='workbooks-town:low-power-v1';
export function readLowPower(storage,search='') {
  const params=new URLSearchParams(search);
  if(params.has('quality'))return params.get('quality')==='low';
  try { return storage?.getItem(QUALITY_KEY)==='true'; } catch { return false; }
}
export function createSettings() {
  const storage=browserStorage('localStorage'),dialog=document.querySelector('#town-settings'),quality=document.querySelector('#quality');
  let enabled=readLowPower(storage,location.search);
  function render(){quality.setAttribute('aria-checked',String(enabled));quality.setAttribute('aria-pressed',String(enabled));quality.textContent=`省電力：${enabled?'オン':'オフ'}`;}
  render();
  quality.onclick=()=>{
    enabled=!enabled;render();try{storage?.setItem(QUALITY_KEY,String(enabled));}catch{}
    dispatchEvent(new CustomEvent('town-quality',{detail:enabled}));
  };
  document.querySelector('#settings-open').onclick=()=>dialog.showModal();
  document.querySelector('#settings-close').onclick=()=>dialog.close();
}
