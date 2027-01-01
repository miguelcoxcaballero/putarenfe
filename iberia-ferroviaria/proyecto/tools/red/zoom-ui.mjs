// Desde proyecto, servir .. por HTTP. node tools/red/zoom-ui.mjs
// MOTOR=webgl o MOTOR=webgpu para la prueba completa con el visor.
// PAPEL_TARDE=1 aplaza el exterior del callejero hasta terminar el vuelo.
// SALIDA_TARDE=1 simula un trabajador de la maqueta ocupado al retroceder.
// GL_URBANO=1 prueba la escena WebGL incluso usando SwiftShader en la máquina de pruebas.
// PRUEBAS=/ruta guarda capturas del atlas, del acercamiento y de la vuelta.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
const engine=process.env.MOTOR||'cpu',out=process.env.PRUEBAS;
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error('Esta prueba requiere el inspector de desarrollo local');
if(out)await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-rasterization',
    ...engine==='cpu'?['--disable-webgl','--disable-gpu']:['--enable-unsafe-swiftshader','--use-angle=swiftshader'],
    ...engine==='webgpu'?['--enable-unsafe-webgpu','--use-vulkan=swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']:[]]
});
const errors=[];
async function run(mobile){
  const viewport=mobile?{width:412,height:850}:{width:980,height:665};
  const page=await browser.newPage({viewport,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference'});
  page.setDefaultTimeout(360000);
  const mark=async name=>{
    console.log(engine,mobile?'móvil':'ratón',name);
    if(out)await page.screenshot({path:`${out}/${engine}-${mobile?'movil':'pc'}-${name}.jpg`,quality:93});
  };
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
  const click=(key,id)=>page.locator(`[data-do="${key}"]${id?'[data-id="'+id+'"]':''}`).filter({visible:true}).first().click();
  const fly=async(id,pitch=.59)=>{
    const at=await page.evaluate(([id,pitch])=>{
      const a=window.iberia.atlas,c=a.cam,plan=a.cat.byPlan[id];
      a.interrupt();a.approach.cursor=null;a.approach.skip=null;
      c.assign(c.target([[plan.lon,plan.lat]],{pitch,bearing:.24,scale:Math.min(c.w,c.h)*.32}));
      a.settle();return c.screen([plan.lon,plan.lat]);
    },[id,pitch]);
    if(!mobile)await page.mouse.move(...at);
    return at;
  };
  const cancel=async()=>{
    await page.waitForFunction(()=>!iberia.viewer&&!iberia.atlas.approach.returning);
    assert.deepEqual(await page.evaluate(()=>[window.requestCancelled,iberia.atlas.hidden,iberia.root.inert,
      document.querySelectorAll('.visitor,.atlas-return,.rise,.blending').length,iberia.atlas.pointer.size]),[true,false,false,0,0]);
  };
  const cdp=mobile&&await page.context().newCDPSession(page);
  const marker=(code,point)=>page.evaluate(([code,at])=>{
    const a=iberia.atlas,target=a.targets.find(t=>t.node?.plan?.id===code);
    if(!target)return at;
    const m=a.moved||[1,0,0,1,0,0];
    const x=m[0]*target.x+m[2]*target.y+m[4],y=m[1]*target.x+m[3]*target.y+m[5];
    if(a.find(x,y,true)?.node.plan.id!==code)throw Error('Rótulo de la otra estación sobre '+code);
    return [x,y];
  },[code,point]);
  try{
    await page.goto(url);
    await page.waitForFunction(()=>window.iberia?.pref);
    await page.evaluate(()=>{
      // La aproximación cancelada en Zaragoza, los gestos de vuelta y la visita
      // final son intentos distintos. Cada visita crea una franja antes del visor.
      window.cortinasDeEstacion={pendientes:0,porVisita:[],visibles:0};
      new MutationObserver(records=>{
        const c=window.cortinasDeEstacion;
        for(const record of records)for(const n of record.addedNodes){
          if(n.nodeType!==1)continue;
          if(n.matches('.carga-faja')||n.querySelector('.carga-faja'))c.pendientes++;
          if(n.matches('.visitor')){c.porVisita.push(c.pendientes);c.pendientes=0}
        }
        c.visibles=Math.max(c.visibles,document.querySelectorAll('.carga-faja.on').length);
      }).observe(document.body,{childList:true,attributes:true,attributeFilter:['class'],subtree:true});
    });
    await page.evaluate(graphics=>{
      Object.assign(iberia.pref,{sound:false,online:false,graphics});
      // Un único plano deliberadamente retenido comprueba que la propia
      // solicitud queda cancelada antes de recibir siquiera el edificio.
      const real=window.fetch;
      window.fetch=function(resource,opts){
        if(window.holdArea&&String(resource).includes('/periferia/'+window.holdArea+'.webp')){
          return new Promise((resolve,reject)=>{
            const stop=()=>reject(opts.signal.reason);
            if(opts.signal.aborted){stop();return}
            opts.signal.addEventListener('abort',stop,{once:true});
            window.resumeArea=()=>{
              window.holdArea=null;
              opts.signal.removeEventListener('abort',stop);
              resolve(real.call(window,resource,opts));
            };
          });
        }
        if(window.hold&&String(resource).includes('/planos/'+window.hold+'.json')){
          window.started=true;
          return new Promise((resolve,reject)=>{
            const stop=()=>{window.requestCancelled=true;reject(opts.signal.reason)};
            if(opts.signal.aborted)stop();else opts.signal.addEventListener('abort',stop,{once:true});
          });
        }
        return real.call(this,resource,opts);
      };
    },engine==='cpu'?'flat':engine);
    await click('scenarios');await click('scenario','free');await click('launch');
    await page.waitForFunction(()=>window.iberia.ready);
    await page.evaluate(engine=>{
      iberia.closePage();iberia.speed=0;iberia.s.minute=690;iberia.time=690;iberia.pref.graphics=engine==='cpu'?'auto':engine;
      iberia.atlas.setStyle({light:'day',auto3d:true});window.hold='04040';
    },engine);
    if(engine!=='cpu'){
      const actual=await page.evaluate(()=>iberia.atlas.surface.engine);
      assert.equal(actual,engine==='webgpu'?'WebGPU':'WebGL 2','Motor del atlas');
    }
    if(process.env.GL_URBANO){
      await page.evaluate(async()=>{
        const app=iberia.atlas.approach;
        const {Town}=await import('./relieve-urbano.js');
        if(app.scene)throw Error('La escena ya está iniciada');
        app.scene=new Town(app.canvas,app.compact);
        app.scene.soft=false;
      });
    }
    const [x,y]=await fly('04040');
    await page.waitForFunction(()=>window.started);
    const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{id:1,x:x-d,y},{id:2,x:x+d,y}]:[]});
    if(mobile){
      await touch('touchStart',40);await touch('touchMove',69);
    }else await page.mouse.wheel(0,-172);
    await page.waitForFunction(()=>iberia.viewer?.plan?.id==='04040');
    assert.equal(await page.locator('.rise').count(),0);
    assert.equal(await page.evaluate(()=>iberia.atlas.hidden||iberia.root.inert),false);
    assert.equal(await page.locator('.visitor').evaluate(el=>getComputedStyle(el).opacity),'0');
    if(mobile){
      await touch('touchMove',44);await touch('touchEnd',0);
    }else await page.mouse.wheel(0,95);
    await cancel();await mark('cancelado');
    assert.equal(await page.evaluate(()=>iberia.atlas.approach.tile?.ctrl.signal.aborted),true);
    const code=process.env.ESTACION||(engine==='cpu'?'60000':'17000');
    const late=!!process.env.PAPEL_TARDE;
    await page.evaluate(id=>{
      window.hold=null;window.holdArea=id;
      iberia.atlas.setStyle({auto3d:false});
    },late?code:null);
    await fly('60000');
    await page.evaluate(()=>iberia.atlas.zoom(1.9));
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(()=>!!iberia.viewer),false);
    await page.evaluate(()=>{
      const a=iberia.atlas;a.setStyle({auto3d:true});a.data.focus={...a.data.focus,planning:true};a.zoom(1.16);
    });
    assert.equal(await page.evaluate(()=>!!iberia.viewer),false);
    await page.evaluate(()=>{iberia.atlas.data.focus.planning=false});
    const point=await fly(code);
    await page.waitForFunction(id=>{
      const t=iberia.atlas.approach.tile;
      return t?.id===id&&t.start&&t.station&&t.complete&&t.blocks&&(id!=='60000'||t.pair==='18000')&&
        (!['60000','17000','61200'].includes(id)||t.works===t.fase);
    },code);
    if(['60000','17000','71801'].includes(code)){
      const {blocks,trees}=await page.evaluate(()=>{
        const {blocks,trees}=iberia.atlas.approach.tile;
        return {blocks,trees};
      });
      assert.ok(trees>0,'Falta el arbolado de '+code);
      console.log(code,blocks,'edificios',trees,'árboles');
    }
    await page.waitForTimeout(950);
    await page.waitForFunction(()=>!iberia.atlas.ink.veil&&!iberia.atlas.ink.fade&&!iberia.atlas.ink.job);
    // Los rótulos del mapa se desplazan para no solaparse, sobre todo
    // los de las dos estaciones de Atocha. El usuario ve el icono.
    const [u,v]=await marker(code,point);
    await mark('barrio');
    if(mobile){
      const xy=d=>[{id:1,x:u-d,y:v},{id:2,x:u+d,y:v}];
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:xy(42)});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:xy(78)});
      await touch('touchEnd',0);
    }else{await page.mouse.move(u,v);await page.mouse.wheel(0,-175)}
    await page.waitForFunction(()=>iberia.viewer?.plan?.id,null,{timeout:15000});
    assert.equal(await page.evaluate(()=>iberia.viewer.plan.id),code);
    await page.waitForFunction(id=>{
      const e=iberia.atlas.approach.entry;
      return iberia.viewer?.plan?.id===id&&e?.done&&e.tile.drawnPhase===1;
    },code,{timeout:30000});
    await mark('entrada');
    if(late){
      const state=await page.evaluate(async()=>{
        const a=iberia.atlas,scene=a.approach.scene;
        const layout=(await a.approach.entry.tile.plano).layout;
        if(!window.resumeArea||!layout.districtReady||layout.district)throw Error('Estado del barrio retenido '+JSON.stringify({
          waiting:!!window.resumeArea,ready:!!layout.districtReady,current:layout.district?.id,
          loading:a.approach.district.loading?.id,tile:a.approach.tile?.id
        }));
        const replace=scene.replacePaper.bind(scene);
        scene.replacePaper=(...args)=>{replace(...args);window.paintedArea=true};
        window.resumeArea();
        return a.cam.state();
      });
      await page.waitForFunction(()=>window.paintedArea&&iberia.atlas.approach.entry?.tile.drawnPhase===1);
      assert.deepEqual(await page.evaluate(()=>iberia.atlas.cam.state()),state);
      await mark('periferia');
    }
    if(engine==='cpu'){
      await page.waitForSelector('.atlas-return .btn');
      assert.equal(await page.locator('.rise').count(),0);
      assert.equal(await page.evaluate(()=>iberia.atlas.hidden||iberia.root.inert),false);
      await page.mouse.move(viewport.width*.5,viewport.height*.5);
      await page.mouse.wheel(0,-120);
      await page.waitForFunction(()=>iberia.atlas.approach.entry.done);
      if(!mobile){
        // Invertir el sentido dos veces dentro del mismo gesto no debe
        // teletransportar la cámara o empezar otra descarga del barrio.
        const roundtrip=await page.evaluate(()=>{
          const a=iberia.atlas,e=a.approach.entry,focus=a.cam.state(),at=[a.cam.cx,a.cam.cy];
          a.scroll(.91,...at);
          const leaving=a.approach.returning?.phase;
          a.scroll(1.13,...at);
          const next=a.approach.entry;
          return [e!==next&&e.tile===next?.tile,leaving===next?.phase,
            a.cam.scale===focus.scale&&a.cam.pitch===focus.pitch,!e.tile.ctrl.signal.aborted];
        });
        assert.deepEqual(roundtrip,[true,true,true,true]);
        await page.waitForFunction(()=>iberia.atlas.approach.entry?.done);
      }
      await page.mouse.wheel(0,90);await cancel();
      await page.waitForTimeout(450);
      assert.equal(await page.evaluate(()=>iberia.atlas.approach.tile?.id),code);
      await mark('vuelta');
      if(mobile&&code==='60000'){
        await fly(code);
        await page.waitForFunction(()=>{
          const a=iberia.atlas;
          return !a.ink.job&&!a.drawFrame&&!a.ink.fade&&!a.ink.veil&&a.targets.some(t=>t.node?.plan?.id==='18000');
        });
        const [px,py]=await marker('18000',null);
        const fingers=d=>[{id:1,x:px-d,y:py},{id:2,x:px+d,y:py}];
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(36)});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(71)});
        await touch('touchEnd',0);
        await page.waitForFunction(()=>!!iberia.viewer,null,{timeout:15000});
        assert.equal(await page.evaluate(()=>iberia.viewer.plan.id),'18000');
        await page.keyboard.press('Escape');
        await cancel();await mark('cercanias');
      }
      await fly(code);await page.keyboard.press('+');
      await page.waitForSelector('.atlas-return .btn');
      await page.locator('.atlas-return .btn').click();
    }
    await page.waitForFunction(()=>iberia.atlas.approach.entry?.live);
    const franjas=await page.evaluate(()=>window.cortinasDeEstacion);
    console.log('Franjas por aproximación',franjas);
    assert.ok(franjas.porVisita.length>=2&&franjas.porVisita.every(n=>n===1),'Una franja por aproximación, incluida la que se cancela');
    assert.equal(franjas.pendientes,0,'La franja de carga no se vuelve a crear durante la visita');
    assert.ok(franjas.visibles<=1,'No se ven dos franjas a la vez');
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(()=>iberia.viewer.api.engine),({webgl:'webgl2',webgpu:'webgpu',cpu:'canvas2d'})[engine]);
    assert.deepEqual(await page.evaluate(()=>[iberia.atlas.hidden,iberia.root.inert,iberia.viewer.mount.inert,!!document.querySelector('.rise')]),[true,true,false,false]);
    await mark('visita');
    const phase=await page.evaluate(()=>{
      const {viewer,atlas}=iberia;
      return [viewer.api.layout.fase,atlas.approach.entry.tile.fase];
    });
    assert.equal(phase[0],phase[1]);
    if(process.env.CAMBIAR_FASE&&phase[0]){
      const target=phase[0]==='despues'?'durante':'despues';
      const button=(key,id)=>page.locator('.estaciones-viewer [data-action="'+key+'"]'+
        (id?'[data-id="'+id+'"]':'')).filter({visible:true}).first().click({timeout:20000});
      await button('obra');await button('obra-apartado','fases');
      await button('obra-fase',target);await button('obra-ver',target);
      await page.waitForFunction(fase=>iberia.viewer?.api?.layout?.fase===fase,target);
      await page.evaluate(()=>iberia.viewer.api.ready);
      await mark('fase-'+target);
    }
    if(process.env.SALIDA_TARDE){
      await page.evaluate(()=>{
        const scene=iberia.atlas.approach.scene,w=scene.worker;
        if(!w)throw Error('La prueba de salida necesita el trabajador de la maqueta');
        const send=w.postMessage;
        w.postMessage=function(...args){
          if(!args[0]?.camera)return send.apply(w,args);
          window.enviarSalida=()=>{w.postMessage=send;send.apply(w,args)};
        };
      });
    }
    await page.mouse.move(viewport.width*.5,viewport.height*.5);
    for(let i=0;i<8;i++){
      await page.mouse.wheel(0,162);
      await page.waitForTimeout(160);
      if(await page.evaluate(()=>!iberia.viewer))break;
    }
    await cancel();await mark('salida');
    if(process.env.SALIDA_TARDE){
      await page.waitForFunction(()=>window.enviarSalida&&!iberia.atlas.drawFrame);
      const state=await page.evaluate(()=>{
        const a=iberia.atlas,el=a.approach.canvas;
        return {labels:+getComputedStyle(a.top.canvas).opacity,scale:a.cam.scale,
          phase:a.approach.scene.visiblePhase,covered:el.hidden||el.style.maskImage!=='',
          width:el.getBoundingClientRect().width,viewport:a.cam.w};
      });
      console.log('Salida retenida',JSON.stringify(state));
      assert.equal(state.labels,1,'Las vías y los indicadores se han quedado ocultos');
      if(state.width<state.viewport-.5)assert.ok(state.covered,'Se ve el borde de la maqueta');
      await page.evaluate(()=>window.enviarSalida());
      await page.waitForFunction(()=>!iberia.atlas.approach.scene.pending);
      await mark('salida-reanudada');
    }
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(()=>!!iberia.viewer),false);
  }catch(error){
    console.error(await page.evaluate(()=>{
      const g=window.iberia,a=g?.atlas,e=a?.approach.entry;
      return {id:g?.viewer?.plan?.id,phase:e?.phase,done:e?.done,drawn:e?.tile.drawnPhase,
        live:e?.live,cam:a?.cam.state(),pointers:a?.pointer.size,hidden:a?.hidden};
    }).catch(()=>null),errors);
    throw error;
  }finally{await page.close()}
}
try{
  if(process.env.SOLO!=='movil')await run(false);
  if(process.env.SOLO==='movil'||!process.env.SOLO&&engine==='cpu')await run(true);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
