// npm install + npx playwright install chromium. Con el juego servido por HTTP, node tools/red/sonidos-ui.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.GAME_URL||'http://127.0.0.1:8271/proyecto/dist/red/';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname))throw Error('Usar una copia local');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--disable-gpu','--disable-webgl','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
try{
  const p=await browser.newPage({viewport:{width:1366,height:800}});
  const errores=[];
  p.setDefaultTimeout(105000);
  p.on('pageerror',e=>errores.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.iberia?.audio?.clics);
  const bancos=await p.evaluate(async()=>{
    const c=iberia.audio.clics;
    const ok=await c.listo;
    window.rastro=[];
    const iniciar=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const muestra=[...c.muestras].find(([,z])=>z.buffer===this.buffer&&args[1]===z.inicio&&args[2]===z.duracion);
      if(muestra)rastro.push(muestra[0]);
      return iniciar.apply(this,args);
    };
    return [ok.map(q=>q.status),c.muestras.size,iberia.ready];
  });
  assert.deepEqual(bancos,[['fulfilled','fulfilled'],81,false]);
  console.log('Bancos disponibles antes de abrir la partida',bancos[1]);
  await p.locator('[data-do=scenarios]:visible').first().click();
  await p.locator('[data-do=scenario][data-id=free]:visible').first().click();
  const tocados=await p.evaluate(()=>{
    const a=iberia.audio;
    a.gesture('mesh-auto');
    a.gesture('order-study');
    a.gesture('contract-track');
    a.gesture('pop-ya',false,'1');
    a.gesture('tool',true,'seat');
    a.gesture('place-piece',true,'seat');
    a.gesture('level',true,'P1');
    a.gesture('plate-mode',false,'s104|pair');
    const t=document.createElement('input');t.type='range';t.dataset.curtain='';document.body.append(t);
    t.dispatchEvent(new Event('input',{bubbles:true}));t.remove();
    return rastro;
  });
  for(const s of ['libro','trazo','rodillo','valida','firma','tintero','maleta','pulsador','encaje','campanilla','pestana','pinza'])
    assert.ok(tocados.includes(s),s+' entre '+tocados);
  console.log('Pulsaciones',tocados.join(' '));
  for(const id of ['ronda','patios']){
    await p.evaluate(id=>iberia.do('song',id),id);
    await p.waitForFunction(id=>iberia.track.current?.song.id===id&&iberia.track.position>.5,id);
    // El control automático usa "abierta" en portada. Simulamos un menú para este cambio de ambiente.
    const datos=await p.evaluate(async()=>{
      const t=iberia.track,c=t.current;
      const entorno=t.entorno.bind(t);
      t.entorno=()=>{};
      try{
        const hasta=async fn=>{
          const fin=performance.now()+24000;
          while(!fn()){
            if(performance.now()>fin)throw Error('No terminó el fundido de '+c.song.id+' en '+t.lugar);
            await new Promise(resolve=>setTimeout(resolve,80));
          }
        };
        entorno('menu');
        await hasta(()=>c.suave&&!c.casando&&!c.suave.media.paused&&c.suave.gain.gain.value>.99);
        const ajuste=Math.abs(c.suave.media.currentTime-c.media.currentTime);
        const volumen=c.lleno.gain.value+c.suave.gain.gain.value;
        entorno('mapa');
        await hasta(()=>c.lleno.gain.value>.99&&c.suave.gain.gain.value<.01);
        return {segundos:c.media.duration,desfase:ajuste,volumen};
      }finally{t.entorno=entorno}
    });
    console.log(id,datos);
    assert.ok(datos.segundos>120&&datos.desfase<.1&&Math.abs(datos.volumen-1)<.01);
  }
  assert.deepEqual(errores,[]);
}finally{await browser.close()}
