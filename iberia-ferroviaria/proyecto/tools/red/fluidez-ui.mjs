// Desde proyecto, servir .. por HTTP. node tools/red/fluidez-ui.mjs
// Mide coste en el hilo del juego, trabajo de dibujo y continuidad del gesto.
// Para comparar repite en el mismo equipo con GAME_URL=... de otra revisión.
// MOTOR=webgl o MOTOR=webgpu pide el motor 3D y comprueba que sigue activo.
// Con VUELO=1 se retiene el callejero completo y se prueba el primer plano.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs/promises';
const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error('Esta prueba requiere el inspector de desarrollo local');
const out=process.env.PRUEBAS,engine=process.env.MOTOR||'cpu';
assert(['cpu','webgl','webgpu'].includes(engine));
if(out)await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-rasterization',
    ...engine==='cpu'?['--disable-gpu','--disable-webgl']:['--enable-unsafe-swiftshader','--use-angle=swiftshader'],
    ...engine==='webgpu'?['--enable-unsafe-webgpu','--use-vulkan=swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']:[]]});
const page=await browser.newPage({viewport:{width:1160,height:742}});
page.setDefaultTimeout(180000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const shot=async label=>{
  const image=await page.screenshot({type:'jpeg',quality:94});
  if(out)await fs.writeFile(out+'/'+label+'.jpg',image);
  const patch=await sharp(image).extract({left:210,top:170,width:704,height:380}).greyscale().toBuffer();
  const {channels}=await sharp(patch).stats();
  assert.ok(channels[0].stdev>5,'Falta la cartografía en '+label);
};
const click=(action,id)=>page.locator('[data-do="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).filter({visible:true}).first().click();
try{
  await page.goto(url);
  await page.waitForFunction(()=>window.iberia?.pref);
  await page.evaluate(graphics=>Object.assign(iberia.pref,{sound:false,online:false,graphics}),engine==='cpu'?'flat':engine);
  await click('scenarios');await click('scenario','free');await click('launch');
  await page.waitForFunction(()=>window.iberia.ready);
  await page.evaluate(async()=>{
    const g=iberia;g.closePage();g.setSpeed(0);
    const a=g.atlas; a.setStyle({light:'day',auto3d:false});
    window.marks={};
    const track=(obj,method)=>{
      if(!obj?.[method])return;
      const run=obj[method];
      obj[method]=function(...args){
        const t=performance.now();
        try{return run.apply(this,args)}
        finally{(marks[method]??=[]).push(performance.now()-t)}
      };
    };
    for(const k of ['draw','trainFrame','carry','mark','paintInk','redraw'])track(a,k);
    for(const k of ['paint','raster','retile'])track(a.surface,k);
    for(const k of ['background','railways','placeNames'])track(a.painter,k);
    for(const k of ['present','request'])track(a.ink,k);
    track(a.ink?.press,'send');
    track(a.streets,'annotate');
    if(a.ink?.press?.worker)a.warmRails();
    else await a.painter.railDetails();
  });
  const result={};
  for(const [name,scale] of [['red',.82],['provincia',14],['ciudad',95]]){
    await page.evaluate(scale=>{
      const a=iberia.atlas,c=a.cam;a.interrupt();
      c.assign(c.target([[-3.69089,40.40644]],{pitch:.54,bearing:.18,scale}));
      a.settle();
    },scale);
    await page.waitForTimeout(1250);
    await page.waitForFunction(()=>{
      const a=iberia.atlas;
      return !a.ink?.job&&!a.surface.cartographer?.running&&!a.streets.running;
    },null,{timeout:45000});
    const stats=await page.evaluate(async()=>{
      const a=iberia.atlas,c=a.cam,el=a.el;
      const next=()=>new Promise(requestAnimationFrame);
      const rect=el.getBoundingClientRect();
      let x=rect.x+c.w*.47,y=rect.y+c.h*.44;
      const round=q=>Math.round(q*100)/100;
      const summary=values=>{
        const v=values.slice().sort((a,b)=>a-b);
        return {n:v.length,med:round(v[v.length>>1]),p95:round(v[Math.floor(v.length*.95)]),
          max:round(v.at(-1)),total:round(v.reduce((a,b)=>a+b,0))};
      };
      const path=async(type,n,move)=>{
        await next();window.marks={};
        const times=[],motion=[],cost=[];let last=performance.now(),p=c.state(),veiled=0,drift=1;
        for(let i=0;i<n;i++){
          const start=performance.now();move(i);cost.push(performance.now()-start);
          await next();const now=performance.now();times.push(now-last);last=now;
          motion.push(Math.abs(c.x-p.x)+Math.abs(c.y-p.y)+Math.abs(c.scale-p.scale));p=c.state();
          if(a.ink?.veil===1)veiled++;
          else if(a.moved)drift=Math.max(drift,Math.hypot(a.moved[0],a.moved[1]));
        }
        const work=Object.fromEntries(Object.entries(marks).map(([k,v])=>[k,summary(v)]));
        return {type,count:n,inactive:motion.filter(n=>n<1e-10).length,veiled,drift:round(drift),interval:summary(times),input:summary(cost),work};
      };
      const pointer=(type,x,y,down=true)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'mouse',pointerId:1,isPrimary:true,clientX:x,clientY:y,buttons:down?1:0}));
      // Los eventos sintéticos no adquieren la captura del ratón del sistema.
      const capture=el.setPointerCapture;el.setPointerCapture=()=>{};
      pointer('pointerdown',x,y);
      const pan=await path('pan',36,i=>{
        x+=Math.sin((i+1)*Math.PI/18)*24;y+=Math.cos((i+1)*Math.PI/18)*12;
        pointer('pointermove',x,y);
      });
      pointer('pointerup',x,y,false);el.setPointerCapture=capture;
      const settle=async()=>{
        const max=performance.now()+15000;
        do{await next()}while((a.wheelMotion||a.quick||a.animation||a.drawFrame||a.ink?.job||a.ink?.veil||a.ink?.fade||a.refreshInk)&&performance.now()<max);
      };
      await settle();
      const scale=c.scale;
      const zoom=await path('zoom',36,i=>{
        el.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:x,clientY:y,deltaY:i<18?-16:16}));
      });
      await settle();
      return {pan,zoom,engine:a.surface.engine,before:scale,after:c.scale,targets:a.targets.length,quick:a.quick,
        drag:a.pointer.size,active:a.canvas.canvas.style.transform,
        workers:[a.surface.cartographer,a.streets,a.ink?.press].map(s=>!!s?.worker),plate:!!a.ink?.press.plate,rail:a.ink?.press.detailed,
        waiting:!!a.ink?.job||!!a.ink?.veil||!!a.animation||!!a.drawFrame};
    });
    result[name]=stats;
    console.log(name,JSON.stringify(stats));
    assert(Math.abs(stats.before-stats.after)<stats.before*.005,'La rueda ha perdido impulsos en '+name);
    assert.equal(stats.drag,0);
    assert.equal(stats.quick,false);
    assert.equal(stats.waiting,false);
    assert.ok(stats.targets>0);
    if(engine!=='cpu')assert.equal(stats.engine,engine==='webgpu'?'WebGPU':'WebGL 2');
    if(stats.rail!==undefined){
      assert(stats.workers[2]&&stats.plate,'Se ha perdido la lámina de las vías');
    }
    await shot(name);
  }
  if(out)await fs.writeFile(out+'/rendimiento.json',JSON.stringify(result,null,2));
  if(process.env.VUELO){
    await page.evaluate(()=>{
      const a=iberia.atlas,c=a.cam,s=a.cat.byPlan['71801'];
      a.interrupt();a.approach.cursor=null;
      c.assign(c.target([[s.lon,s.lat]],{pitch:.43,bearing:-.27,scale:.82}));
      a.settle();
    });
    await page.waitForFunction(()=>{const a=iberia.atlas;return !a.drawFrame&&!a.ink.job&&!a.ink.veil&&!a.ink.fade});
    await page.evaluate(async()=>{
      const a=iberia.atlas,c=a.cam,s=a.streets,press=a.ink.press;
      const load=s.load,render=press.render,guide=s.preview.draw;
      let unblock;
      const hold=new Promise(r=>{unblock=r});
      press.render=(...args)=>hold.then(()=>render.apply(press,args));
      s.load=async()=>{};
      window.guided=0;
      s.preview.draw=function(...args){
        if(this.pages.has('71801')&&c.scale>75)window.guided++;
        return guide.apply(this,args);
      };
      window.restore=()=>{
        press.render=render;s.load=load;s.preview.draw=guide;unblock();a.settle();
      };
      for(let i=0;i<26;i++){
        a.scroll(Math.exp(.205),c.cx,c.cy);
        await new Promise(requestAnimationFrame);
      }
    });
    await page.waitForFunction(()=>{
      const a=iberia.atlas;
      const paper=a.streets.district?.current,ink=a.ink.press?.sketch;
      const district=!a.streets.district||paper?.id==='71801'&&paper.paper?.width;
      const tracks=!a.ink.press?.imprint||ink?.image.width&&ink.camera.scale>a.cam.scale*.62;
      return window.guided&&district&&tracks&&a.cam.scale>150&&a.ink.veil===1&&a.ink.bearings.targets.some(p=>p.node?.plan?.id==='71801');
    },null,{timeout:45000});
    await shot('sants-acceso');
    if(await page.evaluate(()=>!!iberia.atlas.streets.district)){
      await page.evaluate(()=>iberia.atlas.setStyle({light:'night'}));
      await page.waitForFunction(()=>{
        const a=iberia.atlas;
        return a.streets.district?.current?.tone===true&&a.ink.press.sketch?.night===true;
      },null,{timeout:45000});
      await shot('sants-noche');
      await page.evaluate(()=>iberia.atlas.setStyle({light:'day'}));
    }
    await page.evaluate(()=>window.restore());
    await page.waitForFunction(()=>{
      const a=iberia.atlas,s=a.streets.sheet,c=a.cam;
      return !a.ink.veil&&!a.ink.job&&!a.drawFrame&&!a.streets.running&&s?.features>0&&Math.abs(c.x-s.camera.x)<1;
    },null,{timeout:60000});
    await shot('sants-detalle');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
