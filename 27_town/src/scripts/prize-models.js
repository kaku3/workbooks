// Small, reusable town miniatures. The same geometry is used in the street and album.
export function createTownPrize(T,r,prize){
  const g=new T.Group();g.name='prize-'+prize.id;
  const B=(w,h,d,x,y,z,c)=>r.box(w,h,d,x,y,z,c,g);
  const M=(geo,c,x,y,z)=>r.mesh(geo,c,x,y,z,g);
  const C=(radius,h,x,y,z,c)=>M(new T.CylinderGeometry(radius,radius,h,12),c,x,y,z);
  const S=(radius,x,y,z,c)=>M(new T.SphereGeometry(radius,12,8),c,x,y,z);
  const sign=(text,x,y,z,w,h)=>r.sign(text,x,y,z,w,h,g);
  const ink=0x293c4d,wood=0x947350,cream=0xf0e7cf,red=0xb9624e,green=0x7f9c6a;
  function rod(a,b,radius,color){const from=new T.Vector3(...a),to=new T.Vector3(...b),delta=to.clone().sub(from);const mesh=C(radius,delta.length(),...(from.clone().add(to).multiplyScalar(.5).toArray()),color);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());}
  function pot(x,z){C(.22,.34,x,.18,z,red);C(.25,.07,x,.36,z,0xcd9572);C(.035,.55,x,.63,z,green);for(let i=0;i<5;i++){const leaf=S(.19,x+Math.sin(i*2)*.16,.63+i*.07,z+Math.cos(i*2)*.14,green);leaf.scale.set(1,.5,1);}}
  function flower(x,y,z,c){C(.018,.24,x,y-.13,z,green);S(.095,x,y,z,c);S(.04,x,y+.02,z+.06,cream);}
  function person(color){B(.34,.48,.26,0,.68,0,color);S(.17,0,1.1,0,0xd8b49a);for(const x of [-.1,.1]){B(.12,.4,.14,x,.25,0,ink);B(.15,.09,.23,x,.08,.03,ink);B(.1,.4,.12,x*2.3,.66,0,color);}}
  switch(prize.model){
    case 'construction':
      for(const x of [-.75,.75]){B(.48,.08,.48,x,.08,0,ink);M(new T.ConeGeometry(.21,.65,12),0xe88b45,x,.44,0);M(new T.CylinderGeometry(.12,.15,.12,12),cream,x,.42,0);}
      B(1.7,.1,.12,0,.53,0,0xe3b45c);B(.12,.9,.12,0,.5,-.3,wood);sign('工事中',0,.9,-.2,1.25,.4);break;
    case 'elder':person(0x8d9a86);S(.19,0,1.15,-.02,0xc9c5b8);S(.155,0,1.08,.07,0xd8b49a);rod([.28,.6,.1],[.33,.03,.2],.025,wood);break;
    case 'lookout':person(0x5e7065);C(.2,.07,0,1.27,0,ink);B(.43,.04,.35,0,1.22,.03,ink);for(const x of [-.07,.07]){const binocular=C(.055,.2,x,1.08,.23,ink);binocular.rotation.x=Math.PI/2;}break;
    case 'planter':pot(0,0);break;
    case 'vending-machine':
      B(.78,1.55,.62,0,.8,0,red);B(.63,.74,.04,0,1.05,.33,cream);
      for(let i=0;i<4;i++)for(let j=0;j<2;j++)C(.045,.16,-.22+i*.145,.88+j*.25,.36,[green,0xd4b269,0x8da6b3][i%3]);
      B(.4,.14,.04,-.05,.32,.34,ink);B(.1,.28,.04,.25,.56,.34,ink);break;
    case 'pigeon':{
      const body=S(.2,0,.28,0,0x8b969f);body.scale.set(1,1,1.4);S(.13,0,.51,.13,0x6b7d7d);M(new T.ConeGeometry(.045,.14,6),0xc7a271,0,.5,.27).rotation.x=Math.PI/2;for(const x of [-.07,.07])rod([x,.18,0],[x,.03,.03],.012,red);break;}
    case 'sweet-potato':
      B(1.35,.65,.8,0,.65,0,wood);B(1.52,.14,1,0,1.6,0,red);for(const x of [-.6,.6])B(.06,1.2,.06,x,1,0,wood);
      C(.27,.4,0,1.1,0,0x555b58);for(const x of [-.5,.5]){const wheel=C(.18,.1,x,.21,.33,ink);wheel.rotation.x=Math.PI/2;}sign('やきいも',0,1.41,.53,1,.25);break;
    case 'cat':case 'dog':{
      const cat=prize.model==='cat',color=cat?0xb79c77:0xa57c53;
      const body=S(.22,0,.34,0,color);body.scale.set(1.4,.9,.7);S(cat?.16:.18,.3,.54,0,color);
      for(const x of [-.14,.14])for(const z of [-.1,.1])B(.07,.25,.07,x,.15,z,color);
      for(const z of [-.1,.1])M(new T.ConeGeometry(.075,.18,4),color,.3,.72,z);
      rod([-.25,.4,0],[-.45,.65,0],.035,color);S(.045,.46,.54,0,ink);break;}
    case 'flower-bed':
      B(1.5,.25,.75,0,.14,0,wood);B(1.3,.04,.6,0,.29,0,0x6c5b45);for(let i=0;i<7;i++)flower(-.55+i*.18,.6,Math.sin(i)*.15,[0xdcbf64,0xc88281,cream][i%3]);break;
    case 'bench':
      B(1.7,.12,.52,0,.5,0,wood);B(1.7,.38,.1,0,.8,-.25,wood);for(const x of [-.65,.65]){B(.1,.5,.4,x,.25,0,ink);B(.08,.45,.08,x,.7,-.25,ink);}break;
    case 'postbox':
      C(.085,.65,0,.35,0,ink);B(.48,.6,.36,0,.9,0,red);B(.5,.08,.4,0,1.24,0,red);B(.3,.04,.03,0,1.03,.2,ink);sign('〒',0,.81,.2,.23,.2);break;
    case 'bicycle':
      for(const x of [-.5,.5]){const wheel=M(new T.TorusGeometry(.3,.035,6,20),ink,x,.33,0);}
      for(const [a,b] of [[[ -.5,.33,0],[-.1,.7,0]],[[-.1,.7,0],[.17,.33,0]],[[.17,.33,0],[-.5,.33,0]],[[-.1,.7,0],[.32,.74,0]],[[.32,.74,0],[.17,.33,0]],[[.32,.74,0],[.5,.33,0]]])rod(a,b,.025,0x658d9c);
      B(.28,.05,.18,-.1,.8,0,ink);rod([.32,.74,0],[.3,.95,0],.025,ink);rod([.3,.95,-.15],[.3,.95,.15],.025,ink);break;
    case 'bus-stop':
      C(.045,1.8,0,.9,0,ink);const board=C(.31,.07,0,1.9,0,cream);board.rotation.x=Math.PI/2;sign('BUS',0,1.9,.05,.45,.18);C(.22,.08,0,.05,0,ink);break;
    case 'street-clock':
      C(.065,2,0,1,0,ink);const clock=C(.35,.14,0,2.1,0,cream);clock.rotation.x=Math.PI/2;B(.04,.24,.03,0,2.18,.09,ink);B(.2,.04,.03,.08,2.1,.09,ink);C(.28,.12,0,.08,0,ink);break;
    case 'lantern':
      C(.045,1.65,0,.84,0,ink);B(.55,.07,.08,.23,1.7,0,ink);B(.27,.32,.27,.46,1.51,0,r.lampMaterial);B(.38,.07,.38,.46,1.72,0,ink);break;
    case 'cafe-sign':
      for(const x of [-.3,.3]){const leg=B(.055,1.05,.08,x,.53,0,wood);leg.rotation.x=-.13;}B(.72,.75,.1,0,.65,0,wood);sign('COFFEE',0,.8,.06,.6,.2);sign('& DRILL',0,.53,.06,.6,.18);break;
    case 'book-cart':
      B(1.2,.12,.6,0,.35,0,wood);B(1.2,.12,.6,0,.8,0,wood);for(const x of [-.53,.53])for(const z of [-.24,.24]){B(.06,.9,.06,x,.5,z,ink);S(.07,x,.06,z,ink);}
      for(let i=0;i<7;i++)B(.12,.28,.35,-.44+i*.145,1,0,[red,green,0xc6a95d,0x6f8ca4][i%4]);break;
    default:throw new Error('Unknown town miniature: '+prize.model);
  }
  return g;
}

