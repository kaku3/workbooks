import {DRILL_MUSIC_CUES} from './drill-profiles.js';

const source=(name,extension)=>({sources:[extension,...(extension==='ogg'?['mp3']:[])].map(ext=>new URL(`../../assets/sounds/${name}.${ext}`,import.meta.url).href),gain:1});
export const AUDIO_KEY='workbooks-town:sound-v1';
export const AUDIO_CONFIG={
  defaults:{enabled:true,bgm:.2,se:.4,ambient:.15},
  // Prototype music is about -30 dB RMS; compensate before applying the user's volume.
  bgm:{...Object.fromEntries(['morning','day','evening','night','midnight','gacha'].map(name=>[name,{...source(name,'ogg'),gain:4}])),
    ...Object.fromEntries(['atelier','cafe'].flatMap(place=>[1,2,3].map(number=>{const id=`${place}_${String(number).padStart(2,'0')}`;return [id,source(`drills/${place}/${id}`,'ogg')];}))),
    ...Object.fromEntries(Object.values(DRILL_MUSIC_CUES['clearer-explanation-drill']).map(id=>[id,source(`drills/reception/${id}`,'ogg')])),
    ...Object.fromEntries(Object.values(DRILL_MUSIC_CUES['design-block-drill']).map(id=>[id,{...source(`drills/design_block/${id}`,'ogg'),gain:1.4}]))},
  periods:{morning:'morning',day:'day',evening:'evening',night:'night',deep:'midnight'},
  se:{...Object.fromEntries(['coin_insert','gacha_turn','capsule_drop','capsule_open','item_get','rare_get','shop_enter','shop_exit','coin_get','ui_click'].map(name=>[name,source(name,'wav')])),
    ...Object.fromEntries(['answer_correct','answer_incorrect','answer_accepted','card_pick','card_place','connect','test_start','test_step'].map(name=>[name,source('shared/'+name,'wav')])),
    dialogue_tick:{...source('shared/dialogue_tick','wav'),gain:.55,buffer:true,maxDelay:80},
    test_move:{...source('shared/test_move','wav'),buffer:true,maxDelay:150},
    test_pass:{...source('shared/test_pass','wav'),buffer:true},
    test_fail:{...source('shared/test_fail','wav'),buffer:true},
    door_open:{...source('door_open','wav'),gain:.65},door_close:{...source('door_close','wav'),gain:.55},
    footstep_a:{...source('footstep_a','wav'),gain:.45},footstep_b:{...source('footstep_b','wav'),gain:.45}},
  entrance:{steps:[.08,.38,.68],exitCloseAt:.3,preload:['door_open','door_close','footstep_a','footstep_b']},
  drillPreload:['answer_correct','answer_incorrect','answer_accepted','card_pick','card_place','connect','ui_click'],
  ambient:{train:{...source('train_roll','wav'),gain:.8}},
  train:{near:8,far:38,cruiseSpeed:4.2},
  fade:5000,gachaFade:1500,volumeFade:400,shopGain:.6,
  midnightSilence:[30000,90000],
  proximity:{enabled:true,near:3,far:18,gain:.12},
  maxEffects:6
};
