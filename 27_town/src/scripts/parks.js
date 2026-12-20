import {createAnalogClock} from './clocks.js';
import {parkLifeAt} from './life.js';
import {actorVisibility} from './traffic.js';

export function createPark(T,resources,{x,width=16,id='station-park',showNoticeBoard=true}) {
  const {box,mesh,sign}=resources;
  const group=new T.Group();group.name=id;group.position.set(x,0,-.4);
  const ground=[
    box(width,.16,7.2,0,.04,-.6,0x9fb67d,group),
    box(width,.04,1.1,0,.15,1.8,0xe8dcc3,group),
    box(1.15,.04,7.2,1.6,.15,-.6,0xe8dcc3,group)
  ];
  for(const side of [-1,1]){
    box(.18,.28,7.2,side*(width/2-.1),.14,-.6,0xc8c8b6,group);
    for(const z of [-2.4,.2]){
      const tx=side*(width/2-1.5);
      box(.24,1.9,.24,tx,1,z,0x846b50,group);
      const canopy=mesh(new T.IcosahedronGeometry(1.3,1),0x789966,tx,2.65,z,group);canopy.scale.y=1.15;
    }
    const bed=side*(width/2-1.3);
    box(1.3,.28,.5,bed,.23,2.55,0xa77e59,group);
    for(let n=0;n<4;n++){
      mesh(new T.IcosahedronGeometry(.16,0),0x77945e,bed-.45+n*.3,.45,2.55,group);
      mesh(new T.IcosahedronGeometry(.09,0),n%2?0xc8877c:0xe5c46f,bed-.45+n*.3,.59,2.55,group);
    }
  }
  box(width,.28,.18,0,.14,-4.1,0xc8c8b6,group);
  const seats=[-Math.min(3.8,width/2-1.6),Math.min(4,width/2-1.6)];
  const regulars=[],lunchGuests=[];
  function seatedPerson(x,color,lunch=false){
    const person=new T.Group();person.position.set(x,0,.4);person.userData.dynamic=true;group.add(person);
    box(.32,.45,.25,0,.99,.72,color,person);
    mesh(new T.SphereGeometry(.16,10,8),0xd8b49a,0,1.4,.72,person);
    for(const dx of [-.1,.1]){
      box(.12,.12,.36,dx,.7,.85,0x23334d,person);
      box(.12,.43,.13,dx,.43,.98,0x23334d,person);
    }
    if(lunch){
      box(.37,.09,.27,0,.86,1.03,0x9e6554,person);
      box(.32,.025,.22,0,.92,1.03,0xf0e8d2,person);
      for(const dx of [-.09,.09])box(.09,.035,.11,dx,.94,1.03,dx<0?0x91a46e:0xe1b26b,person);
      box(.09,.28,.09,-.2,1,.85,color,person);
      const arm=new T.Group();arm.position.set(.2,1.16,.84);person.add(arm);
      box(.09,.28,.09,0,-.14,0,color,arm);
      box(.025,.2,.025,0,-.34,.03,0x927454,arm);
      person.userData.eatingArm=arm;
    }
    return person;
  }
  for(const seat of seats){
    box(2,.13,.65,seat,.62,1.05,0xa77e59,group);
    box(2,.55,.12,seat,.97,.7,0xa77e59,group);
    for(const dx of [-.75,.75])box(.14,.55,.5,seat+dx,.32,1.05,0x586577,group);
    regulars.push(seatedPerson(seat,0x77a5a2));
    lunchGuests.push(seatedPerson(seat+(seat<0?.62:-.62),seat<0?0xc99d66:0x8796ae,true));
  }
  const fountainX=-Math.min(2.5,width/2-1.6);
  mesh(new T.CylinderGeometry(1.1,1.1,.28,24),0xd8d5c5,fountainX,.25,-1.5,group);
  mesh(new T.CylinderGeometry(.94,.94,.06,24),0x83b8c1,fountainX,.41,-1.5,group);
  mesh(new T.CylinderGeometry(.15,.23,.5,12),0xd8d5c5,fountainX,.65,-1.5,group);
  mesh(new T.SphereGeometry(.27,12,8),0xa5d5da,fountainX,.96,-1.5,group);
  const clock=createAnalogClock(T,id+'-clock',.5,[.3,2.65,2.45]);
  box(.13,2.3,.13,.3,1.15,2.4,0x586577,group);group.add(clock.group);

  const targets=[];
  if(showNoticeBoard){
    const boardX=-Math.min(1.5,width/2-1.8);
    for(const dx of [-.7,.7])box(.09,1.65,.09,boardX+dx,.83,2.65,0x586577,group);
    const board=sign('公園だより',boardX,1.8,2.7,2.2,.9,group);
    board.userData.action='park-board';targets.push(board);
    for(const bx of [-.6,.4]){
      mesh(new T.SphereGeometry(.1,8,6),0x526477,boardX+bx,2.35,2.65,group);
      mesh(new T.SphereGeometry(.075,8,6),0x526477,boardX+bx+.08,2.43,2.65,group);
      const beak=mesh(new T.ConeGeometry(.04,.12,3),0xe3b45c,boardX+bx+.17,2.43,2.65,group);beak.rotation.z=-Math.PI/2;
    }
  }
  const cat=new T.Group();cat.userData.dynamic=true;cat.position.set(seats[1]+.3,.24,1.6);group.add(cat);
  box(.45,.23,.22,0,.16,0,0xb58c69,cat);
  mesh(new T.SphereGeometry(.14,8,6),0xb58c69,.24,.28,0,cat);
  for(const z of [-.09,.09])mesh(new T.ConeGeometry(.07,.16,3),0xb58c69,.24,.45,z,cat);
  const tail=mesh(new T.CylinderGeometry(.035,.035,.4,6),0xb58c69,-.32,.3,0,cat);tail.rotation.z=-1;
  for(const z of [-.14,.14])box(.035,.035,.02,.29,.3,z,0x23334d,cat);
  const walker=new T.Group();walker.userData.dynamic=true;group.add(walker);
  box(.31,.48,.23,0,.64,0,0xe3b45c,walker);
  mesh(new T.SphereGeometry(.16,10,8),0xd8b49a,0,1.02,0,walker);
  const legs=[-.09,.09].map(dx=>box(.12,.38,.13,dx,.25,0,0x23334d,walker));
  let requested=parkLifeAt(new Date());
  const worldPoint=new T.Vector3();
  function setVisible(person,desired,force,inView){
    const initialized=person.userData.lifeInitialized===true;
    person.visible=actorVisibility(person.visible,desired,initialized,!force&&inView(person.getWorldPosition(worldPoint)));
    person.userData.lifeInitialized=true;
  }
  return {group,ground,clock,targets,eventArea:{x:.5,z:-1.5,width:3.6,depth:3.6},
    life:()=>({id,seated:regulars.filter(person=>person.visible).length,lunch:lunchGuests.filter(person=>person.visible).length,
      walking:walker.visible,requested}),
    update(now,{date,force=false,inView=()=>false}={}){
      if(date)requested=parkLifeAt(date);
      regulars.forEach((person,index)=>setVisible(person,index<requested.seated,force,inView));
      lunchGuests.forEach(person=>setVisible(person,requested.lunch,force,inView));
      setVisible(walker,requested.walking,force,inView);
      const t=now/1000,angle=t*.22;
      if(walker.visible){
        walker.position.set(Math.sin(angle)*Math.min(2.2,width/4),.16,1.65+Math.cos(angle)*.5);
        walker.rotation.y=Math.atan2(Math.cos(angle)*Math.min(2.2,width/4),-Math.sin(angle)*.5);
        legs.forEach((leg,index)=>leg.rotation.x=Math.sin(t*6+index*Math.PI)*.4);
      }
      lunchGuests.forEach((person,index)=>{if(person.visible)person.userData.eatingArm.rotation.x=-.5-(Math.sin(t*1.5+index*2)+1)*.85;});
      tail.rotation.z=-1+Math.sin(t*.8)*.18;
    }};
}
