import {modelBuilder} from './model-builder.js';
export function createModel(T){
  const model=modelBuilder(T),mesh=model.mesh;
  mesh('box',[.18,1.65,.18],0x846b50,[0,.82,-.7]);
  for(const [x,y,z,color] of [[0,2,-.7,0xe9b5bf],[-.55,1.75,-.7,0xf0c5c8],[.55,1.8,-.7,0xe9b5bf],[0,1.8,-1.15,0xf0c5c8]])
    mesh('sphere',[.68,8,6],color,[x,y,z]);
  mesh('box',[1.2,.035,.55],0xaca6c4,[0,.025,.3]);
  for(const x of [-.33,.33]){
    mesh('box',[.32,.16,.24],0x9b7854,[x,.12,.3]);
    mesh('box',[.34,.035,.26],0xe5dcc8,[x,.22,.3]);
  }
  for(let i=0;i<10;i++)mesh('sphere',[.055,5,3],0xf0c5c8,[Math.sin(i*2.4)*1.2,.04,Math.cos(i*2.4)*.6-.35]);
  return model.finish();
}
