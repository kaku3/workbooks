import {modelBuilder} from './model-builder.js';
export function createModel(T){
  const model=modelBuilder(T),mesh=model.mesh;
  for(const [x,z,color] of [[-.7,-.65,0xc77b48],[.75,-.9,0xd7a24c]]){
    mesh('box',[.14,1.45,.14],0x846b50,[x,.72,z]);
    mesh('sphere',[.65,7,5],color,[x,1.8,z]);
    mesh('sphere',[.5,7,5],color,[x-.2,1.45,z+.18]);
  }
  for(let i=0;i<18;i++){
    const leaf=mesh('box',[.13,.025,.08],i%2?0xc77b48:0xd7a24c,[Math.sin(i*2.4)*1.5,.04,Math.cos(i*2.4)*1.35]);
    leaf.rotation.y=i*1.7;
  }
  return model.finish();
}
