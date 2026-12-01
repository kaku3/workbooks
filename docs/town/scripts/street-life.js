import {actorVisibility} from './traffic.js';
import {terraceOpen,coffeeLift,alleyCatPose} from './life.js';

export function createStreetLife(T,scene,resources,town,shops){
  const {box,mesh}=resources,guests=[];
  const cafe=town.groups[shops.findIndex(shop=>shop.model===1)];
  const up=new T.Vector3(0,1,0),direction=new T.Vector3(),world=new T.Vector3();
  function limb(item,start,end){direction.subVectors(end,start);item.position.copy(start).add(end).multiplyScalar(.5);item.scale.y=direction.length();item.quaternion.setFromUnitVectors(up,direction.normalize());}
  for(const [index,x] of [-2.9,2.9].entries()){
    const person=new T.Group();person.name='terrace-coffee-'+index;person.userData.dynamic=true;
    person.position.set(x,0,4);person.rotation.y=x<0?Math.PI/2:-Math.PI/2;cafe.add(person);
    const shirt=index?0x859dab:0xc99d66;
    box(.3,.4,.23,0,.76,0,shirt,person);
    mesh(new T.SphereGeometry(.15,10,8),0xd8b49a,0,1.11,0,person);
    for(const side of [-1,1]){
      box(.1,.1,.27,side*.075,.55,.08,0x23334d,person);
      box(.1,.36,.1,side*.075,.34,.2,0x23334d,person);
    }
    const left=box(.08,.26,.08,-.18,.71,.12,shirt,person);left.rotation.x=-.8;
    const shoulder=new T.Vector3(.17,.9,.05),elbow=new T.Vector3(.22,.77,.3);
    const upper=box(.08,1,.08,0,0,0,shirt,person),forearm=box(.075,1,.075,0,0,0,shirt,person);
    limb(upper,shoulder,elbow);
    const cup=new T.Group();person.add(cup);
    mesh(new T.CylinderGeometry(.075,.065,.14,10),0xf3eee2,0,0,0,cup);
    mesh(new T.CylinderGeometry(.064,.064,.012,10),0x674833,0,.073,0,cup);
    mesh(new T.TorusGeometry(.04,.012,5,8),0xf3eee2,.083,0,0,cup);
    guests.push({person,cup,elbow,forearm,lift:0,initialized:false});
  }

  const cat=new T.Group();cat.name='alley-cat';scene.add(cat);
  box(.23,.23,.46,0,.27,0,0xb58c69,cat);
  mesh(new T.SphereGeometry(.14,8,6),0xb58c69,0,.4,.26,cat);
  for(const x of [-.08,.08]){
    mesh(new T.ConeGeometry(.065,.14,3),0xb58c69,x,.55,.26,cat);
    box(.025,.03,.025,x*.7,.42,.386,0x23334d,cat);
  }
  const legs=[];
  for(const x of [-.08,.08])for(const z of [-.15,.15]){
    const leg=box(.065,.2,.065,x,.14,z,0xb58c69,cat);legs.push(leg);
  }
  const tail=mesh(new T.CylinderGeometry(.035,.035,.42,6),0xb58c69,0,.42,-.34,cat);tail.rotation.x=-.65;
  let pose=alleyCatPose(12),open=false;
  return {
    update(now,{date,force=false,inView=()=>false}){
      const t=now/1000;open=terraceOpen(date);
      for(const [index,guest] of guests.entries()){
        const {person,cup,forearm,elbow}=guest;
        person.visible=actorVisibility(person.visible,open,guest.initialized,!force&&inView(person.getWorldPosition(world)));guest.initialized=true;
        if(!person.visible)continue;
        guest.lift=coffeeLift(t+index*5);
        cup.position.set(.12-.04*guest.lift,1.09+.06*guest.lift,.52-.33*guest.lift);
        cup.rotation.x=guest.lift*.35;limb(forearm,elbow,cup.position);
      }
      pose=alleyCatPose(t+12);
      const angle=(pose.x-30)/town.R,point=town.bend(pose.x);
      cat.position.set(point.x-Math.sin(angle)*pose.z,.14,point.z+Math.cos(angle)*pose.z);
      cat.rotation.y=-angle+(pose.direction>0?0:Math.PI);
      legs.forEach((leg,index)=>{leg.rotation.x=pose.moving?Math.sin(t*10+(index===0||index===3?0:Math.PI))*.35:0;});
      tail.rotation.x=-.65+Math.sin(t*1.5)*.15;
    },
    snapshot:()=>({terrace:{open,people:guests.filter(guest=>guest.person.visible).length,lifts:guests.map(guest=>guest.lift)},cat:{...pose}})
  };
}
