import {audioManager} from './audio/audio-manager.js';
import {trainAudioMix} from './audio/train-audio.js';
import {createEntranceAudio} from './audio/entrance-audio.js';
import {createGachaWorld} from './gacha-world.js';
import {createGachaBackdrop} from './gacha-backdrop.js';
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createResources} from './resources.js';
import {createTown,GACHA_STAGE_LAYER} from './town.js';
import {createTraffic} from './traffic.js';
import {createGuide} from './guide.js';
import {createMovement} from './movement.js';
// @development-start
import {createDiagnostics} from './diagnostics.js';
// @development-end
import {createLighting} from './lighting.js';
import {createEventDecorations} from './event-decorations.js';
import {createGuideSpeech} from './guide-speech.js';
import {createStreetLife} from './street-life.js';
import {createArrival} from './arrival.js';
import {createJobCardProps} from './job-card-props.js';

export function startTown(shops, ui, time, calendar, returnIndex=-1, initialPosition=null, gacha=null, arrivalOptions={}, jobCollection=null) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new T.Scene();
  scene.background = new T.Color(0xe8e5dd);
  scene.fog = new T.Fog(0xe8e5dd, 55, 115);
  const camera = new T.OrthographicCamera(-12, 12, 8, -8, .1, 180);
  const renderer = new T.WebGLRenderer({antialias: true});
  renderer.domElement.setAttribute('aria-label', '左右にドラッグして散策する街');
  renderer.domElement.setAttribute('role', 'img');
  document.body.prepend(renderer.domElement);
  const hemisphere = new T.HemisphereLight(0xffffff, 0x63718b, 2.1);
  scene.add(hemisphere);
  const sun = new T.DirectionalLight(0xfff2dd, 2.7);
  sun.position.set(-12, 20, 10);
  scene.add(sun);
  hemisphere.layers.enable(GACHA_STAGE_LAYER);
  sun.layers.enable(GACHA_STAGE_LAYER);
  const resources = createResources(T, scene);
  const town = createTown(T, scene, sun, shops, resources);
  const traffic = createTraffic(T, scene, resources, town,()=>gacha?.read()?.owned||{});
  const gachaWorld=gacha?createGachaWorld(T,scene,resources,town,gacha):{targets:[],snapshot:()=>({})};
  const streetLife=createStreetLife(T,scene,resources,town,shops);
  const lighting = createLighting(T, scene, hemisphere, sun, resources, town, shops, time.read().lighting);
  const guide = createGuide(T, scene, resources, town, camera, reduced);
  let guideStep=0;
// @development-start
  const diagnostics = createDiagnostics(renderer);
