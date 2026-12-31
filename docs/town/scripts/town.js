import {createSignals} from './traffic.js';
import {createAnalogClock} from './clocks.js';
import {createPark} from './parks.js';
export const GACHA_STAGE_LAYER=1;

export function createTown(T,scene,sun,shops,resources){
const {mesh,box,sign}=resources;
const gachaBackdrop=object=>object.layers.enable(GACHA_STAGE_LAYER);
const R=49, bend=x=>{const a=(x-30)/R;return new T.Vector3(R*Math.sin(a)+30,0,R*(1-Math.cos(a)))};
const roadStart=-48,roadEnd=Math.max(...shops.map(shop=>shop.x))+49,roadLength=roadEnd-roadStart;
// Keep the hall's front steps clear of the inner pedestrian lane (z=3.05).
const hallSetback=1.6;
const clocks=[],parks=[],entrances=[],doors=[];
const streetFixtures=[];
gachaBackdrop(box(120,.4,180,30,-.27,0,0xdedbd2));
for(let x=roadStart;x<roadEnd;x+=1){
  gachaBackdrop(box(1.08,.05,5,x,0,7,0xa6abb3));
  gachaBackdrop(box(1.08,.13,2.1,x,.07,3.5,0xf1eee6));
  if(x%3===0)gachaBackdrop(box(1.2,.02,.08,x,.04,7,0xe5d9ba));
}
// Closed triangular prism: both roof slopes meet along a single ridge.
function bookshopRoofGeometry(width){
  const profile=new T.Shape();
  profile.moveTo(-3,0);
  profile.lineTo(0,1.7);
  profile.lineTo(3,0);
  profile.closePath();
  const geometry=new T.ExtrudeGeometry(profile,{depth:width+.9,bevelEnabled:false,steps:1});
  geometry.rotateY(Math.PI/2);
  geometry.translate(-(width+.9)/2,0,0);
  return geometry;
}
let targets=[],groups=[];shops.forEach((s,shopIndex)=>{if(s.kind==='park'){const park=createPark(T,resources,{x:s.x,width:s.width,id:'town-square'});scene.add(park.group);groups.push(park.group);parks.push(park);clocks.push(park.clock);return;}const i=s.model,w=s.width;let x=s.x,g=new T.Group();g.position.x=x;scene.add(g);groups.push(g);let shell=new T.Group();g.add(shell);
const ink=0x23334d, trim=0xf3eee2, glass=resources.windowMaterial, accent=[0xe3b45c,0xe38e75,0x77b6b2,0xc7b8e2,0xf0a951,0x9dbb86,0xe3b45c,null,0x759cae,0x799278][i];
if(i===3)shell.position.z=-hallSetback;
const B=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,shell);
const window=(x,y,w,h,z=2.06)=>{B(w+.16,h+.16,.12,x,y,z,trim);B(w,h,.14,x,y,z+.08,glass);B(.07,h,.18,x,y,z+.15,ink)};
B(w+.8,.18,6.1,0,.09,-.3,trim);
if(i===0){
  // Leave a real opening through the station facade and the clock tower.
  const passage=2.15;
  for(const side of [-1,1]){
    B((w-passage)/2,4.6,5,side*(w+passage)/4,2.4,-.5,ink);
    B((3-passage)/2,6.7,3.4,side*(3+passage)/4,3.4,.1,ink);
  }
  B(passage,1.7,5,0,3.85,-.5,ink);B(passage,3.75,3.4,0,4.875,.1,ink);
  B(passage,2.9,.12,0,1.5,-1.5,0x172536);
  B(3.5,.25,3.8,0,6.85,.1,accent);for(let x of [-3,3])window(x,3.4,2,1.4);
  const clock=createAnalogClock(T,'station-clock',.82,[0,5.55,2.01]);shell.add(clock.group);clocks.push(clock);
  B(w+.7,.2,2,0,2.9,2.8,accent);for(let x of [-4,4])B(.16,2.8,.16,x,1.4,3.5,ink);
}
if(i===1){B(w,3.3,5,0,1.8,-.5,ink);B(w+.4,.22,5.4,0,3.5,-.5,accent);window(-1.5,1.8,3,2);B(1.4,2.5,.12,2,1.4,2.08,glass);for(let k=0;k<10;k++){let m=B(.7,.12,1.45,-3.15+k*.7,2.85,2.65,k%2?trim:accent);m.rotation.x=.22}
  mesh(new T.CylinderGeometry(.65,.65,.12,24),trim,-2,.95,4,g);
  mesh(new T.CylinderGeometry(.09,.09,.85,24),ink,-2,.48,4,g);
  mesh(new T.ConeGeometry(1.15,.45,24),accent,-2,2.45,4,g);
  mesh(new T.CylinderGeometry(.045,.045,1.5,24),ink,-2,1.7,4,g);
  for(const x of [-2.9,-1.1]){box(.45,.1,.45,x,.48,4,trim,g);box(.1,.5,.1,x,.25,4,ink,g);box(.45,.55,.09,x,.75,4.2,ink,g);}
}
if(i===2){B(w,3.9,5,0,2.05,-.5,ink);B(w+.3,.2,5.3,0,4.1,-.5,accent);for(let x of [-2.8,2.8])window(x,2.3,2.1,2.4);let dome=mesh(new T.SphereGeometry(1.55,24,12,0,Math.PI*2,0,Math.PI/2),accent,1.7,4.2,-.6,shell);let dish=mesh(new T.CylinderGeometry(1.1,.35,.35,24),trim,-2,4.9,-.7,shell);dish.rotation.z=.65;B(.15,1.1,.15,-2,4.5,-.7,ink)}
if(i===3){B(w,4.8,5,0,2.5,-.5,ink);B(w+.5,.35,5.6,0,5,-.5,trim);B(7,3.8,.15,0,2.1,2.06,glass);for(let x of [-3.6,-1.2,1.2,3.6])B(.4,3.7,.45,x,2,2.85,trim);B(w+.6,.35,2,0,4,2.7,accent);for(let k=0;k<4;k++)B(w+.6,.13,1.6-k*.3,0,.15+k*.13,3.5-k*.15,trim)}
if(i===4){B(w,4.1,5,0,2.2,-.5,ink);B(w+.3,.25,5.3,0,4.35,-.5,accent);B(w-.5,2.7,.13,0,1.65,2.08,glass);for(let x of [-2.6,2.6]){B(1.25,2.2,.7,x,1.35,2.3,accent);B(.95,.85,.1,x,1.9,2.7,ink);B(.72,.52,.12,x,1.9,2.76,0x90d6c8);B(1.2,.14,.5,x,1.25,2.75,trim);B(.12,.2,.12,x-.25,1.4,2.9,ink)}for(let x of [-3.7,3.7])B(.15,3.6,.2,x,2.1,2.8,trim);
  sign(s.name,0,3.72,2.13,5.6,.93,shell,{background:'#ebe1f0',border:'#756589',color:'#453854'});
}
if(i===5){B(w,4,5,0,2.15,-.5,ink);const roof=mesh(bookshopRoofGeometry(w),accent,0,4.2,-.5,shell);roof.name='bookshop-roof';B(w+.9,.16,6,0,4.18,-.5,trim);for(let x of [-2,2]){window(x,2,2.7,2.8);for(let k=0;k<3;k++){B(2.5,.08,.14,x,.9+k*.8,2.3,trim);for(let j=0;j<8;j++)B(.23,.55,.15,x-1.05+j*.3,1.2+k*.8,2.36,[accent,trim,0xe38e75,0x83a9b5][j%4])}}B(1.2,2.6,.15,0,1.5,2.2,glass)}
if(i===6){
  B(w,3.8,5,0,2.05,-.5,ink);
  for(const x of [-2.7,0,2.7]){
    const roof=B(2.8,.22,5.7,x,4.1,-.5,accent);
    roof.rotation.z=-.15;
    B(1.8,.12,1.5,x,4.31,-.6,glass);
  }
  for(const x of [-2.6,2.6])window(x,2.1,2.2,2.5);
  B(1.35,2.55,.14,0,1.48,2.1,glass);
  B(1.6,.18,1,0,2.9,2.6,trim);
  for(const [j,color] of [0xe38e75,0xe3b45c,0x77b6b2].entries()){
    const x=-3.3+j*.32;
    mesh(new T.CylinderGeometry(.12,.12,1.5,6),color,x,.92,2.85,shell);
    mesh(new T.ConeGeometry(.12,.32,6),trim,x,1.83,2.85,shell);
  }
}
if(i===8){
  const concrete=0xc6cfd0, steel=0x647d8b;
  B(w,7.3,5,0,3.81,-.5,concrete);
  B(w+.22,.21,5.22,0,7.55,-.5,steel);
  B(2.65,.52,1.65,-1.9,7.86,-1.04,concrete);
  for(const y of [4.75,6.53]){
    B(w-.66,1.35,.15,0,y,2.06,steel);
    for(const x of [-2.88,-.96,.96,2.88])window(x,y,1.67,1.1,2.16);
  }
  for(const x of [-2.65,2.65])window(x,1.63,2.36,2.22);
  for(const side of [-1,1]){
    for(const y of [4.75,6.53]){
      for(const z of [-1.75,.45])B(.15,1.19,1.77,side*(w/2+.04),y,z,glass);
    }
  }
  B(5.7,1.17,.14,0,3.64,2.12,steel);
  sign(s.name,0,3.64,2.205,5.54,1.11,shell,{caption:s.company,background:'#edf1eb',border:'#7295a4',color:'#243d50'});
}
if(i===9){
  g.name='dotdo-gallery';
  B(w,3.9,5,0,2.13,-.5,0xded9c3);
  B(w+.48,.24,5.45,0,4.14,-.5,accent);
  B(w-.38,.5,4.83,0,4.45,-.55,0xa0ac8b);
  B(w,.24,.14,0,.35,2.08,accent);
  for(const [side,colors] of [[-1,[0x526eb9,0xf1c65b,0x50835e]],[1,[0x805c99,0xe889a4,0xe58949]]]){
    const x=side*2.18;
    window(x,1.82,1.6,1.68);
    B(1.25,1.21,.07,x,1.82,2.27,ink);
    B(1.05,1.01,.04,x,1.82,2.32,trim);
    for(const [index,color] of colors.entries()){
      B(.26,.26,.045,x+(index-1)*.26,1.82+(index%2)*.26,2.36,color);
    }
  }
  sign(s.name,0,3.62,2.09,4.6,.75,shell,{caption:'ギャラリー',background:'#f8f4e8',border:'#799278',color:'#3f564b'});
}
// A recessed glass door, contrasting jambs and a threshold read as an entrance.
const doorX=i===1?2:0, doorWidth=i===0||i===3?2.15:i===5?1.3:1.6;
const entry=new T.Group();entry.name='entrance-'+s.en.toLowerCase();
entry.position.set(doorX,0,2.3);shell.add(entry);
const E=(w,h,d,x,y,z,c)=>box(w,h,d,x,y,z,c,entry);
if(i===0){
  entry.userData.openPassage=true;
  for(const side of [-1,1])E(.18,2.95,.2,side*(doorWidth+.18)/2,1.59,0,trim);
  E(doorWidth+.36,.18,.2,0,2.975,0,trim);
  E(doorWidth,.08,2.6,0,.32,-1.1,0x777f80);
  doors[shopIndex]=null;
}else{
E(doorWidth+.44,2.95,.2,0,1.59,0,trim);
E(doorWidth,2.64,.12,0,1.55,.115,ink);
const leaves=[];
for(const side of [-1,1]) {
  const hinge=new T.Group();hinge.userData.dynamic=true;
  hinge.position.set(side*doorWidth/2,0,.2);entry.add(hinge);
  const center=-side*doorWidth/4;
  box(doorWidth/2,2.5,.07,center,1.55,0,trim,hinge);
  box(doorWidth/2-.12,2.32,.09,center,1.57,.01,glass,hinge);
  box(.045,.42,.075,-side*(doorWidth/2-.12),1.35,.1,accent,hinge);
  leaves.push({hinge,side});
}
let opening=0;
doors[shopIndex]={setOpen(value){opening=value;for(const {hinge,side} of leaves)hinge.rotation.y=side*value*Math.PI*.48;},read:()=>opening};
}
E(doorWidth+.6,.16,.85,0,.21,.16,trim);
E(doorWidth+.95,.16,1.05,0,.1,.26,0xb5b3a7);
E(doorWidth+.75,.18,.95,0,3.14,.27,accent);
E(.52,.1,.19,0,2.96,.4,resources.lampMaterial);
const destination=new T.Object3D();destination.position.set(0,1.5,.3);entry.add(destination);
destination.userData.floor=i===3?.7:.36;
entrances[shopIndex]=destination;
shell.traverse(o=>{if(o.isMesh){gachaBackdrop(o);o.userData.shop=shopIndex;targets.push(o)}});});
for(const x of [-6,6,18,30,42,54,66]){
  const trunk=box(.28,2.3,.28,x,1.15,1.5,0x846b50);
  const canopy=mesh(new T.IcosahedronGeometry(1.35,1),0x829766,x,2.9,1.5);
  streetFixtures.push([trunk,canopy]);
  const seat=box(1.6,.12,.55,x,.6,4,0x927454);
  const legs=[-.6,.6].map(offset=>box(.13,.6,.4,x+offset,.3,4,0x6c6b5b));
  streetFixtures.push([seat,...legs]);
}
for(let x=-10;x<96;x+=5){let h=2+Math.sin(x)*.6;gachaBackdrop(box(4,h,3,x,h/2,-15,0xc9cbd0));}
const leftPark=createPark(T,resources,{x:-24,width:16,showNoticeBoard:false});
const park=leftPark.group;scene.add(park);parks.push(leftPark);clocks.push(leftPark.clock);
for(const park of parks)park.ground.forEach(gachaBackdrop);
// Street details: utility poles, flower boxes, vending machine and distant hills.
for(let x of [-9,9,27,45,63]){box(.16,5.8,.16,x,2.9,5.1,0x827b69);box(1.1,.12,.12,x,5.5,5.1,0x827b69);if(x<63){let pts=[new T.Vector3(x,5.5,5.1),new T.Vector3(x+9,4.95,5.1),new T.Vector3(x+18,5.5,5.1)];scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x77766a})))}}
for(let x of [-3,3,15,21,33,39,51,57,69]){box(1.15,.38,.55,x,.24,2.85,0xa77e59);for(let j=0;j<5;j++){mesh(new T.IcosahedronGeometry(.19,0),0x77945e,x-.44+j*.22,.52,2.85);mesh(new T.IcosahedronGeometry(.10,0),j%2?0xe5c46f:0xc8877c,x-.44+j*.22,.68,2.85)}}
box(.95,1.85,.65,6,.95,2.5,0xb95e4b);box(.78,.8,.04,6,1.25,2.84,0xe8dfc7);for(let j=0;j<5;j++)box(.1,.24,.05,5.7+j*.15,1.35,2.88,[0x8ea69c,0xc6a15e,0xa66c5a][j%3]);box(.5,.17,.05,6,.42,2.85,0x514d43);
for(let x=-18;x<96;x+=9){let hill=mesh(new T.IcosahedronGeometry(1,1),0xc1c9c7,x,1,-20);hill.scale.set(8,4+Math.cos(x)*1.5,6)}
// Emissive lanterns provide night lighting without per-lamp real-time lights.
for(const x of [-18,-6,18,42,66,87]){
  box(.11,3.1,.11,x,1.55,4.45,0x586577);
  box(.6,.1,.12,x+.24,3.1,4.45,0x586577);
  box(.38,.26,.38,x+.5,3.02,4.45,resources.lampMaterial);
}
// Railway behind the buildings, following the same curved town geometry.
for(let x=roadStart;x<roadEnd;x+=.7){
  gachaBackdrop(box(.76,.07,2.2,x,.015,-7.5,0xb5b3ad));
  gachaBackdrop(box(.16,.08,1.75,x,.09,-7.5,0x756f65));
  for(let z of [-8.15,-6.85])gachaBackdrop(box(.78,.09,.075,x,.16,z,0x4d5964));
}
// Zebra crossings, above the road surface, between buildings.
const crossings=[6,30,54,78,90];
for(let x of crossings){for(let j=0;j<7;j++)gachaBackdrop(box(1.85,.018,.34,x,.041,4.8+j*.72,0xf8f5e9));for(let z of [4.35,9.65])gachaBackdrop(box(2.1,.08,.42,x,.07,z,0xd7bd79));}
const updateSignals=createSignals(T,scene,box,crossings);
// Bend the street as a whole, with building fronts aligned to the local tangent.
for(const o of [...scene.children]){if(o===sun||o.isLight||o.isLine)continue;if(o.isMesh&&o.geometry.parameters.width===120)continue;const x=o.position.x,z=o.position.z,a=(x-30)/R,p=bend(x);o.position.x=p.x-Math.sin(a)*z;o.position.z=p.z+Math.cos(a)*z;o.rotation.y-=a;}for(const o of scene.children.filter(o=>o.isLine)){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){let x=a.getX(i),z=a.getZ(i),p=bend(x),t=(x-30)/R;a.setXYZ(i,p.x-Math.sin(t)*z,a.getY(i),p.z+Math.cos(t)*z)}a.needsUpdate=true;}
// Batch repeated static parts within each facility; keep simple raycast volumes.
scene.updateMatrixWorld(true);
for(const parts of streetFixtures){
  const bounds=new T.Box3();
  for(const part of parts)bounds.expandByObject(part);
  for(const part of parts)part.userData.gachaBounds=bounds;
}
targets.length=0;
for(const [index,group] of groups.entries()){
  if(shops[index].kind==='park'){targets.push(...parks.find(park=>park.group===group).targets);continue;}
  const model=shops[index].model;
  const height=[7.2,4,5.8,5.5,4.6,6.1,4.6,null,8.12,4.75][model];
  const width=shops[index].width;
  const hit=new T.Mesh(new T.BoxGeometry(width+.6,height,6),new T.MeshBasicMaterial({visible:false}));
  hit.position.set(0,height/2,-.2-(model===3?hallSetback:0));hit.userData.shop=index;
  group.add(hit);targets.push(hit);
}
function batch(parent,recursive){
  const lists=new Map();
  const objects=[];
  if(recursive)parent.traverse(object=>objects.push(object));else objects.push(...parent.children);
  const inverse=new T.Matrix4().copy(parent.matrixWorld).invert();
  for(const object of objects){
    if(!object.isMesh||!object.material.isMeshStandardMaterial)continue;
    let dynamic=false;
    for(let ancestor=object;ancestor;ancestor=ancestor.parent){if(ancestor.userData.dynamic){dynamic=true;break;}}
    if(dynamic)continue;
    const key=object.geometry.uuid+'/'+object.material.uuid+'/'+object.layers.mask;
    if(!lists.has(key))lists.set(key,[]);
    lists.get(key).push(object);
  }
  for(const list of lists.values()){
    if(list.length<2)continue;
    const instances=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
    instances.layers.mask=list[0].layers.mask;
    if(list.some(object=>object.userData.gachaBounds))instances.userData.gachaBounds=list.map(object=>object.userData.gachaBounds);
    list.forEach((object,index)=>{
      instances.setMatrixAt(index,new T.Matrix4().multiplyMatrices(inverse,object.matrixWorld));
      object.removeFromParent();
    });
    parent.add(instances);
  }
}
for(const group of [...groups,park])batch(group,true);
batch(scene,false);
scene.updateMatrixWorld(true);
const streetProps=scene.children.filter(object=>(object.isMesh||object.isLine)&&!object.layers.isEnabled(GACHA_STAGE_LAYER));
return {bend,R,roadStart,roadEnd,roadLength,crossings,targets,groups,entrances,doors,updateSignals,clocks,parks,streetProps};
}
