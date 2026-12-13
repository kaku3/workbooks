import {audioManager} from './audio-manager.js';
import {AUDIO_KEY} from './audio-config.js';

// Adapt only settings and lifecycle. Every original sound name, file and scene
// transition remains owned by the typing game's existing SoundManager.
export function installTypingAudio(manager){
 if(manager.workbookAudio)return;manager.workbookAudio=true;
 try{if(localStorage.getItem(AUDIO_KEY)===null){const old=JSON.parse(localStorage.getItem('typingGameVolumeSettings'));if(old)audioManager.updateSettings({bgm:old.bgm/100,se:old.se/100});}}catch{}
 const bgm=manager.setBgmVolume.bind(manager),se=manager.setSeVolume.bind(manager),play=manager._playAudio.bind(manager);
 const playNamed=manager.play.bind(manager);
 manager.play=name=>{const muted=manager.muted;if(manager.sounds[name]?.isBgm)manager.muted=false;playNamed(name);manager.muted=muted;};
 manager.setBgmVolume=value=>audioManager.updateSettings({bgm:value});
 manager.setSeVolume=value=>audioManager.updateSettings({se:value});
 manager._playAudio=audio=>{if(audioManager.isActive())play(audio);};
 function apply(){const settings=audioManager.read();bgm(settings.bgm);se(settings.se);manager.muted=!settings.enabled;
  for(const {audio,isBgm} of Object.values(manager.sounds)){
   if(!settings.enabled||!audioManager.isActive())audio.pause();
   if(!isBgm)audio.volume=settings.se;
  }
 }
 let previous=false;
 audioManager.subscribe(apply);
 audioManager.subscribeActivity(active=>{
  if(previous===active)return;previous=active;apply();
  if(active&&manager.bgm&&manager.bgm.paused)play(manager.bgm);
 });
 apply();void audioManager.startPlayback();
 window.readWorkbookAudioSettings=audioManager.read;
 const panel=document.createElement('label');panel.style.cssText='display:flex;gap:12px;align-items:center;margin:12px 0';
 const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=audioManager.read().enabled;
 panel.append(toggle,document.createTextNode('サウンドON'));toggle.onchange=()=>audioManager.updateSettings({enabled:toggle.checked});
 const container=document.querySelector('#settings-modal .modal-content,#settings-modal');container?.append(panel);
 const test=document.createElement('button');test.type='button';test.textContent='テスト';test.onclick=()=>{void audioManager.startPlayback().then(()=>manager.play('se-ok'));};container?.append(test);
 audioManager.subscribe(settings=>{
  toggle.checked=settings.enabled;
  for(const key of ['bgm','se']){const slider=document.getElementById(key+'-volume'),value=document.getElementById(key+'-volume-value');if(slider)slider.value=Math.round(settings[key]*100);if(value)value.textContent=Math.round(settings[key]*100)+'%';}
 });
}
