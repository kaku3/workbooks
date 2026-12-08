// Shared by the station and the close-up: a sun-faded, mechanical capsule machine.
export function createCapsule(T,resources,color=0xbc6953,radius=.25){
  const group=new T.Group(),top=new T.Group(),bottom=new T.Group();group.add(top,bottom);
  const shell=(parent,start,material)=>resources.mesh(new T.SphereGeometry(radius,20,10,0,Math.PI*2,start,Math.PI/2),material,0,0,0,parent);
  shell(top,0,color);shell(bottom,Math.PI/2,0xe8dfc7);
  for(const parent of [top,bottom]){
    const rim=resources.mesh(new T.TorusGeometry(radius,.012,6,32),0xc4bbaa,0,0,0,parent);rim.rotation.x=Math.PI/2;
  }
  return {group,top,bottom};
}

export function createCapsuleMachine(T,resources){
  const {box,mesh,sign}=resources,group=new T.Group();group.name='old-capsule-machine';
  const B=(w,h,d,x,y,z,c,parent=group)=>box(w,h,d,x,y,z,c,parent);
  const fadedRed=0xa95f4e,cream=0xd8cda9,metal=0x8b8d82,dark=0x393c36;
  B(1.35,.14,1.05,0,.08,0,dark);B(1.2,1.12,.9,0,.68,0,fadedRed);
  B(1.08,1.02,.06,0,.72,.477,cream);
  B(1.3,.13,1,0,1.27,0,fadedRed);
  const glass=new T.MeshStandardMaterial({color:0xe1e1bd,transparent:true,opacity:.2,roughness:.3,depthWrite:false});
  const globe=mesh(new T.SphereGeometry(.69,24,16),glass,0,1.88,0,group);globe.scale.set(1,.95,.72);globe.renderOrder=2;
  B(1.14,.12,.83,0,2.49,0,fadedRed);B(.33,.06,.32,0,2.58,0,metal);
  const capsules=[];
  for(let i=0;i<13;i++){
    const capsule=createCapsule(T,resources,[0xc87858,0xb8a055,0x7e9f91,0x7496a8][i%4],.16);
    capsule.group.position.set(Math.sin(i*2.4)*(.27+(i%2)*.12),1.55+Math.floor(i/5)*.24,Math.cos(i*2.4)*.26);
    capsule.group.rotation.set(i*.6,0,i*.9);group.add(capsule.group);capsules.push(capsule.group);
  }
  sign('まちのミニチュア',0,2.22,.49,.94,.25,group);
  sign('3 まい',-.31,.99,.52,.33,.22,group);
  B(.045,.22,.025,-.32,.75,.53,dark);
  const crank=new T.Group();crank.position.set(.19,.9,.55);group.add(crank);
  const disc=mesh(new T.CylinderGeometry(.23,.23,.06,20),metal,0,0,0,crank);disc.rotation.x=Math.PI/2;
  B(.49,.1,.1,0,0,.07,0xb3b2a0,crank);B(.12,.22,.13,.19,-.055,.12,dark,crank);
  B(.74,.33,.05,0,.37,.52,0x262d2b);B(.82,.06,.25,0,.19,.57,metal);
  const flap=new T.Group();flap.position.set(0,.54,.56);group.add(flap);
  B(.68,.27,.035,0,-.135,0,0x787a6c,flap);
  sign('とりだしぐち',0,.13,.7,.57,.11,group);
  // Chipped corners, scuffs and exposed screws; no shiny arcade trim.
  for(const [x,y] of [[-.49,1.12],[.49,1.12],[-.49,.28],[.49,.28]])mesh(new T.SphereGeometry(.025,6,4),metal,x,y,.52,group);
  for(let i=0;i<7;i++){
    const scratch=B(.06+(i%3)*.025,.012,.008,-.44+(i%4)*.23,.6+Math.floor(i/4)*.54,.516,0xb9ad8d);scratch.rotation.z=.25+i*.35;
  }
  return {group,crank,flap,capsules};
}
