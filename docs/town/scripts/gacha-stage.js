import {audioManager} from './audio/audio-manager.js';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createResources} from './resources.js';
import {createCapsuleMachine,createCapsule} from './gacha-models.js';
import {PRIZES,rarityOf} from './prize-catalog.js';

const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function createGachaStage(host,backdrop){
  const display=new T.Group(),foreground=new T.Group();
  display.add(foreground);
  const stationView=backdrop.view();
  let view=stationView;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.setAttribute('role','img');
  host.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(35,1,.05,120);
  camera.layers.set(backdrop.layer);
  const shadeScene=new T.Scene(),shadeCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  shadeCamera.position.z=1;
  const shade=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.68,depthTest:false,depthWrite:false}));
  shadeScene.add(shade);
  const prizeScene=new T.Scene(),fill=new T.HemisphereLight(0xfff8ea,0x8d9bb5,2.3),key=new T.DirectionalLight(0xffecd1,2.4);
  key.position.set(4,7,8);
  fill.layers.set(backdrop.layer);key.layers.set(backdrop.layer);prizeScene.add(fill,key);
  const lamp=new T.PointLight(0xffe8b8,3,6);lamp.position.set(-.5,2.5,2.5);foreground.add(lamp);
  const resources=createResources(T,display),machine=createCapsuleMachine(T,resources);display.add(machine.group);
  const capsule=createCapsule(T,resources,0xb96850,.26);foreground.add(capsule.group);
  capsule.top.children[0].material=capsule.top.children[0].material.clone();
  let model=null,modelScale=1,phase='ready',started=0,openingAt=0,visible=false,request=null,lastRender=0,resolvePlay=null;
  let drag=null,rotation=-.35,lastAnimation=0,isFirst=false,discoveryAt=0,previewId=null;
  const modelSize=new T.Vector3();
  let rarity=rarityOf('N'),rank=0,sounding=false,acquired=false;
  let effectCount=0,effectDuration=0;
  function acquireSound(){if(!sounding||acquired)return;acquired=true;audioManager.effect(rank>0?'rare_get':'item_get');}
  const halo=new T.Mesh(new T.RingGeometry(.66,.7,40),new T.MeshBasicMaterial({color:0xe5b957,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}));halo.visible=false;foreground.add(halo);
  const sparkles=Array.from({length:40},(_,i)=>{const mesh=new T.Mesh(new T.OctahedronGeometry(.035,0),new T.MeshBasicMaterial({color:i%2?0xfff3be:0xe7b954,transparent:true,opacity:0,depthWrite:false}));mesh.visible=false;foreground.add(mesh);return mesh;});
  const useStageLayer=object=>object.layers.set(backdrop.layer);
  display.traverse(useStageLayer);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const caption=document.createElement('p');caption.className='gacha-scene-caption';caption.setAttribute('role','status');
  const openButton=document.createElement('button');openButton.type='button';openButton.className='gacha-open-capsule';openButton.textContent='カプセルを開ける';openButton.hidden=true;
  const skip=document.createElement('button');skip.type='button';skip.className='gacha-skip';skip.textContent='演出をスキップ';skip.hidden=true;
  const newBadge=document.createElement('div');newBadge.className='gacha-new-badge';newBadge.textContent='はじめてのミニチュア！';newBadge.hidden=true;
  host.append(caption,openButton,skip,newBadge);
  const target=new T.Vector3(),normalTarget=new T.Vector3(0,1.28,0),closeTarget=new T.Vector3(.25,.8,1.25);
  const normalCamera=new T.Vector3(4.4,3.4,5.4),closeCamera=new T.Vector3(2,2.05,3.9);
  function setPhase(value,text){if(sounding&&value!==phase){const sound={turning:'gacha_turn',drop:'capsule_drop',opening:'capsule_open'}[value];if(sound)audioManager.effect(sound);}phase=value;host.dataset.phase=value;caption.textContent=text;}
  function fit(){const rect=host.getBoundingClientRect();if(rect.width<1||rect.height<1)return;renderer.setSize(rect.width,rect.height);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();paint(performance.now());}
  const observer=new ResizeObserver(fit);observer.observe(host);
  function clearModel(){model?.removeFromParent();model=null;}
  function setRarity(id){
    rarity=rarityOf(PRIZES.find(prize=>prize.id===id)?.rarity);rank=['N','R','SR','SSR'].indexOf(rarity.id);
    host.dataset.rarity=rarity.id;host.style.setProperty('--rarity-color',rarity.color);
    host.toggleAttribute('data-first',isFirst);
    const effectColor=isFirst&&rank===0?'#edc36c':rarity.color;
    effectCount=Math.max(rarity.sparkles,isFirst?10:0);effectDuration=Math.max(rarity.duration,isFirst?900:0);
    host.style.setProperty('--gacha-effect-color',effectColor);host.style.setProperty('--gacha-effect-duration',`${effectDuration}ms`);
    halo.material.color.set(effectColor);
    sparkles.forEach((sparkle,index)=>sparkle.material.color.set(index%3===0?'#fff6dd':effectColor));
    capsule.top.children[0].material.color.set(rarity.color);
    newBadge.textContent=`${rarity.id}${isFirst?' · はじめてのミニチュア！':' · ミニチュアを獲得！'}`;
  }
  function reset(){
    sounding=false;finish();clearModel();capsule.group.visible=false;capsule.top.position.set(0,0,0);capsule.top.rotation.set(0,0,0);capsule.bottom.position.set(0,0,0);
    view=stationView;
    renderer.domElement.setAttribute('aria-label','駅前のカプセルガチャの3D表示');
    isFirst=false;previewId=null;newBadge.hidden=true;halo.visible=false;for(const sparkle of sparkles)sparkle.visible=false;lamp.intensity=3;machine.group.visible=true;
    delete host.dataset.rarity;
    host.removeAttribute('data-first');
    machine.group.rotation.set(0,0,0);machine.crank.rotation.z=0;machine.flap.rotation.x=0;
    openButton.hidden=true;skip.hidden=true;setPhase('ready','コインを入れて、ハンドルをひとまわし。');paint(performance.now());
  }
  function installModel(object){
    clearModel();if(!object)throw new Error('景品のモデルを読み込めませんでした。');
    // These are clones of the town's actual models; shared geometry is never disposed here.
    object.visible=true;object.position.set(0,0,0);object.rotation.set(0,0,0);
    object.traverse(useStageLayer);
    const bounds=new T.Box3().setFromObject(object),center=bounds.getCenter(new T.Vector3());
    bounds.getSize(modelSize);
    modelScale=.95/Math.max(modelSize.y,modelSize.x*.62,modelSize.z*.62,.01);
    const pivot=new T.Group();pivot.add(object);object.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
    model=pivot;model.position.set(.3,.23,1.55);model.scale.setScalar(.001);model.visible=false;rotation=-.35;foreground.add(model);
  }
  function reveal(){
    if(!resolvePlay)return;
    capsule.group.visible=false;
    model.visible=true;model.scale.setScalar(modelScale);model.position.y=.03;acquireSound();
    halo.visible=false;for(const sparkle of sparkles)sparkle.visible=false;lamp.intensity=3;newBadge.hidden=!(isFirst||rank>0);
    openButton.hidden=true;skip.hidden=true;setPhase('result',isFirst?'はじめてのミニチュアを手に入れた！':'これ、持っているやつだ…。');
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
        if((isFirst||rank>0)&&!reduced.matches){
          discoveryAt=now;newBadge.hidden=false;halo.visible=true;
          sparkles.forEach((sparkle,index)=>sparkle.visible=index<effectCount);
          setPhase('discovery',`${rarity.id}！${isFirst?' はじめてのミニチュア！':' ミニチュアを獲得！'}`);
        }
        else reveal();
      }
    }
    if(phase==='discovery'){
      const p=Math.min(1,(now-discoveryAt)/effectDuration),pulse=Math.sin(p*Math.PI);
      halo.position.set(.3,.95,1.25);halo.scale.setScalar(.7+p*(.7+rank*.3));halo.material.opacity=pulse*(.3+rank*.2);
      lamp.intensity=3+pulse*(.3+rank*.6);model.scale.setScalar(modelScale*(1+pulse*(.025+rank*.025)));
      sparkles.forEach((sparkle,index)=>{const a=index/effectCount*Math.PI*2+p*rank*.4,radius=.3+p*(.5+rank*.22);sparkle.position.set(.3+Math.cos(a)*radius,.9+Math.sin(a)*radius*(index%2?.7:1),1.6+Math.sin(a*2)*rank*.08);sparkle.scale.setScalar(.75+rank*.3);sparkle.material.opacity=pulse;sparkle.rotation.set(p*3,index,p*4);});
      if(p>=1)reveal();
    }
    if(model?.visible&&!reduced.matches&&!drag&&['result','collection','discovery'].includes(phase))rotation+=dt*.85;
    if(model?.visible)model.rotation.y=rotation;
    target.copy(normalTarget).lerp(closeTarget,close);
    camera.position.copy(normalCamera).lerp(closeCamera,close);
    if(phase==='result')target.y-=.33;
    // Keep the whole machine visible in a narrow portrait stage.
    camera.position.z+=Math.max(0,1-camera.aspect)*1.5;
    if(phase==='collection'&&model){
      const width=Math.hypot(modelSize.x,modelSize.z),height=modelSize.y;
      const distance=Math.max(1.7,width*1.9/Math.min(1,camera.aspect),height*2.45);
      target.set(0,height*.52,0);
      camera.position.set(distance*.34,target.y+Math.max(.65,distance*.35),distance);
    }
    display.position.copy(view.position);display.quaternion.copy(view.quaternion);
    display.localToWorld(camera.position);display.localToWorld(target);
    camera.lookAt(target);halo.quaternion.copy(display.quaternion).invert().multiply(camera.quaternion);
    const highlight=phase==='result'||phase==='discovery';
    foreground.visible=!highlight;
    try{backdrop.render(renderer,camera,display,target,view,now);}
    finally{foreground.visible=true;}
    if(highlight){
      // Shade the machine and street, then draw the prize in front of them.
      machine.group.visible=false;prizeScene.add(display);renderer.autoClear=false;
      try{
        renderer.render(shadeScene,shadeCamera);
        renderer.clearDepth();renderer.render(prizeScene,camera);
      }finally{display.removeFromParent();machine.group.visible=true;renderer.autoClear=true;}
    }
  }
  function frame(now){
    request=null;if(!visible||document.hidden)return;request=requestAnimationFrame(frame);
    const drawing=['turning','drop','opening','discovery'].includes(phase);
    if((reduced.matches&&!drawing)||now-lastRender<1000/(drawing||model?.visible?30:15))return;
    lastRender=now;paint(now);
  }
  function setVisible(value){if(!value)sounding=false;visible=value;host.hidden=!value;if(request!==null)cancelAnimationFrame(request);request=null;if(value&&!document.hidden){fit();request=requestAnimationFrame(frame);}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){finish();if(request!==null)cancelAnimationFrame(request);request=null;}else if(visible)setVisible(true);});
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();finish();setVisible(false);});
  reset();
  return {reset,setVisible,finish,
    play(object,{first=false,id=null}={}){reset();installModel(object);isFirst=first;setRarity(id);started=performance.now();sounding=true;acquired=false;setPhase('turning','がちゃ、がちゃ。少しかたいハンドル。');skip.hidden=false;
      const promise=new Promise(resolve=>{resolvePlay=resolve;});if(reduced.matches)reveal();return promise;},
    showResult(object,entry){reset();installModel(object);isFirst=!!entry.first;setRarity(entry.id);resolvePlay=()=>{};reveal();},
    preview(object,prize){
      reset();previewId=prize?.id??null;
      if(object){
        view=backdrop.view(prize);machine.group.visible=false;lamp.intensity=0;
        installModel(object);model.position.set(0,0,0);model.scale.setScalar(1);model.visible=true;
        renderer.domElement.setAttribute('aria-label',`${prize.name}の3D表示`);
      }
      setPhase('collection',object?`${prize.name}。ドラッグでも向きを変えられます。`:'入手したモデルを選ぶと、ここで眺められます。');paint(performance.now());
    },
    snapshot:()=>({phase,hasModel:!!model?.visible,crank:machine.crank.rotation.z,rotation,first:isFirst,previewId,location:view.name,rarity:rarity.id,sparkles:effectCount,discoveryDuration:effectDuration}),
    dispose(){finish();setVisible(false);observer.disconnect();shade.geometry.dispose();shade.material.dispose();capsule.top.children[0].material.dispose();renderer.dispose();}
  };
}
