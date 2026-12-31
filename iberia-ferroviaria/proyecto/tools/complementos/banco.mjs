#!/usr/bin/env node
// Banco de trabajo de los edificios singulares. Abre una estación con el motor real y guarda capturas.
//
//   node banco.mjs 04040                     una vista (tres-cuartos), modo rápido
//   node banco.mjs 04040 --completo          todas las vistas, de día, y tres de noche
//   node banco.mjs 04040 --vistas=fachada,andenes --noche
//   node banco.mjs 04040 --camara=40,3,-90/0,8,-20/50   ojo / objetivo / campo de visión, en metros
//   node banco.mjs santander                 estilo o plano provisional de /home/user/cache/planos
//   node banco.mjs /ruta/plano.json          plano suelto
//   node banco.mjs muestrario                todas las ayudas de superficies.js y los acabados
//   --reserva   sin nuestros módulos, para comparar con lo que dibujaría ChatGPT
//   --solo      sin mobiliario, gente ni trenes: mucho más rápido para retocar volúmenes
//   --bajo      nivel de detalle de móvil (look.detailed = false)
//   --sol=152   azimut del sol en grados del plano (0 = +Z, 90 = +X)
//   --visor     el visor definitivo con su interfaz. Vistas: exterior, facade, hall, platforms, cut, security, train, P0…
//               admite --ciudad y --trenes para probar los otros complementos
//   --ancho=1280 --alto=720  --minuto=645  --salida=CARPETA  --servir
//
// Pide turno solo (turno.sh), así que no hace falta anteponerlo. Las capturas van a
// /home/user/qa/estaciones/<id>/, con una hoja de contactos (hoja.jpg) para mirarlas de una vez.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const aqui=path.dirname(fileURLToPath(import.meta.url));
const proyecto=path.resolve(aqui,'../..'),repo=path.resolve(proyecto,'../..');
const op={},libres=[];
for(const a of process.argv.slice(2)){
  const m=/^--([\w-]+)(?:=(.*))?$/.exec(a);
  if(m)op[m[1]]=m[2]??true;else libres.push(a);
}
if(!libres.length&&!op.servir){console.log(fs.readFileSync(fileURLToPath(import.meta.url),'utf8').split('\nimport ')[0]);process.exit(0)}
const turno='/home/user/herramientas/turno.sh';
if(!process.env.EN_TURNO&&!op.servir&&fs.existsSync(turno)){
  const r=spawnSync(turno,[process.execPath,...process.argv.slice(1)],{stdio:'inherit',env:{...process.env,EN_TURNO:'1'}});
  process.exit(r.status??1);
}

// --- Motor de ChatGPT: siempre la última versión publicada en origin/main, extraída fuera del árbol.
const git=(...a)=>execFileSync('git',['-C',repo,...a],{maxBuffer:1<<29,stdio:['ignore','pipe','ignore']});
const relativa='iberia-ferroviaria/proyecto/dist/estaciones';
function motor(){
  try{
    const sello=git('rev-parse','origin/main:'+relativa).toString().trim();
    const destino='/home/user/cache/chatgpt/motor-'+sello.slice(0,12);
    if(!fs.existsSync(destino+'/listo')){
      const tmp=destino+'.'+process.pid;fs.mkdirSync(tmp,{recursive:true});
      const tar=git('archive','origin/main',relativa);
      execFileSync('tar',['-x','-C',tmp,'--strip-components=4'],{input:tar});
      fs.writeFileSync(tmp+'/listo',sello);
      try{fs.renameSync(tmp,destino)}catch{fs.rmSync(tmp,{recursive:true,force:true})}
    }
    return destino;
  }catch(e){console.warn('Uso el motor del árbol de trabajo:',e.message);return path.join(proyecto,'dist/estaciones')}
}
const estaciones=motor();
const provisionales='/home/user/cache/planos';
function plano(clave){
  if(clave==='muestrario')return {id:'muestrario',city:'',name:'Muestrario de ayudas',kind:'through',style:'muestrario',lat:40,lon:-3.7,bearing:180,
    levels:[{id:'P0',name:'Planta',y:0}],tracks:[],platforms:[],roofs:[],features:[],halls:[{name:'Muestrario',x:0,z:0,w:110,d:80,h:14,level:'P0',style:'muestrario'}]};
  if(clave.endsWith('.json')&&fs.existsSync(clave))return JSON.parse(fs.readFileSync(clave,'utf8'));
  for(const dir of [estaciones+'/planos',provisionales]){
    const f=path.join(dir,clave+'.json');
    if(/^[\w-]+$/.test(clave)&&fs.existsSync(f))return JSON.parse(fs.readFileSync(f,'utf8'));
  }
  // Por estilo, código o ciudad.
  for(const dir of [estaciones+'/planos',provisionales]){
    if(!fs.existsSync(dir))continue;
    for(const f of fs.readdirSync(dir).sort()){
      if(!f.endsWith('.json')||f==='index.json')continue;
      const d=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
      if(d.style===clave||d.codes?.includes(clave)||[...(d.halls||[]),...(d.roofs||[])].some(r=>r.style===clave))return d;
    }
  }
  throw Error('No hay plano para «'+clave+'». Genera uno con plano_provisional.py o mira '+estaciones+'/planos');
}

