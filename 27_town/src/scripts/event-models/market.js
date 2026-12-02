import {modelBuilder} from './model-builder.js';
export function createModel(T){
  const model=modelBuilder(T),mesh=model.mesh;
  for(const [index,x] of [-.85,.85].entries()){
    mesh('box',[1,.12,.65],0x9e7853,[x,.66,1.1]);
    for(const dx of [-.4,.4]){
      mesh('box',[.07,.6,.48],0x795e47,[x+dx,.3,1.1]);
      mesh('box',[.06,1.6,.06],0xe2d5bd,[x+dx,.9,.87]);
    }
    mesh('box',[1.12,.1,.85],index?0xe0ad55:0x729899,[x,1.75,1.1]);
    for(let i=0;i<3;i++)mesh('sphere',[.12,7,5],i%2?0xe5bc63:0xd78867,[x+(i-1)*.25,.82,1.1]);
  }
  return model.finish();
}
