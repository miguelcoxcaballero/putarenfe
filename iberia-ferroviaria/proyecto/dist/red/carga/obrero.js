// Hilo de las pantallas de carga. Recibe el avance y lo dibuja siempre en movimiento.
import {cl,sm,remate} from './util.js';
const E={cv:null,c:null,W:0,H:0,meta:0,p:0,t:0,fin:0,esc:null,datos:null,vivo:false,entra:0,cuadro:0,n:0,lento:0};
const PARTES={ventanilla:()=>import('./ventanilla.js'),relieve:()=>import('./relieve.js'),billete:()=>import('./billete.js'),paletas:()=>import('./paletas.js')};
let lista=null,avisar=d=>{if(typeof WorkerGlobalScope!=='undefined')self.postMessage(d)};
export const avisos=f=>{avisar=f};
function prepara(d){
  Object.assign(E,{cv:d.cv,W:d.W,H:d.H,datos:{iso:d.iso}});
  E.c=d.cv.getContext('2d',{alpha:false});E.c.imageSmoothingQuality='high';
  lista=PARTES[d.escena]().then(m=>m.crea({base:d.base,letras:d.letras,vuelta:d.vuelta,pequeño:d.pequeño,faja:d.faja})).then(e=>{
    E.esc=e;
    if(!E.vivo){E.entra=1;pinta(0)}
    avisar({lista:true});return e;
  }).catch(()=>null);
}
const turno=globalThis.requestAnimationFrame?f=>requestAnimationFrame(f):f=>setTimeout(()=>f(performance.now()),16);
function paso(ahora){
  if(!E.vivo)return;
  const dt=Math.min(.05,(ahora-(E.ultimo||ahora))/1000);E.ultimo=ahora;
  E.t+=dt;
  // El avance real llega a saltos: se persigue con suavidad y se adelanta un poco para no pararse.
  E.p+=(E.meta-E.p)*(1-Math.exp(-dt*(E.meta>=1?7.5:2.2)));
  if(E.meta<1)E.p=Math.min(E.p+dt*.012,Math.max(E.p,cl(E.meta+.12,0,.93)));
  if(E.meta>=1&&E.p>.985)E.fin+=dt;
  pinta(dt);
  turno(paso);
}
function pinta(dt){
  const c=E.c,{W,H}=E;
  if(E.cv.width!==W||E.cv.height!==H){E.cv.width=W;E.cv.height=H}
  if(E.esc){
    E.entra=Math.min(1,E.entra+dt/.45);
    c.save();try{E.esc.dibuja(c,W,H,E.t,E.meta>=1&&E.fin>0?1:E.p,E.fin,E.datos,dt)}catch(e){if(!E.mal){E.mal=1;console.warn(e)}}c.restore();
    remate(c,W,H,E.t);
    if(E.entra<1){c.fillStyle=`rgba(24,6,20,${1-sm(0,1,E.entra)})`;c.fillRect(0,0,W,H)}
  }else{c.fillStyle='#180614';c.fillRect(0,0,W,H)}
}
export function recibe(d){
  if(d.que==='prepara')prepara(d);
  else if(d.que==='abre'){
    Object.assign(E,{W:d.W,H:d.H,meta:0,p:0,t:0,fin:0,ultimo:0,vivo:true,mal:0,datos:{nombre:d.nombre,fecha:d.fecha,iso:d.iso}});
    if(!lista)return;
    turno(paso);
  }else if(d.que==='talla'){E.W=d.W;E.H=d.H}
  else if(d.que==='avance')E.meta=Math.max(E.meta,d.p);
  else if(d.que==='fin'){E.vivo=false;E.esc?.cierra?.();E.esc=null;lista=null}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=e=>recibe(e.data);