const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript','.json':'application/json',
  '.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.css':'text/css','.woff2':'font/woff2'};
const faltas=new Set();
const servidor=http.createServer((req,res)=>{
  const ruta=decodeURIComponent(new URL(req.url,'http://x').pathname);
  let f;
  if(ruta.startsWith('/plano/')){
    try{const t=JSON.stringify(plano(ruta.slice(7)));res.writeHead(200,{'content-type':'application/json'});return res.end(t)}
    catch(e){res.writeHead(404);return res.end(e.message)}
  }
  if(ruta==='/dist/complementos/estaciones/registro.js'){
    // En el banco el registro se hace al vuelo, con borradores incluidos, y un módulo roto no estorba a los demás.
    const dir=proyecto+'/dist/complementos/estaciones/edificios';
    const claves=(fs.existsSync(dir)?fs.readdirSync(dir):[]).filter(f=>/^[\w-]+\.js$/.test(f)).map(f=>[f.slice(0,-3),'./edificios/'+f]);
    claves.push(['muestrario','/tools/complementos/muestrario.js']);
    res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'});
    return res.end('export const registro={};\nconst carga=async(k,r)=>{try{registro[k]=await import(r)}catch(e){console.warn("No se pudo importar "+r+": "+e.stack)}};\nawait Promise.all('+
      JSON.stringify(claves)+'.map(p=>carga(...p)));');
  }
  if(ruta.startsWith('/dist/estaciones/'))f=path.join(estaciones,ruta.slice(17));
  else f=path.join(proyecto,ruta==='/'?'tools/complementos/banco.html':ruta);
  if(!path.resolve(f).startsWith(proyecto)&&!path.resolve(f).startsWith(estaciones)){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,d)=>{
    if(e){if(!ruta.includes('favicon'))faltas.add(ruta);res.writeHead(404);return res.end('No está '+ruta)}
    res.writeHead(200,{'content-type':tipos[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});res.end(d);
  });
});
await new Promise(r=>servidor.listen(op.servir&&op.servir!==true?+op.servir:0,'127.0.0.1',r));
const base='http://127.0.0.1:'+servidor.address().port;
if(op.servir){console.log(base+'/tools/complementos/banco.html?plano='+(libres[0]||'04040'));await new Promise(()=>{})}

