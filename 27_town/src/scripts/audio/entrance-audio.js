import {AUDIO_CONFIG} from './audio-config.js';

// Sample the actual animation progress; no timers survive cancellation or hiding.
export function createEntranceAudio(audio){
  let state=null;
  function stop(close=false){
    audio.stopEffects('entrance-steps');audio.stopEffects('entrance-door');
    if(close&&state?.hasDoor&&!state.closed)audio.effect('door_close',{group:'entrance-door'});
    state=null;
  }
  return {
    start(mode,hasDoor=true){
      stop();state={mode,hasDoor,closed:false,nextStep:0};
      if(hasDoor)audio.effect('door_open',{group:'entrance-door'});
    },
    update({phase,progress,closing=0}){
      if(!state)return;
      const steps=AUDIO_CONFIG.entrance.steps;
      if(progress<1&&state.nextStep<steps.length&&progress>=steps[state.nextStep]){
        let index=state.nextStep;
        while(index+1<steps.length&&progress>=steps[index+1])index++;
        state.nextStep=index+1;
        audio.effect(index%2?'footstep_b':'footstep_a',{group:'entrance-steps',gain:state.mode==='enter'&&index===steps.length-1?.7:1});
      }
      if(state.hasDoor&&!state.closed&&(phase==='fade'||state.mode==='exit'&&closing>=AUDIO_CONFIG.entrance.exitCloseAt)){
        state.closed=true;audio.effect('door_close',{group:'entrance-door'});
      }
    },
    stop,
    snapshot:()=>state?{...state}:null
  };
}
