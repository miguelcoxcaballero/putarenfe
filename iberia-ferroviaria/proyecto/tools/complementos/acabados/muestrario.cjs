// turno.sh node muestrario.cjs salida.png ["motor=webgpu&nivel=2"] [1600x900] [puerto]
const {chromium}=require('playwright'),fs=require('fs');
const [,,salida,extra='',tam='1600x900',puerto='8131']=process.argv,[w,h]=tam.split('x').map(Number);
(async()=>{
  const wg=/motor=webgpu/.test(extra);
  const b=await chromium.launch({args:[...(wg?['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan','--disable-gpu-watchdog']:['--enable-unsafe-swiftshader']),'--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const p=await b.newPage({viewport:{width:w,height:h}});
  p.on('pageerror',e=>console.log('ERR',e.message.slice(0,800)));
  p.on('console',m=>{if((m.type()==='error'||m.type()==='warning')&&!/GPU stall|No available adap/.test(m.text()))console.log('C',m.text().slice(0,3000))});
  const t=Date.now();
  await p.goto(`http://127.0.0.1:${puerto}/tools/complementos/acabados/muestrario.html?${extra}`);
  await p.waitForFunction('window.listo||window.fallo',null,{timeout:100000}).catch(()=>console.log('TIMEOUT'));
  console.log(await p.evaluate(()=>window.fallo||window.motor+' · errores: '+window.errores.length+' '+window.errores.slice(0,4).join(' | ').slice(0,1500)),Date.now()-t,'ms');
  const d=await p.evaluate(()=>window.copia());fs.writeFileSync(salida,Buffer.from(d.split(',')[1],'base64'));
  await b.close();
})().catch(e=>{console.log('FALLO',e.message);process.exit(1)});
