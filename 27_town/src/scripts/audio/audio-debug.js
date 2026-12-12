import {audioManager as audio} from './audio-manager.js';
import {AUDIO_CONFIG as config} from './audio-config.js';
export function createAudioDebug(){
  window.workbooksTownAudioDebug=audio;
  const panel=document.querySelector('#town-time-controls');if(!panel)return;
  const title=document.createElement('span');title.textContent='音響試聴（サウンドON時）';panel.append(title);
  for(const [label,values,action] of [
    ['BGM',Object.keys(config.periods),id=>audio.setPeriod(id)],
    ['SE',Object.keys(config.se),id=>audio.effect(id)]
  ]){
    const select=document.createElement('select');select.setAttribute('aria-label',label+'試聴');
    for(const id of values){const option=document.createElement('option');option.value=id;option.textContent=id;select.append(option);}
    const button=document.createElement('button');button.type='button';button.textContent=label+'試聴';button.onclick=()=>action(select.value);panel.append(select,button);
  }
  const output=document.createElement('output'),button=document.createElement('button');button.type='button';button.textContent='再生状態を確認';button.onclick=()=>{output.textContent=JSON.stringify(audio.snapshot());};panel.append(button,output);
  const gap=document.createElement('button');gap.type='button';gap.textContent='深夜の曲末を確認';gap.onclick=()=>audio.previewMidnightEnd();panel.append(gap);
}
