import {PRIZES} from './prize-catalog.js';
import {createTownPrize} from './prize-models.js';
import {createCapsuleMachine} from './gacha-models.js';
export function createGachaWorld(T,scene,resources,town,gacha){
  const {box,mesh,sign}=resources;
  function anchor(name,x,z){const group=new T.Group(),point=town.bend(x),angle=(x-30)/town.R;
    group.name=name;group.position.set(point.x-Math.sin(angle)*z,0,point.z+Math.cos(angle)*z);group.rotation.y=-angle;scene.add(group);return group;}
  const machine=anchor('station-gacha',-5.5,3.3);
  machine.add(createCapsuleMachine(T,resources).group);
  const targets=[];machine.traverse(node=>{if(node.isMesh){node.userData.action='gacha';targets.push(node);}});
  const prototypes=new Map(),placed=new Map();
  function modelForPrize(id){
    const prize=PRIZES.find(prize=>prize.id===id&&prize.added&&prize.category!=='vehicles');if(!prize)return undefined;
    if(!prototypes.has(id))prototypes.set(id,createTownPrize(T,resources,prize));
    return prototypes.get(id);
  }
  gacha.subscribe(state=>{
    for(const prize of PRIZES.filter(prize=>prize.added&&prize.category!=='vehicles')){
      if(state.owned[prize.id]&&!placed.has(prize.id)){
        const object=anchor('gacha-'+prize.id,prize.position,prize.z||0);object.position.y=prize.y||0;
        object.add(modelForPrize(prize.id).clone(true));placed.set(prize.id,object);
      }
      if(placed.has(prize.id))placed.get(prize.id).visible=!!state.owned[prize.id];
    }
  });
  return {targets,machine,modelForPrize,project:camera=>machine.localToWorld(new T.Vector3(0,1.1,.4)).project(camera),snapshot:()=>({machine:true,construction:!!placed.get('construction')?.visible,placed:[...placed].filter(([,object])=>object.visible).map(([id])=>id)})};
}
