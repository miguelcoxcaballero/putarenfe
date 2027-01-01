// Hilo de las pantallas de carga. Recibe el avance y lo dibuja siempre en movimiento.
import {cl,sm,remate} from './util.js';
const E={cv:null,c:null,W:0,H:0,meta:0,p:0,t:0,fin:0,esc:null,datos:null,vivo:false,entra:0,cuadro:0,n:0,lento:0};
const PARTES={ventanilla:()=>import('./ventanilla.js'),relieve:()=>import('./relieve.js'),billete:()=>import('./billete.js'),paletas:()=>import('./paletas.js')};
let lista=null,avisar=d=>{if(typeof WorkerGlobalScope!=='undefined')self.postMessage(d)};
export const avisos=f=>{avisar=f};
function prepara(d){
  Object.assign(E,{cv:d.cv,W:d.W,H:d.H,datos:{iso:d.iso}});
  E.c=d.cv.getContext('2d',{alpha:false});E.c.imageSmoothingQuality='high';
  E.faja=!!d.faja;E.args={base:d.base,letras:d.letras,vuelta:d.vuelta,pequeño:d.pequeño,faja:d.faja};E.parte=PARTES[d.escena]();
  // La franja de una estación espera a saber cuál es: la maqueta, el billete y el panel son suyos.
  if(d.faja){lista=E.parte.then(m=>m.trae?.(E.args)).catch(()=>null);return}
  crea({});
}
function crea(mas){
  lista=E.parte.then(m=>m.crea({...E.args,...mas})).then(e=>{
    E.esc=e;
    if(!E.vivo){E.entra=1;pinta(0)}
    avisar({lista:true});return e;
  }).catch(()=>null);
}
let cable=null;const suena=(n,lado)=>cable?.postMessage({palas:n,lado});
const turno=globalThis.requestAnimationFrame?f=>requestAnimationFrame(f):f=>setTimeout(()=>f(performance.now()),16);
function paso(ahora){
  if(!E.vivo)return;
  const dt=Math.min(.05,(ahora-(E.ultimo||ahora))/1000);E.ultimo=ahora;
  E.t+=dt;
  // El avance real llega a saltos: se persigue con suavidad y se adelanta un poco para no pararse.
  if(E.faja&&E.meta<1){
    // En las estaciones manda el tiempo previsto: paso uniforme de principio a fin. Si se alarga,
    // afloja poco a poco pero nunca se queda clavada.
    const resta=Math.max(.5,E.plazo-E.t,.28*E.t);E.vel+=((.97-E.p)/resta-E.vel)*(1-Math.exp(-dt*2.5));E.p=Math.min(.97,E.p+E.vel*dt);
  }else{
    E.p+=(E.meta-E.p)*(1-Math.exp(-dt*(E.meta>=1?(E.faja?5:7.5):2.2)));
    if(E.meta<1)E.p=Math.min(E.p+dt*.012,Math.max(E.p,cl(E.meta+.12,0,.93)));
  }
  if(E.meta>=1&&E.p>.985)E.fin+=dt;
  pinta(dt);
  turno(paso);
}
function pinta(dt){
  const c=E.c,{W,H}=E;
  if(E.cv.width!==W||E.cv.height!==H){E.cv.width=W;E.cv.height=H}
  if(E.esc){
    E.entra=Math.min(1,E.entra+dt/.45);
    c.save();try{E.esc.dibuja(c,W,H,E.t,E.meta>=1&&E.fin>0?1:E.p,E.fin,{...E.datos,suena:E.vivo?suena:null},dt)}catch(e){if(!E.mal){E.mal=1;console.warn(e)}}c.restore();
    remate(c,W,H,E.t,E.faja?.6:1);if(E.via)barra(c,E.via,E.p);
    if(E.entra<1){c.fillStyle=`rgba(24,6,20,${1-sm(0,1,E.entra)})`;c.fillRect(0,0,W,H)}
  }else{c.fillStyle='#180614';c.fillRect(0,0,W,H)}
}
// La barra del pie, con su tren, en el mismo sitio que la de la página.
function barra(c,v,p){
  const u=v.h/3,x=v.x+v.w*p;c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.roundRect(v.x,v.y,v.w,v.h,v.h);c.fill();
  const g=c.createLinearGradient(v.x,0,x+1,0);g.addColorStop(0,'#a3127a');g.addColorStop(1,'#ff7a4d');c.fillStyle=g;c.beginPath();c.roundRect(v.x,v.y,Math.max(1,x-v.x),v.h,v.h);c.fill();
  const w=46*u,h=8*u,y=v.y-5*u,t=c.createLinearGradient(0,y,0,y+h);t.addColorStop(0,'#fff');t.addColorStop(.55,'#fff');t.addColorStop(.56,'#a3127a');t.addColorStop(.78,'#a3127a');t.addColorStop(.79,'#e8dfe2');
  c.save();c.beginPath();c.rect(v.x,y-h*2,v.w+w,h*6);c.clip();c.shadowColor='#ffdf9c';c.shadowBlur=14*u;c.shadowOffsetX=6*u;c.fillStyle=t;c.beginPath();c.roundRect(x-w,y,w,h,[3*u,8*u,3*u,3*u]);c.fill();c.restore();
}
export function recibe(d){
  if(d.que==='prepara')prepara(d);
  else if(d.que==='cable')cable=d.cable;
  else if(d.que==='abre'){
    Object.assign(E,{W:d.W,H:d.H,meta:0,p:0,t:0,fin:0,ultimo:0,vivo:true,mal:0,vel:0,plazo:d.plazo||9,via:d.via||null,datos:{...E.datos,nombre:d.nombre,fecha:d.fecha,iso:d.iso}});
    if(E.faja)crea({obra:d.obra,lat:d.lat});
    if(!lista)return;
    turno(paso);
  }else if(d.que==='talla'){E.W=d.W;E.H=d.H}
  else if(d.que==='avance'){E.meta=Math.max(E.meta,d.p);if(d.plazo)E.plazo=d.plazo}
  else if(d.que==='datos')E.datos={...E.datos,...d};
  else if(d.que==='fin'){E.vivo=false;E.esc?.cierra?.();E.esc=null;lista=null;cable=null}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=e=>recibe(e.data);
