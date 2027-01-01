// Desde proyecto, servir .. por HTTP. node tools/red/continuidad-ui.mjs
// Mueve la rueda en cada cuadro, sin teletransportar la cámara a la puerta.
// SIN_PREPARADOR=1 bloquea el asistente de geometría para probar la reserva.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error('Esta prueba requiere el inspector de desarrollo local');
const out=process.env.PRUEBAS,local=!!process.env.SIN_PREPARADOR;
if(out)await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-webgl','--disable-gpu']
});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:980,height:665}});
  page.setDefaultTimeout(150000);
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  page.on('console',m=>{if(m.text().includes('Preparación local de la estación')||m.text().includes('Entorno de '))errors.push(m.text())});
  if(local)await page.addInitScript(()=>{
    const WorkerReal=globalThis.Worker;
    globalThis.Worker=class extends WorkerReal{
      constructor(url,opts){
        if(String(url).includes('preparador-worker.js'))throw new DOMException('Prueba sin asistente','SecurityError');
        super(url,opts);
      }
    };
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.iberia?.pref);
  await page.evaluate(()=>Object.assign(iberia.pref,{sound:false,online:false,graphics:'flat'}));
  const click=(what,id)=>page.locator(`[data-do="${what}"]`+(id?`[data-id="${id}"]`:'')).filter({visible:true}).first().click();
  await click('scenarios');await click('scenario','free');await click('launch');
  await page.waitForFunction(()=>window.iberia.ready);
  await page.evaluate(()=>{
    iberia.closePage();iberia.setSpeed(0);
    iberia.atlas.setStyle({light:'day',auto3d:true});
  });
  const plans=process.env.ESTACION?.split(',')||['17000','71801','60000'];
  for(const id of plans){
    const flight=await page.evaluate(async id=>{
      const a=iberia.atlas,c=a.cam,plan=a.cat.byPlan[id],q=a.approach;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve)),now=()=>performance.now();
      a.interrupt();q.clear();q.skip=q.cursor=q.preferred=null;
      c.assign(c.target([[plan.lon,plan.lat]],{pitch:.43,bearing:.24,scale:35}));
      a.settle();
      await new Promise(resolve=>setTimeout(resolve,750));
      const times={},seen=[],durations=[];
      let origin=0,steps=0,gaps=0,progress=0,wasVisible=false;
      const start=now();
      // Si una máquina está muy ocupada, mantener la rueda casi quieta en
      // el último tramo. No soltarla para dar una ventana de reposo al visor.
      while(now()-start<30000){
        const t0=now(),before=c.scale;
        const amount=progress<1.91?Math.min(1.91-progress,.03):.00008;
        a.scroll(Math.exp(amount),c.cx,c.cy);
        progress+=amount;
        await frame();
        if(iberia.viewer||q.entry||a.hidden)throw Error('Se ha abierto el visor antes de alcanzar su escala');
        const t=q.tile,time=now();
        ++steps;durations.push(time-t0);
        if(t){
          if(t.id!==seen.at(-1))seen.push(t.id);
          origin||=time;
          for(const k of ['start','station','city','groveAt','complete'])if(t[k])times[k]??=Math.round(time-origin);
          const visible=!q.canvas.hidden&&Number(q.canvas.style.opacity)>.01;
          if(visible){wasVisible=true;times.on??=Math.round(time-origin)}
          if(wasVisible&&!visible)gaps++;
          if(steps>=64&&t.complete&&visible&&t.city&&time-t.city>650)break;
        }
        if(c.scale<before-.001||c.scale>261)throw Error('Cambio de sentido o de escala inesperado en el zoom');
      }
      const t=q.tile,elapsed=Math.round(now()-origin);
      const n=durations.sort((u,v)=>u-v);
      return {id,seen,steps,elapsed,...times,gaps,prepared:!!t?.prepared,trees:t?.trees,blocks:t?.blocks,
        p50:Math.round(n[Math.floor(n.length*.5)]),p95:Math.round(n[Math.floor(n.length*.95)])};
    },id);
    console.log(JSON.stringify(flight));
    assert.equal(flight.seen.length,1,'La etiqueta de una estación contigua ha cambiado el destino');
    assert.ok(flight.seen[0]===id||id==='60000'&&flight.seen[0]==='18000');
    assert.equal(flight.gaps,0);
    assert.ok(flight.start<=flight.on&&flight.on<=flight.elapsed);
    assert.ok(flight.complete<=flight.elapsed&&flight.city<=flight.complete&&flight.station<=flight.complete);
    assert.ok(flight.blocks&&flight.trees,'No se han levantado las manzanas o el arbolado');
    assert.equal(flight.prepared,!local,'No se ha empleado el modo de preparación solicitado');
    if(out)await page.screenshot({path:`${out}/vuelo-${id}.jpg`,quality:93});
    await page.evaluate(()=>{
      const a=iberia.atlas;
      a.scroll(.14,a.cam.cx,a.cam.cy);
    });
    await page.waitForFunction(()=>{
      const a=iberia.atlas;
      return !a.wheelMotion&&!a.approach.tile&&a.approach.canvas.hidden&&a.cam.scale<62;
    });
    assert.deepEqual(await page.evaluate(()=>{
      const a=iberia.atlas;
      return [a.approach.builder.waiting.size,!!a.approach.builder.signal,!!iberia.viewer,iberia.root.inert];
    }),[0,false,false,false]);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
