const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {createServer}=require('../tools/serve.cjs');
(async()=>{
  const server=createServer({development:false});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try {
    browser=await puppeteer.launch({executablePath:process.env.TOWN_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,pipe:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    const base=`http://127.0.0.1:${server.address().port}/workbooks/`;
    await page.setViewport({width:800,height:700});await page.setRequestInterception(true);
    page.on('request',request=>{
      if(request.url()===base+'rarity-preview')return request.respond({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="town/town.css"><body><div class="gacha-stage" id="preview" style="position:relative;width:760px;height:640px"></div></body>'});
      return request.url().startsWith(base)||request.url().includes('three@')?request.continue():request.abort();
    });
    await page.goto(base+'rarity-preview');
    await page.evaluate(async()=>{
      const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
      const {createGachaStage}=await import('./town/scripts/gacha-stage.js');
      const street=new T.Scene();street.background=new T.Color(0xdfd5bf);
      const light=new T.HemisphereLight(0xffffff,0x908677,3);street.add(light);
      const station=new T.Group();station.name='station-gacha';
      const preview=document.getElementById('preview');
      window.machineBehindPreview={};
      window.rarityStage=createGachaStage(preview,{
        layer:0,view:()=>station,
        render(renderer,camera,display){
          const phase=preview.dataset.phase;
          if(phase==='discovery'||phase==='result'){
            window.machineBehindPreview[phase]=display?.getObjectByName('old-capsule-machine')?.visible===true;
          }
          if(display)street.add(display);
          renderer.render(street,camera);
          display?.removeFromParent();
        }
      });
      rarityStage.setVisible(true);
      window.rarityModel=()=>new T.Mesh(new T.BoxGeometry(.5,.8,.5),new T.MeshStandardMaterial({color:0xbcb096}));
    });
    const snapshots=[];
    for(const [id,tier] of [['construction','N'],['blue-truck','R'],['cat','SR'],['guide','SSR']]){
      await page.evaluate(id=>{window.rarityDone=false;rarityStage.play(rarityModel(),{id,first:true}).then(()=>rarityDone=true);},id);
      await page.waitForSelector('.gacha-stage[data-phase=capsule]');await page.click('.gacha-open-capsule');
      await page.waitForSelector('.gacha-stage[data-phase=discovery]');
      const snapshot=await page.evaluate(()=>{const snapshot=rarityStage.snapshot();if(snapshot.rarity!=='SSR')document.querySelector('.gacha-skip').click();return snapshot;});assert.equal(snapshot.rarity,tier);snapshots.push(snapshot);
      if(tier==='SSR'){
        await new Promise(resolve=>setTimeout(resolve,600));
        await page.screenshot({path:path.join(os.tmpdir(),'town-gacha-ssr.png')});
      }
      if(tier==='SSR')await page.$eval('.gacha-skip',button=>button.click());
      await page.waitForFunction(()=>rarityDone);
      assert.equal(await page.$eval('#preview',node=>node.dataset.phase),'result');
    }
    for(let i=1;i<snapshots.length;i++){assert(snapshots[i].sparkles>snapshots[i-1].sparkles);assert(snapshots[i].discoveryDuration>snapshots[i-1].discoveryDuration);}
    assert.deepEqual(await page.evaluate(()=>window.machineBehindPreview),{discovery:true,result:true});
    const client=await page.target().createCDPSession();
    await client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await page.evaluate(async()=>{await rarityStage.play(rarityModel(),{id:'guide',first:false});});
    assert.equal(await page.$eval('#preview',node=>node.dataset.phase),'result');
    assert.match(await page.$eval('.gacha-new-badge',node=>node.textContent),/SSR/);
    assert.deepEqual(errors,[]);await page.evaluate(()=>rarityStage.dispose());
    console.log('PASS: all four 3D rarity effects, increasing particles/duration, skip during reveal, reduced motion, published modules');
  } finally {if(browser)await browser.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
