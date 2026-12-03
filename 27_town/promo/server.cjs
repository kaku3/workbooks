// Filming controls are injected into local responses, never into published files.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {createServer}=require('../tools/serve.cjs');
const source=path.resolve(__dirname,'../src/scripts');
function createPromoServer() {
  const app=createServer();
  return http.createServer((request,response)=>{
    const pathname=new URL(request.url,'http://localhost').pathname;
    const name=pathname.split('/').at(-1);
    if(pathname.endsWith('.mjs')) {
      const docs=path.resolve(__dirname,'../../docs');
      const file=path.resolve(docs,decodeURIComponent(pathname).replace(/^\/workbooks\//,''));
      if(!file.startsWith(docs+path.sep)||!fs.existsSync(file)){response.writeHead(404).end();return;}
      response.setHeader('Content-Type','application/javascript; charset=utf-8');fs.createReadStream(file).pipe(response);return;
    }
    if(!['engine.js','movement.js','guide.js','main.js'].includes(name)||!request.url.includes('/town/scripts/')) {
      app.emit('request',request,response);return;
    }
    let code=fs.readFileSync(path.join(source,name),'utf8').replace(/\r\n/g,'\n');
    if(name==='main.js')code=code.replace('enter(index,()=>location.assign(href));',
      'enter(index,()=>window.workbooksTownPromo.destination(href));');
    if(name==='movement.js')code=code.replace('    get position()',
      '    promoPosition(value) { position=goal=value;lastInput=performance.now(); },\n    get position()');
    if(name==='guide.js')code=code.replace('    targets,','    targets,\n    promoWarp(focus) { x=focus+1.6; },');
    if(name==='engine.js') {
      code=code.replace('export function startTown(shops, ui, time, calendar) {',
        'export function startTown(shops, ui, time, calendar) {\n  let promoTrainOffset=0;');
      code=code.replace('traffic.moveTrain(reduced.matches ? 8500 : now);',
        'traffic.moveTrain(reduced.matches ? 8500 : now+promoTrainOffset);');
      code=code.replace('const fps = lowPower ? 15 : moving || entry ? 60 : 30;','const fps = 60;');
      code=code.replace('  request = requestAnimationFrame(frame);\n  return {',`
  window.workbooksTownPromo={
    position(value,warp=false){if(value!==movement.position)movement.promoPosition(value);if(warp)guide.promoWarp(value);dirty=true;},
    wave(){guide.wave(performance.now());dirty=true;},
    trainTime(value){promoTrainOffset=value-performance.now();dirty=true;},
    destination(href){window.__promoDestination=href;},
    reset(){resetEntry();window.__promoDestination=null;},
    info(){const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),
        webgl:gl.getParameter(gl.VERSION),pixelRatio:renderer.getPixelRatio()};}
  };
  request = requestAnimationFrame(frame);
  return {`);
    }
    response.setHeader('Content-Type','application/javascript; charset=utf-8');response.end(code);
  });
}
module.exports={createPromoServer};
