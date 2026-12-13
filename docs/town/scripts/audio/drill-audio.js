import {audioManager} from './audio-manager.js';
import {SOUND_EVENTS} from './sound-events.js';
import {DRILL_PROFILES,PLAYLISTS,DRILL_MUSIC_CUES} from './drill-profiles.js';
import {createDrillPlaylist} from './drill-playlist.js';

let installed;
export function createDrillAudio({workbookId}){
 if(!Object.hasOwn(DRILL_PROFILES,workbookId))throw Error('Unknown workbook sound profile');
 let storage;try{storage=sessionStorage;}catch{}
 const playlist=createDrillPlaylist({storage}),profile=DRILL_PROFILES[workbookId];
 const completed=new Set(),events=new Set(),overlays=new Set(),failed=new Set();
 let current=null,session=null,entered=false,disposed=false,lastEvent=0;
 async function selectNext(){
  if(!profile||disposed)return;
  const available=PLAYLISTS[profile].filter(id=>!failed.has(id));
  const next=playlist.next(profile,available);if(!next)return;
  if(next===current)return;
  current=next;
  await audioManager.setProgramMusic(next);
 }
 const api={
  enter(){if(entered||disposed)return;entered=true;audioManager.setProgramMusic(null);audioManager.prepareDrillEffects();void audioManager.startPlayback();void selectNext();},
  startSession({sessionId}={}){session=sessionId??crypto.randomUUID();return session;},
  completeSession({sessionId=session}={}){if(!sessionId||completed.has(sessionId)||disposed)return;completed.add(sessionId);void selectNext();},
  setMusicCue(cue){
   const cues=DRILL_MUSIC_CUES[workbookId];
   if(!cues||disposed)return;
   const next=Object.hasOwn(cues,cue)?cues[cue]:null;
   if(next===current)return;
   current=next;
   void audioManager.setProgramMusic(next);
  },
  playEvent(name,{eventId,rate}={}){
   if(disposed||document.hidden||eventId&&events.has(eventId))return;
   if(eventId)events.add(eventId);
   const sound=SOUND_EVENTS[name];if(!sound)return;
   const now=performance.now();if(['ui.select','card.pick','card.place','diagram.connect'].includes(name)&&now-lastEvent<65)return;
   if(name!=='dialogue.tick')lastEvent=now;
   void audioManager.effect(sound,{rate,group:name});
  },
  stopEvent(name){audioManager.stopEffects(name);},
  openOverlay(id){overlays.add(id);audioManager.setProgramDuck(.6);},
  closeOverlay(id){overlays.delete(id);audioManager.setProgramDuck(overlays.size ? .6 : 1);},
  leave(){audioManager.setProgramMusic(null);audioManager.stopEffects();},
  dispose(){api.leave();disposed=true;unsubscribe();unsubscribeErrors();},
  snapshot:()=>({workbookId,profile,current,session,completed:[...completed],failed:[...failed],playlist:playlist.snapshot(),engine:audioManager.snapshot()}),
 };
 const unsubscribe=audioManager.subscribe(settings=>{if(settings.enabled)audioManager.prepareDrillEffects();});
 const unsubscribeErrors=audioManager.onProgramError(name=>{if(profile&&name===current&&!disposed){failed.add(name);current=null;void selectNext();}});
 return api;
}

