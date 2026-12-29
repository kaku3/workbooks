import {audioManager} from './audio/audio-manager.js';
import {browserStorage} from './visit-state.js';
import {setupNotificationSettings} from './notification-settings.js';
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
  const sound=document.createElement('fieldset');sound.className='sound-settings';
  sound.innerHTML='<legend>サウンド</legend><button type="button" id="sound-enabled" role="switch" aria-checked="true">サウンド：オン</button><p class="sound-hint">街のBGMと効果音を再生します。</p>';
  const toggle=sound.querySelector('button');
  const sliders=[];
  for(const [key,title] of [['bgm','BGM音量'],['se','効果音音量'],['ambient','環境音音量']]){
    const label=document.createElement('label'),text=document.createElement('span'),value=document.createElement('output'),input=document.createElement('input');
    text.textContent=title;input.type='range';input.min='0';input.max='100';input.step='1';input.id='sound-'+key;text.id=input.id+'-label';input.setAttribute('aria-labelledby',text.id);
    input.oninput=()=>audioManager.updateSettings({[key]:Number(input.value)/100});input.onchange=()=>audioManager.effect('ui_click');
    label.append(text,value,input);sound.append(label);sliders.push({key,input,value});
  }
  const test=document.createElement('button');test.type='button';test.id='sound-test';test.className='sound-test';test.textContent='テスト';
  const result=document.createElement('p');result.id='sound-test-result';result.className='sound-hint';result.setAttribute('role','status');
  sound.append(test,result);
  test.onclick=async()=>{
    if(audioManager.read().se===0){result.textContent='効果音音量を上げてからお試しください。';return;}
    audioManager.updateSettings({enabled:true});test.disabled=true;result.textContent='確認音を読み込んでいます…';
    const played=await audioManager.effect('coin_get',{retry:true});test.disabled=false;
    result.textContent=played?'確認音を再生しました。聞こえない場合は、端末の音量やタブのミュートをご確認ください。':'確認音を再生できませんでした。通信状態を確認して、もう一度お試しください。';
  };
  function soundRender(){const state=audioManager.read();toggle.setAttribute('aria-checked',String(state.enabled));toggle.textContent=`サウンド：${state.enabled?'オン':'オフ'}`;for(const {key,input,value} of sliders){input.value=String(Math.round(state[key]*100));value.value=input.value+'%';}}
  toggle.onclick=()=>{audioManager.updateSettings({enabled:!audioManager.read().enabled});audioManager.effect('ui_click');};
  audioManager.subscribe(soundRender);soundRender();dialog.querySelector('#quality').after(sound);
  setupNotificationSettings(dialog);
  quality.onclick=()=>{
    audioManager.effect('ui_click');enabled=!enabled;render();try{storage?.setItem(QUALITY_KEY,String(enabled));}catch{}
    dispatchEvent(new CustomEvent('town-quality',{detail:enabled}));
  };
  document.querySelector('#settings-open').onclick=()=>dialog.showModal();
  document.querySelector('#settings-close').onclick=()=>dialog.close();
}
