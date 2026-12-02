import {modelBuilder} from './model-builder.js';
export function createModel(T){
  const model=modelBuilder(T),mesh=model.mesh;
  mesh('box',[.24,.55,.24],0x77543b,[0,.28,-.55]);
  for(let i=0;i<3;i++)mesh('cone',[.82-i*.19,1.05,8],i%2?0x477854:0x315f45,[0,.9+i*.55,-.55]);
  const star=mesh('sphere',[.14,5,3],0xffce6c,[0,2.6,-.55],true);star.rotation.z=Math.PI/2;
  for(let i=0;i<12;i++){
    const angle=i*2.4,y=.65+i*.135,radius=.7-(y-.65)*.32;
    mesh('sphere',[.055,6,4],i%2?0xf3bc55:0xf58b6c,[Math.cos(angle)*radius,y,-.55+Math.sin(angle)*radius],true);
  }
  return model.finish();
}
