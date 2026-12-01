import {modelBuilder} from './model-builder.js';
export function createModel(T){
  const model=modelBuilder(T),mesh=model.mesh;
  for(const x of [-.75,.75]){
    mesh('box',[.65,.43,.65],0xc5a06b,[x,.22,-.6]);
    for(let i=0;i<3;i++){
      const height=i===1?1.5:1.08;
      mesh('box',[.14,height,.14],0x69915c,[x+(i-1)*.17,.42+height/2,-.6]);
      mesh('box',[.145,.035,.145],0xe0d4a2,[x+(i-1)*.17,.42+height,-.6]);
    }
    for(let i=0;i<3;i++)mesh('cone',[.28,.65,6],0x37674a,[x+(i-1)*.21,.72,-.36]);
    mesh('box',[.67,.07,.67],0x9b5145,[x,.29,-.6]);
  }
  return model.finish();
}
