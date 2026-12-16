import {AUDIO_KEY,AUDIO_CONFIG as config} from './audio-config.js';

export function createAudioManager(){
  let settings={...config.defaults},unlocked=false,period=null,screen='street',distance=Infinity,leaving=false,musicReady=true;
  let timer=null,last=0,silenceUntil=0,context=null,analyser=null,startAttempt=null,contextPaused=false;
  const failedEffects=new Set();
  const tracks=new Map(),effects=new Set(),listeners=new Set();
  const ambientTargets=new Map(),blockedListeners=new Set();
  const activityListeners=new Set();
  const programErrorListeners=new Set();
  const effectBuffers=new Map(),groupVersions=new Map();let effectVersion=0;
  let programMode=false,programCurrent=null,programDesired=null,programDuck=1,programVersion=0,programPending=null;
  let focusOwned=true,suspended=false;
  try{const saved=JSON.parse(localStorage.getItem(AUDIO_KEY));
    if(typeof saved?.enabled==='boolean')settings.enabled=saved.enabled;
    for(const key of ['bgm','se','ambient'])if(Number.isFinite(saved?.[key]))settings[key]=Math.max(0,Math.min(1,saved[key]));
  }catch{}
  const foreground=()=>!document.hidden&&!leaving;
  const active=()=>settings.enabled&&unlocked&&foreground()&&focusOwned&&!suspended;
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
    const audio=element(definition),track={name,kind,audio,level:0,target:0,rate:0,duration:0,failed:false,pending:false,gain:definition.gain??1};
    volume(audio,0);audio.loop=name!=='midnight';audio.addEventListener('error',()=>{track.failed=true;audio.pause();});
    audio.addEventListener('ended',()=>{if(name==='midnight'){
      const [min,max]=config.midnightSilence;silenceUntil=Date.now()+min+Math.random()*(max-min);sync();midnightWake();
    }});
    tracks.set(key,track);return track;
  }
  function targets(){
    const values=new Map();if(!active())return values;
    if(programMode){if(programCurrent)values.set('bgm:'+programCurrent,settings.bgm*programDuck);return values;}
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
      if(programMode&&track.kind==='bgm'&&track.name!==programDesired&&track.name!==programCurrent&&track.level===0&&track.target===0){track.audio.pause();track.audio.removeAttribute('src');track.audio.load();track.audio.release?.();tracks.delete('bgm:'+track.name);}
    }
    if(!changing){clearInterval(timer);timer=null;}
  }
  function sync(duration=config.volumeFade){
    for(const listener of activityListeners)listener(active());
    if(programMode&&active()&&programDesired&&programDesired!==programCurrent&&!programPending)void prepareProgram();
    const values=targets();
    for(const [key,value] of values)if(value>0){const [kind,name]=key.split(':');getTrack(name,kind);}
    for(const [key,track] of tracks){const target=values.get(key)??0;if(target!==track.target||!track.duration){track.duration=duration;track.rate=Math.abs(target-track.level)/Math.max(1,duration);}track.target=target;
      if(track.kind==='ambient'){track.audio.preservesPitch=false;track.audio.playbackRate=ambientTargets.get(track.name)?.rate??1;}
      if(!active()){track.level=0;volume(track.audio,0);track.audio.pause();}
    }
    tick();if(active()&&[...tracks.values()].some(track=>track.level!==track.target)&&!timer)timer=setInterval(tick,50);
  }
  async function prepareProgram(){
    if(!active()||!programDesired)return false;
    if(programCurrent===programDesired)return true;
    if(programPending)return programPending.promise;
    const version=programVersion,name=programDesired,track=getTrack(name);
    if(!track||track.failed)return false;
    // Retire superseded candidates, keeping only the old song and its successor.
    for(const [key,other] of tracks)if(other.kind==='bgm'&&other!==track&&other.name!==programCurrent){other.audio.pause();other.audio.removeAttribute('src');other.audio.load();other.audio.release?.();tracks.delete(key);}
    const promise=(async()=>{
      const ready=track.audio.readyState>=2||await new Promise(resolve=>{
        let timeout;
        const done=value=>{clearTimeout(timeout);track.audio.removeEventListener('loadeddata',loaded);track.audio.removeEventListener('error',failed);resolve(value);};
        const loaded=()=>done(true),failed=()=>done(false);
        track.audio.addEventListener('loadeddata',loaded);track.audio.addEventListener('error',failed);
        timeout=setTimeout(()=>done(false),12000);track.audio.preload='auto';track.audio.load();
      });
      if(!ready){track.failed=true;if(version===programVersion)for(const listener of programErrorListeners)listener(name);return false;}
      if(version!==programVersion||!active())return false;
      programCurrent=name;sync(1800);return true;
    })().finally(()=>{if(programPending?.version===version)programPending=null;});
    programPending={version,promise};return promise;
  }
  // Retry permission failures only on a new trusted gesture, never each frame.
  function prepareContext(){
    if(!settings.enabled||!foreground())return Promise.resolve(false);
    if(!context){try{const AudioContext=window.AudioContext||window.webkitAudioContext;if(AudioContext){context=new AudioContext();analyser=context.createAnalyser();analyser.fftSize=256;analyser.connect(context.destination);for(const name of (programMode?config.drillPreload:period?config.entrance.preload:[]))loadEffectBuffer(name);}}catch{}}
    // Resume even when a just-requested suspend has yet to change the reported state.
    if(context&&context.state!=='closed'&&(contextPaused||context.state!=='running')){
      contextPaused=false;
      return context.resume().then(()=>true,()=>false);
    }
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
  function unlock(event){if(!event.isTrusted||!foreground())return;prepareContext();unlocked=true;sync();midnightWake();}
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('pointerup',unlock,{capture:true,passive:true});
  document.addEventListener('click',unlock,true);
  document.addEventListener('keydown',unlock,true);
  function pausePlayback(){
    stopEffects();sync();midnightWake();
    if(context&&context.state!=='closed'&&!contextPaused){
      contextPaused=true;
      void context.suspend().catch(()=>{});
    }
  }
  function restorePlayback(){
    if(!foreground())return;
    if(context)void prepareContext();
    claimFocus();midnightWake();
  }
  document.addEventListener('visibilitychange',()=>{if(foreground())restorePlayback();else pausePlayback();});
  addEventListener('pagehide',()=>{leaving=true;pausePlayback();});
  addEventListener('pageshow',()=>{leaving=false;restorePlayback();});
  // A single wake-up handles the deliberate midnight gap; no rendering work is needed.
  let midnightTimer=null;
  const midnightWake=()=>{clearTimeout(midnightTimer);midnightTimer=null;
    if(active()&&period==='deep'&&silenceUntil>Date.now())midnightTimer=setTimeout(()=>{silenceUntil=0;sync();},silenceUntil-Date.now());};
  function updateSettings(patch,persist=true){
    if(typeof patch.enabled==='boolean')settings.enabled=patch.enabled;
    for(const key of ['bgm','se','ambient'])if(Number.isFinite(patch[key]))settings[key]=Math.max(0,Math.min(1,patch[key]));
    if(persist)try{localStorage.setItem(AUDIO_KEY,JSON.stringify(settings));}catch{}
    if(!settings.enabled)stopEffects();
    for(const effect of effects)volume(effect,settings.se*(effect.soundGain??1));
    if(settings.enabled&&navigator.userActivation?.isActive)unlocked=true;
    prepareContext();sync();midnightWake();for(const listener of listeners)listener({...settings});
  }
  async function effect(name,{retry=false,gain=1,group=null,rate=1}={}){
    if(retry){failedEffects.delete(name);effectBuffers.delete(name);}
    const definition=config.se[name];if(!active()||!definition||settings.se===0||failedEffects.has(name))return false;
    const soundGain=(definition.gain??1)*Math.max(0,Math.min(1,Number.isFinite(gain)?gain:1));
    const speed=Math.max(.5,Math.min(2,Number.isFinite(rate)?rate:1));
    if(context&&(definition.buffer||[...config.entrance.preload,...config.drillPreload].includes(name))){
      const requestedAt=performance.now();
      const version=effectVersion,groupVersion=groupVersions.get(group)??0,buffer=await loadEffectBuffer(name);
      if(!buffer||!active()||context.state!=='running'||version!==effectVersion||groupVersion!==(groupVersions.get(group)??0))return false;
      if(definition.maxDelay&&performance.now()-requestedAt>definition.maxDelay)return false;
      if(effects.size>=config.maxEffects){const oldest=effects.values().next().value;oldest.pause();oldest.release?.();effects.delete(oldest);}
      const source=context.createBufferSource(),node=context.createGain();source.buffer=buffer;source.playbackRate.value=speed;source.connect(node).connect(analyser||context.destination);
      const voice={soundNode:node,soundGain,soundGroup:group,pause(){try{source.stop();}catch{}},release(){source.disconnect();node.disconnect();}};
      source.onended=()=>{voice.release();effects.delete(voice);};volume(voice,settings.se*soundGain);effects.add(voice);source.start();return true;
    }
    if(effects.size>=config.maxEffects){const oldest=effects.values().next().value;oldest.pause();oldest.release?.();effects.delete(oldest);}
    const audio=element(definition);if(!audio.src)return false;
    if(speed!==1){audio.preservesPitch=false;audio.playbackRate=speed;}
    audio.soundGain=soundGain;audio.soundGroup=group;volume(audio,settings.se*audio.soundGain);effects.add(audio);
    const remove=()=>{audio.release?.();effects.delete(audio);};audio.onended=remove;audio.onerror=()=>{failedEffects.add(name);remove();};
    try{await audio.play();return true;}catch(error){if(error.name==='NotAllowedError')unlocked=false;remove();return false;}
  }
  addEventListener('storage',event=>{if(event.key===AUDIO_KEY)try{updateSettings(event.newValue?JSON.parse(event.newValue):config.defaults,false);}catch{}});
  const focusId=globalThis.crypto?.randomUUID?.()??`${Date.now()}-${performance.now()}`;
  let channel;
  try{channel=new BroadcastChannel('workbooks-town:audio-focus-v1');channel.onmessage=event=>{if(event.data?.owner!==focusId){focusOwned=false;stopEffects();sync();}};}catch{}
  function claimFocus(){if(!foreground())return;focusOwned=true;channel?.postMessage({owner:focusId});sync();}
  addEventListener('focus',claimFocus);
  document.addEventListener('pointerdown',event=>{if(event.isTrusted)claimFocus();},{capture:true,passive:true});
  return {
    read:()=>({...settings}),updateSettings,effect,stopEffects,startPlayback,
    onPlaybackBlocked(fn){blockedListeners.add(fn);return()=>blockedListeners.delete(fn);},
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
    subscribeActivity(fn){activityListeners.add(fn);return()=>activityListeners.delete(fn);},
    onProgramError(fn){programErrorListeners.add(fn);return()=>programErrorListeners.delete(fn);},
    setProgramMusic(name){programMode=true;programDesired=name;programVersion++;programPending=null;if(!name){programCurrent=null;sync(1800);return Promise.resolve(true);}return prepareProgram();},
    setProgramDuck(value){programDuck=Math.max(0,Math.min(1,value));sync();},
    prepareDrillEffects(){prepareContext();if(context)for(const name of config.drillPreload)void loadEffectBuffer(name);},
    isActive:active,
    setPeriod(id){if(period===id)return;period=id;silenceUntil=0;sync(config.fade);midnightWake();},
    setMusicReady(value){if(musicReady===value)return;musicReady=value;sync(config.gachaFade);},
    setScreen(value){if(screen===value)return;const gacha=screen==='gacha'||value==='gacha';screen=value;sync(gacha?config.gachaFade:config.volumeFade);midnightWake();},
    setDistance(value){if(Math.abs(value-distance)<.1)return;distance=value;if(screen==='street')sync();},
    setSuspended(value){if(suspended===value)return;suspended=value;if(suspended)stopEffects();sync();midnightWake();},
    pause(){leaving=true;pausePlayback();},
    setAmbient(name,gain=0,rate=1){
      if(!config.ambient[name])return;
      gain=Math.max(0,Math.min(1,Number.isFinite(gain)?gain:0));rate=Math.max(.5,Math.min(2,Number.isFinite(rate)?rate:1));
      const previous=ambientTargets.get(name);
      if(previous&&!(gain===0&&previous.gain!==0)&&Math.abs(gain-previous.gain)<.01&&Math.abs(rate-previous.rate)<.01)return;
      ambientTargets.set(name,{gain,rate});if(active())sync();
    },
    snapshot:()=>({settings:{...settings},unlocked,musicReady,context:context?.state??null,program:programMode?{current:programCurrent,desired:programDesired,duck:programDuck}:null,period,screen,distance,silenceUntil,tracks:[...tracks.values()].map(t=>({name:t.name,level:t.level,target:t.target,volume:t.audio.soundNode?.gain.value??t.audio.volume,source:t.audio.currentSrc,paused:t.audio.paused,failed:t.failed,time:t.audio.currentTime,duration:t.audio.duration})),effects:effects.size}),
// @development-start
    signal(){if(!analyser)return 0;const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((sum,value)=>sum+value*value,0)/data.length);},
    previewMidnightEnd(){const track=tracks.get('bgm:midnight');if(track&&Number.isFinite(track.audio.duration))track.audio.currentTime=Math.max(0,track.audio.duration-.2);},
// @development-end
    checkMidnight:midnightWake
  };
}
export const audioManager=typeof document==='undefined'?null:createAudioManager();
