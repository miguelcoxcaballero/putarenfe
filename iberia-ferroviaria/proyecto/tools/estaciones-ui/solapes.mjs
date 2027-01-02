// Mide los botones y las placas visibles de la visita a una estación y avisa si dos se pisan.
//
//   node tools/estaciones-ui/solapes.mjs                                todos los tamaños
//   node tools/estaciones-ui/solapes.mjs --tam 1280x760,390x844 --fotos /tmp/x --estacion 60000
//   BASE=http://127.0.0.1:8197/iberia-ferroviaria/ node …               con un servidor ya abierto
//
// Sale con 1 si hay solapes. Una ficha puede tapar del todo lo que tiene debajo, pero nunca a medias.
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const {chromium}=createRequire(process.env.PW||import.meta.url)('playwright');
const op=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:process.argv[i+1]};
const tam=op('tam','1280x720,1280x760,1366x768,1920x1080,820x1180,390x844').split(','),fotos=op('fotos',''),estacion=op('estacion','60000'),solo=op('solo','');
if(fotos)fs.mkdirSync(fotos,{recursive:true});
const raiz=path.resolve(import.meta.dirname,'../../../..'),tipos={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg'};
let base=process.env.BASE,sirve;
if(!base){
  sirve=http.createServer((q,r)=>{let f=path.join(raiz,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.startsWith(raiz)&&fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!f.startsWith(raiz)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':tipos[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
  await new Promise(a=>sirve.listen(0,'127.0.0.1',a));base=`http://127.0.0.1:${sirve.address().port}/iberia-ferroviaria/`;
}
const clic=s=>`R.querySelector(${JSON.stringify(s)})?.click()`,cierra="R.querySelector('.drawer:not([hidden]) [data-action=dismiss]')?.click()";
const estados=[
  ['3d',''],['elegido',clic('[data-action=locations]')+";R.querySelector('#all-places [data-kind=track],#all-places [data-action=place]')?.click()"],
  ['salidas',clic('[data-action=trains]')],['luz',clic('[data-action=lights]')],['ayuda',clic('[data-action=help]')],['explorar',clic('[data-action=locations]')],
  ['estaciones',clic('[data-action=station-menu]')],['obra',clic('[data-action=obra]')],
  ['pie',cierra+';'+clic('[data-shot=walk]')],['plano',clic('[data-action=plan]')],['plano-planta',clic('.floors [data-action=level]')],
  ['construir',clic('[data-action=plan]')+';'+clic('#build-editor')],['suelos',clic('[data-g=Suelos]')],['pantallas',clic('[data-g=Pantallas]')]
].filter(e=>!solo||e[0]==='3d'||solo.split(',').includes(e[0]));
// Dentro de la página: rectángulos recortados por sus cajas, y pares que se cortan sin ser padre e hijo.
const mide=()=>{
  const R=globalThis.__raizVisita(),W=innerWidth,H=innerHeight,ve=[],dice=e=>(e.id?'#'+e.id:e.dataset?.action||e.dataset?.o||e.dataset?.shot||[...e.classList].join('.'))+(e.getAttribute('aria-label')||e.textContent?.trim()?' «'+(e.getAttribute('aria-label')||e.textContent).trim().replace(/\s+/g,' ').slice(0,22)+'»':'');
  const placa='.heading,.tools,.context,.floors,.right-tools,.dock .tabs,.replay,.replay time,.locator,.selection,.note,.transfer,.carriage,.walkpad,.drawer,.journey,.aboard,.era,.o3-alto,.o3-paleta,.o3-nota,.o3-titulo,.o3-cuenta output,.tab span,.station-title strong';
  const nudos=[...R.querySelectorAll('button,a[href],input,select,'+placa)];const t=document.querySelector('#tableta .tab-saliente');if(t)nudos.push(t);
  for(const e of nudos){
    if(e.closest('[hidden],[inert]')||!e.checkVisibility?.({opacityProperty:true,visibilityProperty:true}))continue;
    let q=e.getBoundingClientRect(),x0=Math.max(0,q.left),y0=Math.max(0,q.top),x1=Math.min(W,q.right),y1=Math.min(H,q.bottom);
    if(x1-x0<2||y1-y0<2){if(e.matches('button')&&!e.closest('.o3-fichas,nav,.tira,.tablero,tablero-estacion,[data-panel=trains]'))ve.fuera=(ve.fuera||[]).concat(dice(e));continue}
    for(let p=e.parentElement;p;p=p.parentElement){if(/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflow)){const c=p.getBoundingClientRect();x0=Math.max(x0,c.left);y0=Math.max(y0,c.top);x1=Math.min(x1,c.right);y1=Math.min(y1,c.bottom)}}
    if(x1-x0<2||y1-y0<2)continue;
    // El texto que se corta dentro de su botón también cuenta como fallo.
    ve.push({e,x0,y0,x1,y1,corta:e.matches('button')&&e.scrollWidth>e.clientWidth+2&&!e.closest('.lugares,.hermanas,.floors')});
  }
  const pares=[],dentro=(a,b)=>a.x0>=b.x0-1&&a.y0>=b.y0-1&&a.x1<=b.x1+1&&a.y1<=b.y1+1;
  for(let i=0;i<ve.length;i++)for(let j=i+1;j<ve.length;j++){
    const a=ve[i],b=ve[j];if(a.e.contains(b.e)||b.e.contains(a.e))continue;
    const w=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),h=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);if(w<=1.5||h<=1.5)continue;
    const pa=a.e.closest('.drawer,.obra3d'),pb=b.e.closest('.drawer,.obra3d');
    if(pa!==pb&&((pa&&dentro(b,{x0:pa.getBoundingClientRect().left,y0:pa.getBoundingClientRect().top,x1:pa.getBoundingClientRect().right,y1:pa.getBoundingClientRect().bottom}))||(pb&&dentro(a,{x0:pb.getBoundingClientRect().left,y0:pb.getBoundingClientRect().top,x1:pb.getBoundingClientRect().right,y1:pb.getBoundingClientRect().bottom}))))continue;
    // La ficha de obra es una ventana con velo: lo de detrás no se puede tocar.
    if((pa?.dataset.panel==='obra')!==(pb?.dataset.panel==='obra'))continue;
    pares.push(`${dice(a.e)} con ${dice(b.e)}, ${Math.round(w)} × ${Math.round(h)} px`);
  }
  const d=R.querySelector('.drawer:not([hidden])'),tira=R.querySelector('.o3-fichas');
  return {pares:[...new Set(pares)],fuera:ve.fuera||[],corta:ve.filter(v=>v.corta).map(v=>dice(v.e)),desplaza:d&&d.scrollHeight>d.clientHeight+1?`${d.dataset.panel}: ${d.scrollHeight} en ${d.clientHeight}`:'',n:ve.length};
};
let mal=0;const nav=await chromium.launch();
for(const t of tam){
  const [w,h]=t.split('x').map(Number),tactil=w<900,c=await nav.newContext({viewport:{width:w,height:h},hasTouch:tactil,isMobile:w<500}),p=await c.newPage();
  await p.addInitScript(()=>{try{localStorage.setItem('iberia.pref.titulares','false');localStorage.setItem('iberia.pref.ayuda3d','1')}catch{}
    const o=Element.prototype.attachShadow;Element.prototype.attachShadow=function(k){const r=o.call(this,k);(globalThis.__sombras||=[]).push(r);return r};
    globalThis.__raizVisita=()=>globalThis.__sombras?.findLast(r=>r.host.isConnected&&r.querySelector('.hud'))});
  const foto=async n=>fotos&&p.screenshot({path:path.join(fotos,`${t}-${n}.jpg`),type:'jpeg',quality:84,timeout:120000}).catch(e=>console.log('sin foto',n));
  const informa=(n,r)=>{const m=[...r.pares.map(q=>'SE PISAN '+q),...r.fuera.map(q=>'FUERA '+q),...r.corta.map(q=>'CORTADO '+q),...(r.desplaza&&w>=1280?['DESPLAZA '+r.desplaza]:[])];mal+=m.length;console.log(`${t} ${n}: ${m.length?m.join('\n    '):'bien, '+r.n+' piezas'}`)};
  try{
    await p.goto(base);await p.waitForFunction(()=>globalThis.iberia);await p.evaluate(()=>iberia.start({scenario:{id:'today',teach:false}}));await p.waitForFunction(()=>iberia.ready,null,{timeout:120000});await p.waitForTimeout(1500);
    await p.evaluate(id=>{iberia.s.minute=700;iberia.setSpeed(0);iberia.do('visit',id)},estacion);
    await p.waitForFunction(()=>globalThis.__raizVisita(),null,{timeout:120000});
    if(!solo||solo.includes('carga')){await foto('carga');informa('carga',await p.evaluate(mide))}
    await p.waitForFunction(()=>{const R=__raizVisita();return R.querySelector('#loader')?.hidden},null,{timeout:240000});await p.waitForTimeout(3000);
    for(const [n,js] of estados){
      if(js)await p.evaluate(js=>new Function('R',js)(__raizVisita()),js).catch(e=>console.log(t,n,e.message.split('\n')[0]));
      await p.waitForTimeout(n==='construir'||n==='pie'?3500:1300);if(n==='construir')await p.waitForFunction(()=>{const e=__raizVisita().querySelector('.o3-alto'),q=e?.getBoundingClientRect(),k=globalThis.__y;globalThis.__y=q?.top;return q&&q.top>=-1&&k===q.top},null,{timeout:20000,polling:400}).catch(()=>{});
      await p.evaluate(()=>__raizVisita().activeElement?.blur());informa(n,await p.evaluate(mide));await foto(n);
    }
  }catch(e){mal++;console.log(`${t} no ha terminado: ${e.message.split('\n')[0]}`)}
  await c.close();
}
await nav.close();sirve?.close();console.log(mal?mal+' avisos':'Ningún botón se pisa');process.exit(mal?1:0);