// @development-end
  const ray = new T.Raycaster();
  let lowPower = document.querySelector('#quality').getAttribute('aria-pressed')==='true';
  let width = innerWidth, height = document.documentElement.clientHeight;
  let dirty = true, last = 0, lastRender = -Infinity, request = null;
  gacha?.subscribe(()=>{dirty=true;});
  const park=town.parks.find(park=>park.group.name==='town-square');
  const parkPosition=shops.find(shop=>shop.kind==='park').x;
  const decorations=createEventDecorations(T,park,calendar,()=>{dirty=true;});
  const jobProps=jobCollection&&createJobCardProps(T,resources,park.group,()=>{dirty=true;});
  jobCollection?.subscribe(jobProps.setAvailability);
  const speech=createGuideSpeech(time,calendar,()=>{dirty=true;});
  const welcomeBubble=document.querySelector('#guide-welcome');
  const jobNotice=document.querySelector('#guide-job-notice');
  new MutationObserver(()=>{dirty=true;}).observe(jobNotice,{attributes:true,attributeFilter:['hidden']});
  let gachaCamera=null;
  function approachGacha(){
    if(entry||(gachaCamera&&gachaCamera.phase!=='out'))return Promise.resolve(false);
    cancelIdle();speech.hide();movement.jumpTo(movement.position);
    const machine=gachaWorld.machine;
    const to=machine.localToWorld(new T.Vector3(.6,1.55,4));
    const target=machine.localToWorld(new T.Vector3(0,1.3,0));
    const quaternion=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(to,target,camera.up));
    document.body.classList.add('is-entering');dirty=true;
    return new Promise(resolve=>{gachaCamera={phase:'in',start:performance.now(),from:camera.position.clone(),rotation:camera.quaternion.clone(),zoom:camera.zoom,to,quaternion,resolve};});
  }
  function leaveGacha(){
    if(!gachaCamera)return;
    gachaCamera.resolve?.(false);
    gachaCamera={phase:'out',start:performance.now(),from:camera.position.clone(),rotation:camera.quaternion.clone(),zoom:camera.zoom};
    document.body.classList.add('is-entering');dirty=true;
  }
  function getGachaModel(id){
    const source=id==='guide'?guide.model:traffic.modelForPrize(id)||gachaWorld.modelForPrize(id);
    const model=source?.clone(true),effects=[];
    // Road headlight beams belong to the street, rather than the miniature.
    model?.traverse(object=>{if(object.isMesh&&object.material?.blending===T.AdditiveBlending)effects.push(object);});
    for(const effect of effects)effect.removeFromParent();
    return model;
  }
  const gachaBackdrop=gacha&&createGachaBackdrop(T,scene,GACHA_STAGE_LAYER,town,traffic,gachaWorld,reduced);

  // Milliseconds; also adjustable by the development diagnostics.
  const idleGuide={delay:30000,target:null,lastChoice:null,spokenAt:null};
  const idleView={left:-.28,right:.44};
  let idleCameraOffset=0;
  let lastActivity=performance.now();
  function cancelIdle(){if(idleGuide.target!==null){guide.setIdleDestination(null);speech.hide();idleGuide.target=null;idleGuide.spokenAt=null;}lastActivity=performance.now();dirty=true;}
  for(const event of ['pointerdown','pointermove','wheel','keydown','click'])addEventListener(event,cancelIdle,{passive:true});
  document.addEventListener('visibilitychange',cancelIdle);
  function updateIdle(now,moving){
    if(document.hidden||moving||entry||gachaCamera||arrival.active||document.querySelector('dialog[open]')||document.querySelector('#nav.map-open')){cancelIdle();return;}
    if(idleGuide.target!==null){
      if(guide.idleArrived()&&idleGuide.spokenAt===null){
        const {x}=guide.project();
        if(x<idleView.left-.1||x>idleView.right+.1)return;
        const shop=shops[idleGuide.target];
        const lines={STATION:'あのガチャ、前からありましたっけ。いつの間に置いたんでしょうね',CAFE:'ここ、メニューにドリルが載ってるんですよ。コーヒーはどこで頼むんでしょうね',PARK:'公園だより、たまに貼り替わるんですよ。わたしも通りがかりに見てます',WORKSHOP:'一問だけでも、頭の体操になりますね。わたしも寄ってみようかな',LAB:'コードのバグから考え方を学べるそうです。虫眼鏡は要りますかね',HALL:'仕事の土台って、建物の土台みたいに大事なんですね',OFFICE:'コウカンゲンでは、いろいろな仕事を体験できるそうですよ',ARCADE:'書房のとなりに、ゲームセンターがあるんですよ',BOOKS:'本をパラパラ。気づくと時間が過ぎているんですよね'};
        let text=shop.kind==='gallery'?'ドット堂では、絵を眺めたり自分で描いたりできますよ':lines[shop.en];
        if(shop.en==='STATION'&&gacha?.read()?.owned.construction)text='駅の脇で工事が始まりましたね。何ができるんでしょう';
        if(gacha?.read()?.owned['yellow-bus']&&Math.random()<.3)text='あれ、黄色いバスなんて走ってましたっけ';
        speech.sayLine(text);idleGuide.spokenAt=now;dirty=true;
      }
      if(idleGuide.spokenAt!==null&&now-idleGuide.spokenAt>7000)cancelIdle();
      return;
    }
    if(now-lastActivity<idleGuide.delay)return;
    const candidates=shops.map((shop,index)=>({shop,index,point:town.groups[index].localToWorld(new T.Vector3(0,1.5,3)).project(camera)}))
      .filter(({point})=>point.z>=-1&&point.z<=1&&Math.abs(point.x)<.9&&point.y>-.8&&point.y<.6);
    const chosen=candidates.find(candidate=>candidate.index!==idleGuide.lastChoice)||candidates[0];
    if(!chosen)return;
    idleGuide.target=idleGuide.lastChoice=chosen.index;idleGuide.spokenAt=null;
    speech.hide();guide.setIdleDestination(chosen.shop.x);dirty=true;
  }
  let lastMinute = '', lastTimeSource = '';
  let currentTime=time.read();
  const frustum = new T.Frustum(), projection = new T.Matrix4();
  const actorBounds = new T.Sphere(new T.Vector3(),1.7);
  function visible(point) { actorBounds.center.copy(point); return frustum.intersectsSphere(actorBounds); }
  function updateTime(sample) {
    currentTime=sample;guide.setDate(sample.date);
    lighting.setTarget(sample.lighting);
    const minute = sample.date.toISOString().slice(0,16);
    if (minute !== lastMinute || sample.source !== lastTimeSource) {
      for (const clock of town.clocks) clock.setTime(sample.date);
      lastMinute = minute; lastTimeSource = sample.source; dirty = true;
    }
  }
  updateTime(time.read()); time.subscribe(updateTime);

  function pick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2), camera);
    const hit = ray.intersectObjects([...(jobProps?.targets||[]),...gachaWorld.targets,...guide.targets,...town.targets])[0];
    if (!hit) return;
    if(hit.object.userData.jobCard){
      if(!document.querySelector('dialog[open]')&&!entry&&!gachaCamera&&!arrival.active)void jobCollection.claim(hit.object.userData.jobCard);
    }
    else if(hit.object.userData.action==='gacha')ui.openGacha();
    else if (hit.object.userData.action === 'park-board') ui.openParkBoard();
    else if (hit.object.userData.shop !== undefined) movement.goTo(shops[hit.object.userData.shop].x);
    else { guide.wave(performance.now()); speech.talk(); dirty = true; }
  }
  const movement = createMovement(Math.max(...shops.map(shop=>shop.x)), renderer.domElement, ui.fixedPlate, pick);
  const welcomeOptions={guide,station:{entrance:town.entrances[0],door:town.doors[0]},prepareAudio:()=>audioManager.startPlayback(),
    onArrive(){audioManager.setMusicReady(true);},
    onDone(){audioManager.setMusicReady(true);dirty=true;guide.wave(performance.now());speech.talk();}};
  const arrival=createArrival({...welcomeOptions,...arrivalOptions,reduced,date:time.read().date});
  audioManager.onPlaybackBlocked(()=>arrival.waitForSound());
  const fade=document.createElement('div');fade.id='town-fade';fade.hidden=true;
  fade.setAttribute('aria-hidden','true');document.body.append(fade);
  const entranceAudio=createEntranceAudio(audioManager);
  let entry = null,handledShopEntrance=false;
  function resetEntry({keepFade=false}={}) {
    entranceAudio.stop(!!entry&&!keepFade);
    audioManager.stopEffects('guide-steps');
    entry=null;camera.zoom=1;
    for(const door of town.doors)door?.setOpen(0);
    guide.cancelEntry();fade.hidden=!keepFade;fade.style.opacity=keepFade?'1':'0';
    document.body.classList.toggle('is-entering',keepFade);
    renderer.domElement.setAttribute('aria-label','左右にドラッグして散策する街');
    dirty=true;
  }
  function enter(index,open) {
    arrival.finish();
    cancelIdle();
    if(entry)return;
    gachaCamera?.resolve?.(false);gachaCamera=null;document.body.classList.remove('is-entering');
    if(!town.entrances[index]){open();return;}
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
    if(reduced.matches){open();return;}
    movement.goTo(shops[index].x);
    entry={index,open,phase:'approach',elapsed:0,doorElapsed:0,fadeElapsed:0};
    handledShopEntrance=false;entranceAudio.start('enter',!!town.doors[index]);
    town.doors[index]?.setOpen(.02);fade.hidden=false;fade.style.opacity='0';
    document.body.classList.add('is-entering');
    renderer.domElement.setAttribute('aria-label',`${shops[index].name}の入口へ移動しています`);
    dirty=true;
  }
  addEventListener('pageshow',event=>{if(event.persisted)resetEntry();});
  addEventListener('keydown',event=>{
    if(entry&&event.key==='Escape'){event.preventDefault();resetEntry();}
    if(gachaCamera?.phase==='in'&&event.key==='Escape'){event.preventDefault();leaveGacha();}
  });

  function resize() {
    width = innerWidth; height = document.documentElement.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? .85 : width < 650 ? 1.15 : 1.5));
    renderer.setSize(width, height);
    ui.measureRibbon(); dirty = true;
  }
  addEventListener('resize', resize);
  const quality = document.querySelector('#quality');
  function updateQuality() {
    quality.setAttribute('aria-pressed', String(lowPower));
    resize();
  }
  addEventListener('town-quality',event=>{lowPower=event.detail;updateQuality();});
  updateQuality();
  if(Number.isFinite(initialPosition))movement.jumpTo(initialPosition);
  if(returnIndex>=0&&town.entrances[returnIndex]) {
    movement.jumpTo(shops[returnIndex].x);
    if(!reduced.matches) {
      entry={index:returnIndex,phase:'exit',elapsed:0,doorElapsed:0,fadeElapsed:0};
      town.doors[returnIndex]?.setOpen(1);entranceAudio.start('exit',!!town.doors[returnIndex]);
      guide.exit(town.entrances[returnIndex],shops[returnIndex].x);
      document.body.classList.add('is-entering');
      renderer.domElement.setAttribute('aria-label',`${shops[returnIndex].name}のドアから街へ出ています`);
    }
  }
  document.fonts?.ready.then(() => { ui.measureRibbon(); dirty = true; });
  reduced.addEventListener('change', () => { dirty = true; });

  function anchorGuideBubble(bubble, point){
    const gap=14,margin=12,bubbleWidth=bubble.offsetWidth,bubbleHeight=bubble.offsetHeight;
    const left=Math.max(margin,Math.min(width-bubbleWidth-margin,point.x-bubbleWidth/2));
    const above=point.y-bubbleHeight-gap;
    const below=above<margin&&point.y+gap+bubbleHeight<=height-margin;
    const top=below?point.y+gap:Math.max(margin,above);
    bubble.style.left=left+'px';
    bubble.style.top=top+'px';
    bubble.style.setProperty('--tail-x',Math.max(22,Math.min(bubbleWidth-22,point.x-left))+'px');
    bubble.toggleAttribute('data-below',below);
  }

  function frame(now) {
    request = null;
    if (document.hidden) return;
    request = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000 || .016);
    last = now;
    const moving = movement.update(dt, now);
    if(moving)jobNotice.toggleAttribute('data-travelling',true);
    else if(jobNotice.hasAttribute('data-travelling'))dirty=true;
    if(arrival.active&&(moving||movement.goal!==0))arrival.finish();
    ui.update(movement.position, moving);
    const soundFocus=town.bend(movement.position),soundMachine=gachaWorld.machine?.position;
    if(soundMachine)audioManager.setDistance(Math.hypot(soundFocus.x-soundMachine.x,soundFocus.z-soundMachine.z));
    updateIdle(now,moving);
    if(gachaCamera?.phase==='hold'&&document.querySelector('#gacha[open]'))return;
    if(entry&&reduced.matches){const open=entry.open;resetEntry();open?.();}
    if (reduced.matches && !dirty && !moving && idleGuide.target===null&&!idleCameraOffset&&!gachaCamera&&!arrival.active) return;
    const fps = lowPower ? 15 : moving || entry || gachaCamera ? 60 : 30;
    if (!dirty && now - lastRender < 1000 / fps - 1) return;
    const renderDt = Math.min(.15, (now - lastRender) / 1000 || .016);
    const arrivalTrain=arrival.update(renderDt);
    lastRender = now;
    const focus = movement.position, angle = (focus - 30) / town.R, point = town.bend(focus);
    const mobile = width < 650, distance = mobile ? 24 : 19;
    camera.position.set(point.x - Math.sin(angle) * distance + Math.cos(angle) * 8,
      (mobile ? 9 : 8)+16*arrival.cameraLift, point.z + Math.cos(angle) * distance + Math.sin(angle) * 8);
    camera.lookAt(point.x, -1, point.z);
    const half = mobile ? 11 : 8.5, aspect = width / height;
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half;
    camera.zoom=1;
    if(entry?.phase==='exit') {
      entry.elapsed+=renderDt*1000;
      const progress=Math.min(1,entry.elapsed/2100),blend=progress*progress*(3-2*progress);
      const door=town.entrances[entry.index].getWorldPosition(new T.Vector3());
      const close=door.clone().add(new T.Vector3(-Math.sin(angle)*4.4+Math.cos(angle)*.4,.35,Math.cos(angle)*4.4+Math.sin(angle)*.4));
      camera.position.lerpVectors(close,camera.position.clone(),blend);
      camera.lookAt(door.clone().lerp(new T.Vector3(point.x,-1,point.z),blend));
      camera.zoom=1+(Math.min(mobile?3.8:3.2,2*half*aspect/3.2)-1)*(1-blend);
      // The guide clears the porch at 460ms; only then close the leaves.
      const closing=Math.max(0,Math.min(1,(entry.elapsed-550)/550));
      town.doors[entry.index]?.setOpen(1-closing*closing*(3-2*closing));
    } else if(entry) {
      entry.doorElapsed+=renderDt;
      const opening=Math.min(1,entry.doorElapsed/.4);
      const closing=Math.min(1,entry.fadeElapsed/400);
      town.doors[entry.index]?.setOpen(entry.phase==='fade'?1-closing*closing*(3-2*closing):opening*opening*(3-2*opening));
      if(entry.phase==='approach'&&Math.abs(focus-shops[entry.index].x)<.04&&!moving&&guide.readyForEntry(focus)) {
        entry.phase='zoom';
        audioManager.stopEffects('guide-steps');
        guide.enter(town.entrances[entry.index]);
        entry.from=camera.position.clone();
        entry.fromLook=new T.Vector3(point.x,-1,point.z);
        entry.door=town.entrances[entry.index].getWorldPosition(new T.Vector3());
        const angle=(shops[entry.index].x-30)/town.R;
        entry.to=entry.door.clone().add(new T.Vector3(-Math.sin(angle)*4.4+Math.cos(angle)*.4,.35,Math.cos(angle)*4.4+Math.sin(angle)*.4));
      }
      if(entry.phase!=='approach') {
        entry.elapsed+=renderDt*1000;
        const progress=Math.min(1,entry.elapsed/850),blend=progress*progress*(3-2*progress);
        camera.position.lerpVectors(entry.from,entry.to,blend);
        camera.lookAt(new T.Vector3().lerpVectors(entry.fromLook,entry.door,blend));
        const targetZoom=Math.min(mobile?3.8:3.2,2*half*aspect/3.2);
        camera.zoom=1+(targetZoom-1)*blend;
      }
    }

    if(gachaCamera){
      const state=gachaCamera,leaving=state.phase==='out';
      const raw=state.phase==='hold'||reduced.matches?1:Math.min(1,(now-state.start)/(leaving?500:900));
      const blend=raw*raw*(3-2*raw),to=leaving?camera.position.clone():state.to,rotation=leaving?camera.quaternion.clone():state.quaternion;
      const zoom=leaving?1:Math.min(2*half/3.2,2*half*aspect/2.2);
      camera.position.lerpVectors(state.from,to,blend);camera.quaternion.slerpQuaternions(state.rotation,rotation,blend);camera.zoom=state.zoom+(zoom-state.zoom)*blend;
      if(raw===1&&state.phase!=='hold'){
        document.body.classList.remove('is-entering');
        if(leaving)gachaCamera=null;
        else{state.phase='hold';state.resolve(true);state.resolve=null;}
      }
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if(moving||entry||gachaCamera||arrival.active)idleCameraOffset=0;
    else if(idleGuide.target!==null||idleCameraOffset){
      let targetOffset=0;
      if(idleGuide.target!==null){
        const {x}=guide.project();
        const safeX=Math.max(idleView.left,Math.min(idleView.right,x));
        targetOffset=(x-safeX)*half*aspect;
      }
      idleCameraOffset+=(targetOffset-idleCameraOffset)*(reduced.matches?1:1-Math.exp(-renderDt*8));
      if(Math.abs(targetOffset-idleCameraOffset)<.01)idleCameraOffset=targetOffset;
      camera.translateX(idleCameraOffset);
      camera.updateMatrixWorld();
    }
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const atmosphere = lighting.update(renderDt,reduced.matches);
    guide.setLighting(atmosphere.night);
    decorations.update({night:atmosphere.night});
    const animationTime = reduced.matches ? 0 : now;
    town.updateSignals(animationTime);
    traffic.moveActors(animationTime,atmosphere,visible,{focus,reduced:reduced.matches});
    traffic.moveTrain(reduced.matches ? 8500 : now,arrivalTrain);
    const trainSound=traffic.trainSound(soundFocus),trainMix=trainAudioMix(trainSound.distance,trainSound.speed,reduced.matches);
    audioManager.setAmbient('train',trainMix.gain,trainMix.rate);
    if(!arrival.active||arrival.walking){
      const step=guide.update(renderDt, now, focus, moving, speech.snapshot().visible);
      if(step&&!gachaCamera&&(!entry||entry.phase==='approach')&&!document.querySelector('dialog[open]')){
        void audioManager.effect(guideStep++%2?'footstep_b':'footstep_a',{
          group:'guide-steps',gain:step==='dash'?.48:.58,rate:step==='dash'?1.18:1
        });
      }
    }
    if(entry?.phase==='exit'&&entry.elapsed>=2100)resetEntry();
    if(entry?.phase==='zoom'&&entry.elapsed>=850&&guide.entered)entry.phase='fade';
    if(entry)entranceAudio.update({phase:entry.phase,progress:guide.snapshot().entryProgress??0,closing:entry.phase==='exit'?Math.max(0,Math.min(1,(entry.elapsed-550)/550)):0});
    if(entry?.phase==='fade') {
      entry.fadeElapsed+=renderDt*1000;
      fade.style.opacity=String(Math.min(1,entry.fadeElapsed/350));
    }
    const guidePoint=guide.project();
    const guideScreen={x:(guidePoint.x+1)*width/2,y:(1-guidePoint.y)*height/2,z:guidePoint.z};
    if(welcomeBubble.open)anchorGuideBubble(welcomeBubble,guideScreen);
    if(!moving){
      if(!jobNotice.hidden){
        const inView=guideScreen.z>=-1&&guideScreen.z<=1&&guideScreen.x>12&&guideScreen.x<width-12&&guideScreen.y>150&&guideScreen.y<height-48;
        if(inView)anchorGuideBubble(jobNotice,guideScreen);
        else if(jobNotice.hasAttribute('data-anchored')){jobNotice.style.left='';jobNotice.style.top='';}
        jobNotice.toggleAttribute('data-anchored',inView);
      }
      // Reveal after projecting against the settled camera.
      jobNotice.removeAttribute('data-travelling');
    }
    speech.update({travelling:moving||!!entry||!!gachaCamera||arrival.active,events:decorations.snapshot().active.map(id=>id.split(':')[0]),
      point:guideScreen,width,height});
    jobProps?.update(now,!lowPower&&!reduced.matches&&Math.abs(focus-parkPosition)<12);
    for (const park of town.parks) park.update(animationTime,{date:currentTime.date,force:currentTime.source==='debug',inView:visible});
    streetLife.update(animationTime,{date:currentTime.date,force:currentTime.source==='debug',inView:visible});
    renderer.render(scene, camera);
    // Hold the opaque fade through navigation, including a slow destination load.
    if(entry?.fadeElapsed>=550) {
      const open=entry.open;handledShopEntrance=shops[entry.index].kind==='books'&&!!town.doors[entry.index];resetEntry({keepFade:true});open();
      if(document.querySelector('dialog[open]'))resetEntry();
    }
// @development-start
    diagnostics.frame(now);
// @development-end
    dirty = false;
  }

  document.addEventListener('visibilitychange', () => {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
    last = performance.now(); lastRender = last;
    dirty = true;
    if (!document.hidden) request = requestAnimationFrame(frame);
  });
