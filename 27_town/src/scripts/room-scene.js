// Room prototype: eye-level interior, gentle scroll-driven gaze, TOWN palette.
// ?room=off restores the original page for comparison.
export async function mountRoomScene({profile='atelier'}={}){
 if(new URLSearchParams(location.search).get('room')==='off'||document.querySelector('.workbook-room'))return;
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const cafe=profile==='cafe',scene=new T.Scene();
 const background=cafe?0xb99c80:0xc4cec0;
 scene.background=new T.Color(background);scene.fog=new T.Fog(background,22,45);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
 const host=document.createElement('div');host.className='workbook-room';host.setAttribute('aria-hidden','true');host.inert=true;
 host.append(renderer.domElement);document.body.prepend(host);
 renderer.domElement.setAttribute('aria-hidden','true');
 const style=document.createElement('style');style.textContent=`
 body.has-workbook-room{isolation:isolate;background:#e6e7dc}
 .workbook-room{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;opacity:0;animation:workbook-room-in .8s ease forwards}
 .workbook-room canvas{display:block;width:100%;height:100%}
 body.has-workbook-room>header,body.has-workbook-room .guide-topbar{background:#f8f6edef;border-bottom:1px solid #d0d6c9}
 body.has-workbook-room .site-bg{background:transparent}
 body.has-workbook-room .game{background:#f8f6eef0;border-color:#becab6;box-shadow:0 16px 60px #2d40341a}
 body.has-workbook-room #inlineRecords .record-card{background:rgba(255,253,248,.92)}
 body.has-workbook-room[data-drill=shiten] .hero-card,body.has-workbook-room[data-drill=shiten] .progress-strip,body.has-workbook-room[data-drill=shiten] .practice-panel,body.has-workbook-room[data-drill=shiten] .mode-switch{background:#fbf8f0f2}
 body.has-workbook-room .site-footer{background:#f8f6edef;padding-left:20px;padding-right:20px}
 @keyframes workbook-room-in{to{opacity:1}}
 @media(max-width:650px){.workbook-room{opacity:.65;animation:none}body.has-workbook-room .game{background:#f8f6eef7}}
 @media(prefers-reduced-motion:reduce){.workbook-room{opacity:1;animation:none}}
 `;document.head.append(style);document.body.classList.add('has-workbook-room');
 document.body.dataset.room=profile;
 const camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.1,80);
 camera.position.set(0,2.65,6.25);camera.lookAt(0,2.15,-5);
 const cameraLook=new T.Vector3();
 scene.add(new T.HemisphereLight(cafe?0xffecd4:0xfff8e9,cafe?0x806047:0x74846f,2.4));
 scene.add(new T.AmbientLight(0xfff5df,.65));
 const sun=new T.DirectionalLight(0xffe1aa,3.0);sun.position.set(-6,10,-2);sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-11,right:11,top:10,bottom:-10,near:1,far:30});sun.shadow.bias=-.0005;sun.shadow.normalBias=.04;sun.shadow.radius=4;scene.add(sun);
 const materialCache=new Map();
 function material(color,options={}){const key=color+JSON.stringify(options);if(!materialCache.has(key))materialCache.set(key,new T.MeshStandardMaterial({color,roughness:.95,flatShading:true,...options}));return materialCache.get(key);}
 function mesh(geometry,color,x,y,z,parent=scene,options={}){const node=new T.Mesh(geometry,material(color,options));node.position.set(x,y,z);node.castShadow=true;node.receiveShadow=true;parent.add(node);return node;}
 const box=(w,h,d,c,x,y,z,p=scene)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z,p);
 const cylinder=(r1,r2,h,c,x,y,z,p=scene)=>mesh(new T.CylinderGeometry(r1,r2,h,12),c,x,y,z,p);
 function plant(x,y,z,size=1){
  const group=new T.Group();group.position.set(x,y,z);group.scale.setScalar(size);scene.add(group);
  cylinder(.29,.21,.45,0xb8896b,0,.225,0,group);cylinder(.3,.3,.07,0xc99d79,0,.46,0,group);
  cylinder(.025,.035,.85,0x718067,0,.8,0,group);
  for(const [dx,dy,dz,scale] of [[-.2,1.1,0,.32],[.2,1.3,.04,.34],[0,1.6,0,.3],[.02,1,-.19,.25]]){
   const leaf=mesh(new T.DodecahedronGeometry(scale,0),dy>1.2?0x748c70:0x546f59,dx,dy,dz,group);leaf.scale.set(1,.65,.65);
  }
  return group;
 }
 function mug(x,y,z,parent=scene){
  cylinder(.19,.15,.28,cafe?0xeee8d4:0xb6c5b0,x,y+.14,z,parent);
  cylinder(.157,.157,.012,0x5a4130,x,y+.285,z,parent);
  const handle=mesh(new T.TorusGeometry(.105,.033,5,10),0xe7e2ce,x+.21,y+.14,z,parent);return handle;
 }
 function table(x,z,r=1){
  cylinder(r,r,.14,cafe?0x95613e:0xa88861,x,1.22,z);cylinder(.12,.15,1.2,cafe?0x44382f:0x635b4b,x,.6,z);cylinder(.52,.52,.08,cafe?0x554438:0x766a55,x,.06,z);
 }
 function chair(x,z,rotation=0){
  const group=new T.Group();group.position.set(x,0,z);group.rotation.y=rotation;scene.add(group);
  box(.8,.12,.75,cafe?0x79513b:0x7b8c76,0,.72,0,group);box(.8,.6,.1,cafe?0x79513b:0x7b8c76,0,1.05,-.35,group);
  for(const dx of [-.29,.29])for(const dz of [-.27,.27])box(.07,.7,.07,0x756958,dx,.35,dz,group);
 }
 // The camera is inside the room: walls and ceiling continue past the frame.
 box(19,.22,15,cafe?0x855f43:0xbaa98b,0,-.13,0);
 for(let i=0;i<18;i++)box(1,.015,15,cafe?(i%3===0?0xa77b52:0x98704c):(i%3===0?0xc5b399:0xc0ae91),-8.5+i,.002,0);
 box(19,5.8,.22,cafe?0xe4d0b0:0xdfe3d4,0,2.8,-6.8);
 box(.22,5.8,13.7,cafe?0xc2a381:0xacbca7,-9.4,2.8,0);
 box(.22,5.8,15,cafe?0xc2a381:0xcbd6c1,9.4,2.8,0);
 const ceiling=box(19,.16,15,cafe?0xd8c2a3:0xeeeadd,0,5.75,0);ceiling.castShadow=false;
 box(19,5.8,.22,0xe4dfce,0,2.8,7.4);
 box(19,.18,.14,0xa9a38a,0,.08,-6.6);
 // Atelier windows; the cafe instead has a broad storefront and entrance.
 if(!cafe)for(const wx of [-6.1,6.1]){
  box(3.8,3.5,.12,0x8d9c8e,wx,3.4,-6.62);
  box(3.5,3.2,.09,0xbcd1c8,wx,3.4,-6.51);
  for(const xx of [-.86,.86])box(1.62,1.44,.04,0xd6e3d3,wx+xx,4.2,-6.43);
  box(.08,3.25,.1,0xf4edd8,wx,3.4,-6.36);box(3.5,.08,.1,0xf4edd8,wx,3.4,-6.36);
  box(4,.14,.58,0xf0e6ce,wx,1.65,-6.35);
  // Low-poly exterior greenery, visible through the lower panes.
  for(let i=0;i<4;i++)mesh(new T.IcosahedronGeometry(.6,0),i%2?0x9eb591:0xadc39f,wx-1.2+i*.8,2.25,-6.38);
 }
 if(cafe){
  // Dark wooden shopfront: large display glass, narrow entrance, high transom.
  const wood=0x694b35;
  box(6.1,4.8,.16,wood,-6.15,2.5,-6.6);
  box(5.75,4.45,.05,0xdce2dc,-6.15,2.5,-6.49);
  box(.12,4.5,.14,wood,-7.65,2.5,-6.38);box(5.8,.1,.14,wood,-6.15,4.15,-6.38);
  box(.13,4.5,.14,wood,-8.96,2.5,-6.38);box(.13,4.5,.14,wood,-3.34,2.5,-6.38);
  box(5.8,.16,.36,wood,-6.15,.35,-6.3);
  box(.05,.42,.1,0xb29a6c,-7.9,1.8,-6.25);
  // Shop awning visible through the top of the window.
  for(let i=0;i<9;i++)box(.63,.32,.08,i%2?0xeee0bf:0x8c5e43,-8.65+i*.63,4.52,-6.4);
  box(3.9,.16,.12,wood,-5.5,1.05,-6.38);
  // Timber wainscot and visible ceiling beams make this a public shop interior.
  box(.1,1.25,13.5,0x805a40,-9.22,.62,0);box(.1,1.25,14.5,0x805a40,9.22,.62,0);
  for(const z of [-4,1,5])box(18.5,.22,.18,0x7b573e,0,5.5,z);
  for(const x of [-6,6]){
   cylinder(.018,.018,.65,0x4f4034,x,5.15,-2.6);
   cylinder(.16,.5,.38,0x9c6c43,x,4.65,-2.6);
   cylinder(.37,.37,.035,0xffe2a0,x,4.45,-2.6);
   const light=new T.PointLight(0xffd19b,.65,5);light.position.set(x,4.4,-2.6);scene.add(light);
  }
 }
 // Window light patches on the floor.
 for(let i=0;i<3;i++){
  const patch=mesh(new T.PlaneGeometry(2.3,3.5),0xffedbd,-5.7+i*3.2,.025,-2.8,scene,{transparent:true,opacity:.2,depthWrite:false});patch.rotation.x=-Math.PI/2;patch.rotation.z=-.3;patch.castShadow=false;
 }
 const papers=new T.Group();scene.add(papers);
 const steam=new T.Group();scene.add(steam);
 const birds=new T.Group();scene.add(birds);
 let lamp;
 if(!cafe){
  // A wide work table, pencils, paper trays, shelving and a warm task lamp.
  box(8,.2,2.3,0xb29470,-2.2,1.5,3.9);
  for(const dx of [-5.7,1.3])for(const dz of [3.05,4.75])box(.14,1.45,.14,0x6e7968,dx,.72,dz);
  chair(-3.8,5.4,Math.PI);chair(.2,5.4,Math.PI);
  // Keep the changing paper stack outside the central exercise surface.
  box(1.4,.1,1.25,0x9b9e83,-6.9,1.35,3.6);
  for(const x of [-7.45,-6.35])for(const z of [3.12,4.08])box(.07,1.3,.07,0x7c8c72,x,.65,z);
  for(let i=0;i<5;i++){const sheet=box(1.15,.022,.8,0xf8f1da,-2.4,1.64+i*.024,3.9,papers);sheet.rotation.y=(i%2?1:-1)*.045;sheet.visible=i===0;}
  box(1.6,.1,1.05,0x758d80,-.4,1.65,3.8);box(1.35,.02,.85,0xe6e9d7,-.4,1.72,3.8);
  cylinder(.21,.2,.42,0xc7bba1,1,1.82,4.1);
  for(let i=0;i<4;i++){const pencil=cylinder(.018,.018,.7,[0x8b6756,0x75826a,0xc8ab69,0xbcc5ac][i],.93+i*.05,2.1,4.1);pencil.rotation.z=(i-2)*.08;}
  cylinder(.32,.35,.08,0x637865,-5.8,1.64,4.25);box(.08,.9,.08,0x637865,-5.8,2.09,4.25);
  cylinder(.18,.42,.33,0x7b947d,-5.8,2.67,4.25);
  lamp=new T.PointLight(0xffd59a,.65,3);lamp.position.set(-5.8,2.5,4.25);scene.add(lamp);
  box(2.4,3.1,.9,0xb5a88b,7.7,1.55,-5.7);
  for(const y of [.5,1.6,2.7]){box(2.5,.1,1,0x8b8d71,7.7,y,-5.7);for(let i=0;i<6;i++)box(.2,.52+(i%3)*.08,.55,[0x78948b,0xbba078,0xe5dec4][i%3],6.85+i*.31,y+.32,-5.7);}
  plant(-7.7,0,3.9,1.65);plant(6.2,0,3.5,2.0);plant(7.8,3.2,-5.6,.65);
  // Muted paper pinned to the back wall.
  for(let i=0;i<3;i++)box(.9,1.15,.035,[0xc4b88e,0x9eae96,0xe8ddbe][i],-1.2+i*1.1,3.8,-6.6);
 }else{
  // Customer tables in front of the storefront, brown bentwood-style chairs.
  for(const [x,z] of [[-6,-2.8],[6.6,1.3]]){table(x,z,1.15);chair(x-.7,z+1.3,Math.PI);chair(x+.8,z-1.1,0);mug(x-.25,1.3,z);}
  table(-2.9,3.8,1.1);mug(-2.8,1.3,3.6);
  // A slatted walnut counter and espresso machine stay visible at screen right.
  box(4.3,1.45,1.6,0x80573b,6.7,.73,-4.8);box(4.7,.18,1.85,0x573e2d,6.7,1.54,-4.8);
  for(let i=0;i<12;i++)box(.045,1.25,.035,0xa07850,4.75+i*.35,.75,-3.98);
  box(1.35,.78,.8,0xa9a69b,6.4,2,-4.8);box(1.13,.43,.09,0x51453b,6.4,2.04,-4.36);
  for(const x of [6.1,6.7]){cylinder(.1,.1,.1,0x615345,x,1.78,-4.3);box(.27,.025,.15,0xb9b2a2,x,1.72,-4.2);}
  for(let i=0;i<3;i++)mug(4.95+i*.46,1.64,-4.7);
  box(2.8,.1,.6,0x80573b,6.7,3.1,-6.35);
  for(let i=0;i<4;i++)cylinder(.15,.13,.28,0xf1e4c9,5.7+i*.58,3.28,-6.25);
  plant(-8,0,4.8,1.1);plant(8.3,1.64,-4.8,.6);
  // A framed chalk menu replaces the second residential-style window.
  box(2.7,2.3,.12,0x66472f,7.1,4.3,-6.56);
  const menuCanvas=document.createElement('canvas');menuCanvas.width=512;menuCanvas.height=416;
  const ink=menuCanvas.getContext('2d');ink.fillStyle='#343a31';ink.fillRect(0,0,512,416);ink.fillStyle='#f0e4cd';ink.textAlign='center';
  ink.font='30px Georgia';ink.fillText('COFFEE & BAKE',256,70);ink.fillRect(65,96,382,2);
  ink.font='24px Georgia';for(const [i,text] of ['COFFEE','CAFE LATTE','TEA','TODAY’S CAKE'].entries())ink.fillText(text,256,155+i*62);
  const menuTexture=new T.CanvasTexture(menuCanvas);menuTexture.colorSpace=T.SRGBColorSpace;
  const menuMaterial=new T.MeshStandardMaterial({map:menuTexture,roughness:1});materialCache.set('cafe-menu',menuMaterial);
  const menu=new T.Mesh(new T.PlaneGeometry(2.48,2.08),menuMaterial);menu.position.set(7.1,4.3,-6.48);scene.add(menu);
  for(let i=0;i<3;i++){const puff=mesh(new T.SphereGeometry(.1,8,5),0xfff4de,-2.8,1.7+i*.24,3.6,steam,{transparent:true,opacity:.2,depthWrite:false});puff.scale.set(.6,1.7,.6);puff.castShadow=false;}
  for(let i=0;i<2;i++){const wing=box(.22,.035,.07,0x7e9181,i*.18,0,0,birds);wing.rotation.z=i?-.22:.22;}birds.position.set(5.5,4.1,-6.24);birds.visible=false;
 }
 let frame=0,last=0,started=performance.now(),progressAt=-10000,progress=0,disposed=false;
 let scrollTarget=0,scrollView=0;
 function updateScroll(){scrollTarget=Math.max(0,Math.min(1,scrollY/Math.max(innerHeight,document.documentElement.scrollHeight-innerHeight)));}
 const resized=()=>{
  const width=innerWidth,height=innerHeight,aspect=width/height;
  camera.aspect=aspect;camera.fov=width<=650?68:60;camera.updateProjectionMatrix();renderer.setSize(width,height,false);updateScroll();draw(performance.now(),true);
 };
 function draw(now,force=false){
  if(disposed)return;
  const time=(now-started)/1000;
  if(force||now-last>50){
   // Only the viewing direction changes: no camera travel, zoom or head bob.
   // Total travel is 3.6 degrees horizontally and about 1.8 vertically.
   scrollView=reduced.matches ? .5 : scrollView+(scrollTarget-scrollView)*.12;
   const yaw=(scrollView-.5)*T.MathUtils.degToRad(3.6);
   cameraLook.set(Math.sin(yaw)*11,2.15-(scrollView-.5)*.35,6.25-Math.cos(yaw)*11);
   camera.lookAt(cameraLook);
   if(!reduced.matches){
    steam.children.forEach((puff,i)=>{const phase=(time*.22+i/3)%1;puff.position.y=1.6+phase*.85;puff.position.x=-2.8+Math.sin(time*.5+i)*.045;puff.material.opacity=.18*Math.sin(phase*Math.PI);});
    if(lamp)lamp.intensity=.65+Math.sin(time*.35)*.04;
    const since=(now-progressAt)/1000;birds.visible=cafe&&since<5&&since>=0;birds.position.x=5.6+since*.5;birds.position.y=4.15+Math.sin(since*2)*.06;
    papers.children.forEach((sheet,i)=>{sheet.position.y=1.64+i*.024+(i===progress%5 ? .18*Math.pow(1-Math.min(1,Math.max(0,since)),2) : 0);});
   }
   renderer.render(scene,camera);last=now;
  }
  if(!force&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);
 }
 function animate(){cancelAnimationFrame(frame);draw(performance.now(),true);if(!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);}
 function nextQuestion(){progress++;progressAt=performance.now();papers.children.forEach((sheet,i)=>{sheet.visible=i<=progress%5;});animate();}
 const visibility=()=>{if(document.hidden)cancelAnimationFrame(frame);else animate();};
 const pagehide=()=>cancelAnimationFrame(frame);
 addEventListener('resize',resized);addEventListener('scroll',updateScroll,{passive:true});addEventListener('workbook:room-question',nextQuestion);addEventListener('pagehide',pagehide);addEventListener('pageshow',animate);document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',animate);
 resized();animate();
 if(new URLSearchParams(location.search).get('debug')==='1')window.workbookRoomDebug={profile,renderer,scene,camera,snapshot:()=>({profile,progress,reduced:reduced.matches,visible:!document.hidden,objects:scene.children.length,scrollTarget,scrollView,cameraPosition:camera.position.toArray(),cameraRotation:camera.rotation.toArray().slice(0,3)}),dispose};
 function dispose(){
  disposed=true;cancelAnimationFrame(frame);renderer.dispose();scene.traverse(node=>node.geometry?.dispose());for(const value of materialCache.values()){value.map?.dispose();value.dispose();}host.remove();style.remove();document.body.classList.remove('has-workbook-room');
  removeEventListener('resize',resized);removeEventListener('scroll',updateScroll);removeEventListener('workbook:room-question',nextQuestion);removeEventListener('pagehide',pagehide);removeEventListener('pageshow',animate);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',animate);
 }
 return {dispose};
}
