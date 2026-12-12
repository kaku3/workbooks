import {AUDIO_KEY,AUDIO_CONFIG as config} from './audio-config.js';

export function createAudioManager(){
  let settings={...config.defaults},unlocked=false,period=null,screen='street',distance=Infinity,leaving=false,musicReady=true;
  let timer=null,last=0,silenceUntil=0,context=null,analyser=null,startAttempt=null;
  const failedEffects=new Set();
  const tracks=new Map(),effects=new Set(),listeners=new Set();
  const ambientTargets=new Map(),blockedListeners=new Set();
  const effectBuffers=new Map(),groupVersions=new Map();let effectVersion=0;
  try{const saved=JSON.parse(localStorage.getItem(AUDIO_KEY));
    if(typeof saved?.enabled==='boolean')settings.enabled=saved.enabled;
    for(const key of ['bgm','se','ambient'])if(Number.isFinite(saved?.[key]))settings[key]=Math.max(0,Math.min(1,saved[key]));
  }catch{}
  const active=()=>settings.enabled&&unlocked&&!document.hidden&&!leaving;
  function stopEffects(group=null){
    if(group===null)effectVersion++;else groupVersions.set(group,(groupVersions.get(group)??0)+1);
    for(const audio of [...effects])if(group===null||audio.soundGroup===group){audio.pause();audio.release?.();effects.delete(audio);}
  }
  function loadEffectBuffer(name){
    if(effectBuffers.has(name))return effectBuffers.get(name);
    const pending=fetch(config.se[name].sources[0]).then(response=>{if(!response.ok)throw Error('Sound unavailable');return response.arrayBuffer();})
      .then(data=>context.decodeAudioData(data)).catch(()=>{failedEffects.add(name);return null;});
    effectBuffers.set(name,pending);return pending;
  }
  function element(definition){
    const audio=new Audio();audio.preload='none';
    const source=definition.sources.find(url=>audio.canPlayType(url.endsWith('.ogg')?'audio/ogg':url.endsWith('.wav')?'audio/wav':url.endsWith('.mp3')?'audio/mpeg':'audio/mp4'));
    if(source)audio.src=source;
    if(context){try{const sourceNode=context.createMediaElementSource(audio),gain=context.createGain();sourceNode.connect(gain).connect(analyser||context.destination);audio.soundNode=gain;audio.release=()=>{sourceNode.disconnect();gain.disconnect();};}catch{}}
    return audio;
  }
  function volume(audio,value){value=Math.max(0,Math.min(8,value));if(audio.soundNode)audio.soundNode.gain.value=value;else audio.volume=Math.min(1,value);}
  function play(track){
    if(track.failed||track.pending||!track.audio.paused||!track.audio.src)return;
    track.pending=true;
    try{Promise.resolve(track.audio.play()).catch(error=>{
      if(error.name==='NotAllowedError'){unlocked=false;sync();for(const listener of blockedListeners)listener();}
      else if(error.name!=='AbortError')track.failed=true;
    }).finally(()=>{track.pending=false;if(!active()||track.target===0&&track.level===0)track.audio.pause();});}
    catch{track.pending=false;track.failed=true;}
  }
  function getTrack(name,kind='bgm'){
    const key=kind+':'+name;if(tracks.has(key))return tracks.get(key);
    const definition=config[kind]?.[name];if(!definition)return null;
    const audio=element(definition),track={name,kind,audio,level:0,target:0,failed:false,pending:false,gain:definition.gain??1};
    volume(audio,0);audio.loop=name!=='midnight';audio.addEventListener('error',()=>{track.failed=true;audio.pause();});
    audio.addEventListener('ended',()=>{if(name==='midnight'){
      const [min,max]=config.midnightSilence;silenceUntil=Date.now()+min+Math.random()*(max-min);sync();midnightWake();
    }});
    tracks.set(key,track);return track;
  }
  function targets(){
    const values=new Map();if(!active())return values;
    if(period&&musicReady){const name=config.periods[period];
      if(name)values.set('bgm:'+name,screen==='gacha'?0:settings.bgm*(screen==='shop'?config.shopGain:1));
    }
    const proximity=config.proximity;
    const amount=proximity.enabled&&screen==='street'?Math.max(0,Math.min(1,(proximity.far-distance)/(proximity.far-proximity.near))):0;
    if(musicReady&&(screen==='gacha'||amount>0))values.set('bgm:gacha',settings.bgm*(screen==='gacha'?1:amount*proximity.gain));
    const ambientGain=screen==='street'?1:screen==='shop'?.4:0;
    for(const [name,target] of ambientTargets)values.set('ambient:'+name,settings.ambient*target.gain*ambientGain);
    return values;
  }
  function tick(){
    const now=performance.now(),dt=Math.min(100,now-last||50);last=now;
    let changing=false;
    for(const track of tracks.values()){
      const delta=track.target-track.level;
      const step=dt*track.rate;
      track.level=Math.abs(delta)<=step?track.target:track.level+Math.sign(delta)*step;
      volume(track.audio,track.level*track.gain);
      if(track.level>0&&active()&&!(track.name==='midnight'&&Date.now()<silenceUntil))play(track);
      if(track.level===0||!active())track.audio.pause();
      if(track.level!==track.target)changing=true;
    }
    if(!changing){clearInterval(timer);timer=null;}
  }
  function sync(duration=config.volumeFade){
    const values=targets();
    for(const [key,value] of values)if(value>0){const [kind,name]=key.split(':');getTrack(name,kind);}
    for(const [key,track] of tracks){const target=values.get(key)??0;if(target!==track.target||!track.duration){track.duration=duration;track.rate=Math.abs(target-track.level)/Math.max(1,duration);}track.target=target;
      if(track.kind==='ambient'){track.audio.preservesPitch=false;track.audio.playbackRate=ambientTargets.get(track.name)?.rate??1;}
      if(!active()){track.level=0;volume(track.audio,0);track.audio.pause();}
    }
    tick();if(active()&&[...tracks.values()].some(track=>track.level!==track.target)&&!timer)timer=setInterval(tick,50);
  }
  // Retry permission failures only on a new trusted gesture, never each frame.
  function prepareContext(){
    if(settings.enabled&&!context){try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(AudioContext){context=new AudioContext();analyser=context.createAnalyser();analyser.fftSize=256;analyser.connect(context.destination);for(const name of config.entrance.preload)loadEffectBuffer(name);}}catch{}}
    if(context&&context.state!=='running'&&context.state!=='closed')return context.resume().then(()=>true,()=>false);
    return Promise.resolve(context?.state==='running');
  }
  function startPlayback(){
    if(!settings.enabled)return Promise.resolve(true);
    if(startAttempt)return startAttempt;
    startAttempt=(async()=>{
      let timeout;
      await Promise.race([prepareContext(),new Promise(resolve=>{timeout=setTimeout(resolve,350);})]);clearTimeout(timeout);
      const allowed=context?context.state==='running':unlocked;
      if(allowed){unlocked=true;sync();midnightWake();}
      return allowed;
    })().finally(()=>{startAttempt=null;});
    return startAttempt;
  }
  function unlock(event){if(!event.isTrusted)return;prepareContext();unlocked=true;sync();midnightWake();}
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('pointerup',unlock,{capture:true,passive:true});
  document.addEventListener('click',unlock,true);
  document.addEventListener('keydown',unlock,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopEffects();else prepareContext();sync();midnightWake();});
  addEventListener('pagehide',()=>{leaving=true;stopEffects();sync();midnightWake();});
  addEventListener('pageshow',()=>{leaving=false;sync();midnightWake();});
  // A single wake-up handles the deliberate midnight gap; no rendering work is needed.
  let midnightTimer=null;
  const midnightWake=()=>{clearTimeout(midnightTimer);midnightTimer=null;
    if(active()&&period==='deep'&&silenceUntil>Date.now())midnightTimer=setTimeout(()=>{silenceUntil=0;sync();},silenceUntil-Date.now());};
  function updateSettings(patch){
    if(typeof patch.enabled==='boolean')settings.enabled=patch.enabled;
    for(const key of ['bgm','se','ambient'])if(Number.isFinite(patch[key]))settings[key]=Math.max(0,Math.min(1,patch[key]));
    try{localStorage.setItem(AUDIO_KEY,JSON.stringify(settings));}catch{}
    if(!settings.enabled)stopEffects();
    for(const effect of effects)volume(effect,settings.se*(effect.soundGain??1));
    if(settings.enabled&&navigator.userActivation?.isActive)unlocked=true;
    prepareContext();sync();midnightWake();for(const listener of listeners)listener({...settings});
  }
  async function effect(name,{retry=false,gain=1,group=null}={}){
    if(retry){failedEffects.delete(name);effectBuffers.delete(name);}
    const definition=config.se[name];if(!active()||!definition||settings.se===0||failedEffects.has(name))return false;
    const soundGain=(definition.gain??1)*Math.max(0,Math.min(1,Number.isFinite(gain)?gain:1));
    if(context&&config.entrance.preload.includes(name)){
      const version=effectVersion,groupVersion=groupVersions.get(group)??0,buffer=await loadEffectBuffer(name);
      if(!buffer||!active()||context.state!=='running'||version!==effectVersion||groupVersion!==(groupVersions.get(group)??0))return false;
      if(effects.size>=config.maxEffects){const oldest=effects.values().next().value;oldest.pause();oldest.release?.();effects.delete(oldest);}
      const source=context.createBufferSource(),node=context.createGain();source.buffer=buffer;source.connect(node).connect(analyser||context.destination);
      const voice={soundNode:node,soundGain,soundGroup:group,pause(){try{source.stop();}catch{}},release(){source.disconnect();node.disconnect();}};
      source.onended=()=>{voice.release();effects.delete(voice);};volume(voice,settings.se*soundGain);effects.add(voice);source.start();return true;
    }
    if(effects.size>=config.maxEffects){const oldest=effects.values().next().value;oldest.pause();oldest.release?.();effects.delete(oldest);}
    const audio=element(definition);if(!audio.src)return false;
    audio.soundGain=soundGain;audio.soundGroup=group;volume(audio,settings.se*audio.soundGain);effects.add(audio);
    const remove=()=>{audio.release?.();effects.delete(audio);};audio.onended=remove;audio.onerror=()=>{failedEffects.add(name);remove();};
    try{await audio.play();return true;}catch(error){if(error.name==='NotAllowedError')unlocked=false;remove();return false;}
  }
  return {
    read:()=>({...settings}),updateSettings,effect,stopEffects,startPlayback,
    onPlaybackBlocked(fn){blockedListeners.add(fn);return()=>blockedListeners.delete(fn);},
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
    setPeriod(id){if(period===id)return;period=id;silenceUntil=0;sync(config.fade);midnightWake();},
    setMusicReady(value){if(musicReady===value)return;musicReady=value;sync(config.gachaFade);},
    setScreen(value){if(screen===value)return;const gacha=screen==='gacha'||value==='gacha';screen=value;sync(gacha?config.gachaFade:config.volumeFade);midnightWake();},
    setDistance(value){if(Math.abs(value-distance)<.1)return;distance=value;if(screen==='street')sync();},
    pause(){leaving=true;stopEffects();sync();midnightWake();},
    setAmbient(name,gain=0,rate=1){
      if(!config.ambient[name])return;
      gain=Math.max(0,Math.min(1,Number.isFinite(gain)?gain:0));rate=Math.max(.5,Math.min(2,Number.isFinite(rate)?rate:1));
      const previous=ambientTargets.get(name);
      if(previous&&!(gain===0&&previous.gain!==0)&&Math.abs(gain-previous.gain)<.01&&Math.abs(rate-previous.rate)<.01)return;
      ambientTargets.set(name,{gain,rate});if(active())sync();
    },
    snapshot:()=>({settings:{...settings},unlocked,musicReady,context:context?.state??null,period,screen,distance,silenceUntil,tracks:[...tracks.values()].map(t=>({name:t.name,level:t.level,target:t.target,volume:t.audio.soundNode?.gain.value??t.audio.volume,source:t.audio.currentSrc,paused:t.audio.paused,failed:t.failed,time:t.audio.currentTime,duration:t.audio.duration})),effects:effects.size}),
// @development-start
    signal(){if(!analyser)return 0;const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((sum,value)=>sum+value*value,0)/data.length);},
    previewMidnightEnd(){const track=tracks.get('bgm:midnight');if(track&&Number.isFinite(track.audio.duration))track.audio.currentTime=Math.max(0,track.audio.duration-.2);},
// @development-end
    checkMidnight:midnightWake
  };
}
export const audioManager=typeof document==='undefined'?null:createAudioManager();
