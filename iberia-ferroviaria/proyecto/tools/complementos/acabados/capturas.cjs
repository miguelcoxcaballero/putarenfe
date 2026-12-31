// Capturas del visor para comparar acabados.
//   turno.sh node capturas.cjs CARPETA PREFIJO "60000:hall,train;71801:hall" ["&q=high"] [puerto]
// Vistas: las del visor (home, exterior, cut, train, hall, security, feature) o una pose
// propia «p/ojoX/ojoY/ojoZ/miraX/miraY/miraZ» en metros.
// MOTOR=webgpu usa WebGPU por software y copia el lienzo (la captura de página sale en blanco).
const {chromium}=require('playwright'),fs=require('fs');
const wg=process.env.MOTOR==='webgpu';
const [,,carpeta,prefijo,plan,extra='&q=high',puerto='8131']=process.argv;
const base=`http://127.0.0.1:${puerto}/`+(puerto==='8099'?'iberia-ferroviaria/proyecto/':'')+'tools/complementos/visor.html';
(async()=>{
  const b=await chromium.launch({args:[...(wg?['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--disable-gpu-watchdog']:['--enable-unsafe-swiftshader']),'--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const tam=(process.env.TAM||'1280x800').split('x').map(Number);
  for(const parte of plan.split(';')){
    const [s,vistas]=parte.split(':');
    const p=await b.newPage({viewport:{width:tam[0],height:tam[1]}});
    p.on('pageerror',e=>console.log('ERR',e.message.slice(0,400)));
    p.on('console',m=>{if((m.type()==='error'||m.type()==='warning')&&!/GPU stall|No available adap/.test(m.text()))console.log('C',m.text().slice(0,1500))});
    const t=Date.now();
    await p.goto(`${base}?s=${s}${extra}`);
    await p.waitForFunction('window.listo||window.fallo',null,{timeout:240000}).catch(()=>console.log('TIMEOUT'));
    console.log(s,'abre',Date.now()-t,'ms',await p.evaluate(()=>window.fallo||JSON.stringify(v.info())));
    let i=0;
    for(const f of vistas.split(',')){
      if(f.startsWith('p/')){
        await p.evaluate(n=>{
          const [ex,ey,ez,x,y,z]=n,dx=ex-x,dy=ey-y,dz=ez-z;
          v.vista.rig.go({x,y,z,yaw:Math.atan2(dx,dz),tilt:Math.atan2(dy,Math.hypot(dx,dz)),range:Math.hypot(dx,dy,dz)},{instant:true});v.vista.invalidate();
        },f.split('/').slice(1).map(Number)).catch(e=>console.log(e.message));
      }else await p.evaluate(f=>v.focus(f,{},true),f);
      const antes=await p.evaluate(()=>v.info().frames);
      await p.waitForFunction(n=>v.info().frames>n,antes,{timeout:7000}).catch(()=>{});
      await p.waitForTimeout(1200);
      const nombre=f.startsWith('p/')?'pose'+(++i):f;
      const ruta=`${carpeta}/${prefijo}-${s}-${nombre}.png`;
      if(wg){
        const d=await p.evaluate(()=>new Promise(listo=>{
          const c=v.vista.rig.canvas,n=v.info().frames;v.vista.invalidate();
          (function mira(){if(v.info().frames===n)return requestAnimationFrame(mira);
            const o=document.createElement('canvas');o.width=c.width;o.height=c.height;o.getContext('2d').drawImage(c,0,0);listo(o.toDataURL('image/png'))})();
        }));
        fs.writeFileSync(ruta,Buffer.from(d.split(',')[1],'base64'));
      }else await p.screenshot({path:ruta,timeout:120000});
      console.log(nombre,Date.now()-t,'ms');
    }
    await p.close();
  }
  await b.close();
})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});
