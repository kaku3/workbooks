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
