import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {createResources} from './resources.js';
import {createTown} from './town.js';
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

export function startTown(shops, ui, time, calendar) {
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
  const resources = createResources(T, scene);
  const town = createTown(T, scene, sun, shops, resources);
  const traffic = createTraffic(T, scene, resources, town);
  const streetLife=createStreetLife(T,scene,resources,town,shops);
  const lighting = createLighting(T, scene, hemisphere, sun, resources, town, shops, time.read().lighting);
  const guide = createGuide(T, scene, resources, town, camera, reduced);
// @development-start
  const diagnostics = createDiagnostics(renderer);
// @development-end
  const ray = new T.Raycaster();
  let lowPower = new URLSearchParams(location.search).get('quality') === 'low';
  let width = innerWidth, height = document.documentElement.clientHeight;
  let dirty = true, last = 0, lastRender = -Infinity, request = null;
  const decorations=createEventDecorations(T,town.parks.find(park=>park.group.name==='town-square'),calendar,()=>{dirty=true;});
  const speech=createGuideSpeech(time,calendar,()=>{dirty=true;});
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
    const hit = ray.intersectObjects([...guide.targets, ...town.targets])[0];
    if (!hit) return;
    if (hit.object.userData.action === 'park-board') ui.openParkBoard();
    else if (hit.object.userData.shop !== undefined) movement.goTo(hit.object.userData.shop);
    else { guide.wave(performance.now()); speech.talk(); dirty = true; }
  }
  const movement = createMovement(shops.length, renderer.domElement, ui.fixedPlate, pick);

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
  quality.onclick = () => { lowPower = !lowPower; updateQuality(); };
  updateQuality();
  document.fonts?.ready.then(() => { ui.measureRibbon(); dirty = true; });
  reduced.addEventListener('change', () => { dirty = true; });

  function frame(now) {
    request = null;
    if (document.hidden) return;
    request = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000 || .016);
    last = now;
    const moving = movement.update(dt, now);
    ui.update(movement.position, moving);
    if (reduced.matches && !dirty && !moving) return;
    const fps = lowPower ? 15 : moving ? 60 : 30;
    if (!dirty && now - lastRender < 1000 / fps - 1) return;
    const renderDt = Math.min(.15, (now - lastRender) / 1000 || .016);
    lastRender = now;
    const focus = movement.position, angle = (focus - 30) / town.R, point = town.bend(focus);
    const mobile = width < 650, distance = mobile ? 24 : 19;
    camera.position.set(point.x - Math.sin(angle) * distance + Math.cos(angle) * 8,
      mobile ? 9 : 8, point.z + Math.cos(angle) * distance + Math.sin(angle) * 8);
    camera.lookAt(point.x, -1, point.z);
    const half = mobile ? 11 : 8.5, aspect = width / height;
    camera.left = -half * aspect; camera.right = half * aspect;
    camera.top = half; camera.bottom = -half;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const atmosphere = lighting.update(renderDt,reduced.matches);
    guide.setLighting(atmosphere.night);
    decorations.update({night:atmosphere.night});
    const animationTime = reduced.matches ? 0 : now;
    town.updateSignals(animationTime);
    traffic.moveActors(animationTime,atmosphere,visible);
    traffic.moveTrain(reduced.matches ? 8500 : now);
    guide.update(renderDt, now, focus, moving, speech.snapshot().visible);
    const guidePoint=guide.project();
    speech.update({travelling:moving,events:decorations.snapshot().active.map(id=>id.split(':')[0]),
      point:{x:(guidePoint.x+1)*width/2,y:(1-guidePoint.y)*height/2,z:guidePoint.z},width,height});
    for (const park of town.parks) park.update(animationTime,{date:currentTime.date,force:currentTime.source==='debug',inView:visible});
    streetLife.update(animationTime,{date:currentTime.date,force:currentTime.source==='debug',inView:visible});
    renderer.render(scene, camera);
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
      state: () => ({position: movement.position, goal: movement.goal, guide: guide.snapshot(), speech:speech.snapshot(), lowPower,
        camera: camera.position.toArray(), hidden: document.hidden, scheduled: request !== null,
        resources:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},
        time:{date:time.read().date.toISOString(),source:time.read().source},lighting:lighting.snapshot(),
        clocks:town.clocks.map(clock=>clock.snapshot()),population:traffic.population(),parks:town.parks.map(park=>park.life()),
        traffic:traffic.snapshot(),streetLife:streetLife.snapshot(),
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
      projectGuide: () => {const point=guide.project(1);return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};},
      setTime: time.setPreview,
      reloadCalendar: calendar.reload,
      goTo: movement.goTo
    };
  }
// @development-end
  request = requestAnimationFrame(frame);
  return {goTo: movement.goTo};
}
