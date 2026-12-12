import {AUDIO_CONFIG} from './audio-config.js';

export function trainAudioMix(distance,speed,reduced=false){
  const {near,far,cruiseSpeed}=AUDIO_CONFIG.train;
  if(reduced||!Number.isFinite(distance)||!Number.isFinite(speed))return {gain:0,rate:1};
  const proximity=Math.max(0,Math.min(1,(far-distance)/(far-near)));
  const motion=Math.max(0,Math.min(1,speed/cruiseSpeed));
  return {gain:proximity*proximity*(3-2*proximity)*motion,rate:.7+.3*motion};
}
