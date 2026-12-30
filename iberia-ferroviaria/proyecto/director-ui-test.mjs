// Exercise the published files with real pointer/keyboard input on both layouts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {chromium} from 'playwright';

const root=path.resolve('..');
const out=process.env.GAME_QA_OUT;
if(out)fs.mkdirSync(out,{recursive:true});
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',mp3:'audio/mpeg',webp:'image/webp',jpg:'image/jpeg',png:'image/png'};
const server=http.createServer((req,res)=>{
  try{
    const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+(url==='/'?'/index.html':url));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
    res.writeHead(200,{'content-type':types[path.extname(file).slice(1)]||'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url=process.env.GAME_TEST_URL||'http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
  for(const width of [1440,390]){
    const mobile=width===390;
    const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,locale:'es-ES',reducedMotion:'reduce'});
    page.setDefaultTimeout(18000);
    page.on('pageerror',error=>{errors.push(error.message);console.log('Error',error.message);});
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    const action=(name,id,area='')=>page.locator(area+' [data-action="'+name+'"]'+(id===undefined?'':'[data-id="'+id+'"]')+':visible').first();
    const click=async(...args)=>action(...args).click();
    const snapshot=async()=>page.evaluate(()=>window.railwayGame.snapshot());
    const shot=async name=>{
      await page.waitForTimeout(180);
      if(out)await page.screenshot({path:path.join(out,name+'-'+width+'.jpg'),quality:87});
    };
    const mapStop=async(id,count)=>{
      await page.waitForFunction(id=>{
        const m=window.railwayGame.map,city=m.opts.getCities().find(c=>c.id===id);
        const p=m.cityPoints?.find(c=>c.id===id);
        if(!p)return false;
        const [x,y]=m.project(city.lon,city.lat);
        return Math.abs(x-p.x)<1&&Math.abs(y-p.y)<1;
      },id);
      const pt=await page.evaluate(id=>window.railwayGame.map.cityPoints.find(p=>p.id===id),id);
      assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='map',pt),id+' visible');
      if(mobile)await page.touchscreen.tap(pt.x,pt.y);else await page.mouse.click(pt.x,pt.y);
      await page.waitForFunction(n=>window.railwayGame.map.draft.via.length===n,count);
    };
    await page.goto(url);
    await page.waitForSelector('.menu-home');
    const requests=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name));
    assert(!requests.some(x=>/renfe-[a-f0-9]+\.json|game-script-[123]-/.test(x)),'La portada difiere los horarios y los bancos musicales.');
    await click('new-game');
    assert(!await page.locator('#npGuide').isChecked());
    if(mobile)await click('np-era','2026');
    await page.fill('#npSeed','DIRECCION');
    await click('np-begin');await click('welcome-close');
    assert.equal((await snapshot()).month,mobile?57:0);
    await shot('mapa');
    await click('plan-line',undefined,'#control');
    await mapStop('mad',1);await mapStop('seg',2);await mapStop('vll',3);
    await page.fill('#lpName','Castilla');
    await click('plan-color','#3662bd');
    await page.selectOption('#lpFrequency','4');
    await page.fill('#lpFare','170');
    assert(await action('plan-submit').isDisabled());
    await page.fill('#lpFare','19');
    assert(await action('plan-submit').isEnabled());
    await shot('linea');
    const before=await snapshot();await click('plan-submit');
    const newState=await snapshot(),line=newState.routes.find(r=>r.designed);
    assert.equal(newState.cash,before.cash-4);
    assert.deepEqual(line.via,['mad','seg','vll']);assert.equal(line.frequency,4);
    assert.equal(line.fare,19);assert.equal(line.name,'Castilla');assert.equal(line.color,'#3662bd');
    assert.equal(await page.evaluate(()=>window.railwayGame.plan().filter(t=>t.route.startsWith('svc-')).length),8);
    await click('plan-line',line.id,'#inspector');await click('plan-reverse');
    await click('plan-submit');
    assert.deepEqual((await snapshot()).routes.find(r=>r.id===line.id).via,['vll','seg','mad']);
    assert.equal((await snapshot()).cash,newState.cash);
    await click('close-inspector');
    await page.reload();await click('continue',undefined,'#modal');await click('welcome-close');
    assert.equal((await snapshot()).routes.find(r=>r.id===line.id).frequency,4);
    await click('board-open',undefined,'#control');
    await page.waitForSelector('[data-action="board-trip"]');
    await shot('horarios');
    await click('board-trip','0');
    assert.match(await page.locator('#modal').innerText(),/03063/);
    await click('board-line');
    assert.equal(await page.inputValue('#lpFirst'),'06:27');
    assert.equal(await page.locator('#linePlanner li').count(),4);
    await click('plan-cancel');
    await click('board-open',undefined,'#control');
    await page.fill('#boardFrom','Atocha Cercanias');await page.fill('#boardTo','');
    await page.selectOption('#boardType','local');await click('board-day','1');
    assert(await page.locator('.departures-table button').count()>12);
    await click('board-more');assert(await page.locator('.departures-table button').count()>30);
    await click('close-drawer');
    console.log('✓ '+width+' px · selección en el mapa, alta, edición, recarga, horarios, Cercanías y plantilla.');
    await click('view-works',undefined,'#control');await shot('obras');
    await click('invest-early','basque');await click('confirm-early','basque');
    assert((await snapshot()).tenfe.game.advances.basque>=1);
    await click('works-tab','projects');await click('project','cartagena');await click('confirm-project','cartagena');
    assert.equal((await snapshot()).projects[0].id,'cartagena');
    await click('mega-list');await click('tenfe-mega','control');await click('mega-auto','control');
    assert((await snapshot()).tenfe.megas[0].automatic);
    await click('close-drawer');await click('delegate');await click('delegate-run','12');
    await page.waitForFunction(m=>window.railwayGame.state().month===m,mobile?69:12);
    await shot('balance');await click('close-modal',undefined,'#modal');
    await click('day-start');await page.waitForFunction(()=>window.railwayGame.state().ops.phase==='running');
    await click('day-end');await shot('parte');await click('day-next');
    assert.equal((await snapshot()).ops.day,2);
    console.log('✓ '+width+' px · obra pública, adjudicación, megaproyecto, delegado anual y jornada manual.');
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('✓ Recorrido de dirección completado sin errores de página ni recursos ausentes.');
}finally{await browser.close();server.close();}
