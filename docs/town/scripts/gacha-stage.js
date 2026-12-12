import {audioManager} from './audio/audio-manager.js';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createResources} from './resources.js';
import {createCapsuleMachine,createCapsule} from './gacha-models.js';
import {PRIZES,rarityOf} from './prize-catalog.js';

const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function createGachaStage(host){
  const scene=new T.Scene();scene.background=new T.Color(0xded4bc);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','古いカプセルガチャの3D模型');
  host.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(35,1,.1,40);
  scene.add(new T.HemisphereLight(0xfff5dc,0x756e60,2.4));
  const lamp=new T.DirectionalLight(0xffe8b8,3);lamp.position.set(-3,6,4);scene.add(lamp);
  const resources=createResources(T,scene),machine=createCapsuleMachine(T,resources);scene.add(machine.group);
  const floor=resources.mesh(new T.PlaneGeometry(30,30),0xc9bd9f,0,-.01,0);floor.rotation.x=-Math.PI/2;
  const shadow=new T.Mesh(new T.CircleGeometry(.9,32),new T.MeshBasicMaterial({color:0x514c3c,transparent:true,opacity:.14,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.005,.1);shadow.scale.set(1,.7,1);scene.add(shadow);
  const capsule=createCapsule(T,resources,0xb96850,.26);scene.add(capsule.group);
  capsule.top.children[0].material=capsule.top.children[0].material.clone();
  let model=null,modelScale=1,phase='ready',started=0,openingAt=0,visible=false,request=null,lastRender=0,resolvePlay=null;
  let drag=null,rotation=-.35,lastAnimation=0,isFirst=false,discoveryAt=0,previewId=null;
  let rarity=rarityOf('N'),rank=0,sounding=false,acquired=false;
  function acquireSound(){if(!sounding||acquired)return;acquired=true;audioManager.effect(rank>0?'rare_get':'item_get');}
  const halo=new T.Mesh(new T.RingGeometry(.66,.7,40),new T.MeshBasicMaterial({color:0xe5b957,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));halo.visible=false;scene.add(halo);
  const sparkles=Array.from({length:40},(_,i)=>{const mesh=new T.Mesh(new T.OctahedronGeometry(.035,0),new T.MeshBasicMaterial({color:i%2?0xfff3be:0xe7b954,transparent:true,opacity:0,depthWrite:false}));mesh.visible=false;scene.add(mesh);return mesh;});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const caption=document.createElement('p');caption.className='gacha-scene-caption';caption.setAttribute('role','status');
  const openButton=document.createElement('button');openButton.type='button';openButton.className='gacha-open-capsule';openButton.textContent='カプセルを開ける';openButton.hidden=true;
  const skip=document.createElement('button');skip.type='button';skip.className='gacha-skip';skip.textContent='演出をスキップ';skip.hidden=true;
  const newBadge=document.createElement('div');newBadge.className='gacha-new-badge';newBadge.textContent='はじめてのミニチュア！';newBadge.hidden=true;
  host.append(caption,openButton,skip,newBadge);
  const target=new T.Vector3(),normalTarget=new T.Vector3(0,1.28,0),closeTarget=new T.Vector3(.25,.8,1.25);
  const normalCamera=new T.Vector3(3.1,2.65,6.8),closeCamera=new T.Vector3(2.1,1.8,4.1);
  function setPhase(value,text){if(sounding&&value!==phase){const sound={turning:'gacha_turn',drop:'capsule_drop',opening:'capsule_open'}[value];if(sound)audioManager.effect(sound);}phase=value;host.dataset.phase=value;caption.textContent=text;}
  function fit(){const rect=host.getBoundingClientRect();if(rect.width<1||rect.height<1)return;renderer.setSize(rect.width,rect.height);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();paint(performance.now());}
  const observer=new ResizeObserver(fit);observer.observe(host);
  function clearModel(){model?.removeFromParent();model=null;}
  function setRarity(id){
    rarity=rarityOf(PRIZES.find(prize=>prize.id===id)?.rarity);rank=['N','R','SR','SSR'].indexOf(rarity.id);
    host.dataset.rarity=rarity.id;host.style.setProperty('--rarity-color',rarity.color);
    halo.material.color.set(rarity.color);
    sparkles.forEach((sparkle,index)=>sparkle.material.color.set(index%3===0?'#fff6dd':rarity.color));
    capsule.top.children[0].material.color.set(rarity.color);
    newBadge.textContent=`${rarity.id}${isFirst?' · はじめてのミニチュア！':' · ミニチュアを獲得！'}`;
  }
  function reset(){
    sounding=false;finish();clearModel();capsule.group.visible=false;capsule.top.position.set(0,0,0);capsule.top.rotation.set(0,0,0);capsule.bottom.position.set(0,0,0);
    isFirst=false;previewId=null;newBadge.hidden=true;halo.visible=false;for(const sparkle of sparkles)sparkle.visible=false;lamp.intensity=3;machine.group.visible=true;
    delete host.dataset.rarity;
    machine.group.rotation.set(0,0,0);machine.crank.rotation.z=0;machine.flap.rotation.x=0;
    openButton.hidden=true;skip.hidden=true;setPhase('ready','コインを入れて、ハンドルをひとまわし。');paint(performance.now());
  }
  function installModel(object){
    clearModel();if(!object)throw new Error('景品のモデルを読み込めませんでした。');
    // These are clones of the town's actual models; shared geometry is never disposed here.
    object.visible=true;object.position.set(0,0,0);object.rotation.set(0,0,0);
    const bounds=new T.Box3().setFromObject(object),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    modelScale=.95/Math.max(size.y,size.x*.62,size.z*.62,.01);
    const pivot=new T.Group();pivot.add(object);object.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
    model=pivot;model.position.set(.3,.23,1.55);model.scale.setScalar(.001);model.visible=false;rotation=-.35;scene.add(model);
  }
  function reveal(){
    if(!resolvePlay)return;
    capsule.group.visible=true;capsule.group.position.set(.3,.27,1.55);capsule.group.rotation.set(0,0,0);
    capsule.top.position.set(-.55,-.06,.16);capsule.top.rotation.z=-2;capsule.bottom.position.y=-.05;
    machine.group.rotation.z=0;machine.crank.rotation.z=-Math.PI*2;machine.flap.rotation.x=0;
    model.visible=true;model.scale.setScalar(modelScale);model.position.y=.36;acquireSound();
    halo.visible=false;for(const sparkle of sparkles)sparkle.visible=false;lamp.intensity=3;newBadge.hidden=!(isFirst||rank>0);
    openButton.hidden=true;skip.hidden=true;setPhase('result',isFirst?'はじめてのミニチュアを手に入れた！':'これ、持ってるやつだ……。モデルを眺めてみよう。');
    const resolve=resolvePlay;resolvePlay=null;resolve();paint(performance.now());
  }
  function finish(){if(resolvePlay)reveal();}
  function openCapsule(){if(phase!=='capsule')return;openingAt=performance.now();openButton.hidden=true;setPhase('opening','ぱかっ。中に入っていたのは……');if(reduced.matches)reveal();}
  openButton.onclick=openCapsule;skip.onclick=finish;
  renderer.domElement.addEventListener('click',()=>{if(!drag?.moved)openCapsule();});
  renderer.domElement.addEventListener('pointerdown',event=>{drag={x:event.clientX,start:rotation,moved:false};renderer.domElement.setPointerCapture(event.pointerId);});
  renderer.domElement.addEventListener('pointermove',event=>{if(!drag||!['result','collection'].includes(phase))return;drag.moved=drag.moved||Math.abs(event.clientX-drag.x)>5;rotation=drag.start+(event.clientX-drag.x)*.015;paint(performance.now());});
  renderer.domElement.addEventListener('pointerup',()=>{if(drag)setTimeout(()=>{drag=null;},0);});
  renderer.domElement.addEventListener('pointercancel',()=>{drag=null;});
  function paint(now){
    const dt=lastAnimation?Math.min(.1,(now-lastAnimation)/1000):0;lastAnimation=now;
    const seconds=(now-started)/1000;
    let close=phase==='result'||phase==='opening'||phase==='capsule'||phase==='discovery'?1:phase==='drop'?ease((seconds-1)/1.1):0;
    if(phase==='turning'){
      const p=ease(seconds/1.05);machine.crank.rotation.z=-Math.PI*2*p;
      machine.group.rotation.z=Math.sin(seconds*37)*.009*Math.sin(p*Math.PI);
      if(seconds>=1.05){setPhase('drop','ころん。ひとつ、出てきました。');capsule.group.visible=true;}
    }
    if(phase==='drop'){
      const p=Math.min(1,(seconds-1.05)/1.05);
      machine.group.rotation.z=0;machine.flap.rotation.x=-Math.sin(p*Math.PI)*.7;
      capsule.group.position.set(.3*p,.27+(1-p)*.23+Math.abs(Math.sin(p*Math.PI*2))*(1-p)*.16,.6+ease(p)*.95);
      capsule.group.rotation.z=-p*Math.PI*2;
      if(p>=1){setPhase('capsule','カプセルを開けてみよう。');openButton.hidden=false;}
    }
    if(phase==='opening'){
      const p=ease((now-openingAt)/850);
      capsule.top.position.set(-.55*p,Math.sin(p*Math.PI)*.7-.06*p,.16*p);capsule.top.rotation.z=-2*p;capsule.bottom.position.y=-.05*p;
      model.visible=true;model.scale.setScalar(Math.max(.001,modelScale*p));model.position.y=.23+.13*p;
      if(p>=1){
        acquireSound();
        if((isFirst||rank>0)&&!reduced.matches){discoveryAt=now;newBadge.hidden=false;halo.visible=true;sparkles.forEach((sparkle,index)=>sparkle.visible=index<rarity.sparkles);setPhase('discovery',`${rarity.id}！${isFirst?' はじめてのミニチュア！':' ミニチュアを獲得！'}`);}
        else reveal();
      }
    }
    if(phase==='discovery'){
      const p=Math.min(1,(now-discoveryAt)/rarity.duration),pulse=Math.sin(p*Math.PI);
      halo.position.set(.3,.95,1.25);halo.scale.setScalar(.7+p*(.7+rank*.3));halo.material.opacity=pulse*(.3+rank*.2);
      lamp.intensity=3+pulse*(.3+rank*.6);model.scale.setScalar(modelScale*(1+pulse*(.025+rank*.025)));
      sparkles.forEach((sparkle,index)=>{const a=index/rarity.sparkles*Math.PI*2+p*rank*.4,radius=.3+p*(.45+rank*.22);sparkle.position.set(.3+Math.cos(a)*radius,.9+Math.sin(a)*radius*(index%2?.7:1),1.6+Math.sin(a*2)*rank*.08);sparkle.scale.setScalar(.6+rank*.3);sparkle.material.opacity=pulse;sparkle.rotation.set(p*3,index,p*4);});
      if(p>=1)reveal();
    }
    if(model?.visible&&!reduced.matches&&!drag&&['result','collection','discovery'].includes(phase))rotation+=dt*.85;
    if(model?.visible)model.rotation.y=rotation;
    target.copy(normalTarget).lerp(closeTarget,close);
    camera.position.copy(normalCamera).lerp(closeCamera,close);
    // Keep the whole machine visible in a narrow portrait stage.
    camera.position.z+=Math.max(0,1-camera.aspect)*1.5;
    if(phase==='collection'){target.set(0,.62,0);camera.position.set(2.4,1.8,4.2+Math.max(0,1-camera.aspect));}
    camera.lookAt(target);halo.quaternion.copy(camera.quaternion);renderer.render(scene,camera);
  }
  function frame(now){request=null;if(!visible||document.hidden)return;request=requestAnimationFrame(frame);const animating=['turning','drop','opening','discovery'].includes(phase)||(!reduced.matches&&model?.visible&&['result','collection'].includes(phase));if(!animating||now-lastRender<1000/30)return;lastRender=now;paint(now);}
  function setVisible(value){if(!value)sounding=false;visible=value;host.hidden=!value;if(request!==null)cancelAnimationFrame(request);request=null;if(value&&!document.hidden){fit();request=requestAnimationFrame(frame);}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){finish();if(request!==null)cancelAnimationFrame(request);request=null;}else if(visible)setVisible(true);});
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();finish();setVisible(false);});
  reset();
  return {reset,setVisible,finish,
    play(object,{first=false,id=null}={}){reset();installModel(object);isFirst=first;setRarity(id);started=performance.now();sounding=true;acquired=false;setPhase('turning','がちゃ、がちゃ。少しかたいハンドル。');skip.hidden=false;
      const promise=new Promise(resolve=>{resolvePlay=resolve;});if(reduced.matches)reveal();return promise;},
    showResult(object,entry){reset();installModel(object);isFirst=!!entry.first;setRarity(entry.id);resolvePlay=()=>{};reveal();},
    preview(object,{id=null,name=''}={}){
      reset();machine.group.visible=false;previewId=id;
      if(object){installModel(object);model.position.set(0,.03,0);model.scale.setScalar(modelScale*1.2);model.visible=true;}
      setPhase('collection',object?`${name}。ドラッグでも向きを変えられます。`:'入手したモデルを選ぶと、ここで眺められます。');paint(performance.now());
    },
    snapshot:()=>({phase,hasModel:!!model?.visible,crank:machine.crank.rotation.z,rotation,first:isFirst,previewId,rarity:rarity.id,sparkles:rarity.sparkles,discoveryDuration:rarity.duration}),
    dispose(){finish();setVisible(false);observer.disconnect();capsule.top.children[0].material.dispose();renderer.dispose();}
  };
}
