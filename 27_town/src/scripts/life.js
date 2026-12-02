export function parkLifeAt(date){
  const hour=date.getHours()+date.getMinutes()/60;
  return {seated:hour>=9&&hour<17?2:hour>=5&&hour<22?1:0,
    lunch:hour>=12&&hour<14,walking:hour>=5&&hour<19};
}

export function wardrobeAt(date){
  const month=date.getMonth()+1;
  if(month===12||month<=2)return {id:'winter',coat:0x916a52,collar:0xe0ccb0,hat:0x23334d,scarf:true};
  if(month<=5)return {id:'spring',coat:0x7d9d91,collar:0xf3eee2,hat:0x536e75,scarf:false};
  if(month<=8)return {id:'summer',coat:0xd8bc7b,collar:0xf3eee2,hat:0xd2b886,scarf:false};
  return {id:'autumn',coat:0xc47e50,collar:0xf3eee2,hat:0x23334d,scarf:false};
}

export function terraceOpen(date){return date.getHours()>=9&&date.getHours()<19;}
export function walkingLane(x,baseLane,cafeX=24){
  const avoid=Math.max(0,Math.min(1,(6-Math.abs(x-cafeX))/2));
  return baseLane-(baseLane-3.05)*avoid;
}
const ease=value=>value*value*(3-2*value);
export function coffeeLift(seconds){
  const phase=((seconds%12)+12)%12;
  return phase<6?0:phase<7?ease(phase-6):phase<9?1:phase<10?1-ease(phase-9):0;
}
export function alleyCatPose(seconds){
  const phase=((seconds%32)+32)%32;
  const forward=phase<16,progress=phase<12?ease(phase/12):phase<16?1:phase<28?1-ease((phase-16)/12):0;
  return {x:29.3,z:-4.4+progress*6.75,direction:forward?1:-1,moving:phase<12||(phase>=16&&phase<28)};
}