function settingsPanel(sound, settingsMount){
 const style=document.createElement('style');style.textContent=`
 .workbook-sound-settings{padding:0 16px;color:#35483d;background:#f1f3ed;font:13px/1.6 system-ui,sans-serif;text-align:left;min-width:0;border-radius:4px}
 .workbook-sound-settings summary{cursor:pointer;min-height:44px;display:list-item;padding:10px 0}
 .workbook-sound-settings label{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}
 .workbook-sound-settings input[type=range]{min-width:0;width:50%;accent-color:#52735d}
 .workbook-sound-settings button{min-height:44px;padding:8px 16px;border:1px solid #bac8bb;border-radius:4px;background:#eef2e9;color:#35483d;font:inherit;cursor:pointer}
 .workbook-sound-settings small{display:block;margin-top:12px;font-size:10px;line-height:1.7}
 .workbook-sound-settings a{color:inherit;text-decoration:underline}
 `;document.head.append(style);
 const panel=document.createElement('details');panel.className='workbook-sound-settings';
 panel.innerHTML='<summary>サウンド</summary><label>サウンドON <input type="checkbox" data-audio="enabled"></label><label>BGM音量 <output data-volume="bgm"></output><input type="range" min="0" max="100" data-audio="bgm"></label><label>効果音音量 <output data-volume="se"></output><input type="range" min="0" max="100" data-audio="se"></label><button type="button" data-audio-test>テスト</button>';
 function update(settings){for(const input of panel.querySelectorAll('[data-audio]')){const key=input.dataset.audio;if(key==='enabled')input.checked=settings.enabled;else{input.value=Math.round(settings[key]*100);panel.querySelector(`[data-volume="${key}"]`).textContent=input.value+'%';}}}
 panel.addEventListener('input',event=>{const key=event.target.dataset.audio;if(key)audioManager.updateSettings({[key]:key==='enabled'?event.target.checked:Number(event.target.value)/100});});
 panel.querySelector('[data-audio-test]').onclick=()=>{void audioManager.startPlayback().then(()=>audioManager.effect('answer_correct',{retry:true}));};
 const {profile,workbookId}=sound.snapshot();
 if(profile||DRILL_MUSIC_CUES[workbookId]){
  const attribution=workbookId==='design-block-drill'?'BGM: 設計ブロックドリル オリジナル · ':'Music: Kevin MacLeod (incompetech.com) / CC BY 4.0 · ';
  const credits=document.createElement('small');credits.append(document.createTextNode(attribution));
  const link=document.createElement('a');link.href=new URL('../../assets/sounds/CREDITS.md',import.meta.url);link.textContent='音源クレジット';link.target='_blank';link.rel='noopener';credits.append(link);panel.append(credits);
 }
 update(audioManager.read());const unsubscribe=audioManager.subscribe(update);
 const mount=()=>{
  const selector=settingsMount??'#drillMenu nav,#guideMenu nav,#headerMenu,#settings-modal .modal-content,#titleMenu,.top-right,footer,.title-footer';
  const target=[...document.querySelectorAll(selector)].find(node=>!node.closest('[hidden]'))??document.body;
  if(panel.parentElement!==target)target.append(panel);
 };
 mount();
 const observer=new MutationObserver(()=>{if(!panel.isConnected||panel.closest('[hidden]'))mount();});
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 return ()=>{observer.disconnect();unsubscribe();panel.remove();style.remove();};
}

export function installDrillAudio(options){
 if(installed)return installed;
 const sound=createDrillAudio(options);installed=sound;
 const cleanup=settingsPanel(sound,options.settingsMount);
 const changed=()=>{const open=Boolean(document.querySelector('dialog:modal:not([data-keep-music-volume]),.workbook-sound-settings[open]'));if(open)sound.openOverlay('panels');else sound.closeOverlay('panels');};
 const observer=new MutationObserver(changed);observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});changed();
 const select=event=>{if(!event.target.closest('[data-audio], [data-audio-test]'))sound.playEvent('ui.activate');};
 document.querySelectorAll('#drillMenu button,#guideMenu button,[data-list-tab],[data-collection]').forEach(button=>button.addEventListener('click',select));
 sound.enter();
 addEventListener('pagehide',()=>{sound.leave();},{once:false});
 addEventListener('pageshow',event=>{if(event.persisted){const id=sound.snapshot().current;if(id)void audioManager.setProgramMusic(id);}});
 const dispose=sound.dispose;sound.dispose=()=>{observer.disconnect();cleanup();dispose();installed=null;};
 // Explicit debug access supports listening checks without advancing real work.
 if(new URLSearchParams(location.search).get('debug')==='1')globalThis.workbookSoundDebug=sound;
 return sound;
}