const datos=plano(libres[0]);
const salida=path.resolve(op.salida||path.join('/home/user/qa/estaciones',String(datos.id==='provisional'?libres[0]:datos.id)));
fs.mkdirSync(salida,{recursive:true});
const require=createRequire(import.meta.url);
let playwright;try{playwright=require('playwright')}catch{playwright=require('/usr/local/lib/node_modules_global/playwright')}
const navegador=await playwright.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--js-flags=--max-old-space-size=4096']});
let codigo=0;
try{
  const pagina=await navegador.newPage({viewport:{width:900,height:500},deviceScaleFactor:1});
  pagina.on('console',m=>{const t=m.text();if(['error','warning'].includes(m.type())&&!/GPU stall|swiftshader|Automatic fallback/i.test(t))console.log('['+m.type()+'] '+t.slice(0,1500))});
  pagina.on('pageerror',e=>{codigo=1;console.log('[excepción] '+(e.stack||e.message))});
  await pagina.goto(base+'/tools/complementos/banco.html');
  await pagina.waitForFunction('window.listo',null,{timeout:120000});
  const ancho=+(op.ancho||1280),alto=+(op.alto||720);
  const comun={plano:datos,ancho,alto,reserva:!!op.reserva,solo:!!op.solo,detalle:!op.bajo,sol:op.sol?+op.sol:undefined,
    minuto:op.minuto?+op.minuto:undefined,fecha:op.fecha,gente:!op['sin-gente'],webgpu:!!op.webgpu};
  if(op.visor){
    await pagina.setViewportSize({width:ancho,height:alto});
    console.log('Visor:',JSON.stringify(await pagina.evaluate(o=>banco.abrirVisor(o),{...comun,noche:!!op.noche,trenes:!!op.trenes,ciudad:!!op.ciudad})));
    for(const v of String(op.vistas||'exterior,facade,hall,platforms,cut').split(',')){
      const i=await pagina.evaluate(v=>banco.enfocar(v),v),f=path.join(salida,'visor-'+v+(op.noche?'-noche':'')+'.jpg');
      await pagina.screenshot({path:f,type:'jpeg',quality:90});
      console.log(f,i.triangles,'triángulos',i.drawCalls,'llamadas');
    }
    const e=await pagina.evaluate('banco.errores');if(e.length){codigo=1;console.log('ERRORES:\n'+e.join('\n'))}
    await navegador.close();servidor.close();process.exit(codigo);
  }
  const tandas=[];
  const pedidas=op.vistas?String(op.vistas).split(','):op.camara?[]:null;
  tandas.push({noche:!!op.noche,vistas:pedidas||(op.completo?null:['tres-cuartos'])});
  if(op.completo&&!op.noche)tandas.push({noche:true,vistas:['tres-cuartos','fachada','andenes']});
  const fotos=[];
  for(const t of tandas){
    const r=await pagina.evaluate(o=>banco.abrir(o),{...comun,noche:t.noche});
    if(t===tandas[0]){
      const {vistas,edificio,capas,materiales,errores,avisos,...resto}=r;
      console.log(JSON.stringify(resto));
      console.log('Vistas:',vistas.join(', '));
      console.log('Edificio singular:',Math.round(edificio.triangulos),'triángulos'+(edificio.triangulos>120000?'  << PASA DE 120.000':''));
      for(const p of edificio.piezas)console.log('  ',p.hecho?'hecho ':'RESERVA',p.tipo,p.estilo,p.nombre,p.triangulos,'triángulos',p.ms,'ms');
      console.log('Capas:',JSON.stringify(capas));
      console.log('Materiales:',JSON.stringify(materiales));
      if(avisos.length)console.log('Avisos:',avisos.join(' | '));
    }
    const lista=t.vistas||r.vistas;
    const camaras=op.camara?String(op.camara).split(';').map((c,i)=>['libre'+(i+1),c.split('/').map(p=>p.includes(',')?p.split(',').map(Number):+p)]):[];
    for(const [n,c] of [...lista.map(v=>[v,null]),...camaras]){
      let foto;
      try{foto=await pagina.evaluate(([n,c])=>banco.captura(n,c),[n,c])}catch(e){console.log('[vista '+n+'] '+e.message.split('\n')[0]);codigo=1;continue}
      const f=path.join(salida,(op.prefijo?op.prefijo+'-':'')+n+(t.noche?'-noche':'')+(op.reserva?'-reserva':'')+'.jpg');
      fs.writeFileSync(f,Buffer.from(foto.imagen.split(',')[1],'base64'));
      console.log(f,Math.round(foto.triangulos),'triángulos',foto.llamadas,'llamadas',foto.ms,'ms');
      fotos.push(f);
    }
    const errs=await pagina.evaluate('banco.errores');
    if(errs.length){codigo=1;console.log('ERRORES:\n'+errs.join('\n'))}
  }
  if(fotos.length>1){
    const col=fotos.length>4?3:2,W=640,H=Math.round(W*(alto+22)/ancho);
    const hoja=await pagina.evaluate(async({imgs,col,W,H})=>{
      const c=document.createElement('canvas');c.width=col*W;c.height=Math.ceil(imgs.length/col)*H;
      const g=c.getContext('2d');
      for(let i=0;i<imgs.length;i++){const im=new Image();im.src=imgs[i];await im.decode();g.drawImage(im,(i%col)*W,Math.floor(i/col)*H,W,H)}
      return c.toDataURL('image/jpeg',.9);
    },{imgs:fotos.map(f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64')),col,W,H});
    const f=path.join(salida,(op.prefijo?op.prefijo+'-':'')+'hoja'+(op.noche&&!op.completo?'-noche':'')+'.jpg');
    fs.writeFileSync(f,Buffer.from(hoja.split(',')[1],'base64'));console.log(f);
  }
  if(faltas.size)console.log('No encontrado:',[...faltas].join(' '));
}catch(e){codigo=1;console.log('FALLO:',e.stack||e)}
await navegador.close();servidor.close();process.exit(codigo);