// @development-start
  if (diagnostics.enabled) {
    window.workbooksTownDebug = {
      metrics: diagnostics.metrics,
      state: () => ({position: movement.position, goal: movement.goal, guide: guide.snapshot(), speech:speech.snapshot(), lowPower,arrival:arrival.snapshot(),entranceAudio:entranceAudio.snapshot(),
        entry:entry?{index:entry.index,phase:entry.phase,progress:Math.min(1,entry.elapsed/850),door:town.doors[entry.index].read(),fade:Number(fade.style.opacity)}:null,zoom:camera.zoom,
        entrances:town.entrances.map(door=>door?door.getWorldPosition(new T.Vector3()).project(camera).toArray():null),
        doors:town.doors.map(door=>door?.read()??null),
        camera: camera.position.toArray(), hidden: document.hidden, scheduled: request !== null,
        resources:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},
        time:{date:time.read().date.toISOString(),source:time.read().source},lighting:lighting.snapshot(),
        clocks:town.clocks.map(clock=>clock.snapshot()),population:traffic.population(),parks:town.parks.map(park=>park.life()),
        gacha:{...gachaWorld.snapshot(),camera:gachaCamera?.phase??null,scene:gacha?.presentationSnapshot()},idle:idleGuide,traffic:traffic.snapshot(),streetLife:streetLife.snapshot(),
        calendar:{status:calendar.read().status,active:calendar.read().active.map(item=>item.id),upcoming:calendar.read().upcoming.map(item=>item.id),decorations:decorations.snapshot()}}),
      projectShop: index => {
        const point = town.groups[index].localToWorld(new T.Vector3(0, 2, 2.5)).project(camera);
        return {x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2};
      },
      projectParkBoard: () => {
        const board=town.parks.find(park=>park.group.name==='town-square').targets[0];
        const point=board.getWorldPosition(new T.Vector3()).project(camera);
        return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};
      },
      projectJobCard: kind => {
        const target=jobProps?.targets.find(object=>object.userData.jobCard===kind);
        if(!target)return null;
        const point=target.getWorldPosition(new T.Vector3()).project(camera);
        return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};
      },
      projectGuide: () => {const point=guide.project(1);return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};},
      projectGacha: () => {const point=gachaWorld.project(camera);return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};},
      visitVehicle:id=>{traffic.requestAppearance(id);dirty=true;},
      setTime: time.setPreview,
      reloadCalendar: calendar.reload,
      setIdleDelay: value=>{idleGuide.delay=Math.max(0,Number(value)||30000);cancelIdle();},
      goTo: index=>{cancelIdle();if(shops[index])movement.goTo(shops[index].x);}
    };
  }
// @development-end
  request = requestAnimationFrame(frame);
  function goToPosition(position){arrival.finish();cancelIdle();if(!entry)movement.goTo(position);}
  return {beginArrival(){const completion=arrival.start();if(entry?.phase==='exit')audioManager.startPlayback().then(ready=>{if(ready&&entry?.phase==='exit')entranceAudio.start('exit',!!town.doors[entry.index]);});return completion;},approachGacha,leaveGacha,getGachaModel,gachaBackdrop,visitVehicle:id=>{arrival.finish();cancelIdle();traffic.requestAppearance(id);dirty=true;},goTo:index=>{if(shops[index])goToPosition(shops[index].x);},goToPosition,enter,
    takeShopEntranceSound(){const handled=handledShopEntrance;handledShopEntrance=false;return handled;},
    getPosition:()=>movement.position,restorePosition:position=>{resetEntry();movement.jumpTo(position);}};
}