export function createVehiclePrize(T,r,prize,templates){
  const source=templates.get(prize.model==='bus'?'bus':prize.model==='kei-truck'?'kei-truck':'car');
  if(prize.model==='bus'||prize.model==='kei-truck'||prize.model==='taxi'){
    const group=source.clone(true),materials=new Map();
    group.traverse(object=>{
      const mat=object.material;if(!mat?.color||mat.color.getHex()!==0xf3eee2&&!(prize.model==='taxi'&&mat.color.getHex()===0xe38e75))return;
      if(!materials.has(mat)){const copy=mat.clone();copy.color.setHex(prize.color??0xf3eee2);materials.set(mat,copy);}object.material=materials.get(mat);
    });
    if(prize.model==='taxi'){r.box(.55,.18,.28,0,1.18,0,0xf3e6b6,group);r.sign('TAXI',0,1.18,.16,.48,.12,group);}
    group.userData.vehicleType=prize.id;group.name='town-'+prize.id;return group;
  }
  const group=new T.Group();group.name='town-'+prize.id;group.userData.vehicleType=prize.id;
  const B=(w,h,d,x,y,z,c)=>r.box(w,h,d,x,y,z,c,group),dark=0x293b4c,glass=0x91b5bd;
  const van=prize.model==='delivery-van';
  B(2.7,.28,1.18,0,.38,0,prize.color);
  if(van){B(2.4,1.25,1.13,-.08,1.1,0,prize.color);B(.04,.55,1.02,1.15,1.35,0,glass);for(const z of [-.58,.58])B(.65,.5,.035,.65,1.35,z,glass);}
  else{B(2.65,.26,1.15,0,.62,0,prize.color);B(1.15,.36,.95,-.16,.9,0,glass);B(1.15,.05,1.02,-.16,1.1,0,prize.color);B(.72,.05,1.26,-1.05,.95,0,dark);for(const z of [-.45,.45])B(.07,.28,.08,-1.05,.8,z,dark);B(.1,.08,.9,1.25,.42,0,dark);}
  for(const x of [-.87,.87])for(const z of [-.58,.58]){const wheel=r.mesh(new T.CylinderGeometry(.24,.24,.16,12),dark,x,.26,z,group);wheel.rotation.x=Math.PI/2;r.box(.06,.16,.22,1.35,.5,z*.7,r.lampMaterial,group);}
  return group;
}
